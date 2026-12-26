/* LowTech J88 — in-app lock screen, milestone 1.
   Add after the existing application script. Does not read or modify story storage. */
(function () {
  "use strict";
  var screen, overlay, timeNode, dateNode, storyNode, lockButton, clockTimer;
  var locked = true;
  var originalOpenApp = null;

  function byId(id) { return document.getElementById(id); }
  function currentStory() {
    var title = byId("activeStoryLabel");
    var island = byId("storyStatusIsland");
    var titleText = title && title.textContent.trim();
    var detailText = island && island.textContent.trim();
    return { title: titleText || "Sports Life OS", detail: detailText || "YOUR STORY • J88" };
  }
  function updateClock() {
    var now = new Date();
    if (timeNode) timeNode.textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    if (dateNode) dateNode.textContent = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
    var story = currentStory();
    if (storyNode) storyNode.textContent = story.title + "  •  " + story.detail;
  }
  function unlock() {
    if (!overlay || !locked) return;
    locked = false;
    overlay.classList.add("j88-lock-hide");
    if (lockButton) lockButton.textContent = "Lock";
    window.dispatchEvent(new Event("j88:session-start"));
  }
  function lock() {
    if (!overlay || locked) return;
    window.dispatchEvent(new Event("j88:session-end"));
    locked = true;
    updateClock();
    overlay.classList.remove("j88-lock-hide");
    if (lockButton) lockButton.textContent = "Unlock";
  }
  function build() {
    screen = document.querySelector(".phone-screen");
    if (!screen || byId("j88LockScreen")) return;
    overlay = document.createElement("section");
    overlay.id = "j88LockScreen";
    overlay.className = "j88-lockscreen";
    overlay.setAttribute("aria-label", "J88 lock screen");
    overlay.innerHTML =
      '<div class="j88-lock-top"><span class="j88-lock-brand">LOWTECH  /  J88</span><span class="j88-lock-status">5G  ·  94%</span></div>' +
      '<div class="j88-lock-center"><div class="j88-lock-time" id="j88LockTime">9:41</div>' +
      '<div class="j88-lock-date" id="j88LockDate"></div><div class="j88-lock-story" id="j88LockStory"></div></div>' +
      '<div><div class="j88-lock-notice"><div class="j88-lock-notice-label">Notifications</div>' +
      '<div class="j88-lock-notice-main">You’re all caught up</div>' +
      '<div class="j88-lock-notice-sub">New messages and story activity will appear here as those features become available.</div></div>' +
      '<div class="j88-lock-bottom"><button class="j88-lock-unlock" id="j88UnlockButton" type="button">↟ &nbsp; Unlock J88</button>' +
      '<div class="j88-lock-hint">Tap to enter Sports Life Hub</div></div></div>';
    screen.appendChild(overlay);
    timeNode = byId("j88LockTime");
    dateNode = byId("j88LockDate");
    storyNode = byId("j88LockStory");
    byId("j88UnlockButton").addEventListener("click", unlock);

    var actions = document.querySelector(".phone-header > div:last-child");
    if (actions && !byId("j88LockButton")) {
      lockButton = document.createElement("button");
      lockButton.id = "j88LockButton";
      lockButton.className = "btn btn-sm j88-lock-button";
      lockButton.type = "button";
      lockButton.textContent = "Lock";
      lockButton.addEventListener("click", function () { if (locked) unlock(); else lock(); });
      actions.appendChild(lockButton);
    }
    updateClock();
    clockTimer = window.setInterval(updateClock, 15000);
  }
  function start() {
    build();
    if (typeof window.openApp === "function" && !window.openApp.__j88LockWrapped) {
      originalOpenApp = window.openApp;
      var wrapped = function () {
        var result = originalOpenApp.apply(this, arguments);
        updateClock();
        return result;
      };
      wrapped.__j88LockWrapped = true;
      window.openApp = wrapped;
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
  window.addEventListener("beforeunload", function () { if (clockTimer) window.clearInterval(clockTimer); });
  window.J88LockScreen = { lock: lock, unlock: unlock, isLocked: function () { return locked; } };
})();
