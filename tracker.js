// Deckhost tracker — injected into served decks
// Globals set by server: __DECKHOST_TOKEN, __DECKHOST_TRACK_URL
(function() {
  var BASE = window.__DECKHOST_TRACK_URL;
  if (!BASE) return;

  var sessionId = null;
  var currentEventId = null;
  var slideEnteredAt = null;
  var paused = false;
  var pausedAt = null;
  var totalPausedMs = 0;

  function post(path, data) {
    return fetch(BASE + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }).then(function(r) { return r.json(); });
  }

  function beacon(path, data) {
    navigator.sendBeacon(BASE + path, new Blob([JSON.stringify(data)], { type: "application/json" }));
  }

  function getSlideTitle(slide) {
    var h = slide.querySelector("h1") || slide.querySelector("h2");
    return h ? h.textContent.trim().substring(0, 100) : null;
  }

  function elapsed() {
    if (!slideEnteredAt) return 0;
    var now = paused ? pausedAt : Date.now();
    return now - slideEnteredAt - totalPausedMs;
  }

  function sendSlideEvent(slide) {
    var prev = null;
    if (currentEventId && slideEnteredAt) {
      prev = { prev_event_id: currentEventId, prev_duration_ms: elapsed() };
    }

    var data = Object.assign({
      session_id: sessionId,
      slide_index: typeof Reveal !== "undefined" ? Reveal.getIndices().h : 0,
      slide_title: getSlideTitle(slide),
    }, prev || {});

    slideEnteredAt = Date.now();
    totalPausedMs = 0;
    paused = false;

    post("/event", data).then(function(r) {
      if (r.event_id) currentEventId = r.event_id;
    }).catch(function() {});
  }

  // Start session
  post("/session", { referrer: document.referrer }).then(function(r) {
    if (!r.session_id) return;
    sessionId = r.session_id;

    // Record initial slide
    if (typeof Reveal !== "undefined") {
      var current = Reveal.getCurrentSlide();
      if (current) sendSlideEvent(current);

      Reveal.on("slidechanged", function(event) {
        sendSlideEvent(event.currentSlide);
      });
    }
  }).catch(function() {});

  // Pause timer when tab hidden
  document.addEventListener("visibilitychange", function() {
    if (document.hidden) {
      paused = true;
      pausedAt = Date.now();
    } else if (paused) {
      totalPausedMs += Date.now() - pausedAt;
      paused = false;
    }
  });

  // Send final duration on page close
  window.addEventListener("beforeunload", function() {
    if (currentEventId && slideEnteredAt && sessionId) {
      beacon("/event", {
        session_id: sessionId,
        slide_index: typeof Reveal !== "undefined" ? Reveal.getIndices().h : 0,
        slide_title: "",
        prev_event_id: currentEventId,
        prev_duration_ms: elapsed(),
      });
    }
  });
})();
