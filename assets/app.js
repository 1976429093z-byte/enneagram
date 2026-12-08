/* ==========================================================================
   九型人格 · 前端交互
   ========================================================================== */
(function () {
  "use strict";

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function toast(msg) {
    var el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("on");
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove("on"); }, 2200);
  }

  /* ---------- nav ---------- */
  var mt = $("#menuToggle"), nav = $("#nav");
  if (mt) mt.addEventListener("click", function () { nav.classList.toggle("open"); });

  /* ---------- faq ---------- */
  $$(".faq-q").forEach(function (b) {
    b.addEventListener("click", function () { b.parentNode.classList.toggle("open"); });
  });

  /* ---------- copy ---------- */
  $$("[data-copy]").forEach(function (b) {
    b.addEventListener("click", function () {
      var txt = b.getAttribute("data-copy") || location.href;
      var done = function () { toast("链接已复制"); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(done, function () { fallbackCopy(txt, done); });
      } else { fallbackCopy(txt, done); }
    });
  });
  function fallbackCopy(txt, cb) {
    var ta = document.createElement("textarea");
    ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); cb(); } catch (e) { toast("请手动复制地址栏链接"); }
    document.body.removeChild(ta);
  }

  /* ---------- compare page ---------- */
  var cmpForm = $("#cmpForm");
  if (cmpForm) {
    cmpForm.addEventListener("submit", function (e) {
      e.preventDefault();
      location.href = "/compare?a=" + $("#cmpA").value + "&b=" + $("#cmpB").value;
    });
  }

  /* ---------- result: stars / feedback ---------- */
  var stars = $$(".star");
  if (stars.length) {
    var rating = 0;
    stars.forEach(function (s) {
      s.addEventListener("click", function () {
        rating = parseInt(s.getAttribute("data-v"), 10);
        stars.forEach(function (x) {
          x.classList.toggle("on", parseInt(x.getAttribute("data-v"), 10) <= rating);
        });
      });
    });
    var accurate = null;
    $$(".yn button").forEach(function (b) {
      b.addEventListener("click", function () {
        accurate = b.getAttribute("data-v") === "1";
        $$(".yn button").forEach(function (x) { x.classList.remove("on"); });
        b.classList.add("on");
      });
    });
    var fbBtn = $("#fbSubmit");
    if (fbBtn) fbBtn.addEventListener("click", function () {
      if (!rating) { toast("先给个星级吧"); return; }
      fbBtn.disabled = true;
      try {
        var fb = JSON.parse(localStorage.getItem("ennea_fb") || "[]");
        fb.push({ token: window.__TOKEN__, rating: rating, accurate: accurate,
                  comment: ($("#fbComment") || {}).value || "", ts: Date.now() });
        localStorage.setItem("ennea_fb", JSON.stringify(fb));
      } catch (e) {}
      $("#fbForm").classList.add("hide");
      $("#fbThanks").classList.remove("hide");
    });
  }

  /* ---------- result: animate bars ---------- */
  setTimeout(function () {
    $$("[data-w]").forEach(function (el) { el.style.width = el.getAttribute("data-w") + "%"; });
  }, 120);

  /* ======================================================================
     测试页逻辑
     ====================================================================== */
  if (!$("#stage-quiz")) return;

  var LS_KEY = "ennea_progress_v1";
  var items = [];
  var answers = {};
  var idx = 0;
  var startedAt = 0;

  var stageIntro = $("#stage-intro"), stageQuiz = $("#stage-quiz"),
      stageLoad = $("#stage-loading"), stageErr = $("#stage-error");

  function show(el) {
    [stageIntro, stageQuiz, stageLoad, stageErr].forEach(function (x) {
      if (x) x.classList.add("hide");
    });
    if (el) el.classList.remove("hide");
  }

  function save() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({ a: answers, i: idx, t: startedAt }));
    } catch (e) {}
  }

  function load() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return false;
      var d = JSON.parse(raw);
      if (!d || !d.a) return false;
      if (Object.keys(d.a).length < 5) return false;
      answers = d.a; idx = d.i || 0; startedAt = d.t || 0;
      return true;
    } catch (e) { return false; }
  }

  function fetchItems(cb) {
    if (items.length) { cb(); return; }
    fetch("data/questions.json").then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.ok) { items = d.data.items; cb(); }
      else { show(stageErr); $("#errMsg").textContent = "题目加载失败，请刷新页面。"; }
    }).catch(function () {
      show(stageErr); $("#errMsg").textContent = "题目加载失败，请检查网络后刷新。";
    });
  }

  function renderDots() {
    var box = $("#dots");
    box.innerHTML = "";
    items.forEach(function (it, i) {
      var b = document.createElement("button");
      b.className = "dot-btn";
      b.textContent = (i + 1);
      b.addEventListener("click", function () { idx = i; render(); });
      box.appendChild(b);
    });
  }

  function render() {
    var it = items[idx];
    if (!it) return;
    $("#qNo").textContent = idx + 1;
    $("#pCur").textContent = idx + 1;
    $("#qText").textContent = it.text;

    var pct = Math.round(((idx + (answers[it.id] ? 1 : 0)) / items.length) * 100);
    $("#pPct").textContent = pct + "%";
    $("#pBar").style.width = pct + "%";

    var labels = ["非常不符合", "比较不符合", "一般", "比较符合", "非常符合"];
    var box = $("#opts");
    box.innerHTML = "";
    labels.forEach(function (lab, i) {
      var v = i + 1;
      var b = document.createElement("button");
      b.className = "opt" + (answers[it.id] === v ? " sel" : "");
      b.innerHTML = '<span class="rd"></span><span>' + lab + "</span>";
      b.addEventListener("click", function () {
        answers[it.id] = v;
        save();
        render();
        setTimeout(function () {
          if (idx < items.length - 1) { idx++; render(); }
          else { finish(); }
        }, 170);
      });
      box.appendChild(b);
    });

    $$(".dot-btn").forEach(function (d, i) {
      d.classList.toggle("cur", i === idx);
      d.classList.toggle("done", !!answers[items[i].id]);
    });

    $("#btnPrev").disabled = idx === 0;
    $("#btnNext").disabled = idx === items.length - 1;
    $("#qHint").textContent = answers[it.id] ? "已作答，可继续下一题" : "选择后自动进入下一题";
  }

  function finish() {
    var missing = items.filter(function (it) { return !answers[it.id]; });
    if (missing.length) {
      toast("还有 " + missing.length + " 题没答，已跳到第一道");
      idx = items.indexOf(missing[0]);
      render();
      return;
    }
    show(stageLoad);
    var msgs = ["交叉加权中…", "计算侧翼倾向…", "统计三中心分布…", "生成你的档案…"];
    var mi = 0;
    var timer = setInterval(function () {
      mi = (mi + 1) % msgs.length;
      $("#loadMsg").textContent = msgs[mi];
    }, 700);

    var duration = startedAt ? Math.round((Date.now() - startedAt) / 1000) : 0;
    var res = window.ENNEA.score(answers, items);
    var code = window.ENNEA.encode(res, duration);
    clearInterval(timer);
    try { localStorage.removeItem(LS_KEY); } catch (e) {}
    location.href = "result.html#" + code;
  }

  $("#btnStart").addEventListener("click", function () {
    fetchItems(function () {
      startedAt = startedAt || Date.now();
      if (!renderDots._done) { renderDots(); renderDots._done = true; }
      if (idx >= items.length) idx = 0;
      show(stageQuiz);
      render();
      save();
    });
  });

  $("#btnPrev").addEventListener("click", function () {
    if (idx > 0) { idx--; render(); save(); }
  });
  $("#btnNext").addEventListener("click", function () {
    if (idx < items.length - 1) { idx++; render(); save(); }
    else { finish(); }
  });
  $("#btnRetry").addEventListener("click", function () { finish(); });

  document.addEventListener("keydown", function (e) {
    if (stageQuiz.classList.contains("hide")) return;
    if (e.key >= "1" && e.key <= "5") {
      var btns = $$("#opts .opt");
      var b = btns[parseInt(e.key, 10) - 1];
      if (b) b.click();
    } else if (e.key === "ArrowLeft") {
      $("#btnPrev").click();
    } else if (e.key === "ArrowRight") {
      $("#btnNext").click();
    }
  });

  // 自动恢复进度
  if (load()) {
    var btn = $("#btnStart");
    if (btn) {
      btn.textContent = "继续上次作答 →";
      btn.addEventListener("click", function () {}, { once: true });
    }
  }
})();
