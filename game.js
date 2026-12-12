(function () {
  "use strict";

  var ROUND_MS = 30000;
  var MOVE_MS = 1000;
  var ARM_MS = 400;

  var play = document.getElementById("play");
  var target = document.getElementById("target");
  var scoreEl = document.getElementById("score");
  var timeEl = document.getElementById("time");
  var timeBlock = document.getElementById("time-block");
  var overlay = document.getElementById("overlay");
  var finalScoreEl = document.getElementById("final-score");
  var restart = document.getElementById("restart");

  var playing = false;
  var score = 0;
  var endAt = 0;
  var armAt = 0;
  var moveTimer = 0;
  var raf = 0;
  var currentX = null;
  var currentY = null;
  var lastHitStamp = -1;

  function bounds() {
    var size = target.getBoundingClientRect().width || target.offsetWidth || 88;
    var margin = 10;
    return {
      margin: margin,
      maxX: Math.max(margin, play.clientWidth - size - margin),
      maxY: Math.max(margin, play.clientHeight - size - margin)
    };
  }

  function applyPosition(animate) {
    if (!animate) {
      target.style.transition = "none";
    }
    target.style.transform = "translate(" + currentX + "px, " + currentY + "px)";
    if (!animate) {
      void target.offsetWidth;
      target.style.transition = "";
    }
  }

  function moveTarget(animate) {
    var box = bounds();
    var span = Math.hypot(box.maxX - box.margin, box.maxY - box.margin);
    var minDist = Math.min(120, span * 0.45);
    var x = box.margin;
    var y = box.margin;
    var i;
    for (i = 0; i < 12; i += 1) {
      x = Math.round(box.margin + Math.random() * (box.maxX - box.margin));
      y = Math.round(box.margin + Math.random() * (box.maxY - box.margin));
      if (currentX === null || Math.hypot(x - currentX, y - currentY) >= minDist) {
        break;
      }
    }
    currentX = x;
    currentY = y;
    applyPosition(animate);
  }

  function clampTarget() {
    if (currentX === null) {
      return;
    }
    var box = bounds();
    var x = Math.min(Math.max(box.margin, currentX), box.maxX);
    var y = Math.min(Math.max(box.margin, currentY), box.maxY);
    if (x === currentX && y === currentY) {
      return;
    }
    currentX = x;
    currentY = y;
    applyPosition(false);
  }

  function scheduleMove() {
    window.clearTimeout(moveTimer);
    moveTimer = window.setTimeout(function () {
      if (!playing) {
        return;
      }
      moveTarget(true);
      scheduleMove();
    }, MOVE_MS);
  }

  function renderScore() {
    scoreEl.textContent = String(score);
  }

  function showTarget(show) {
    target.disabled = !show;
    target.style.visibility = show ? "visible" : "hidden";
  }

  function clearGains() {
    var gains = play.querySelectorAll(".gain");
    var i;
    for (i = 0; i < gains.length; i += 1) {
      gains[i].parentNode.removeChild(gains[i]);
    }
  }

  function renderTime(ms) {
    var seconds = Math.ceil(ms / 1000);
    var text = String(seconds);
    if (timeEl.textContent !== text) {
      timeEl.textContent = text;
    }
    timeBlock.classList.toggle("urgent", seconds <= 5);
  }

  function eventPoint(event) {
    if (typeof event.clientX === "number") {
      return { x: event.clientX, y: event.clientY };
    }
    var touch = event.changedTouches && event.changedTouches[0];
    if (!touch && event.touches) {
      touch = event.touches[0];
    }
    if (!touch) {
      return null;
    }
    return { x: touch.clientX, y: touch.clientY };
  }

  function showGain(event) {
    var point = eventPoint(event);
    if (!point) {
      return;
    }
    var plus = document.createElement("span");
    var rect = play.getBoundingClientRect();
    plus.className = "gain";
    plus.textContent = "+1";
    plus.style.left = (point.x - rect.left) + "px";
    plus.style.top = (point.y - rect.top) + "px";
    play.appendChild(plus);
    window.setTimeout(function () {
      if (plus.parentNode) {
        plus.parentNode.removeChild(plus);
      }
    }, 700);
  }

  function registerHit(event) {
    if (event.cancelable) {
      event.preventDefault();
    }
    if (!playing || Date.now() < armAt) {
      return;
    }
    if (lastHitStamp >= 0 && event.timeStamp - lastHitStamp < 45) {
      return;
    }
    lastHitStamp = event.timeStamp;
    score += 1;
    renderScore();
    target.classList.add("is-hit");
    window.setTimeout(function () {
      target.classList.remove("is-hit");
    }, 120);
    showGain(event);
    moveTarget(true);
    scheduleMove();
  }

  function frame() {
    if (!playing) {
      return;
    }
    var left = Math.max(0, endAt - Date.now());
    renderTime(left);
    if (left <= 0) {
      endGame();
      return;
    }
    raf = window.requestAnimationFrame(frame);
  }

  function endGame() {
    if (!playing) {
      return;
    }
    playing = false;
    window.clearTimeout(moveTimer);
    window.cancelAnimationFrame(raf);
    renderTime(0);
    finalScoreEl.textContent = String(score);
    clearGains();
    showTarget(false);
    overlay.hidden = false;
    restart.focus({ preventScroll: true });
  }

  function startGame(lockInput) {
    window.clearTimeout(moveTimer);
    window.cancelAnimationFrame(raf);
    score = 0;
    playing = true;
    armAt = lockInput ? Date.now() + ARM_MS : 0;
    endAt = Date.now() + ROUND_MS;
    renderScore();
    renderTime(ROUND_MS);
    overlay.hidden = true;
    target.classList.remove("is-hit");
    showTarget(false);
    moveTarget(false);
    showTarget(true);
    scheduleMove();
    raf = window.requestAnimationFrame(frame);
  }

  function onRestart(event) {
    if (event.cancelable) {
      event.preventDefault();
    }
    if (playing) {
      return;
    }
    startGame(true);
  }

  target.addEventListener("pointerdown", registerHit);
  target.addEventListener("touchstart", registerHit, { passive: false });
  restart.addEventListener("pointerdown", function (event) {
    if (event.cancelable) {
      event.preventDefault();
    }
  });
  restart.addEventListener("pointerup", onRestart);
  restart.addEventListener("click", function (event) {
    if (event.detail === 0) {
      onRestart(event);
    }
  });

  document.addEventListener("contextmenu", function (event) {
    event.preventDefault();
  });
  document.addEventListener("selectstart", function (event) {
    event.preventDefault();
  });
  document.addEventListener("gesturestart", function (event) {
    event.preventDefault();
  });
  document.addEventListener("gesturechange", function (event) {
    event.preventDefault();
  });
  document.addEventListener("dblclick", function (event) {
    event.preventDefault();
  });
  document.addEventListener("touchmove", function (event) {
    if (event.cancelable) {
      event.preventDefault();
    }
  }, { passive: false });

  window.addEventListener("resize", clampTarget);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", clampTarget);
  }

  function boot() {
    if (play.clientWidth === 0 || play.clientHeight === 0) {
      window.requestAnimationFrame(boot);
      return;
    }
    startGame();
  }

  boot();
}());
