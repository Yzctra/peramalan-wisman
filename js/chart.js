/* Grafik SVG buatan sendiri (tanpa library): rasi bintang, grafik peramalan, batang musiman. */
(function (root) {
  'use strict';
  var BULAN = root.Forecast.BULAN;

  function tIdx(ym) { var p = ym.split('-'); return +p[0] * 12 + (+p[1] - 1); }
  function lbl(ym) { var p = ym.split('-'); return BULAN[+p[1] - 1] + ' ' + p[0]; }
  function int(n) { return Math.round(n).toLocaleString('id-ID'); }
  function jt(n) { return (n / 1e6).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' jt'; }
  function pathOf(pts, X, Y) {
    return pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p.t).toFixed(1) + ',' + Y(p.y).toFixed(1); }).join(' ');
  }
  function niceStep(max) {
    var raw = max / 5, pow = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / pow;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * pow;
  }
  function yLabel(v) {
    if (v === 0) return '0';
    if (v >= 1e5) return (v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' jt';
    return (v / 1e3).toLocaleString('id-ID') + ' rb';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- Rasi bintang (hero) ---------- */
  function constellation(el, cfg) {
    var W = Math.max(300, el.clientWidth), H = W < 600 ? 270 : W < 1000 ? 340 : 400;
    var m = { l: 28, r: 28, t: 44, b: 36 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
    var act = cfg.actual.map(function (r) { return { t: tIdx(r.ym), y: r.y, ym: r.ym }; });
    var fc = cfg.forecast.map(function (r) { return { t: tIdx(r.ym), y: r.y, ym: r.ym }; });
    var t0 = act[0].t, t1 = (fc.length ? fc[fc.length - 1] : act[act.length - 1]).t;
    var ymax = Math.max.apply(null, act.concat(fc).map(function (p) { return p.y; })) * 1.08;
    function X(t) { return m.l + (t - t0) / (t1 - t0) * iw; }
    function Y(v) { return m.t + ih - (v / ymax) * ih; }
    function R(v) { return 1.7 + (v / ymax) * 2.6; }

    var lo = act.reduce(function (a, b) { return b.y < a.y ? b : a; }), hi = act.reduce(function (a, b) { return b.y > a.y ? b : a; });
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="Rasi bintang kedatangan wisatawan: tiap titik adalah satu bulan.">';
    s += '<defs><radialGradient id="glowI"><stop offset="0" stop-color="#cfe6ff" stop-opacity=".55"/><stop offset="1" stop-color="#cfe6ff" stop-opacity="0"/></radialGradient>' +
         '<radialGradient id="glowA"><stop offset="0" stop-color="#ffb86b" stop-opacity=".5"/><stop offset="1" stop-color="#ffb86b" stop-opacity="0"/></radialGradient></defs>';
    for (var t = t0; t <= t1; t++) {
      if (t % 12 === 0) {
        s += '<line x1="' + X(t) + '" x2="' + X(t) + '" y1="' + (m.t - 10) + '" y2="' + (H - m.b + 4) + '" stroke="rgba(160,175,255,.10)"/>';
        s += '<text x="' + (X(t) + 6) + '" y="' + (H - 12) + '" class="c-year">' + Math.floor(t / 12) + '</text>';
      }
    }
    s += '<path class="c-line draw" pathLength="1" d="' + pathOf(act, X, Y) + '"/>';
    if (fc.length) s += '<path class="c-line-f" d="' + pathOf([act[act.length - 1]].concat(fc), X, Y) + '"/>';
    act.forEach(function (p, i) {
      s += '<circle cx="' + X(p.t) + '" cy="' + Y(p.y) + '" r="' + (R(p.y) * 3.2) + '" fill="url(#glowI)" class="star" style="animation-delay:' + (i * 14) + 'ms"/>';
      s += '<circle cx="' + X(p.t) + '" cy="' + Y(p.y) + '" r="' + R(p.y) + '" fill="#eaf4ff" class="star" style="animation-delay:' + (i * 14) + 'ms"/>';
    });
    fc.forEach(function (p) {
      s += '<circle cx="' + X(p.t) + '" cy="' + Y(p.y) + '" r="' + (R(p.y) * 3.2) + '" fill="url(#glowA)"/>';
      s += '<circle cx="' + X(p.t) + '" cy="' + Y(p.y) + '" r="' + R(p.y) + '" fill="#0a1030" stroke="#ffb86b" stroke-width="1.4"/>';
    });
    function note(p, text, dy, anchor) {
      var x = X(p.t), y = Y(p.y);
      return '<circle cx="' + x + '" cy="' + y + '" r="9" fill="none" stroke="rgba(234,244,255,.55)" stroke-width="1"/>' +
        '<text x="' + x + '" y="' + (y + dy) + '" text-anchor="' + anchor + '" class="c-note">' + esc(text) + '</text>' +
        '<text x="' + x + '" y="' + (y + dy + 15) + '" text-anchor="' + anchor + '" class="c-note2">' + esc(lbl(p.ym) + ' · ' + jt(p.y)) + '</text>';
    }
    s += note(lo, 'Terendah', -26, lo.t - t0 > (t1 - t0) * 0.7 ? 'end' : 'start');
    s += note(hi, 'Tertinggi', -34, hi.t - t0 > (t1 - t0) * 0.7 ? 'end' : 'start');
    s += '</svg>';
    el.innerHTML = s;
  }

  /* ---------- Grafik peramalan (studio) ---------- */
  function mainChart(el, cfg) {
    var W = Math.max(300, el.clientWidth), H = W < 520 ? 290 : W < 900 ? 340 : 390;
    var m = { l: W < 520 ? 46 : 56, r: 14, t: 18, b: 30 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
    function mk(a, f) { return a.map(f); }
    var act = mk(cfg.actual, function (r) { return { t: tIdx(r.ym), y: r.y, ym: r.ym }; });
    var bt = mk(cfg.backtest, function (r) { return { t: tIdx(r.ym), y: r.pred, ym: r.ym }; });
    var fc = mk(cfg.forecast, function (r) { return { t: tIdx(r.ym), y: r.y, lo: r.lo, hi: r.hi, ym: r.ym }; });
    var aMap = {}, bMap = {}, fMap = {};
    act.forEach(function (p) { aMap[p.t] = p; }); bt.forEach(function (p) { bMap[p.t] = p; }); fc.forEach(function (p) { fMap[p.t] = p; });
    var t0 = act[0].t, t1 = Math.max(act[act.length - 1].t, fc.length ? fc[fc.length - 1].t : 0);
    var ymax = Math.max.apply(null, act.map(function (p) { return p.y; }).concat(bt.map(function (p) { return p.y; }), fc.map(function (p) { return p.hi; })));
    var step = niceStep(ymax * 1.05), top = Math.ceil(ymax * 1.05 / step) * step;
    function X(t) { return m.l + (t - t0) / (t1 - t0) * iw; }
    function Y(v) { return m.t + ih - (v / top) * ih; }

    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="Grafik data historis, uji mundur, dan ramalan kedatangan wisatawan per bulan.">';
    s += '<defs><linearGradient id="gA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe0ff" stop-opacity=".28"/><stop offset="1" stop-color="#bfe0ff" stop-opacity="0"/></linearGradient></defs>';
    for (var v = 0; v <= top + 1; v += step) {
      s += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="rgba(160,175,255,' + (v === 0 ? '.28' : '.11') + ')"/>';
      s += '<text x="' + (m.l - 8) + '" y="' + (Y(v) + 4) + '" text-anchor="end" class="c-axis">' + yLabel(v) + '</text>';
    }
    if (cfg.covid) {
      var c0 = Math.max(t0, tIdx('2020-03')), c1 = Math.min(t1, tIdx('2022-12') + 1);
      if (c1 > c0) {
        s += '<rect x="' + X(c0) + '" y="' + m.t + '" width="' + (X(c1) - X(c0)) + '" height="' + ih + '" fill="rgba(255,255,255,.035)"/>';
        s += '<text x="' + (X(c0) + 8) + '" y="' + (m.t + 14) + '" class="c-axis">Masa COVID-19</text>';
      }
    }
    for (var t = t0; t <= t1; t++) if (t % 12 === 0) {
      s += '<text x="' + X(t) + '" y="' + (H - 8) + '" text-anchor="middle" class="c-axis">' + Math.floor(t / 12) + '</text>';
      s += '<line x1="' + X(t) + '" x2="' + X(t) + '" y1="' + (m.t + ih) + '" y2="' + (m.t + ih + 4) + '" stroke="rgba(160,175,255,.3)"/>';
    }
    var last = act[act.length - 1];
    if (fc.length) {
      s += '<line x1="' + X(last.t) + '" x2="' + X(last.t) + '" y1="' + m.t + '" y2="' + (m.t + ih) + '" stroke="rgba(255,184,107,.35)" stroke-dasharray="2 4"/>';
      var upper = [last].concat(fc).map(function (p) { return X(p.t).toFixed(1) + ',' + Y(p.hi === undefined ? p.y : p.hi).toFixed(1); });
      var lower = [last].concat(fc).map(function (p) { return X(p.t).toFixed(1) + ',' + Y(p.lo === undefined ? p.y : p.lo).toFixed(1); }).reverse();
      s += '<polygon points="' + upper.concat(lower).join(' ') + '" fill="rgba(255,184,107,.16)"/>';
    }
    s += '<path d="' + pathOf(act, X, Y) + ' L' + X(last.t) + ',' + Y(0) + ' L' + X(act[0].t) + ',' + Y(0) + ' Z" fill="url(#gA)"/>';
    s += '<path d="' + pathOf(act, X, Y) + '" fill="none" stroke="#bfe0ff" stroke-width="2" stroke-linejoin="round"/>';
    if (bt.length) {
      var prev = aMap[bt[0].t - 1];
      s += '<path d="' + pathOf((prev ? [prev] : []).concat(bt), X, Y) + '" fill="none" stroke="#9b8cff" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round"/>';
    }
    if (fc.length) {
      s += '<path d="' + pathOf([last].concat(fc), X, Y) + '" fill="none" stroke="#ffb86b" stroke-width="2.2" stroke-dasharray="5 4" stroke-linejoin="round"/>';
      fc.forEach(function (p) { s += '<circle cx="' + X(p.t) + '" cy="' + Y(p.y) + '" r="3" fill="#0a1030" stroke="#ffb86b" stroke-width="1.6"/>'; });
    }
    s += '<line id="hvLine" y1="' + m.t + '" y2="' + (m.t + ih) + '" stroke="rgba(238,240,251,.45)" style="display:none"/>';
    s += '<circle id="hvA" r="4.5" fill="#bfe0ff" style="display:none"/><circle id="hvB" r="4" fill="#9b8cff" style="display:none"/><circle id="hvF" r="4.5" fill="#ffb86b" style="display:none"/>';
    s += '</svg><div class="tip" role="presentation" hidden></div>';
    el.innerHTML = s;

    var svg = el.querySelector('svg'), tip = el.querySelector('.tip');
    var hl = svg.querySelector('#hvLine'), ha = svg.querySelector('#hvA'), hb = svg.querySelector('#hvB'), hf = svg.querySelector('#hvF');
    function hide() { tip.hidden = true;[hl, ha, hb, hf].forEach(function (n) { n.style.display = 'none'; }); }
    function move(e) {
      var r = svg.getBoundingClientRect(), px = (e.clientX - r.left) * (W / r.width);
      var t = Math.round(t0 + (px - m.l) / iw * (t1 - t0));
      if (t < t0 || t > t1) return hide();
      var a = aMap[t], b = bMap[t], f = fMap[t];
      if (!a && !b && !f) return hide();
      var ym = (a || b || f).ym, rows = '';
      hl.setAttribute('x1', X(t)); hl.setAttribute('x2', X(t)); hl.style.display = '';
      [[ha, a], [hb, b], [hf, f]].forEach(function (z) {
        if (z[1]) { z[0].setAttribute('cx', X(t)); z[0].setAttribute('cy', Y(z[1].y)); z[0].style.display = ''; } else z[0].style.display = 'none';
      });
      if (a) rows += '<div><i style="background:#bfe0ff"></i>Data BPS<b>' + int(a.y) + '</b></div>';
      if (b) rows += '<div><i style="background:#9b8cff"></i>Uji mundur<b>' + int(b.y) + '</b></div>';
      if (f) rows += '<div><i style="background:#ffb86b"></i>Ramalan<b>' + int(f.y) + '</b></div><small>Sebaran pohon: ' + int(f.lo) + ' – ' + int(f.hi) + '</small>';
      tip.innerHTML = '<strong>' + lbl(ym) + '</strong>' + rows;
      tip.hidden = false;
      var left = X(t) * (r.width / W), tw = tip.offsetWidth;
      tip.style.left = Math.max(4, Math.min(r.width - tw - 4, left > r.width / 2 ? left - tw - 12 : left + 12)) + 'px';
      tip.style.top = '12px';
    }
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerdown', move);
    svg.addEventListener('pointerleave', hide);
  }

  /* ---------- Batang musiman ---------- */
  function seasonBars(el, vals) {
    var W = 640, H = 270, m = { l: 8, r: 8, t: 30, b: 28 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
    var max = Math.max.apply(null, vals), min = Math.min.apply(null, vals);
    var bw = iw / 12, s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Rata-rata kedatangan per bulan kalender">';
    vals.forEach(function (v, i) {
      var h = v / max * ih, x = m.l + i * bw + bw * 0.14, w = bw * 0.72, y = m.t + ih - h;
      var tone = v === max ? '#ffb86b' : v === min ? '#9b8cff' : '#6f86d6';
      s += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="5" fill="' + tone + '" opacity="' + (v === max || v === min ? 1 : 0.55) + '"/>';
      s += '<text x="' + (x + w / 2) + '" y="' + (H - 9) + '" text-anchor="middle" class="c-axis">' + BULAN[i] + '</text>';
      if (v === max || v === min) s += '<text x="' + (x + w / 2) + '" y="' + (y - 8) + '" text-anchor="middle" class="c-note2">' + jt(v) + '</text>';
    });
    s += '</svg>';
    el.innerHTML = s;
  }

  root.Charts = { constellation: constellation, mainChart: mainChart, seasonBars: seasonBars };
})(window);
