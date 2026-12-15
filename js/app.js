(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var has = function (id) { return !!$(id); };
  var F = window.Forecast, BULAN = F.BULAN;
  var DEFAULTS = { horizon: 12, nTrees: 200, maxDepth: 8, minLeaf: 2, start: '2021-01', covid: false };

  var state = { series: null, custom: false, fileName: '', result: null };
  var nf = new Intl.NumberFormat('id-ID');
  function int(n) { return nf.format(Math.round(n)); }
  function jt(n) { return (n / 1e6).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' jt'; }
  function pct(n) { return n.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%'; }
  function lbl(ym) { var d = F.parseYM(ym); return BULAN[d.m - 1] + ' ' + d.y; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function useBundled() {
    state.series = WISMAN_DATA.map(function (r) { return { d: r.d, total: r.total, udara: r.udara, laut: r.laut, darat: r.darat }; });
    state.custom = false; state.fileName = '';
  }

  /* ---------- Pengaturan ---------- */
  function setRangeFill(el) {
    var p = (el.value - el.min) / (el.max - el.min) * 100;
    el.style.setProperty('--p', p + '%');
  }
  function syncOutputs() {
    ['horizon', 'trees', 'depth', 'leaf'].forEach(function (id) {
      $(id + 'Val').textContent = $(id).value; setRangeFill($(id));
    });
  }
  function fillStartOptions() {
    var sel = $('start'), opts;
    if (state.custom) {
      opts = [['0000-00', 'Semua data yang diunggah']];
      $('startHint').textContent = 'Dua belas bulan pertama dipakai sebagai nilai “bulan lalu”, jadi pelatihan mulai dari bulan ke-13.';
    } else {
      opts = [['2021-01', 'Jan 2021 (60 bulan latih)'], ['2022-01', 'Jan 2022 (48 bulan latih)'], ['2023-01', 'Jan 2023 (36 bulan latih)']];
      $('startHint').textContent = 'Data 2020 tetap dipakai sebagai nilai “bulan lalu” untuk awal 2021.';
    }
    sel.innerHTML = opts.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('');
    sel.value = opts[0][0];
  }
  function readParams() {
    if (!has('controls')) return { horizon: DEFAULTS.horizon, nTrees: DEFAULTS.nTrees, maxDepth: DEFAULTS.maxDepth, minLeaf: DEFAULTS.minLeaf, startYM: DEFAULTS.start, covid: false, seed: 42 };
    return {
      horizon: +$('horizon').value, nTrees: +$('trees').value, maxDepth: +$('depth').value, minLeaf: +$('leaf').value,
      startYM: $('start').value, covid: $('covid').checked && !state.custom, seed: 42
    };
  }
  function resetControls() {
    $('horizon').value = DEFAULTS.horizon; $('trees').value = DEFAULTS.nTrees; $('depth').value = DEFAULTS.maxDepth;
    $('leaf').value = DEFAULTS.minLeaf; $('covid').checked = DEFAULTS.covid; $('covid').disabled = false;
    fillStartOptions(); syncOutputs();
  }

  /* ---------- Bagian data ---------- */
  function renderData() {
    var s = state.series, n = s.length, tot = function (a) { return a.reduce(function (x, r) { return x + r.total; }, 0); };
    var last12 = s.slice(-12), prev12 = s.slice(-24, -12);
    var hi = s.reduce(function (a, b) { return b.total > a.total ? b : a; }), lo = s.reduce(function (a, b) { return b.total < a.total ? b : a; });
    var facts = [['Bulan dalam data', int(n), lbl(s[0].d) + ' sampai ' + lbl(s[n - 1].d)],
      ['12 bulan terakhir', jt(tot(last12)), prev12.length === 12 ? (tot(last12) >= tot(prev12) ? 'naik ' : 'turun ') + pct(Math.abs(tot(last12) / tot(prev12) - 1) * 100) + ' dari 12 bulan sebelumnya' : 'total kedatangan'],
      ['Bulan tertinggi', lbl(hi.d), jt(hi.total)], ['Bulan terendah', lbl(lo.d), jt(lo.total)]];
    if (has('facts')) {
    $('facts').innerHTML = facts.map(function (f) { return '<div class="fact"><dt>' + f[0] + '</dt><dd><strong>' + esc(f[1]) + '</strong><span>' + esc(f[2]) + '</span></dd></div>'; }).join('');

    var from = state.custom ? Math.max(0, n - 36) : s.findIndex(function (r) { return r.d >= '2023-01'; });
    var rec = s.slice(from), sums = new Array(12).fill(0), cnt = new Array(12).fill(0);
    rec.forEach(function (r) { var m = F.parseYM(r.d).m - 1; sums[m] += r.total; cnt[m]++; });
    var avg = sums.map(function (v, i) { return cnt[i] ? v / cnt[i] : 0; });
    Charts.seasonBars($('season'), avg);
    $('seasonNote').textContent = 'Rata-rata kedatangan per bulan kalender, ' + lbl(rec[0].d) + ' sampai ' + lbl(rec[rec.length - 1].d) + (state.custom ? '.' : ' (setelah pemulihan pandemi).');

    var thead = state.custom ? '<tr><th>Bulan</th><th class="num">Jumlah</th></tr>' : '<tr><th>Bulan</th><th class="num">Udara</th><th class="num">Laut</th><th class="num">Darat</th><th class="num">Total</th></tr>';
    $('dataTable').querySelector('thead').innerHTML = thead;
    $('dataTable').querySelector('tbody').innerHTML = s.slice().reverse().map(function (r) {
      return state.custom ? '<tr><td>' + lbl(r.d) + '</td><td class="num">' + int(r.total) + '</td></tr>'
        : '<tr><td>' + lbl(r.d) + '</td><td class="num">' + int(r.udara) + '</td><td class="num">' + int(r.laut) + '</td><td class="num">' + int(r.darat) + '</td><td class="num"><b>' + int(r.total) + '</b></td></tr>';
    }).join('');
    $('dataLead').textContent = state.custom
      ? 'Data yang kamu unggah (' + state.fileName + '): ' + n + ' bulan.'
      : 'Jumlah kunjungan wisatawan mancanegara per bulan ke Indonesia, dijumlahkan dari semua pintu masuk (bandara, pelabuhan, dan perbatasan darat). Sumber: Badan Pusat Statistik.';
    }
    if (has('datasetInfo')) $('datasetInfo').textContent = (state.custom ? 'Data unggahan: ' + state.fileName : 'Total kedatangan wisman, data BPS') + ', ' + lbl(s[0].d) + ' sampai ' + lbl(s[n - 1].d) + '.';
  }

  /* ---------- Hasil ---------- */
  function quality(m) { return m < 10 ? 'sangat akurat' : m < 20 ? 'akurat' : m < 50 ? 'cukup' : 'kurang akurat'; }

  function setStatus(msg, bad) {
    var el = $('status'); if (!el) return; el.hidden = !msg; el.textContent = msg || ''; el.className = 'status' + (bad ? ' status--bad' : '');
  }

  function renderChartsFromState() {
    var r = state.result; if (!r) return;
    var actual = state.series.map(function (x) { return { ym: x.d, y: x.total }; });
    if (has('constellation')) Charts.constellation($('constellation'), { actual: actual, forecast: r.forecast });
    if (has('chart')) Charts.mainChart($('chart'), { actual: actual, backtest: r.backtest, forecast: r.forecast, covid: !state.custom });
  }

  function render(r) {
    state.result = r;
    renderChartsFromState();
    if (has('metrics')) {
    $('mMape').textContent = pct(r.metricsRF.mape);
    $('mMapeNote').textContent = 'Tebakan ' + quality(r.metricsRF.mape) + ' pada uji ' + r.backtest.length + ' bulan terakhir';
    $('mNaive').textContent = pct(r.metricsNaive.mape);
    var better = r.metricsRF.mape < r.metricsNaive.mape;
    $('mNaiveNote').textContent = better ? 'Random Forest lebih baik ' + pct(r.metricsNaive.mape - r.metricsRF.mape).replace('%', ' poin') : 'Random Forest belum mengalahkan tebakan sederhana ini';
    $('mMae').textContent = int(r.metricsRF.mae);
    $('mRmse').textContent = int(r.metricsRF.rmse);

    $('fcTable').querySelector('tbody').innerHTML = r.forecast.map(function (f) {
      return '<tr><td>' + f.label + '</td><td class="num"><b>' + int(f.y) + '</b></td><td class="num muted">' + int(f.lo) + ' – ' + int(f.hi) + '</td></tr>';
    }).join('');

    $('btTable').querySelector('tbody').innerHTML = r.backtest.map(function (b) {
      var d = (b.pred - b.actual) / b.actual * 100;
      return '<tr><td>' + b.label + '</td><td class="num">' + int(b.actual) + '</td><td class="num">' + int(b.pred) + '</td><td class="num">' + (d > 0 ? '+' : '') + d.toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%</td><td class="num muted">' + int(b.naive) + '</td></tr>';
    }).join('');

    var maxImp = r.importance[0].value || 1;
    $('importance').innerHTML = r.importance.map(function (i) {
      return '<li><span>' + esc(i.name) + '</span><div class="bar"><i style="width:' + Math.max(2, i.value / maxImp * 100) + '%"></i></div><b>' + (i.value * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%</b></li>';
    }).join('');

    }
    var next = r.forecast[0];
    if (has('heroChip')) {
    $('heroChip').hidden = false; $('heroNext').textContent = jt(next.y); $('heroNextLabel').textContent = next.label;
    }
  }

  function compute() {
    try {
      var r = F.run(state.series, readParams());
      setStatus('');
      render(r);
    } catch (e) {
      setStatus(e.message, true);
    }
  }
  var timer = null;
  function schedule() { clearTimeout(timer); timer = setTimeout(compute, 140); }

  /* ---------- Unduh & unggah ---------- */
  function download(name, text) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function downloadForecast() {
    if (!state.result) return;
    var rows = ['Bulan,Ramalan,Sebaran_bawah_P10,Sebaran_atas_P90'];
    state.result.forecast.forEach(function (f) { rows.push([f.ym, Math.round(f.y), Math.round(f.lo), Math.round(f.hi)].join(',')); });
    download('hasil-ramalan-wisman.csv', rows.join('\n'));
  }

  function parseCsv(text) {
    var lines = text.replace(/^﻿/, '').split(/\r?\n/).filter(function (l) { return l.trim(); });
    if (lines.length < 2) throw new Error('File kosong atau hanya berisi satu baris.');
    var sep = lines[0].indexOf(';') > -1 && lines[0].indexOf(',') === -1 ? ';' : ',';
    var head = lines[0].split(sep).map(function (h) { return h.trim().toLowerCase(); });
    var col = head.findIndex(function (h, i) { return i > 0 && /total|nilai|jumlah|value/.test(h); });
    if (col < 1) col = 1;
    var out = [];
    lines.slice(1).forEach(function (l, i) {
      var c = l.split(sep), raw = (c[0] || '').trim(), m = raw.match(/^(\d{4})[-\/](\d{1,2})/) || raw.match(/^(\d{1,2})[-\/](\d{4})$/), ym;
      if (!m) throw new Error('Baris ' + (i + 2) + ': tanggal “' + raw + '” tidak dikenali. Pakai format 2024-01.');
      ym = m[1].length === 4 ? m[1] + '-' + ('0' + m[2]).slice(-2) : m[2] + '-' + ('0' + m[1]).slice(-2);
      var v = parseFloat(String(c[col] || '').replace(/\s/g, '').replace(/,/g, ''));
      if (!isFinite(v) || v <= 0) throw new Error('Baris ' + (i + 2) + ': nilai harus berupa angka lebih dari 0.');
      out.push({ d: ym, total: v });
    });
    out.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    for (var k = 1; k < out.length; k++) {
      var a = F.parseYM(out[k - 1].d), b = F.parseYM(out[k].d);
      if ((b.y * 12 + b.m) - (a.y * 12 + a.m) !== 1) throw new Error('Ada bulan yang terlewat atau ganda di sekitar ' + lbl(out[k].d) + '. Data harus berurutan tiap bulan.');
    }
    if (out.length < 36) throw new Error('Data hanya ' + out.length + ' bulan. Butuh minimal 36 bulan.');
    return out;
  }

  function onFile(e) {
    var f = e.target.files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      try {
        var rows = parseCsv(String(rd.result));
        state.series = rows; state.custom = true; state.fileName = f.name;
        $('covid').checked = false; $('covid').disabled = true;
        fillStartOptions(); renderData(); compute();
      } catch (err) { setStatus(err.message, true); }
    };
    rd.readAsText(f); e.target.value = '';
  }

  /* ---------- Mulai ---------- */
  function init() {
    var studio = has('controls'), hero = has('constellation'), dataPg = has('facts');
    useBundled();
    if (studio) resetControls();
    if (studio || dataPg) renderData();
    if (studio || hero) compute();
    if (studio) {
      ['horizon', 'trees', 'depth', 'leaf', 'start', 'covid'].forEach(function (id) {
        $(id).addEventListener('input', function () { syncOutputs(); schedule(); });
        $(id).addEventListener('change', schedule);
      });
      $('btnReset').addEventListener('click', function () { useBundled(); resetControls(); renderData(); compute(); });
      $('btnDownload').addEventListener('click', downloadForecast);
      $('fileInput').addEventListener('change', onFile);
      $('uploadLabel').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('fileInput').click(); } });
    }
    if (studio || hero) {
      var rt = null, w = window.innerWidth;
      window.addEventListener('resize', function () {
        if (window.innerWidth === w) return; w = window.innerWidth;
        clearTimeout(rt); rt = setTimeout(renderChartsFromState, 150);
      });
    }
  }
  init();
})();
