/* LowTech J88 — authored starter packages. No content is generated at runtime. */
(function (global) {
  "use strict";
  var PACKS = {
    football: {
      id: "j88-starter-football-hs-v1",
      sport: "College Football",
      stage: "High School",
      items: [
        { id: "fb-hs-msg-shaun-01", kind: "message", offsetMinutes: 4, payload: { characterId: "shaun", text: "You locked in for the week? Been thinking about that next game." } },
        { id: "fb-hs-nexus-shaun-01", kind: "nexus", offsetMinutes: 11, payload: { author: "Shaun Gathers", handle: "@shaung12", text: "Friday lights can't get here fast enough. Big week ahead." } },
        { id: "fb-hs-snap-kiki-01", kind: "snapvibe", offsetMinutes: 19, payload: { author: "Kiki Shelton", handle: "@kiwitdacrown", tag: "CROWND • CAMPUS STYLE", caption: "Getting a few new looks together. Fall energy." } },
        { id: "fb-hs-shimmer-hannah-01", kind: "shimmer", offsetMinutes: 28, payload: { sender: "Hannah Jackson", handle: "@hannahbwildin619", streak: 12, caption: "Long day, finally home. Hope everybody's week is going smooth." } }
      ]
    },
    basketball: {
      id: "j88-starter-basketball-hs-v1",
      sport: "College Basketball",
      stage: "High School",
      items: [
        { id: "bb-hs-msg-shaun-01", kind: "message", offsetMinutes: 4, payload: { characterId: "shaun", text: "You getting shots up today? Season's going to sneak up on us." } },
        { id: "bb-hs-nexus-shaun-01", kind: "nexus", offsetMinutes: 11, payload: { author: "Shaun Gathers", handle: "@shaung12", text: "Gym time clears the head. Everybody putting in work." } },
        { id: "bb-hs-snap-daphne-01", kind: "snapvibe", offsetMinutes: 19, payload: { author: "Daphne Chriss", handle: "@daphtheemustang", tag: "STUDIO NOTES", caption: "Late-night session. Something new is coming together." } },
        { id: "bb-hs-shimmer-hannah-01", kind: "shimmer", offsetMinutes: 28, payload: { sender: "Hannah Jackson", handle: "@hannahbwildin619", streak: 12, caption: "A little quiet time after a busy day." } }
      ]
    }
  };
  function create(story, now) {
    if (!story || story.stage !== "High School") return null;
    var sport = String(story.sport || "").toLowerCase();
    var pack = sport.indexOf("football") !== -1 ? PACKS.football : sport.indexOf("basketball") !== -1 ? PACKS.basketball : null;
    if (!pack) return null;
    var start = Number.isFinite(now) ? now : Date.now();
    return {
      id: pack.id,
      items: pack.items.map(function (item) {
        var due = new Date(start + item.offsetMinutes * 60000);
        var expires = new Date(due.getTime() + 45 * 60000);
        return {
          id: item.id,
          packId: pack.id,
          kind: item.kind,
          dueAt: due.toISOString(),
          expiresAt: expires.toISOString(),
          payload: JSON.parse(JSON.stringify(item.payload))
        };
      })
    };
  }
  global.J88StoryEngineStarter = { create: create };
})(window);
