/*
 * Random Forest Regressor (ditulis sendiri, tanpa library).
 * - Bootstrap sampling untuk tiap pohon
 * - Pohon regresi CART: split terbaik = pengurangan SSE terbesar
 * - Subset fitur acak di tiap split (maxFeatures)
 * - Hasil akhir = rata-rata semua pohon
 */
(function (root) {
  'use strict';

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildTree(X, y, idx, depth, cfg, rng, imp) {
    var n = idx.length, sum = 0, sumsq = 0, i, k;
    for (k = 0; k < n; k++) { i = idx[k]; sum += y[i]; sumsq += y[i] * y[i]; }
    var mean = sum / n;
    var sse = sumsq - (sum * sum) / n;
    if (depth >= cfg.maxDepth || n < 2 * cfg.minLeaf || sse <= 1e-9) return { v: mean };

    var p = X[0].length;
    var feats = new Array(p);
    for (k = 0; k < p; k++) feats[k] = k;
    var mtry = Math.min(p, Math.max(1, Math.round(p * cfg.maxFeatures)));
    for (k = 0; k < mtry; k++) {
      var j = k + Math.floor(rng() * (p - k));
      var tmp = feats[k]; feats[k] = feats[j]; feats[j] = tmp;
    }

    var best = null, base = (sum * sum) / n;
    for (k = 0; k < mtry; k++) {
      var f = feats[k];
      var order = idx.slice().sort(function (a, b) { return X[a][f] - X[b][f]; });
      var ls = 0;
      for (var m = 0; m < n - 1; m++) {
        ls += y[order[m]];
        var lc = m + 1, rc = n - lc;
        var xv = X[order[m]][f], xn = X[order[m + 1]][f];
        if (xv === xn || lc < cfg.minLeaf || rc < cfg.minLeaf) continue;
        var rs = sum - ls;
        var gain = (ls * ls) / lc + (rs * rs) / rc - base;
        if (best === null || gain > best.gain) best = { f: f, t: (xv + xn) / 2, gain: gain };
      }
    }
    if (best === null || best.gain <= 1e-9) return { v: mean };

    imp[best.f] += best.gain;
    var L = [], R = [];
    for (k = 0; k < n; k++) { i = idx[k]; (X[i][best.f] <= best.t ? L : R).push(i); }
    return {
      f: best.f, t: best.t,
      l: buildTree(X, y, L, depth + 1, cfg, rng, imp),
      r: buildTree(X, y, R, depth + 1, cfg, rng, imp)
    };
  }

  function predictTree(node, x) {
    while (node.v === undefined) node = x[node.f] <= node.t ? node.l : node.r;
    return node.v;
  }

  function RandomForest(opts) {
    opts = opts || {};
    this.nTrees = opts.nTrees || 200;
    this.maxDepth = opts.maxDepth || 8;
    this.minLeaf = opts.minLeaf || 2;
    this.maxFeatures = opts.maxFeatures === undefined ? 1 : opts.maxFeatures;
    this.seed = opts.seed === undefined ? 42 : opts.seed;
    this.trees = [];
    this.importance = [];
  }

  RandomForest.prototype.fit = function (X, y) {
    var n = X.length, p = X[0].length, rng = mulberry32(this.seed);
    var cfg = { maxDepth: this.maxDepth, minLeaf: this.minLeaf, maxFeatures: this.maxFeatures };
    var imp = new Array(p).fill(0);
    this.trees = [];
    for (var t = 0; t < this.nTrees; t++) {
      var idx = new Array(n);
      for (var i = 0; i < n; i++) idx[i] = Math.floor(rng() * n);
      this.trees.push(buildTree(X, y, idx, 0, cfg, rng, imp));
    }
    var tot = imp.reduce(function (a, b) { return a + b; }, 0) || 1;
    this.importance = imp.map(function (v) { return v / tot; });
    return this;
  };

  RandomForest.prototype.predictAll = function (x) {
    var out = new Array(this.trees.length);
    for (var t = 0; t < this.trees.length; t++) out[t] = predictTree(this.trees[t], x);
    return out;
  };

  RandomForest.prototype.predict = function (x) {
    var a = this.predictAll(x), s = 0;
    for (var i = 0; i < a.length; i++) s += a[i];
    return s / a.length;
  };

  root.RandomForest = RandomForest;
})(typeof window !== 'undefined' ? window : globalThis);
