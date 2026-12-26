/* LowTech J88 — bridge between the existing app and Story Engine V1. */
(function (global, document) {
  "use strict";
  var runtime = null;
  var seededFor = Object.create(null);
  var processing = false;
  var interactionDepth = 0;
  var pendingStoryTransition = false;
  var pendingStatus = null;
  var pendingProcess = false;
  var original = {};

  function host() { return global.J88StoryHost || null; }
  function ready() {
    var h = host();
    return !!(h && global.J88StoryEngine && global.J88LockScreen && typeof h.getState === "function" && typeof h.saveState === "function");
  }
  function ensureRuntime() {
    if (runtime || !ready()) return runtime;
    var h = host();
    runtime = global.J88StoryEngine.create({
      getState: h.getState,
      saveState: h.saveState,
      isUnlocked: function () { return !global.J88LockScreen.isLocked(); },
      isVisible: function () { return document.visibilityState !== "hidden"; },
      isRecoveryMode: h.isRecoveryMode
    });
    return runtime;
  }
  function activeStory() {
    var h = host();
    var s = h && h.getState();
    if (!s || !Array.isArray(s.storyLibrary)) return null;
    return s.storyLibrary.find(function (story) { return story && story.id === s.activeStoryId; }) || null;
  }
  function seedActiveStory() {
    var engine = ensureRuntime();
    var story = activeStory();
    var h = host();
    if (!engine || !story || story.status === "paused" || !global.J88StoryEngineStarter || !h) return;
    if (global.J88LockScreen.isLocked() || document.visibilityState === "hidden" || (h.isRecoveryMode && h.isRecoveryMode())) return;
    var pack = global.J88StoryEngineStarter.create(story);
    if (!pack || seededFor[story.id] === pack.id || engine.hasPack(story.id, pack.id)) return;
    var result = engine.enqueueBatch(story.id, pack.items, pack.id);
    if (result.ok) seededFor[story.id] = pack.id;
  }
  function processAfterInteraction() {
    if (processing) return;
    var engine = ensureRuntime();
    var story = activeStory();
    if (!engine || !story) return;
    seedActiveStory();
    processing = true;
    try {
      var result = engine.processDue();
      if (result && result.ok && result.delivered && host().render) host().render();
    } finally { processing = false; }
  }
  function startSession() {
    var engine = ensureRuntime();
    if (!engine) return;
    var result = engine.startSession();
    if (result.ok) seedActiveStory();
  }
  function endSession() { if (runtime) runtime.endSession(); }
  function finishInteraction(after, args, previousActiveId) {
    if (after === "story") pendingStoryTransition = true;
    if (after === "status") pendingStatus = { id: String(args[0]), previousActiveId: previousActiveId };
    if (after) pendingProcess = true;
    if (interactionDepth !== 0) return;

    if (pendingStoryTransition) {
      endSession();
      startSession();
    } else if (pendingStatus) {
      var current = activeStory();
      if (current && current.id === pendingStatus.previousActiveId && pendingStatus.id === current.id) {
        endSession();
        if (current.status !== "paused") startSession();
      }
    }
    if (pendingProcess) processAfterInteraction();
    pendingStoryTransition = false;
    pendingStatus = null;
    pendingProcess = false;
  }
  function wrap(name, after) {
    if (typeof global[name] !== "function" || global[name].__j88StoryWrapped) return;
    original[name] = global[name];
    var wrapped = function () {
      var previousActiveId = activeStory() && activeStory().id;
      var args = arguments;
      interactionDepth++;
      var succeeded = false;
      var result;
      try {
        result = original[name].apply(this, args);
        succeeded = true;
        return result;
      } finally {
        interactionDepth--;
        if (succeeded) finishInteraction(after, args, previousActiveId);
        else if (interactionDepth === 0) {
          pendingStoryTransition = false;
          pendingStatus = null;
          pendingProcess = false;
        }
      }
    };
    wrapped.__j88StoryWrapped = true;
    global[name] = wrapped;
  }
  function install() {
    if (!ready()) return false;
    wrap("openApp", true);
    wrap("sendMsg", true);
    wrap("postNexus", true);
    wrap("changeThread", true);
    wrap("toggleStoryStatus", "status");
    wrap("activateStory", "story");
    return true;
  }
  global.addEventListener("j88:session-start", startSession);
  global.addEventListener("j88:session-end", endSession);
  global.addEventListener("pagehide", endSession);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") endSession();
    else if (global.J88LockScreen && !global.J88LockScreen.isLocked()) startSession();
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", install);
  else install();
  global.J88StoryEngineAdapter = { install: install, processAfterInteraction: processAfterInteraction, startSession: startSession, endSession: endSession };
})(window, document);
