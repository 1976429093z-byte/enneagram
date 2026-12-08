/* ==========================================================================
   九型人格 · 评分与结果页渲染核心（纯前端，无后端依赖）
   结果数据全部编码在链接 hash 里，因此链接永久有效、可离线。
   ========================================================================== */
(function (global) {
  "use strict";

  var CORE = {};

  /* ---------------- 评分 ---------------- */
  // answers: {itemId: 1..5}   items: [{id, text, w:{type:weight}}]
  CORE.score = function (answers, items) {
    var raw = {}, wsum = {};
    for (var t = 1; t <= 9; t++) { raw[t] = 0; wsum[t] = 0; }
    items.forEach(function (it) {
      var a = answers[it.id];
      if (a === undefined || a === null) return;
      var centred = (a - 3) / 2;
      Object.keys(it.w).forEach(function (k) {
        var t = parseInt(k, 10);
        raw[t] += centred * it.w[k];
        wsum[t] += it.w[k];
      });
    });

    var score = {};
    for (var t = 1; t <= 9; t++) {
      var ratio = wsum[t] ? raw[t] / wsum[t] : 0;
      score[t] = Math.max(0, Math.min(100, 50 + 50 * ratio));
    }
    var vals = [], k;
    for (k in score) vals.push(score[k]);
    var hi = Math.max.apply(null, vals), lo = Math.min.apply(null, vals);
    var display = {};
    for (k in score) {
      display[k] = hi - lo < 1e-9 ? 50 : Math.round((12 + (score[k] - lo) * 86 / (hi - lo)) * 10) / 10;
    }

    var order = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(function (a, b) {
      return score[b] - score[a] || a - b;
    });
    var t1 = order[0], t2 = order[1], t3 = order[2];
    var margin = Math.round((display[t1] - display[t2]) * 10) / 10;
    var clarity = margin >= 20 ? "非常清晰" : margin >= 10 ? "清晰" : "两种类型接近";

    var left = t1 === 1 ? 9 : t1 - 1;
    var right = t1 === 9 ? 1 : t1 + 1;
    var wingOther = score[left] >= score[right] ? left : right;

    var guts = [8, 9, 1], hearts = [2, 3, 4], heads = [5, 6, 7];
    function avg(arr) {
      var s = 0;
      arr.forEach(function (x) { s += display[x]; });
      return Math.round(s / arr.length * 10) / 10;
    }
    var center_scores = { gut: avg(guts), heart: avg(hearts), head: avg(heads) };
    var center = "gut";
    if (center_scores.heart > center_scores[center]) center = "heart";
    if (center_scores.head > center_scores[center]) center = "head";

    var scores = {}, displays = {};
    for (var i = 1; i <= 9; i++) {
      scores[i] = Math.round(score[i] * 10) / 10;
      displays[i] = display[i];
    }

    return {
      type_id: t1, second: t2, third: t3,
      wing: t1 + "w" + wingOther,
      scores: scores, display: displays,
      margin: margin, clarity: clarity,
      center: center, center_scores: center_scores,
      order: order
    };
  };

  /* ---------------- 结果链接编解码 ---------------- */
  function b64urlEncode(str) {
    var utf8 = unescape(encodeURIComponent(str));
    return btoa(utf8).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function b64urlDecode(str) {
    var s = str.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    return decodeURIComponent(escape(atob(s)));
  }

  // 只带渲染必需的数据，链接尽量短
  CORE.encode = function (res, duration) {
    var d = [];
    for (var i = 1; i <= 9; i++) d.push(res.display[i]);
    var payload = { v: 1, t: res.type_id, w: res.wing, d: d, u: duration || 0, ts: Date.now() };
    return b64urlEncode(JSON.stringify(payload));
  };

  CORE.decode = function (code) {
    try {
      var p = JSON.parse(b64urlDecode(code));
      if (!p || !p.t || !p.d || p.d.length !== 9) return null;
      var res = {
        type_id: p.t,
        wing: p.w,
        display: {},
        scores: {},
        order: [],
        center_scores: {},
        margin: 0,
        clarity: "",
        center: "gut"
      };
      for (var i = 1; i <= 9; i++) { res.display[i] = p.d[i - 1]; res.scores[i] = p.d[i - 1]; }
      res.order = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(function (a, b) {
        return res.display[b] - res.display[a] || a - b;
      });
      res.second = res.order[1];
      res.third = res.order[2];
      res.margin = Math.round((res.display[res.order[0]] - res.display[res.order[1]]) * 10) / 10;
      res.clarity = res.margin >= 20 ? "非常清晰" : res.margin >= 10 ? "清晰" : "两种类型接近";
      var g = [8, 9, 1], h = [2, 3, 4], m = [5, 6, 7];
      function avg(a) { var s = 0; a.forEach(function (x) { s += res.display[x]; }); return Math.round(s / a.length * 10) / 10; }
      res.center_scores = { gut: avg(g), heart: avg(h), head: avg(m) };
      if (res.center_scores.heart > res.center_scores.gut) res.center = "heart";
      if (res.center_scores.head > res.center_scores[res.center]) res.center = "head";
      res.duration = p.u || 0;
      return res;
    } catch (e) { return null; }
  };

  /* ---------------- 结果页渲染 ---------------- */
  var CENTER_NAME = { gut: "腹中心 · 本能", heart: "心中心 · 情感", head: "脑中心 · 思维" };
  var CENTER_DESC = {
    gut: "以本能与愤怒为底色，关注控制、边界与正义。",
    heart: "以形象与羞耻为底色，关注被爱、价值与认同。",
    head: "以思维与恐惧为底色，关注安全、确定与理解世界。"
  };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // tpl: 结果页 body 模板文本；res: decode() 结果；content: {types, wings}
  CORE.render = function (tpl, res, content, opts) {
    opts = opts || {};
    var TYPES = content.types, WINGS = content.wings;
    var t1 = res.type_id;
    var t = TYPES[String(t1)];
    var wd = (t.wings && t.wings[res.wing]) || WINGS[res.wing] || { title: "", desc: "" };
    var top = [res.order[0], res.order[1], res.order[2]].map(function (id) {
      return { id: id, name: TYPES[String(id)].name, display: res.display[id], score: res.scores[id], color: TYPES[String(id)].color, tagline: TYPES[String(id)].tagline };
    });
    var stressId = t.stress_point, securityId = t.security_point;
    var stressT = TYPES[String(stressId)], securityT = TYPES[String(securityId)];
    var center = res.center, cs = res.center_scores;

    var rows = res.order.map(function (id) {
      var r = { id: id, name: TYPES[String(id)].name, display: res.display[id], color: TYPES[String(id)].color };
      return '<div class="bar-row"><div><div class="bl"><span>' + r.id + "号 " + esc(r.name) + "</span></div>" +
        '<div class="bar-track"><i data-w="' + r.display.toFixed(1) + '" style="--c:' + r.color + ';width:0"></i></div></div>' +
        '<div class="bv">' + r.display.toFixed(1) + "</div></div>";
    }).join("");

    var V = {
      TOKEN: opts.token || "local",
      COLOR: t.color,
      TID: t1,
      TID2: top[1].id,
      H1: t1 + "号 · " + t.name,
      TAGLINE: esc(t.tagline),
      SEO_TITLE: esc("我是 " + t1 + "号 " + t.name + "（" + res.wing + "）"),
      SEO_DESC: esc(t.tagline + " 我的九型人格测评结果：" + t1 + "号 " + t.name + "，侧翼 " + res.wing + "。"),
      BADGE_WING: esc("侧翼 " + res.wing + " · " + wd.title),
      BADGE_CENTER: esc(CENTER_NAME[center]),
      BADGE_CLARITY: esc("清晰度：" + res.clarity),
      BADGE_DURATION: esc("用时 " + (res.duration || 0) + " 秒"),
      SUMMARY: esc(t.summary),
      CORE_DESIRE: esc(t.core_desire),
      CORE_FEAR: esc(t.core_fear),
      FOCUS: esc(t.focus),
      DEADLY_SIN: esc(t.deadly_sin),
      WING_HEAD: esc("你的侧翼：" + res.wing),
      WING_TITLE: esc(wd.title),
      WING_DESC: esc(wd.desc),
      ST_HEALTHY: esc(t.healthy),
      ST_AVERAGE: esc(t.average),
      ST_STRESSED: esc(t.unhealthy),
      RELATIONSHIP: esc(t.relationships),
      WORKPLACE: esc(t.work_style),
      STRESS_HEAD: esc("压力下 → 走向 " + stressId + "号 " + stressT.name),
      STRESS_DESC: esc(t.stress_desc),
      SECURITY_HEAD: esc("放松成长 → 走向 " + securityId + "号 " + securityT.name),
      SECURITY_DESC: esc(t.security_desc),
      TOP1_ID: top[0].id, TOP1_NAME: esc(top[0].name),
      TOP1_DISPLAY: top[0].display.toFixed(1), TOP1_RAW: top[0].score.toFixed(1),
      TOP2_ID: top[1].id, TOP2_NAME: esc(top[1].name),
      TOP2_DISPLAY: top[1].display.toFixed(1), TOP2_TAGLINE: esc(top[1].tagline),
      TOP3_ID: top[2].id, TOP3_NAME: esc(top[2].name),
      TOP3_DISPLAY: top[2].display.toFixed(1), TOP3_TAGLINE: esc(top[2].tagline),
      MARGIN: res.margin.toFixed(1),
      CLARITY: res.clarity,
      CENTER_DESC: esc(CENTER_DESC[center]),
      CENTER_GUT_VAL: cs.gut.toFixed(1) + " · 1/8/9",
      CENTER_HEART_VAL: cs.heart.toFixed(1) + " · 2/3/4",
      CENTER_HEAD_VAL: cs.head.toFixed(1) + " · 5/6/7",
      REL_STRESS: esc("压力方向：" + stressId + "号 " + stressT.name),
      REL_GROWTH: esc("成长方向：" + securityId + "号 " + securityT.name),
      REL_COMPARE: esc("与 " + top[1].id + "号 对比"),
      REL_ARCHIVE: esc(t1 + "号完整档案 →"),
      SCORE_ROWS: rows,
      SCORES_JSON: JSON.stringify({
        token: opts.token || "local",
        type: t, type_id: t1, wing: res.wing, wing_data: wd,
        scores: res.scores, display_scores: res.display,
        ranked: top.concat(res.order.slice(3).map(function (id) {
          return { id: id, name: TYPES[String(id)].name, color: TYPES[String(id)].color, score: res.scores[id], display: res.display[id] };
        })),
        top3: top, margin: res.margin, clarity: res.clarity,
        center: center, center_name: CENTER_NAME[center], center_desc: CENTER_DESC[center],
        center_scores: cs, duration: res.duration || 0
      })
    };

    (t.core_motivation || []).slice(0, 4).forEach(function (s, i) { V["MOTIV" + (i + 1)] = esc(s); });
    (t.strengths || []).slice(0, 5).forEach(function (s, i) { V["STRENGTH" + (i + 1)] = esc(s); });
    (t.weaknesses || []).slice(0, 5).forEach(function (s, i) { V["WEAKNESS" + (i + 1)] = esc(s); });
    (t.careers || []).slice(0, 7).forEach(function (s, i) { V["CAREER" + (i + 1)] = esc(s); });
    (t.growth_tips || []).slice(0, 5).forEach(function (s, i) { V["GROW" + (i + 1)] = esc(s); });
    (t.mistypes || []).slice(0, 3).forEach(function (s, i) { V["MISTYPE" + (i + 1)] = esc(s); });

    var html = tpl.replace(/\{\{([A-Z0-9_]+)\}\}/g, function (m, key) {
      return V[key] !== undefined ? V[key] : "";
    });

    return { html: html, scores: JSON.parse(V.SCORES_JSON), title: "我是 " + t1 + "号 " + t.name + "（" + res.wing + "）· 九型人格倾向测评" };
  };

  global.ENNEA = CORE;
})(typeof window !== "undefined" ? window : this);
