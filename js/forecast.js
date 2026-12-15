/*
 * Rekayasa fitur + peramalan bulanan dengan Random Forest.
 * Fitur tiap bulan: bulan (1-12), nilai 1/2/3/12 bulan sebelumnya,
 * rata-rata 3 bulan terakhir, dan (opsional) penanda masa COVID-19.
 * Ramalan jangka panjang dibuat bulan demi bulan (recursive): hasil bulan ini
 * dipakai sebagai lag untuk bulan berikutnya.
 */
(function (root) {
  'use strict';

  var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var COVID = { from: '2020-03', to: '2022-12' };

  function parseYM(s) { var p = String(s).split('-'); return { y: +p[0], m: +p[1], ym: p[0] + '-' + ('0' + (+p[1])).slice(-2) }; }
  function nextYM(d) { var y = d.y, m = d.m + 1; if (m > 12) { m = 1; y++; } return { y: y, m: m, ym: y + '-' + ('0' + m).slice(-2) }; }
  function isCovid(ym) { return ym >= COVID.from && ym <= COVID.to; }
  function label(d) { return BULAN[d.m - 1] + ' ' + d.y; }

  function featureNames(opt) {
    var n = ['Bulan (musim)', '1 bulan lalu', '2 bulan lalu', '3 bulan lalu', '12 bulan lalu', 'Rata-rata 3 bulan'];
    if (opt.covid) n.push('Masa COVID-19');
    return n;
  }

  // Semua fitur dibagi "level" = rata-rata 12 bulan terakhir, dan yang diramal adalah
  // rasio terhadap level itu. Dengan begitu model belajar pola musiman (mis. Agustus
  // selalu di atas rata-rata) dan tetap bisa mengikuti tren naik/turun.
  function makeFeatures(vals, dates, i, opt) {
    var base = 0, k;
    for (k = 1; k <= 12; k++) base += vals[i - k];
    base /= 12;
    var f = [dates[i].m, vals[i - 1] / base, vals[i - 2] / base, vals[i - 3] / base, vals[i - 12] / base,
      (vals[i - 1] + vals[i - 2] + vals[i - 3]) / 3 / base];
    if (opt.covid) f.push(isCovid(dates[i].ym) ? 1 : 0);
    return { x: f, base: base };
  }

  function trainingSet(vals, dates, startIdx, endIdx, opt) {
    var X = [], y = [];
    for (var i = Math.max(12, startIdx); i < endIdx; i++) {
      var r = makeFeatures(vals, dates, i, opt);
      X.push(r.x); y.push(vals[i] / r.base);
    }
    return { X: X, y: y };
  }

  function quantile(sorted, q) { return sorted[Math.floor(q * (sorted.length - 1))]; }

  function recursive(model, vals0, dates0, from, h, opt) {
    var vals = vals0.slice(0, from), dates = dates0.slice(0, from), out = [];
    for (var k = 0; k < h; k++) {
      var i = from + k;
      dates[i] = dates0[i] || nextYM(dates[i - 1]);
      var ft = makeFeatures(vals, dates, i, opt);
      var all = model.predictAll(ft.x), mean = 0, j;
      for (j = 0; j < all.length; j++) { all[j] *= ft.base; mean += all[j]; }
      mean /= all.length;
      all.sort(function (a, b) { return a - b; });
      vals[i] = mean;
      out.push({ ym: dates[i].ym, label: label(dates[i]), y: mean, lo: quantile(all, 0.1), hi: quantile(all, 0.9) });
    }
    return out;
  }

  function metrics(actual, pred) {
    var n = actual.length, ape = 0, se = 0, ae = 0;
    for (var i = 0; i < n; i++) {
      var e = actual[i] - pred[i];
      ape += Math.abs(e) / actual[i]; se += e * e; ae += Math.abs(e);
    }
    return { mape: (ape / n) * 100, rmse: Math.sqrt(se / n), mae: ae / n };
  }

  /**
   * series: [{d:'2021-01', total:123}, ...] urut waktu
   * p: {horizon, nTrees, maxDepth, minLeaf, startYM, covid, seed, holdout}
   */
  function run(series, p) {
    var n = series.length;
    var dates = series.map(function (s) { return parseYM(s.d); });
    var vals = series.map(function (s) { return s.total; });
    var opt = { covid: !!p.covid };
    var hold = p.holdout || 12;

    var startIdx = 0;
    for (var i = 0; i < n; i++) { if (dates[i].ym >= p.startYM) { startIdx = i; break; } }
    var firstTrain = Math.max(12, startIdx);
    if (n - firstTrain < hold + 12) {
      throw new Error('Data terlalu pendek. Butuh minimal ' + (firstTrain + hold + 12) + ' bulan data (ada ' + n + '), atau pilih awal data latih yang lebih awal.');
    }

    var PATHS = 5; // 5 jalur ramalan independen (seed berbeda), hasilnya dirata-rata
    var perPath = Math.max(10, Math.round(p.nTrees / PATHS));
    var seed0 = p.seed === undefined ? 42 : p.seed;
    function forest(k) {
      return new root.RandomForest({ nTrees: perPath, maxDepth: p.maxDepth, minLeaf: p.minLeaf,
        maxFeatures: p.maxFeatures === undefined ? 0.8 : p.maxFeatures, seed: seed0 + k * 101 });
    }
    function ensemble(endIdx, h) {
      var ts = trainingSet(vals, dates, startIdx, endIdx, opt), paths = [], imp = [];
      for (var k = 0; k < PATHS; k++) {
        var m = forest(k).fit(ts.X, ts.y);
        paths.push(recursive(m, vals, dates, endIdx, h, opt));
        m.importance.forEach(function (v, j) { imp[j] = (imp[j] || 0) + v / PATHS; });
      }
      var avg = paths[0].map(function (r0, j) {
        var o = { ym: r0.ym, label: r0.label, y: 0, lo: 0, hi: 0 };
        paths.forEach(function (pa) { o.y += pa[j].y / PATHS; o.lo += pa[j].lo / PATHS; o.hi += pa[j].hi / PATHS; });
        return o;
      });
      return { rows: avg, importance: imp, nTrain: ts.y.length };
    }

    // 1) Uji mundur: latih sampai sebelum 12 bulan terakhir, lalu ramal 12 bulan itu tanpa melihat datanya
    var trainEnd = n - hold;
    var bt = ensemble(trainEnd, hold).rows;
    var actual = vals.slice(trainEnd), naive = [];
    for (i = trainEnd; i < n; i++) naive.push(vals[i - 12]);
    var btRows = bt.map(function (b, k) { return { ym: b.ym, label: b.label, actual: actual[k], pred: b.y, naive: naive[k] }; });

    // 2) Model akhir: latih dengan semua data, ramal ke depan
    var fin = ensemble(n, p.horizon);
    var fc = fin.rows;
    var m2 = { importance: fin.importance };
    var ts2 = { y: new Array(fin.nTrain) };

    var names = featureNames(opt);
    var imp = names.map(function (nm, k) { return { name: nm, value: m2.importance[k] }; })
      .sort(function (a, b) { return b.value - a.value; });

    return {
      backtest: btRows,
      metricsRF: metrics(actual, bt.map(function (b) { return b.y; })),
      metricsNaive: metrics(actual, naive),
      forecast: fc,
      importance: imp,
      nTrain: ts2.y.length,
      trainFrom: dates[Math.max(12, startIdx)].ym
    };
  }

  root.Forecast = { run: run, parseYM: parseYM, BULAN: BULAN, COVID: COVID, isCovid: isCovid, label: label };
})(typeof window !== 'undefined' ? window : globalThis);
