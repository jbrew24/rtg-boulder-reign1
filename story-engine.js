/* LowTech J88 — Story Engine V1 reconstructed kernel.
 * Deterministic, local-only delivery of authored activity. No timers, network, or generation.
 */
(function (global) {
  "use strict";

  var MAX_QUEUE = 250;
  var SESSION_LIMIT = 4;
  var KINDS = {
    message: ["characterId", "text"],
    nexus: ["author", "handle", "text"],
    snapvibe: ["author", "handle", "tag", "caption"],
    shimmer: ["sender", "handle", "streak", "caption"]
  };

  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function isObject(value) { return !!value && typeof value === "object" && !Array.isArray(value); }
  function nonempty(value) { return typeof value === "string" && value.trim().length > 0; }
  function validTime(value) { return typeof value === "string" && Number.isFinite(Date.parse(value)); }
  function ensureEngine(story) {
    if (!isObject(story.storyEngine)) {
      story.storyEngine = { version: 1, queue: [], deliveredIds: [], expiredIds: [], seededPacks: [] };
    }
    var engine = story.storyEngine;
    if (!Array.isArray(engine.queue)) engine.queue = [];
    if (!Array.isArray(engine.deliveredIds)) engine.deliveredIds = [];
    if (!Array.isArray(engine.expiredIds)) engine.expiredIds = [];
    if (!Array.isArray(engine.seededPacks)) engine.seededPacks = [];
    return engine;
  }

  function validateItem(item) {
    if (!isObject(item)) return "item-not-object";
    if (!nonempty(item.id)) return "missing-id";
    if (!Object.prototype.hasOwnProperty.call(KINDS, item.kind)) return "invalid-kind";
    if (!validTime(item.dueAt)) return "invalid-dueAt";
    if (item.expiresAt != null && (!validTime(item.expiresAt) || Date.parse(item.expiresAt) < Date.parse(item.dueAt))) return "invalid-expiresAt";
    if (!isObject(item.payload)) return "invalid-payload";
    var required = KINDS[item.kind];
    for (var i = 0; i < required.length; i++) {
      var key = required[i];
      if (key === "streak") {
        if (!Number.isFinite(item.payload[key]) || item.payload[key] < 0) return "invalid-payload-" + key;
      } else if (!nonempty(item.payload[key])) return "invalid-payload-" + key;
    }
    return null;
  }

  function create(options) {
    options = options || {};
    if (typeof options.getState !== "function" || typeof options.saveState !== "function") {
      throw new Error("Story Engine requires getState() and saveState().");
    }
    var session = null;
    var sessionDelivered = 0;

    function state() { return options.getState(); }
    function activeStory() {
      var s = state();
      if (!s || !Array.isArray(s.storyLibrary)) return null;
      return s.storyLibrary.find(function (story) { return story && story.id === s.activeStoryId; }) || null;
    }
    function gate(storyId) {
      if (!session) return "no-session";
      if (typeof options.isUnlocked === "function" && !options.isUnlocked()) return "locked";
      if (typeof options.isVisible === "function" && !options.isVisible()) return "hidden";
      if (typeof options.isRecoveryMode === "function" && options.isRecoveryMode()) return "recovery-mode";
      var story = activeStory();
      if (!story || story.id !== storyId || story.id !== session.storyId) return "story-changed";
      if (story.status === "paused") return "story-paused";
      return null;
    }
    function persistOrRollback(beforeState, result) {
      var saved = false;
      try { saved = options.saveState() === true; } catch (e) { saved = false; }
      if (!saved) {
        var current = state();
        if (isObject(current) && isObject(beforeState)) {
          Object.keys(current).forEach(function (key) { delete current[key]; });
          Object.keys(beforeState).forEach(function (key) { current[key] = beforeState[key]; });
        }
        return { ok: false, reason: "save-failed" };
      }
      return result;
    }

    function enqueueBatch(storyId, items, packId) {
      if (!nonempty(storyId) || !Array.isArray(items) || !items.length || (packId != null && !nonempty(packId))) return { ok: false, reason: "invalid-batch" };
      var s = state();
      var story = s && Array.isArray(s.storyLibrary) ? s.storyLibrary.find(function (x) { return x && x.id === storyId; }) : null;
      if (!story) return { ok: false, reason: "story-not-found" };
      var before = clone(s);
      var engine = ensureEngine(story);
      if (engine.queue.length + items.length > MAX_QUEUE) return { ok: false, reason: "queue-limit" };
      var known = new Set(engine.queue.map(function (x) { return x.id; }).concat(engine.deliveredIds, engine.expiredIds));
      for (var i = 0; i < items.length; i++) {
        var issue = validateItem(items[i]);
        if (issue) return { ok: false, reason: issue, index: i };
        if (known.has(items[i].id)) return { ok: false, reason: "duplicate-id", index: i };
        known.add(items[i].id);
      }
      engine.queue = engine.queue.concat(clone(items)).sort(function (a, b) { return Date.parse(a.dueAt) - Date.parse(b.dueAt); });
      if (packId && engine.seededPacks.indexOf(packId) === -1) engine.seededPacks.push(packId);
      return persistOrRollback(before, { ok: true, count: items.length, packId: packId || null });
    }

    function markSeeded(storyId, packId) {
      var s = state();
      var story = s && Array.isArray(s.storyLibrary) ? s.storyLibrary.find(function (x) { return x && x.id === storyId; }) : null;
      if (!story || !nonempty(packId)) return { ok: false, reason: "invalid-seed" };
      var before = clone(s);
      var engine = ensureEngine(story);
      if (engine.seededPacks.indexOf(packId) === -1) engine.seededPacks.push(packId);
      return persistOrRollback(before, { ok: true });
    }

    function hasPack(storyId, packId) {
      var s = state();
      var story = s && Array.isArray(s.storyLibrary) ? s.storyLibrary.find(function (x) { return x && x.id === storyId; }) : null;
      if (!story) return false;
      var engine = ensureEngine(story);
      return engine.seededPacks.indexOf(packId) !== -1 || engine.queue.some(function (x) { return x.packId === packId; });
    }

    function startSession() {
      if (typeof options.isUnlocked === "function" && !options.isUnlocked()) return { ok: false, reason: "locked" };
      if (typeof options.isVisible === "function" && !options.isVisible()) return { ok: false, reason: "hidden" };
      if (typeof options.isRecoveryMode === "function" && options.isRecoveryMode()) return { ok: false, reason: "recovery-mode" };
      var story = activeStory();
      if (!story || story.status === "paused") return { ok: false, reason: "no-active-story" };
      session = { storyId: story.id, startedAt: Date.now() };
      sessionDelivered = 0;
      return { ok: true, storyId: story.id };
    }
    function endSession() { session = null; sessionDelivered = 0; return { ok: true }; }

    function deliver(story, item) {
      var s = state();
      var p = item.payload;
      if (item.kind === "message") {
        if (!isObject(s.threads)) s.threads = {};
        if (!Array.isArray(s.threads[p.characterId])) s.threads[p.characterId] = [];
        s.threads[p.characterId].push({ sender: "npc", text: p.text });
      } else if (item.kind === "nexus") {
        if (!Array.isArray(s.nexusPosts)) s.nexusPosts = [];
        s.nexusPosts.unshift({ id: item.id, author: p.author, handle: p.handle, time: "Just now", text: p.text, likes: 0 });
      } else if (item.kind === "snapvibe") {
        if (!Array.isArray(s.snapvibePosts)) s.snapvibePosts = [];
        s.snapvibePosts.unshift({ id: item.id, author: p.author, handle: p.handle, tag: p.tag, caption: p.caption, likes: 0 });
      } else if (item.kind === "shimmer") {
        if (!Array.isArray(s.shimmerSnaps)) s.shimmerSnaps = [];
        s.shimmerSnaps.unshift({ id: item.id, sender: p.sender, handle: p.handle, streak: p.streak, caption: p.caption });
      }
    }

    function processDue() {
      var story = activeStory();
      if (!story) return { ok: false, reason: "story-not-found" };
      var blocked = gate(story.id);
      if (blocked) return { ok: false, reason: blocked };
      if (sessionDelivered >= SESSION_LIMIT) return { ok: false, reason: "session-limit" };
      var before = clone(state());
      var engine = ensureEngine(story);
      var now = Date.now();
      var expired = [];
      engine.queue = engine.queue.filter(function (item) {
        var isExpired = item.expiresAt && Date.parse(item.expiresAt) < now;
        var missedBeforeSession = Date.parse(item.dueAt) < session.startedAt;
        if (isExpired || missedBeforeSession) expired.push(item.id);
        return !(isExpired || missedBeforeSession);
      });
      if (expired.length) engine.expiredIds = engine.expiredIds.concat(expired);
      var dueIndex = engine.queue.findIndex(function (item) { return Date.parse(item.dueAt) <= now; });
      if (dueIndex === -1) {
        if (!expired.length) return { ok: true, delivered: false, reason: "nothing-due" };
        return persistOrRollback(before, { ok: true, delivered: false, expired: expired.length });
      }
      var item = engine.queue.splice(dueIndex, 1)[0];
      deliver(story, item);
      engine.deliveredIds.push(item.id);
      var result = persistOrRollback(before, { ok: true, delivered: true, id: item.id, kind: item.kind });
      if (result.ok) sessionDelivered++;
      return result;
    }

    return {
      enqueueBatch: enqueueBatch,
      markSeeded: markSeeded,
      hasPack: hasPack,
      startSession: startSession,
      endSession: endSession,
      processDue: processDue,
      getSession: function () { return session ? clone(session) : null; }
    };
  }

  global.J88StoryEngine = { version: 1, create: create, validateItem: validateItem };
})(window);
