/* LowTech J88 — Story Clock V1.0
 * Story-local timekeeping. This module does not generate story activity.
 */
(function (global) {
  "use strict";

  var VERSION = 1;

  function iso(value) {
    return new Date(value).toISOString();
  }

  function validDate(value) {
    return typeof value === "string" && Number.isFinite(Date.parse(value));
  }

  function ensure(story, options) {
    options = options || {};
    if (!story || typeof story !== "object") return null;

    var now = options.now instanceof Date ? options.now : new Date();
    var nowIso = now.toISOString();
    var forcePaused = options.paused === true;
    var clock = story.clock;

    if (!clock || typeof clock !== "object" || Array.isArray(clock)) {
      story.clock = {
        version: VERSION,
        currentTime: nowIso,
        lastRealTime: nowIso,
        initializedAt: nowIso,
        lastAdvancedAt: nowIso,
        totalElapsedMs: 0,
        isPaused: forcePaused || story.status === "paused"
      };
      return story.clock;
    }

    clock.version = VERSION;
    if (!validDate(clock.currentTime)) clock.currentTime = nowIso;
    if (!validDate(clock.lastRealTime)) clock.lastRealTime = nowIso;
    if (!validDate(clock.initializedAt)) clock.initializedAt = clock.currentTime;
    if (!validDate(clock.lastAdvancedAt)) clock.lastAdvancedAt = clock.currentTime;
    if (!Number.isFinite(clock.totalElapsedMs) || clock.totalElapsedMs < 0) clock.totalElapsedMs = 0;
    clock.isPaused = forcePaused || story.status === "paused";

    // An active story that was previously paused resumes from its saved story time,
    // not from the real-world time spent paused.
    if (!clock.isPaused && story.status === "active") {
      advance(story, now);
    } else {
      clock.lastRealTime = nowIso;
    }
    return clock;
  }

  function advance(story, nowValue) {
    if (!story || !story.clock) return null;
    var clock = story.clock;
    var now = nowValue instanceof Date ? nowValue : new Date(nowValue || Date.now());
    var nowMs = now.getTime();
    var lastMs = Date.parse(clock.lastRealTime);

    if (story.status !== "active" || clock.isPaused) {
      clock.lastRealTime = now.toISOString();
      return clock;
    }

    if (!Number.isFinite(lastMs)) lastMs = nowMs;
    var elapsed = Math.max(0, nowMs - lastMs);
    var storyMs = Date.parse(clock.currentTime);
    if (!Number.isFinite(storyMs)) storyMs = nowMs;

    clock.currentTime = new Date(storyMs + elapsed).toISOString();
    clock.lastRealTime = now.toISOString();
    if (elapsed > 0) {
      clock.lastAdvancedAt = now.toISOString();
      clock.totalElapsedMs += elapsed;
    }
    return clock;
  }

  function pause(story, nowValue) {
    if (!story) return null;
    if (!story.clock) ensure(story, { now: nowValue });
    var now = nowValue instanceof Date ? nowValue : new Date(nowValue || Date.now());
    if (story.status === "active" && !story.clock.isPaused) advance(story, now);
    story.clock.isPaused = true;
    story.clock.lastRealTime = now.toISOString();
    story.status = "paused";
    return story.clock;
  }

  function resume(story, nowValue) {
    if (!story) return null;
    var now = nowValue instanceof Date ? nowValue : new Date(nowValue || Date.now());
    if (!story.clock) ensure(story, { now: now, paused: true });
    story.clock.isPaused = false;
    story.clock.lastRealTime = now.toISOString();
    story.status = "active";
    return story.clock;
  }

  function format(story) {
    if (!story || !story.clock || !validDate(story.clock.currentTime)) return null;
    return new Date(story.clock.currentTime).toISOString();
  }

  global.J88StoryClock = {
    version: VERSION,
    ensure: ensure,
    advance: advance,
    pause: pause,
    resume: resume,
    format: format
  };
})(window);
