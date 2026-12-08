/* 九维雷达图 —— 纯 canvas，无依赖 */
(function () {
  "use strict";
  var cv = document.getElementById("radar");
  if (!cv || !window.__SCORES__) return;
  var data = window.__SCORES__.ranked || [];
  var dpr = window.devicePixelRatio || 1;
  var W = 280, H = 280;
  cv.width = W * dpr; cv.height = H * dpr;
  cv.style.width = W + "px"; cv.style.height = H + "px";
  var ctx = cv.getContext("2d");
  ctx.scale(dpr, dpr);

  var cx = W / 2, cy = H / 2, R = W / 2 - 46;
  var n = data.length;
  var start = -Math.PI / 2;

  function pt(i, r) {
    var a = start + (i * 2 * Math.PI) / n;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  }

  // 网格
  for (var ring = 1; ring <= 4; ring++) {
    ctx.beginPath();
    for (var i = 0; i < n; i++) {
      var p = pt(i, (R * ring) / 4);
      i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
    }
    ctx.closePath();
    ctx.strokeStyle = ring === 4 ? "rgba(75,94,228,.22)" : "rgba(75,94,228,.10)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // 轴线
  for (var j = 0; j < n; j++) {
    var q = pt(j, R);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(q[0], q[1]);
    ctx.strokeStyle = "rgba(75,94,228,.10)";
    ctx.stroke();
  }

  // 数据多边形
  var maxV = 100;
  ctx.beginPath();
  data.forEach(function (d, i) {
    var r = (Math.min(d.display, maxV) / maxV) * R;
    var p = pt(i, r);
    i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
  });
  ctx.closePath();
  var g = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  g.addColorStop(0, "rgba(75,94,228,.30)");
  g.addColorStop(1, "rgba(122,92,240,.22)");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(75,94,228,.85)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // 顶点
  data.forEach(function (d, i) {
    var r = (Math.min(d.display, maxV) / maxV) * R;
    var p = pt(i, r);
    ctx.beginPath();
    ctx.arc(p[0], p[1], i === 0 ? 4.5 : 3, 0, Math.PI * 2);
    ctx.fillStyle = i === 0 ? d.color : "rgba(75,94,228,.9)";
    ctx.fill();
    if (i === 0) {
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
    }
  });

  // 标签
  ctx.font = "600 11px -apple-system,PingFang SC,sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  data.forEach(function (d, i) {
    var p = pt(i, R + 19);
    ctx.fillStyle = i === 0 ? d.color : "#6b7385";
    ctx.fillText(d.id + "号", p[0], p[1] - 5);
    ctx.font = "400 10px -apple-system,PingFang SC,sans-serif";
    ctx.fillStyle = "#9aa1b2";
    ctx.fillText(d.name.slice(0, 4), p[0], p[1] + 7);
    ctx.font = "600 11px -apple-system,PingFang SC,sans-serif";
  });
})();
