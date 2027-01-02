/**
 * pages-analysis.js - Halaman Analisa Sendiri (Chart Mapping Pro + Autocomplete + 6 Gaya termasuk BSJP/BPJS),
 * Halaman Rekomendasi Saham (6 Gaya + Broksum + Tingkatan Cap + Syariah),
 * Halaman Analisa Broksum (Tab 1: Pelacak Per Emiten, Tab 2: Pelacak Per-Broker, + Panel Input/Upload Broksum),
 * & Halaman Analisa Chart AI Vision.
 */
(function (w) {
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function fmtM(v) {
    if (w.ChartUI && w.ChartUI.fmtM) return w.ChartUI.fmtM(v);
    return Number(v || 0).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }

  function fmtRp(v) {
    if (w.ChartUI && w.ChartUI.fmtRp) return w.ChartUI.fmtRp(v);
    return 'Rp' + Math.round(Number(v || 0)).toLocaleString('id-ID');
  }

  var BULAN_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function toISODate(d) {
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + dd;
  }
  function parseISODate(s) {
    var p = String(s || '').split('-');
    if (p.length !== 3) return new Date();
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function fmtShortDateID(iso) {
    var d = parseISODate(iso);
    if (isNaN(d.getTime())) return iso || '-';
    return String(d.getDate()).padStart(2, '0') + ' ' + BULAN_ID[d.getMonth()] + ' ' + String(d.getFullYear()).slice(-2);
  }
  function shiftISODate(iso, deltaDays) {
    var d = parseISODate(iso);
    d.setDate(d.getDate() + deltaDays);
    return toISODate(d);
  }

  function hitungPresetTanggal(id) {
    var now = new Date();
    var end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var start = new Date(end.getTime());
    if (id === 'latest') {
      return { from: toISODate(end), to: toISODate(end) };
    }
    if (id === 'prev_day') {
      start.setDate(start.getDate() - 1);
      if (start.getDay() === 0) start.setDate(start.getDate() - 2);
      else if (start.getDay() === 6) start.setDate(start.getDate() - 1);
      return { from: toISODate(start), to: toISODate(start) };
    }
    if (id === '7d') {
      start.setDate(start.getDate() - 7);
      return { from: toISODate(start), to: toISODate(end) };
    }
    if (id === 'this_month') {
      start = new Date(end.getFullYear(), end.getMonth(), 1);
      return { from: toISODate(start), to: toISODate(end) };
    }
    if (id === 'prev_month') {
      start = new Date(end.getFullYear(), end.getMonth() - 1, 1);
      var lastPrev = new Date(end.getFullYear(), end.getMonth(), 0);
      return { from: toISODate(start), to: toISODate(lastPrev) };
    }
    if (id === '1m') {
      start.setMonth(start.getMonth() - 1);
      return { from: toISODate(start), to: toISODate(end) };
    }
    if (id === '3m') {
      start.setMonth(start.getMonth() - 3);
      return { from: toISODate(start), to: toISODate(end) };
    }
    if (id === '6m') {
      start.setMonth(start.getMonth() - 6);
      return { from: toISODate(start), to: toISODate(end) };
    }
    if (id === 'ytd') {
      start = new Date(end.getFullYear(), 0, 1);
      return { from: toISODate(start), to: toISODate(end) };
    }
    if (id === '1y') {
      start.setFullYear(start.getFullYear() - 1);
      return { from: toISODate(start), to: toISODate(end) };
    }
    return { from: toISODate(start), to: toISODate(end) };
  }

  var DRP_PRESETS = [
    { id: 'latest',     label: 'Terbaru (Hari Ini)' },
    { id: 'prev_day',   label: 'Hari Sebelumnya' },
    { id: '7d',         label: '7 Hari Terakhir' },
    { id: 'this_month', label: 'Bulan Ini' },
    { id: 'prev_month', label: 'Bulan Lalu' },
    { id: '1m',         label: '1 Bulan Terakhir' },
    { id: '3m',         label: '3 Bulan Terakhir' },
    { id: '6m',         label: '6 Bulan Terakhir' },
    { id: 'ytd',        label: 'Year to Date (YTD)' },
    { id: '1y',         label: '1 Tahun Terakhir' }
  ];

  function openDateRangePicker(opts) {
    var curFrom = opts.dateFrom || toISODate(new Date());
    var curTo = opts.dateTo || toISODate(new Date());
    var activePreset = opts.preset || 'custom';

    var old = document.getElementById('et-drp-modal');
    if (old) old.remove();

    var backdrop = document.createElement('div');
    backdrop.id = 'et-drp-modal';
    backdrop.className = 'drp-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Pilih Rentang Tanggal');

    function close() {
      document.removeEventListener('keydown', onKey);
      backdrop.remove();
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    backdrop.addEventListener('click', function (e) { if (e.target === backdrop) close(); });

    function renderSheet() {
      backdrop.innerHTML =
        '<div class="drp-sheet">' +
          '<div class="drp-handle" aria-hidden="true"></div>' +
          '<h2 class="drp-title">Pilih Rentang Tanggal</h2>' +
          '<div class="drp-list" role="radiogroup" aria-label="Preset Tanggal">' +
            DRP_PRESETS.map(function (pr) {
              var checked = activePreset === pr.id;
              return '<button type="button" class="drp-row" role="radio" aria-checked="' + checked + '" data-drp-p="' + pr.id + '">' +
                '<span>' + esc(pr.label) + '</span>' +
                '<span class="drp-radio">' + (checked ? '✓' : '') + '</span>' +
              '</button>';
            }).join('') +
          '</div>' +
          '<div class="drp-divider"></div>' +
          '<div class="drp-custom">' +
            '<div class="drp-col">' +
              '<span class="drp-col-lbl">Mulai (Start)</span>' +
              '<div class="drp-stepper">' +
                '<button type="button" class="drp-step-btn" id="drp-s-prev" aria-label="Mundur 1 hari">&lsaquo;</button>' +
                '<div class="drp-date-btn"><span>' + esc(fmtShortDateID(curFrom)) + '</span><input type="date" id="drp-s-in" class="drp-date-native" value="' + esc(curFrom) + '" aria-label="Tanggal mulai"></div>' +
                '<button type="button" class="drp-step-btn" id="drp-s-next" aria-label="Maju 1 hari">&rsaquo;</button>' +
              '</div>' +
            '</div>' +
            '<div class="drp-col">' +
              '<span class="drp-col-lbl">Sampai (End)</span>' +
              '<div class="drp-stepper">' +
                '<button type="button" class="drp-step-btn" id="drp-e-prev" aria-label="Mundur 1 hari">&lsaquo;</button>' +
                '<div class="drp-date-btn"><span>' + esc(fmtShortDateID(curTo)) + '</span><input type="date" id="drp-e-in" class="drp-date-native" value="' + esc(curTo) + '" aria-label="Tanggal selesai"></div>' +
                '<button type="button" class="drp-step-btn" id="drp-e-next" aria-label="Maju 1 hari">&rsaquo;</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="btn btn-primary btn-block" id="drp-apply">Terapkan</button>' +
        '</div>';

      backdrop.querySelectorAll('[data-drp-p]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          activePreset = btn.getAttribute('data-drp-p');
          var r = hitungPresetTanggal(activePreset);
          curFrom = r.from;
          curTo = r.to;
          renderSheet();
        });
      });
      var bindStep = function (id, isStart, delta) {
        var el = backdrop.querySelector(id);
        if (!el) return;
        el.addEventListener('click', function () {
          activePreset = 'custom';
          if (isStart) {
            curFrom = shiftISODate(curFrom, delta);
            if (curFrom > curTo) curTo = curFrom;
          } else {
            curTo = shiftISODate(curTo, delta);
            if (curTo < curFrom) curFrom = curTo;
          }
          renderSheet();
        });
      };
      bindStep('#drp-s-prev', true, -1);
      bindStep('#drp-s-next', true, 1);
      bindStep('#drp-e-prev', false, -1);
      bindStep('#drp-e-next', false, 1);

      var sIn = backdrop.querySelector('#drp-s-in');
      var eIn = backdrop.querySelector('#drp-e-in');
      if (sIn) sIn.addEventListener('change', function () {
        if (!sIn.value) return;
        activePreset = 'custom'; curFrom = sIn.value;
        if (curFrom > curTo) curTo = curFrom;
        renderSheet();
      });
      if (eIn) eIn.addEventListener('change', function () {
        if (!eIn.value) return;
        activePreset = 'custom'; curTo = eIn.value;
        if (curTo < curFrom) curFrom = curTo;
        renderSheet();
      });

      var applyBtn = backdrop.querySelector('#drp-apply');
      if (applyBtn) applyBtn.addEventListener('click', function () {
        close();
        if (opts.onApply) opts.onApply({ dateFrom: curFrom, dateTo: curTo, preset: activePreset });
      });
    }

    document.body.appendChild(backdrop);
    renderSheet();
  }

  function tierLabel(t) {
    if (w.etTierLabel) return w.etTierLabel(t);
    var map = { BLUE_CHIP: 'Blue Chip', MID_CAP: 'Mid Cap', SMALL_CAP: 'Small Cap', MICRO_CAP: 'Micro Cap', NANO_CAP: 'Nano Cap' };
    return map[t] || t || '';
  }

  var SEKTOR_LIST = [
    'ALL', 'Keuangan & Bank', 'Energi & Tambang', 'Bahan Baku', 'Konsumer',
    'Infrastruktur & Telko', 'Properti', 'Teknologi', 'Kesehatan', 'Industri', 'Transportasi'
  ];

  // Parser cerdas untuk tempel langsung tabel Broker Summary dari Stockbit (web/mobile), Mirae, IPOT, atau CSV
  function parseBroksumPaste(rawText, defaultAvg) {
    var raw = String(rawText || '').trim();
    if (!raw) return { buyers: [], sellers: [] };

    var parseValM = function (s) {
      var clean = String(s || '').replace(/Rp/gi, '').replace(/\s+/g, '').trim();
      var m = clean.match(/^([+-]?\d+(?:[.,]\d+)?)(T|B|M|K)?$/i);
      if (!m) {
        // Format ribuan Indonesia mis. 18.400.000.000 atau 18,400,000,000
        var digits = clean.replace(/[^\d]/g, '');
        if (digits.length >= 7) return Number((Number(digits) / 1e9).toFixed(3));
        return 0;
      }
      var numStr = m[1];
      var u = (m[2] || '').toUpperCase();
      // Jika ada koma dan titik bersamaan, titik ribuan atau koma ribuan
      if (numStr.indexOf(',') > -1 && numStr.indexOf('.') > -1) {
        numStr = numStr.lastIndexOf(',') > numStr.lastIndexOf('.') ? numStr.replace(/\./g, '').replace(',', '.') : numStr.replace(/,/g, '');
      } else if (numStr.indexOf(',') > -1) {
        var parts = numStr.split(',');
        numStr = parts[parts.length - 1].length === 3 ? numStr.replace(/,/g, '') : numStr.replace(',', '.');
      }
      var num = parseFloat(numStr);
      if (isNaN(num)) return 0;
      if (u === 'T') return Number((num * 1000).toFixed(3));
      if (u === 'B') return Number(num.toFixed(3)); // 1B = 1 Miliar Rp
      if (u === 'M') return Number((num / 1000).toFixed(3)); // 1M = 1 Juta Rp = 0.001 Miliar
      if (u === 'K') return Number((num / 1e6).toFixed(4));
      // Tanpa suffix: jika angka besar >= 1 juta anggap Rupiah penuh, kalau kecil anggap sudah Miliar Rp
      if (num >= 1000000) return Number((num / 1e9).toFixed(3));
      return Number(num.toFixed(3));
    };

    var parseNumClean = function (s) {
      var clean = String(s || '').replace(/Rp/gi, '').replace(/\s+/g, '').trim();
      if (!clean) return 0;
      var stripped = clean.replace(/,/g, '').replace(/\.(?=\d{3}(?:\D|$))/g, '');
      var v = parseFloat(stripped);
      return isNaN(v) ? 0 : Math.round(v);
    };

    var isBrokerCode = function (s) {
      return /^[A-Z]{2}$/.test(String(s || '').trim().toUpperCase()) && !/^(BY|SL|NO|RP|ID|RG|NG|TN|OK)$/.test(String(s || '').trim().toUpperCase());
    };

    var extractSide = function (cells, valIdxHint, avgIdxHint) {
      // cells = [code, c1, c2, ...]
      var code = String(cells[0] || '').trim().toUpperCase();
      var rest = cells.slice(1).filter(Boolean);
      if (!rest.length) return null;
      var valM = 0, avg = Number(defaultAvg || 0);

      if (valIdxHint != null && rest[valIdxHint] != null) {
        valM = parseValM(rest[valIdxHint]);
      }
      if (avgIdxHint != null && rest[avgIdxHint] != null) {
        var avH = parseNumClean(rest[avgIdxHint]);
        if (avH > 0) avg = avH;
      }
      if (valM <= 0) {
        // Cari token bersuffix T/B/M terlebih dulu (khas Stockbit: "18.4 B" / "850.2 M")
        var valPos = -1;
        for (var i = 0; i < rest.length; i++) {
          if (/[TBM]$/i.test(rest[i].replace(/\s+/g, ''))) { valM = parseValM(rest[i]); valPos = i; break; }
        }
        if (valM <= 0) { valM = parseValM(rest[0]); valPos = 0; }
        // Avg biasanya kolom terakhir yang murni angka (tanpa T/B/M/K)
        for (var j = rest.length - 1; j >= 0; j--) {
          if (j === valPos) continue;
          if (!/[TBMK]$/i.test(rest[j].replace(/\s+/g, ''))) {
            var cand = parseNumClean(rest[j]);
            if (cand >= 1 && cand <= 200000) { avg = cand; break; }
          }
        }
      }
      return valM > 0 ? { code: code, val: valM, avg: avg } : null;
    };

    var lines = raw.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var buyers = [], sellers = [];
    var mode = 'buy';
    var buyValIdx = null, buyAvgIdx = null, sellValIdx = null, sellAvgIdx = null;

    // Cek apakah format copy vertikal Chrome Stockbit (setiap sel di baris terpisah: ZP\n18.4 B\n89,120\n208\nYP...)
    var singleTokenLines = lines.filter(function (l) { return l.split(/[\t|;]+|\s{2,}/).length === 1; }).length;
    if (lines.length >= 6 && singleTokenLines / lines.length > 0.85) {
      var groups = [];
      var curG = null;
      lines.forEach(function (ln) {
        if (/^(BY|SL|B\.?Val|B\.?Lot|B\.?Avg|S\.?Val|S\.?Lot|S\.?Avg|Buyer|Seller|Broker|Net)$/i.test(ln)) return;
        if (isBrokerCode(ln)) {
          if (curG) groups.push(curG);
          curG = [ln.toUpperCase()];
        } else if (curG && curG.length < 5) {
          curG.push(ln);
        }
      });
      if (curG) groups.push(curG);
      // Pada tabel Stockbit 2 sisi yang di-copy vertikal, urutan pasangan adalah [Buyer, Seller, Buyer, Seller...]
      groups.forEach(function (g, idx) {
        var obj = extractSide(g, null, null);
        if (!obj) return;
        if (idx % 2 === 0) buyers.push(obj); else sellers.push(obj);
      });
      if (buyers.length || sellers.length) {
        return { buyers: buyers.slice(0, 15), sellers: sellers.slice(0, 15) };
      }
    }

    lines.forEach(function (line) {
      var low = line.toLowerCase();
      // Deteksi baris header Stockbit (BY | B.Val | B.Lot | B.Avg | SL | S.Val | S.Lot | S.Avg)
      if ((low.indexOf('b.val') > -1 || low.indexOf('bval') > -1 || low.indexOf('b.lot') > -1) && (low.indexOf('s.val') > -1 || low.indexOf('sval') > -1 || low.indexOf('s.lot') > -1)) {
        var hCols = line.split(/[\t|;]+|\s{2,}/).map(function (c) { return c.trim().toLowerCase(); }).filter(Boolean);
        if (hCols.length < 4) hCols = line.toLowerCase().split(/\s+/);
        var slPos = hCols.findIndex(function (c, i) { return i > 1 && (c === 'sl' || c === 'seller' || c === 'sell'); });
        if (slPos > 1) {
          var bHdr = hCols.slice(1, slPos);
          var sHdr = hCols.slice(slPos + 1);
          buyValIdx = bHdr.findIndex(function (c) { return c.indexOf('val') > -1; });
          buyAvgIdx = bHdr.findIndex(function (c) { return c.indexOf('avg') > -1; });
          sellValIdx = sHdr.findIndex(function (c) { return c.indexOf('val') > -1; });
          sellAvgIdx = sHdr.findIndex(function (c) { return c.indexOf('avg') > -1; });
          if (buyValIdx < 0) buyValIdx = null;
          if (buyAvgIdx < 0) buyAvgIdx = null;
          if (sellValIdx < 0) sellValIdx = null;
          if (sellAvgIdx < 0) sellAvgIdx = null;
        }
        return;
      }
      if (/seller|jual/i.test(line) && !/buyer|beli/i.test(line)) { mode = 'sell'; return; }
      if (/buyer|beli/i.test(line) && !/seller|jual/i.test(line)) { mode = 'buy'; return; }

      // Gabungkan angka + spasi + satuan (mis. "18.4 B" -> "18.4B") sebelum pecah spasi
      var normLine = line.replace(/(\d)\s+([TBMK])\b/gi, '$1$2');
      var cols = normLine.split(/[\t|;]+|\s{2,}/).map(function (c) { return c.trim(); }).filter(Boolean);
      if (cols.length < 2) cols = normLine.split(/[,]+/).map(function (c) { return c.trim(); }).filter(Boolean);
      if (cols.length < 2) cols = normLine.split(/\s+/).filter(Boolean);

      // Cari apakah ada 2 kode broker dalam 1 baris (sisi Buyer + sisi Seller khas tabel Stockbit)
      if (cols.length >= 4 && isBrokerCode(cols[0])) {
        var secondIdx = -1;
        for (var ci = 2; ci < cols.length - 1; ci++) {
          if (isBrokerCode(cols[ci])) { secondIdx = ci; break; }
        }
        if (secondIdx > 1) {
          var bObj = extractSide(cols.slice(0, secondIdx), buyValIdx, buyAvgIdx);
          var sObj = extractSide(cols.slice(secondIdx), sellValIdx, sellAvgIdx);
          if (bObj) buyers.push(bObj);
          if (sObj) sellers.push(sObj);
          return;
        }
        var single = extractSide(cols, mode === 'sell' ? sellValIdx : buyValIdx, mode === 'sell' ? sellAvgIdx : buyAvgIdx);
        if (single) {
          if (mode === 'sell') sellers.push(single); else buyers.push(single);
        }
      }
    });
    return { buyers: buyers.slice(0, 15), sellers: sellers.slice(0, 15) };
  }

  function buildDatalistOptions(market) {
    var list = (w.getTickerSuggestions ? w.getTickerSuggestions(market) : []);
    return list.map(function (s) {
      return '<option value="' + esc(s.symbol) + '">' + esc(s.label) + '</option>';
    }).join('');
  }

  var MARKETS = [
    { id: 'SAHAM_ID', label: 'Saham ID' },
    { id: 'CRYPTO', label: 'Crypto' },
    { id: 'SAHAM_AS', label: 'Saham AS' },
    { id: 'FOREX', label: 'Forex' },
    { id: 'KOMODITAS', label: 'Komoditas' }
  ];

  var DEFAULT_BROKERS = [
    { code: 'ZP', nama: 'Maybank Sekuritas (Asing)', tipe: 'Asing' },
    { code: 'BK', nama: 'J.P. Morgan Sekuritas (Asing)', tipe: 'Asing' },
    { code: 'AK', nama: 'UBS Sekuritas (Asing)', tipe: 'Asing' },
    { code: 'YU', nama: 'CGS International (Asing)', tipe: 'Asing' },
    { code: 'KZ', nama: 'CLSA Sekuritas (Asing)', tipe: 'Asing' },
    { code: 'RX', nama: 'Macquarie Sekuritas (Asing)', tipe: 'Asing' },
    { code: 'CC', nama: 'Mandiri Sekuritas (Institusi)', tipe: 'Institusi' },
    { code: 'OD', nama: 'BRI Danareksa Sekuritas', tipe: 'Institusi' },
    { code: 'NI', nama: 'BNI Sekuritas', tipe: 'Institusi' },
    { code: 'MG', nama: 'Semesta Indovest (Bandar Lokal)', tipe: 'Lokal' },
    { code: 'YP', nama: 'Mirae Asset Sekuritas (Ritel)', tipe: 'Ritel' },
    { code: 'PD', nama: 'Indo Premier Sekuritas (Ritel)', tipe: 'Ritel' },
    { code: 'XL', nama: 'Stockbit Sekuritas (Ritel)', tipe: 'Ritel' }
  ];

  // ==========================================================================
  // HALAMAN 2: ANALISA SENDIRI (PRO CHART MAPPING + AUTOCOMPLETE + BSJP/BPJS)
  // ==========================================================================
  var stateAnalisa = {
    market: 'SAHAM_ID', symbol: 'BMRI', style: 'SWING', livePrice: '',
    explainMode: 'awam', modal: 50000000, riskPct: 1, lastResult: null
  };
  var anCache = {}; // cache lokal 60 detik agar pindah tab balik ke Analisa Sendiri instan 0ms

  function bukaAnalisaUntuk(market, symbol, style) {
    stateAnalisa.market = market || 'SAHAM_ID';
    stateAnalisa.symbol = symbol || 'BMRI';
    stateAnalisa.style = style || 'SWING';
    stateAnalisa.lastResult = null;
    if (location.hash === '#/analisa') w.Router.tampilkan(true);
    else location.hash = '#/analisa';
  }

  var PageAnalisa = {
    judul: 'Analisa Sendiri',
    muat: function () { return []; },
    render: function (ctx) {
      var st = stateAnalisa;
      var instMap = (w.Sesi.boot && w.Sesi.boot.instruments) || { SAHAM_ID: ['BBCA', 'BBRI', 'BMRI', 'BRIS', 'TLKM', 'ADRO', 'ANTM', 'BUMI'], CRYPTO: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'] };
      var chips = instMap[st.market] || ['BBCA'];

      function runNow(paksaSegar) {
        var cKey = st.market + '|' + st.symbol + '|' + st.style + '|' + (st.livePrice || '');
        var hit = !paksaSegar && anCache[cKey];
        if (hit && Date.now() - hit.t < 60000) {
          st.lastResult = hit.d;
          draw();
          return;
        }
        var btn = ctx.el.querySelector('#btn-buat-signal');
        if (btn) { btn.disabled = true; btn.textContent = 'Menganalisa Live...'; }
        w.T('analyze.run', {
          market: st.market, symbol: st.symbol, style: st.style,
          livePrice: Number(String(st.livePrice).replace(/[^\d.]/g, '') || 0),
          allowIntraday: true,
          fresh: !!paksaSegar
        }).then(function (res) {
          if (ctx.basi()) return;
          anCache[cKey] = { d: res, t: Date.now() };
          st.lastResult = res;
          draw();
        }).catch(function (er) {
          w.UI.toast(er.message, 'err');
          if (btn) { btn.disabled = false; btn.innerHTML = w.ikon('sliders', 16) + '<span>Buat Signal</span>'; }
        });
      }

      function hitungRisiko(res) {
        var modal = Number(st.modal || 0);
        var riskPct = Number(st.riskPct || 1);
        var maxLoss = modal * (riskPct / 100);
        if (!res || !res.entry || !res.sl || res.entry === res.sl) {
          return { qtyLabel: '-', maxLossLabel: 'Rp' + Math.round(maxLoss).toLocaleString('id-ID') };
        }
        var dist = Math.abs(res.entry - res.sl);
        if (res.market === 'SAHAM_ID') {
          var lot = Math.max(1, Math.floor(maxLoss / (dist * 100)));
          return { qtyLabel: lot.toLocaleString('id-ID') + ' Lot (' + (lot * 100).toLocaleString('id-ID') + ' lbr)', lotNum: lot, maxLossLabel: '-Rp' + Math.round(maxLoss).toLocaleString('id-ID') };
        }
        var unit = (maxLoss / dist);
        return { qtyLabel: unit.toFixed(unit >= 10 ? 2 : 4) + ' Unit', lotNum: Number(unit.toFixed(4)), maxLossLabel: '-' + (res.currency === 'IDR' ? 'Rp' : '$') + maxLoss.toLocaleString('id-ID', { maximumFractionDigits: 2 }) };
      }

      function levelCard(label, val, cur, cls, txtCls) {
        return '<div class="card ' + (cls || '') + ' stack-sm" style="padding:12px">' +
          '<div class="row-between"><span class="' + (txtCls || 'muted') + '" style="font-size:11.5px;font-weight:600">' + label + '</span>' +
          '<button type="button" class="btn btn-sm" style="min-height:26px;padding:0 7px;font-size:11px" data-copylv="' + esc(val) + '" aria-label="Salin ' + label + '">Salin</button></div>' +
          '<strong class="' + (txtCls || '') + ' num" style="font-size:15px">' + w.ChartUI.fmtPx(val, cur) + '</strong>' +
        '</div>';
      }

      function draw() {
        var r = st.lastResult;
        var cur = r ? r.currency : (st.market === 'SAHAM_ID' ? 'IDR' : 'USD');
        var riskCalc = hitungRisiko(r);
        var suggHtml = buildDatalistOptions(st.market);

        ctx.el.innerHTML =
          '<div class="grid-main-aside">' +
            '<div class="stack">' +
              '<section class="card stack">' +
                '<div class="row-between">' +
                  '<div class="stack-sm">' +
                    '<div class="row">' +
                      '<h1 class="h1">' + esc(r ? (r.symbol + (r.companyName && r.companyName !== r.symbol ? ' · ' + r.companyName : '')) : st.symbol) + '</h1>' +
                      (r && r.capTier ? '<span class="badge badge-muted">' + esc(tierLabel(r.capTier)) + '</span>' : '') +
                      (r && r.sector ? '<span class="badge badge-muted">' + esc(r.sector) + '</span>' : '') +
                      (r && r.isSyariah ? '<span class="badge badge-info">Syariah ISSI</span>' : '') +
                      (r ? '<span class="badge ' + (r.delayed ? 'badge-warn' : 'badge-indigo') + '">' + esc(r.dataSource) + '</span>' : '') +
                    '</div>' +
                    (r ? '<div class="row"><span id="live-price-val" class="price-hero num">' + w.ChartUI.fmtPx(r.lastPrice, cur) + '</span><span id="live-chg-val" class="badge ' + (r.changePct >= 0 ? 'badge-bull' : 'badge-bear') + ' num">' + (r.changePct >= 0 ? '+' : '') + r.changePct + '%</span><span id="live-ts-val" class="muted mono" style="font-size:11.5px">Auto-update aktif</span></div>' : '<p class="muted">Pilih market, instrumen, dan gaya trading lalu tekan Buat Signal.</p>') +
                  '</div>' +
                  '<button type="button" class="btn btn-primary" id="btn-buat-signal">' + w.ikon('sliders', 16) + '<span>Buat Signal</span></button>' +
                '</div>' +

                (r && r.corporateAlert ? '<div class="alert-box">' + w.ikon('alert', 18) + '<div class="stack-sm"><strong>' + esc(r.corporateAlert.judul) + '</strong><span>' + esc(r.corporateAlert.detail) + '</span></div></div>' : '') +
                (r && r.newsAlert ? '<div class="alert-box">' + w.ikon('bell', 18) + '<div class="stack-sm"><strong>' + esc(r.newsAlert.judul) + '</strong><span>' + esc(r.newsAlert.detail) + '</span></div></div>' : '') +

                '<div class="stack-sm" style="border-top:1px solid var(--border);padding-top:12px">' +
                  '<div class="row" role="tablist" aria-label="Pilih Market">' +
                    MARKETS.map(function (m) {
                      return '<button type="button" class="chip ' + (st.market === m.id ? 'active' : '') + '" data-mk="' + m.id + '">' + m.label + '</button>';
                    }).join('') +
                  '</div>' +
                  '<div class="grid-3">' +
                    '<div class="field"><label for="an-sym">Instrumen / Ticker</label><input id="an-sym" class="input mono" type="text" list="et-an-sugg" autocomplete="off" value="' + esc(st.symbol) + '" placeholder="Ketik mis. BBCA / BUMI / NVDA"><datalist id="et-an-sugg">' + suggHtml + '</datalist></div>' +
                    '<div class="field"><label for="an-style">Gaya Trading</label><select id="an-style" class="select">' +
                      '<option value="SCALPING"' + (st.style === 'SCALPING' ? ' selected' : '') + '>Scalping (M15 · 15m-3j)</option>' +
                      '<option value="DAYTRADE"' + (st.style === 'DAYTRADE' ? ' selected' : '') + '>Day Trade (H1 · 2-12j)</option>' +
                      '<option value="BSJP"' + (st.style === 'BSJP' ? ' selected' : '') + '>BSJP (Beli Sore Jual Pagi)</option>' +
                      '<option value="BPJS"' + (st.style === 'BPJS' ? ' selected' : '') + '>BPJS (Beli Pagi Jual Sore)</option>' +
                      '<option value="SWING"' + (st.style === 'SWING' ? ' selected' : '') + '>Swing (1-5 Hari)</option>' +
                      '<option value="POSITION"' + (st.style === 'POSITION' ? ' selected' : '') + '>Position (Minggu-Bulanan)</option>' +
                    '</select></div>' +
                    '<div class="field"><label for="an-live">Harga Live Sekuritas (Opsional)</label><input id="an-live" class="input num" type="number" inputmode="decimal" value="' + esc(st.livePrice) + '" placeholder="Override harga manual"></div>' +
                  '</div>' +
                '</div>' +
              '</section>' +

              '<section class="card stack">' +
                '<div class="row-between">' +
                  '<h2 class="h2">Chart Mapping Pro ' + (r ? '(' + r.timeframe + ' · ' + r.tradingStyle + ' · HTF ' + r.htf + ' ' + r.htfTrend + ')' : '') + '</h2>' +
                  '<span class="muted" style="font-size:12px">Fib Circle · X-A-B-C-D · Proyeksi · Whale Vol</span>' +
                '</div>' +
                '<div id="an-chart-box" class="chart-box" style="background:#FFFFFF">' +
                  (r ? '' : '<div class="empty-state"><p>Memuat grafik candlestick &amp; proyeksi mapping...</p></div>') +
                '</div>' +
              '</section>' +

              (r ? (
                '<section class="card stack">' +
                  '<div class="row-between">' +
                    '<div class="row">' +
                      '<span class="badge ' + (r.direction === 'BUY' ? 'badge-bull' : r.direction === 'SELL' ? 'badge-bear' : 'badge-muted') + '" style="font-size:13.5px;padding:6px 14px">' + esc(r.statusLabel) + '</span>' +
                      '<span class="badge badge-indigo num">Grade ' + esc(r.grade) + ' · Kualitas ' + r.score + '%</span>' +
                    '</div>' +
                    '<div class="tabs" role="tablist">' +
                      '<button type="button" class="tab-btn" data-exp="awam" aria-selected="' + (st.explainMode === 'awam') + '">Bahasa Awam</button>' +
                      '<button type="button" class="tab-btn" data-exp="teknis" aria-selected="' + (st.explainMode === 'teknis') + '">Detail Teknis</button>' +
                    '</div>' +
                  '</div>' +

                  '<div class="grid-5">' +
                    levelCard('Entry (' + (r.executionType || 'LIMIT') + ')', r.entry, cur, '', '') +
                    levelCard('Stop Loss', r.sl, cur, 'card-bear', 'text-bear') +
                    levelCard('TP1 (RR 1.5)', r.tp1, cur, 'card-bull', 'text-bull') +
                    levelCard('TP2 (RR 3.0)', r.tp2, cur, 'card-bull', 'text-bull') +
                    levelCard('TP3 (RR 5.0)', r.tp3, cur, 'card-bull', 'text-bull') +
                  '</div>' +

                  (r.exitRule ? '<div class="card card-soft stack-sm" style="padding:12px"><strong style="font-size:13px">Aturan Entry &amp; Keluar (' + esc(r.tradingStyle || st.style) + ')</strong><span style="font-size:13px">' + esc(r.exitRule) + '</span></div>' : '') +

                  (st.explainMode === 'awam'
                    ? '<div style="background:var(--bg);border:1px solid var(--border);border-radius:var(--radius-md);padding:14px"><strong style="display:block;margin-bottom:6px;font-size:13px">Kenapa Sinyal Ini:</strong><ul style="margin:0;padding-left:18px;display:grid;gap:6px">' + r.reasonsAwam.map(function (tx) { return '<li>' + esc(String(tx || '').replace(/^\s*\d+\.\s*/, '')) + '</li>'; }).join('') + '</ul></div>'
                    : '<div style="background:var(--bg);border:1px solid var(--border);border-radius:var(--radius-md);padding:14px" class="mono">' + esc(r.summaryTeknis) + '</div>') +

                  (r.fundamental ? (function () {
                    var f = r.fundamental;
                    var mc = Number(f.marketCap || 0);
                    var mcTxt = '';
                    if (mc > 0) {
                      if (cur === 'IDR') mcTxt = mc >= 1e12 ? ('MCap Rp' + fmtM(mc / 1e12) + ' T') : ('MCap Rp' + fmtM(mc / 1e9) + ' M');
                      else mcTxt = mc >= 1e9 ? ('MCap $' + fmtM(mc / 1e9) + ' B') : ('MCap $' + fmtM(mc / 1e6) + ' M');
                    }
                    var hTone = f.healthTone || (String(f.riskBadge || '').indexOf('High') > -1 ? 'bear' : 'bull');
                    var bCls = hTone === 'bear' ? 'badge-bear' : (hTone === 'bull' ? 'badge-bull' : (hTone === 'warn' ? 'badge-warn' : (hTone === 'indigo' ? 'badge-indigo' : 'badge-muted')));
                    return '<div class="row">' +
                      (f.per != null ? '<span class="badge badge-muted num">PER ' + f.per + 'x</span>' : '') +
                      (f.pbv != null ? '<span class="badge badge-muted num">PBV ' + f.pbv + 'x</span>' : '') +
                      (f.roe != null ? '<span class="badge badge-muted num">ROE ' + f.roe + '%</span>' : '') +
                      (f.divYield > 0 ? '<span class="badge badge-info num">Div ' + f.divYield + '%</span>' : '') +
                      (mcTxt ? '<span class="badge badge-muted num">' + esc(mcTxt) + '</span>' : '') +
                      '<span class="badge ' + bCls + '">' + esc(f.riskBadge) + '</span>' +
                    '</div>';
                  })() : '') +

                  '<div class="row" style="border-top:1px solid var(--border);padding-top:12px">' +
                    '<button type="button" class="btn btn-primary" id="btn-save-real">' + w.ikon('plus', 16) + '<span>Ikuti Setup (Active Trade)</span></button>' +
                    '<button type="button" class="btn" id="btn-save-paper">' + w.ikon('wallet', 16) + '<span>Simulasi Paper Trade</span></button>' +
                    '<button type="button" class="btn btn-calm" id="btn-quick-alert">' + w.ikon('bell', 16) + '<span>Pasang Alarm Harga</span></button>' +
                    '<button type="button" class="btn" id="btn-copy-setup">' + w.ikon('copy', 16) + '<span>Salin Semua Setup</span></button>' +
                    '<button type="button" class="btn" id="btn-dl-png">' + w.ikon('download', 16) + '<span>Unduh Mapping PNG</span></button>' +
                  '</div>' +
                  '<p class="muted" style="font-size:12px">Gunakan SL &amp; lot sesuai profil risiko Anda. Analisa teknikal bersifat probabilistik dan bukan nasihat keuangan.</p>' +
                '</section>'
              ) : '') +
            '</div>' +

            '<aside class="stack">' +
              '<section class="card stack">' +
                '<div class="row-between"><h2 class="h2">Kalkulator Risiko &amp; Lot</h2>' + w.ikon('calc', 18) + '</div>' +
                '<div class="field"><label for="rk-modal">Modal Trading (' + (cur === 'IDR' ? 'Rp' : 'USD') + ')</label><input id="rk-modal" class="input num" type="number" inputmode="decimal" value="' + st.modal + '"></div>' +
                '<div class="field"><label for="rk-pct">Risiko per Trade (%)</label><input id="rk-pct" class="input num" type="number" step="0.5" min="0.1" max="10" value="' + st.riskPct + '"></div>' +
                '<div class="card card-soft stack-sm" style="padding:14px">' +
                  '<div class="row-between"><span class="muted">Ukuran Posisi Maks</span><strong id="rk-qty" class="num" style="color:var(--primary-text)">' + esc(riskCalc.qtyLabel) + '</strong></div>' +
                  '<div class="row-between"><span class="muted">Batas Risiko (jika SL)</span><strong id="rk-loss" class="text-bear num">' + esc(riskCalc.maxLossLabel) + '</strong></div>' +
                '</div>' +
              '</section>' +

              (r && r.backtest ? (
                '<section class="card card-bull stack-sm">' +
                  '<div class="row-between"><h2 class="h3">Mini-Backtest Historis</h2><span class="badge badge-bull num">' + r.backtest.hitRate + '% Hit Rate</span></div>' +
                  '<p style="font-size:13px">' + esc(r.backtest.note) + '</p>' +
                '</section>'
              ) : '') +
            '</aside>' +
          '</div>';

        if (r) {
          w.ChartUI.renderCandlestick(ctx.el.querySelector('#an-chart-box'), r);
          if (w.LiveFeed) {
            w.LiveFeed.start(r.market, r.symbol, function (tick) {
              var pEl = ctx.el.querySelector('#live-price-val');
              var cEl = ctx.el.querySelector('#live-chg-val');
              var tEl = ctx.el.querySelector('#live-ts-val');
              if (pEl) pEl.textContent = w.ChartUI.fmtPx(tick.price, cur);
              if (cEl) {
                cEl.textContent = (tick.changePct >= 0 ? '+' : '') + tick.changePct + '%';
                cEl.className = 'badge ' + (tick.changePct >= 0 ? 'badge-bull' : 'badge-bear') + ' num';
              }
              if (tEl) tEl.textContent = 'Live ' + tick.waktu;
            });
          }
        }
        bind();
      }

      function bind() {
        ctx.el.querySelectorAll('[data-mk]').forEach(function (b) {
          b.addEventListener('click', function () {
            st.market = b.getAttribute('data-mk');
            var list = (w.Sesi.boot && w.Sesi.boot.instruments && w.Sesi.boot.instruments[st.market]) || ['BBCA'];
            st.symbol = list[0]; st.livePrice = ''; st.lastResult = null;
            draw(); runNow(false);
          });
        });
        ctx.el.querySelectorAll('[data-sym]').forEach(function (b) {
          b.addEventListener('click', function () {
            st.symbol = b.getAttribute('data-sym'); st.livePrice = ''; st.lastResult = null;
            draw(); runNow(false);
          });
        });
        var inSym = ctx.el.querySelector('#an-sym');
        if (inSym) {
          inSym.addEventListener('change', function () {
            var v = inSym.value.trim().toUpperCase();
            if (v && v !== st.symbol) { st.symbol = v; runNow(false); }
          });
          inSym.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); st.symbol = inSym.value.trim().toUpperCase() || 'BMRI'; runNow(true); } });
        }
        var selSt = ctx.el.querySelector('#an-style');
        if (selSt) selSt.addEventListener('change', function () { st.style = selSt.value; runNow(false); });
        var inLive = ctx.el.querySelector('#an-live');
        if (inLive) inLive.addEventListener('input', function () { st.livePrice = inLive.value; });

        var btnRun = ctx.el.querySelector('#btn-buat-signal');
        if (btnRun) btnRun.addEventListener('click', function () {
          if (inSym) st.symbol = inSym.value.trim().toUpperCase() || 'BMRI';
          runNow(true);
        });

        ctx.el.querySelectorAll('[data-exp]').forEach(function (b) {
          b.addEventListener('click', function () { st.explainMode = b.getAttribute('data-exp'); draw(); });
        });
        ctx.el.querySelectorAll('[data-copylv]').forEach(function (b) {
          b.addEventListener('click', function () {
            w.UI.copy(b.getAttribute('data-copylv'), 'Level harga');
            b.textContent = 'Tersalin';
            setTimeout(function () { b.textContent = 'Salin'; }, 1400);
          });
        });

        var rm = ctx.el.querySelector('#rk-modal');
        var rp = ctx.el.querySelector('#rk-pct');
        var updRisk = function () {
          st.modal = Number(rm.value || 0);
          st.riskPct = Number(rp.value || 1);
          var c = hitungRisiko(st.lastResult);
          ctx.el.querySelector('#rk-qty').textContent = c.qtyLabel;
          ctx.el.querySelector('#rk-loss').textContent = c.maxLossLabel;
        };
        if (rm) rm.addEventListener('input', updRisk);
        if (rp) rp.addEventListener('input', updRisk);

        var openPaperBuyModal = function (r) {
          var prev = document.getElementById('et-pt-modal');
          if (prev) prev.remove();
          var cur = r.market === 'SAHAM_ID' ? 'IDR' : 'USD';
          var mult = r.market === 'SAHAM_ID' ? 100 : 1;
          var unitLabel = r.market === 'SAHAM_ID' ? 'Lot' : 'Unit';
          var fmtVal = function (n) {
            var v = Number(n || 0);
            if (cur === 'IDR') return (v < 0 ? '-Rp' : 'Rp') + Math.round(Math.abs(v)).toLocaleString('id-ID');
            return (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
          };
          var initEntry = Number(r.entry || r.lastPrice || 0);
          var livePx = Number(r.lastPrice || initEntry || 0);
          var calcDef = hitungRisiko(r);
          var initLot = Math.max(1, Number(calcDef.lotNum || 1));

          w.Q('trades.list', {}).then(function (trInfo) {
            var tradingBalance = (trInfo && trInfo.paperBalance != null) ? Number(trInfo.paperBalance) : 100000000;
            // Jika lot default melebihi saldo, otomatis turunkan ke maks lot yang terjangkau (min 1)
            if (initEntry > 0 && initLot * initEntry * mult > tradingBalance) {
              var maxL = Math.floor(tradingBalance / (initEntry * mult));
              initLot = Math.max(1, maxL);
            }

            var orderMode = (initEntry > 0 && livePx > 0 && initEntry < livePx) ? 'LIMIT' : 'MARKET';
            var tpTargetSel = 'TP1';

            var wrap = document.createElement('div');
            wrap.id = 'et-pt-modal';
            wrap.className = 'drp-backdrop';
            wrap.setAttribute('role', 'dialog');
            wrap.setAttribute('aria-modal', 'true');
            wrap.setAttribute('aria-label', 'Order Beli Paper Trade ' + r.symbol);
            wrap.innerHTML =
              '<div class="drp-sheet pt-sheet">' +
                '<div class="drp-handle"></div>' +
                '<div class="row-between">' +
                  '<div class="row"><span class="pf-avatar">' + esc(r.symbol.slice(0, 4)) + '</span><div><h2 class="h2" style="margin:0">Beli Paper Trade · ' + esc(r.symbol) + '</h2><span class="muted" style="font-size:12px">' + esc(r.market) + (r.market === 'SAHAM_ID' ? ' · 1 Lot = 100 lembar' : '') + '</span></div></div>' +
                  '<button type="button" class="btn btn-sm" id="pt-close" aria-label="Tutup">&times;</button>' +
                '</div>' +

                '<div class="tabs" role="tablist" aria-label="Tipe Order Paper Trade">' +
                  '<button type="button" class="tab-btn" style="flex:1" data-pt-mode="MARKET" aria-selected="' + (orderMode === 'MARKET') + '">Beli Langsung</button>' +
                  '<button type="button" class="tab-btn" style="flex:1" data-pt-mode="LIMIT" aria-selected="' + (orderMode === 'LIMIT') + '">Auto-Buy (Antre Limit)</button>' +
                '</div>' +

                '<div class="pt-bal-bar">' +
                  '<div><span class="muted" style="font-size:11.5px">Trading Balance (Kas Tersedia)</span><strong class="h3 num" style="display:block">' + fmtVal(tradingBalance) + '</strong></div>' +
                  '<div style="text-align:right"><span class="muted" style="font-size:11.5px">Harga Live</span><strong class="num" style="display:block">' + w.ChartUI.fmtPx(livePx, cur) + '</strong></div>' +
                '</div>' +

                '<div class="field">' +
                  '<div class="row-between"><label for="pt-entry" id="pt-entry-lbl">' + (orderMode === 'LIMIT' ? 'Harga Target Auto-Buy (Limit)' : 'Harga Beli (Entry)') + '</label><div class="row"><button type="button" class="pt-chip" id="pt-px-an">Entry Analisa</button><button type="button" class="pt-chip" id="pt-px-live">Harga Live</button></div></div>' +
                  '<input id="pt-entry" class="input num" type="number" step="any" inputmode="decimal" value="' + initEntry + '">' +
                  '<span class="muted" id="pt-mode-hint" style="font-size:11.5px">' + (orderMode === 'LIMIT' ? 'Order masuk antrean Open dan otomatis terbeli saat harga live menyentuh <= target beli.' : 'Langsung masuk Portofolio Aktif dan otomatis terjual bila harga menyentuh SL atau TP.') + '</span>' +
                '</div>' +

                '<div class="field">' +
                  '<div class="row-between"><label for="pt-lot">Jumlah ' + unitLabel + '</label><div class="row"><button type="button" class="pt-chip" data-pt-pct="0.1">10%</button><button type="button" class="pt-chip" data-pt-pct="0.25">25%</button><button type="button" class="pt-chip" data-pt-pct="0.5">50%</button><button type="button" class="pt-chip" data-pt-pct="1">Max</button></div></div>' +
                  '<div class="pt-lot-row">' +
                    '<button type="button" class="btn btn-sm" id="pt-lot-dec" aria-label="Kurangi lot">-</button>' +
                    '<input id="pt-lot" class="input num" style="text-align:center;font-weight:700" type="number" min="1" step="1" inputmode="numeric" value="' + initLot + '">' +
                    '<button type="button" class="btn btn-sm" id="pt-lot-inc" aria-label="Tambah lot">+</button>' +
                  '</div>' +
                '</div>' +

                '<div class="stack-sm">' +
                  '<div class="row-between"><span style="font-size:12.5px;font-weight:700;color:var(--ink-2)">Auto-SL &amp; Auto-TP (Bisa Diedit)</span><button type="button" class="pt-chip" id="pt-reset-sltp">Reset ke Analisa</button></div>' +
                  '<div class="grid-2">' +
                    '<div class="field"><label for="pt-sl" class="text-bear">Stop Loss (Auto-Sell Rugi)</label><input id="pt-sl" class="input num" type="number" step="any" inputmode="decimal" value="' + (r.sl || 0) + '"></div>' +
                    '<div class="field"><label for="pt-tp1" class="text-bull">Take Profit 1 (TP1)</label><input id="pt-tp1" class="input num" type="number" step="any" inputmode="decimal" value="' + (r.tp1 || 0) + '"></div>' +
                    '<div class="field"><label for="pt-tp2">Take Profit 2 (TP2)</label><input id="pt-tp2" class="input num" type="number" step="any" inputmode="decimal" value="' + (r.tp2 || 0) + '"></div>' +
                    '<div class="field"><label for="pt-tp3">Take Profit 3 (TP3)</label><input id="pt-tp3" class="input num" type="number" step="any" inputmode="decimal" value="' + (r.tp3 || 0) + '"></div>' +
                  '</div>' +
                  '<div class="row-between" style="font-size:12.5px"><span class="muted">Target Auto-Sell Profit:</span><div class="row"><button type="button" class="pt-chip btn-picked" data-pt-tgt="TP1">TP1</button><button type="button" class="pt-chip" data-pt-tgt="TP2">TP2</button><button type="button" class="pt-chip" data-pt-tgt="TP3">TP3</button></div></div>' +
                '</div>' +

                '<div class="pt-summary-box" id="pt-calc-box"></div>' +

                '<div class="row">' +
                  '<button type="button" class="btn" id="pt-cancel" style="flex:1">Batal</button>' +
                  '<button type="button" class="btn btn-primary" id="pt-submit" style="flex:2">Beli Sekarang</button>' +
                '</div>' +
              '</div>';
            document.body.appendChild(wrap);

            var inpEntry = wrap.querySelector('#pt-entry');
            var inpLot = wrap.querySelector('#pt-lot');
            var inpSl = wrap.querySelector('#pt-sl');
            var inpTp1 = wrap.querySelector('#pt-tp1');
            var inpTp2 = wrap.querySelector('#pt-tp2');
            var inpTp3 = wrap.querySelector('#pt-tp3');
            var calcBox = wrap.querySelector('#pt-calc-box');
            var btnSub = wrap.querySelector('#pt-submit');
            var lblEntry = wrap.querySelector('#pt-entry-lbl');
            var modeHint = wrap.querySelector('#pt-mode-hint');

            var tutup = function () { wrap.remove(); };
            wrap.addEventListener('click', function (e) { if (e.target === wrap) tutup(); });
            wrap.querySelector('#pt-close').addEventListener('click', tutup);
            wrap.querySelector('#pt-cancel').addEventListener('click', tutup);

            function setMode(m) {
              orderMode = m;
              wrap.querySelectorAll('[data-pt-mode]').forEach(function (b) {
                b.setAttribute('aria-selected', String(b.getAttribute('data-pt-mode') === m));
              });
              lblEntry.textContent = m === 'LIMIT' ? 'Harga Target Auto-Buy (Limit)' : 'Harga Beli (Entry)';
              modeHint.textContent = m === 'LIMIT'
                ? 'Order masuk antrean Open dan otomatis terbeli saat harga live menyentuh <= target beli.'
                : 'Langsung masuk Portofolio Aktif dan otomatis terjual bila harga menyentuh SL atau TP.';
              hitungOrder();
            }

            wrap.querySelectorAll('[data-pt-mode]').forEach(function (b) {
              b.addEventListener('click', function () { setMode(b.getAttribute('data-pt-mode')); });
            });
            wrap.querySelectorAll('[data-pt-tgt]').forEach(function (b) {
              b.addEventListener('click', function () {
                tpTargetSel = b.getAttribute('data-pt-tgt');
                wrap.querySelectorAll('[data-pt-tgt]').forEach(function (x) { x.classList.toggle('btn-picked', x === b); });
                hitungOrder();
              });
            });

            function hitungOrder() {
              var px = Number(inpEntry.value || 0);
              var lot = Math.max(1, Math.floor(Number(inpLot.value || 1)));
              var slV = Number(inpSl.value || 0);
              var tpSelV = tpTargetSel === 'TP3' ? Number(inpTp3.value || 0) : (tpTargetSel === 'TP2' ? Number(inpTp2.value || 0) : Number(inpTp1.value || 0));
              if (!(tpSelV > 0)) tpSelV = Number(inpTp1.value || 0);
              var cost = px * lot * mult;
              var sisa = tradingBalance - cost;
              var cukup = px > 0 && lot >= 1 && sisa >= 0;
              var riskRp = slV > 0 && px > 0 ? Math.abs(px - slV) * lot * mult : 0;
              var riskPct = slV > 0 && px > 0 ? ((slV - px) / px) * 100 : 0;
              var rewardRp = tpSelV > 0 && px > 0 ? Math.abs(tpSelV - px) * lot * mult : 0;
              var rewardPct = tpSelV > 0 && px > 0 ? ((tpSelV - px) / px) * 100 : 0;

              calcBox.innerHTML =
                '<div class="row-between"><span class="muted">' + (orderMode === 'LIMIT' ? 'Dana Antre (Open)' : 'Total Beli (Invested)') + '</span><strong class="num">' + fmtVal(cost) + (r.market === 'SAHAM_ID' ? ' <span class="muted" style="font-weight:500">(' + (lot * 100).toLocaleString('id-ID') + ' lbr)</span>' : '') + '</strong></div>' +
                '<div class="row-between"><span class="muted">Sisa Trading Balance</span><strong class="num ' + (sisa < 0 ? 'text-bear' : '') + '">' + fmtVal(sisa) + '</strong></div>' +
                '<div class="row-between"><span class="muted">Auto-SL (Rugi Maks)</span><span class="num text-bear">-' + fmtVal(riskRp) + ' (' + riskPct.toFixed(1) + '%)</span></div>' +
                '<div class="row-between"><span class="muted">Auto-TP (' + tpTargetSel + ')</span><span class="num text-bull">+' + fmtVal(rewardRp) + ' (+' + Math.abs(rewardPct).toFixed(1) + '%)</span></div>' +
                (!cukup ? '<div class="text-bear" style="font-size:12px;font-weight:600;margin-top:4px">Saldo Trading Balance tidak mencukupi. Kurangi jumlah ' + unitLabel.toLowerCase() + ' atau atur ulang modal di menu Paper Trade.</div>' : '');

              btnSub.disabled = !cukup;
              btnSub.textContent = (orderMode === 'LIMIT' ? 'Pasang Auto-Buy ' : 'Beli ') + r.symbol + ' (' + lot + ' ' + unitLabel + ')';
            }

            [inpEntry, inpLot, inpSl, inpTp1, inpTp2, inpTp3].forEach(function (el) {
              el.addEventListener('input', function () {
                if (el === inpEntry && livePx > 0) {
                  var vPx = Number(inpEntry.value || 0);
                  var isSellDir = r.direction === 'SELL';
                  if (vPx > 0) {
                    var shouldLimit = isSellDir ? (vPx > livePx) : (vPx < livePx);
                    if (shouldLimit && orderMode !== 'LIMIT') { setMode('LIMIT'); return; }
                    if (!shouldLimit && orderMode !== 'MARKET') { setMode('MARKET'); return; }
                  }
                }
                hitungOrder();
              });
            });
            wrap.querySelector('#pt-px-an').addEventListener('click', function () {
              inpEntry.value = initEntry;
              setMode((initEntry > 0 && livePx > 0 && initEntry < livePx) ? 'LIMIT' : 'MARKET');
            });
            wrap.querySelector('#pt-px-live').addEventListener('click', function () { inpEntry.value = livePx; setMode('MARKET'); });
            wrap.querySelector('#pt-lot-dec').addEventListener('click', function () { inpLot.value = Math.max(1, Math.floor(Number(inpLot.value || 1)) - 1); hitungOrder(); });
            wrap.querySelector('#pt-lot-inc').addEventListener('click', function () { inpLot.value = Math.max(1, Math.floor(Number(inpLot.value || 1)) + 1); hitungOrder(); });
            wrap.querySelectorAll('[data-pt-pct]').forEach(function (b) {
              b.addEventListener('click', function () {
                var pct = Number(b.getAttribute('data-pt-pct'));
                var px = Number(inpEntry.value || 0);
                if (px > 0) {
                  var maxL = Math.floor((tradingBalance * pct) / (px * mult));
                  inpLot.value = Math.max(1, maxL);
                  hitungOrder();
                }
              });
            });
            wrap.querySelector('#pt-reset-sltp').addEventListener('click', function () {
              inpSl.value = r.sl || 0; inpTp1.value = r.tp1 || 0; inpTp2.value = r.tp2 || 0; inpTp3.value = r.tp3 || 0;
              hitungOrder();
            });
            btnSub.addEventListener('click', function () {
              var px = Number(inpEntry.value || 0);
              var lot = Math.max(1, Math.floor(Number(inpLot.value || 1)));
              var isLim = orderMode === 'LIMIT';
              btnSub.disabled = true; btnSub.textContent = 'Memproses order...';
              w.T('trades.create', {
                signalId: r.signalId || '', market: r.market, symbol: r.symbol,
                direction: r.direction === 'WAIT' ? 'BUY' : r.direction,
                entry: px, currentPrice: livePx, lotSize: lot,
                sl: Number(inpSl.value || 0), tp1: Number(inpTp1.value || 0),
                tp2: Number(inpTp2.value || 0), tp3: Number(inpTp3.value || 0),
                isLimitOrder: isLim, tpTarget: tpTargetSel,
                isPaperTrade: true
              }, { sesudah: [['trades.list', {}]] }).then(function (res) {
                tutup();
                var sisaInfo = (res && res.paperBalance != null) ? ' Sisa kas: ' + fmtVal(res.paperBalance) : '';
                w.UI.toast((isLim ? 'Order Auto-Buy Limit ' : 'Beli Paper Trade ') + r.symbol + ' (' + lot + ' ' + unitLabel + ') aktif!' + sisaInfo, 'ok');
              }).catch(function (er) {
                w.UI.toast(er.message, 'err');
                hitungOrder();
              });
            });
            hitungOrder();
          }).catch(function (er) { w.UI.toast(er.message, 'err'); });
        };

        var saveTrade = function (isPaper) {
          var r = st.lastResult; if (!r) return;
          if (isPaper) { openPaperBuyModal(r); return; }
          var c = hitungRisiko(r);
          w.T('trades.create', {
            signalId: r.signalId || '', market: r.market, symbol: r.symbol,
            direction: r.direction === 'WAIT' ? 'BUY' : r.direction,
            entry: r.entry, lotSize: c.lotNum || 1, sl: r.sl, tp1: r.tp1, tp2: r.tp2, tp3: r.tp3,
            isPaperTrade: false
          }, { sesudah: [['trades.list', {}]] }).then(function () {
            w.UI.toast('Setup disimpan ke Active Trades & Alert aktif.', 'ok');
          }).catch(function (er) { w.UI.toast(er.message, 'err'); });
        };
        var bReal = ctx.el.querySelector('#btn-save-real');
        if (bReal) bReal.addEventListener('click', function () { saveTrade(false); });
        var bPaper = ctx.el.querySelector('#btn-save-paper');
        if (bPaper) bPaper.addEventListener('click', function () { saveTrade(true); });
        var bAlert = ctx.el.querySelector('#btn-quick-alert');
        if (bAlert) bAlert.addEventListener('click', function () {
          var r = st.lastResult; if (!r) return;
          if (w.LiveFeed && w.LiveFeed.requestNotifPermission) w.LiveFeed.requestNotifPermission();
          var targetVal = r.entry || r.lastPrice;
          w.T('alerts.create', {
            market: r.market, symbol: r.symbol,
            condition: targetVal <= r.lastPrice ? 'BELOW' : 'ABOVE',
            targetPrice: targetVal,
            note: 'Target Entry ' + r.tradingStyle + ' (' + r.symbol + ')'
          }, { sesudah: [['alerts.list', {}]] }).then(function () {
            if (w.Sesi && w.Sesi.boot && w.Sesi.boot.badges) w.Sesi.boot.badges.activeAlerts = (w.Sesi.boot.badges.activeAlerts || 0) + 1;
            w.UI.toast('Alarm harga real-time ' + r.symbol + ' di ' + targetVal + ' aktif! Cek di menu Active & Alert.', 'ok');
          }).catch(function (er) { w.UI.toast(er.message, 'err'); });
        });
        var bCopy = ctx.el.querySelector('#btn-copy-setup');
        if (bCopy) bCopy.addEventListener('click', function () {
          var r = st.lastResult;
          var txt = r.symbol + ' (' + r.timeframe + ' ' + (r.tradingStyle || '') + ') ' + r.statusLabel + ' | Grade ' + r.grade + ' (' + r.score + '%)\nEntry: ' + r.entry + ' | SL: ' + r.sl + ' | TP1: ' + r.tp1 + ' | TP2: ' + r.tp2 + ' | TP3: ' + r.tp3 + '\nAturan: ' + (r.exitRule || '');
          w.UI.copy(txt, 'Semua setup');
        });
        var bPng = ctx.el.querySelector('#btn-dl-png');
        if (bPng) bPng.addEventListener('click', function () {
          w.ChartUI.downloadChartPNG('et-main-svg', 'EasyTrader-Mapping-' + st.symbol);
          w.UI.toast('Gambar mapping PNG diunduh.', 'ok');
        });
      }

      draw();
      if (!st.lastResult) runNow(false);
      return Promise.resolve();
    }
  };

  // ==========================================================================
  // HALAMAN 3: REKOMENDASI SAHAM (DROPDOWN RAMAH HP + TAMPILAN KARTU & DAFTAR + PILIH BANDINGKAN)
  // ==========================================================================
  var stateRek = { market: 'SAHAM_ID', style: 'SWING', capTier: 'ALL', sector: 'ALL', syariahOnly: false, viewMode: 'card', selectedCompare: [] };

  var PageRekomendasi = {
    judul: 'Rekomendasi Saham',
    muat: function () { return [['stocks.recommend', { market: stateRek.market, style: stateRek.style, capTier: 'ALL', sector: 'ALL', syariahOnly: false }]]; },
    render: function (ctx) {
      return w.Q('stocks.recommend', { market: stateRek.market, style: stateRek.style, capTier: 'ALL', sector: 'ALL', syariahOnly: false }).then(function (data) {
        if (ctx.basi()) return;
        var rawItems = (data && data.items) || [];
        var styles = [
          { id: 'SCALPING', label: 'Scalping (M15)' },
          { id: 'DAYTRADE', label: 'Day Trade (H1)' },
          { id: 'BSJP',     label: 'BSJP (Sore-Pagi)' },
          { id: 'BPJS',     label: 'BPJS (Pagi-Sore)' },
          { id: 'SWING',    label: 'Swing (1-5 Hari)' },
          { id: 'POSITION', label: 'Position (Minggu-Bulanan)' },
          { id: 'BROKSUM',  label: 'Sesuai Broksum' }
        ];
        var tiers = [
          { id: 'ALL',       label: 'Semua Tingkatan' },
          { id: 'BLUE_CHIP', label: 'Blue Chip' },
          { id: 'MID_CAP',   label: 'Mid Cap' },
          { id: 'SMALL_CAP', label: 'Small Cap' },
          { id: 'MICRO_CAP', label: 'Micro Cap' },
          { id: 'NANO_CAP',  label: 'Nano Cap' }
        ];

        function filterRekItems() {
          return rawItems.filter(function (it) {
            if (stateRek.syariahOnly && !(it.is_syariah === true || String(it.is_syariah).toLowerCase() === 'true')) return false;
            var tier = it.cap_tier || it.capTier || '';
            if (stateRek.capTier !== 'ALL' && tier !== stateRek.capTier) return false;
            var sec = it.sector || '';
            if (stateRek.sector !== 'ALL' && sec !== stateRek.sector) return false;
            return true;
          });
        }

        function drawRek() {
          var items = filterRekItems();
          var selList = stateRek.selectedCompare;
          var isPicked = function (sym) { return selList.indexOf(sym) > -1; };

          ctx.el.innerHTML =
            '<section class="card stack">' +
              '<div class="row-between">' +
                '<div class="stack-sm"><h1 class="h1">Rekomendasi Saham Layak Beli</h1><p class="muted">Menyaring hanya saham layak beli (BUY Grade A/B, likuid) lintas 5 tingkatan dengan screening Multi-Timeframe TradingView.</p></div>' +
                '<div class="row">' +
                  '<button type="button" class="btn btn-primary btn-sm" id="btn-scan-rek">' + w.ikon('refresh', 14) + '<span>Scan Live</span></button>' +
                  '<div class="tabs" role="tablist" aria-label="Mode Tampilan">' +
                    '<button type="button" class="tab-btn" data-rvm="card" aria-selected="' + (stateRek.viewMode === 'card') + '">Kartu</button>' +
                    '<button type="button" class="tab-btn" data-rvm="list" aria-selected="' + (stateRek.viewMode === 'list') + '">Daftar</button>' +
                  '</div>' +
                '</div>' +
              '</div>' +

              '<div class="grid-4">' +
                '<div class="field"><label for="rek-mk">Pasar</label><select id="rek-mk" class="select">' +
                  '<option value="SAHAM_ID"' + (stateRek.market === 'SAHAM_ID' ? ' selected' : '') + '>Saham ID (IDX)</option>' +
                  '<option value="SAHAM_AS"' + (stateRek.market === 'SAHAM_AS' ? ' selected' : '') + '>Saham AS (US)</option>' +
                '</select></div>' +
                '<div class="field"><label for="rek-st">Gaya Trading</label><select id="rek-st" class="select">' +
                  styles.map(function (s) { return '<option value="' + s.id + '"' + (stateRek.style === s.id ? ' selected' : '') + '>' + s.label + '</option>'; }).join('') +
                '</select></div>' +
                '<div class="field"><label for="rek-tier">Tingkatan Saham</label><select id="rek-tier" class="select">' +
                  tiers.map(function (tr) { return '<option value="' + tr.id + '"' + (stateRek.capTier === tr.id ? ' selected' : '') + '>' + tr.label + '</option>'; }).join('') +
                '</select></div>' +
                '<div class="field"><label for="rek-sec">Sektor</label><select id="rek-sec" class="select">' +
                  SEKTOR_LIST.map(function (sc) { return '<option value="' + esc(sc) + '"' + (stateRek.sector === sc ? ' selected' : '') + '>' + (sc === 'ALL' ? 'Semua Sektor' : esc(sc)) + '</option>'; }).join('') +
                '</select></div>' +
              '</div>' +

              '<div class="row-between">' +
                '<label class="btn btn-sm" style="gap:8px"><input type="checkbox" id="chk-syariah"' + (stateRek.syariahOnly ? ' checked' : '') + '><span>Hanya Syariah (ISSI)</span></label>' +
                '<span class="muted" style="font-size:12px">Menampilkan ' + items.length + ' kandidat BUY · Pilih 2-3 emiten untuk dibandingkan</span>' +
              '</div>' +

              (stateRek.style === 'BSJP'
                ? '<div class="alert-box">' + w.ikon('alert', 18) + '<span><strong>Screener BSJP (Beli Sore Jual Pagi):</strong> Menyaring saham yang ditutup kuat mendekati High harian (posisi close &gt;= 65% range), tren di atas EMA20, dan RVOL &gt;= 1.1x untuk target gap-up pagi hari (09:00-10:00 WIB).</span></div>'
                : stateRek.style === 'BPJS'
                  ? '<div class="alert-box">' + w.ikon('alert', 18) + '<span><strong>Screener BPJS (Beli Pagi Jual Sore):</strong> Menyaring saham momentum H1 yang berada di atas VWAP dengan RSI sehat, ATR aktif &gt;= 1.4%, dan lonjakan RVOL untuk realisasi profit sebelum penutupan sesi 2.</span></div>'
                  : '') +
            '</section>' +

            (items.length === 0
              ? '<section class="card empty-state"><p>Belum ada saham layak beli (BUY) untuk kombinasi filter ini. Klik <strong>Scan Live</strong> untuk menarik data terbaru.</p><button type="button" class="btn btn-calm" id="btn-reset-rek">Reset Filter</button></section>'
              : stateRek.viewMode === 'list'
                ? '<section class="card stack"><div class="table-wrap"><table class="tbl"><thead><tr><th>Emiten</th><th>Gaya / TF</th><th>Tingkatan</th><th>Sektor</th><th>Grade</th><th>Entry</th><th>SL</th><th>TP1</th><th>Aksi</th></tr></thead><tbody>' +
                    items.map(function (it) {
                      var pk = isPicked(it.symbol);
                      if (stateRek.style === 'BROKSUM') {
                        return '<tr><td><strong class="mono">' + esc(it.symbol) + '</strong></td><td><span class="badge badge-bull">' + esc(it.status_bandar) + '</span></td><td>' + esc(tierLabel(it.cap_tier)) + '</td><td>-</td><td class="num"><strong>' + it.confluence_score + '%</strong></td><td class="num">' + esc(it.entry_area) + '</td><td class="num text-bear">' + fmtRp(it.sl_price) + '</td><td class="num text-bull">' + fmtRp(it.tp1_price) + '</td><td><div class="row"><button type="button" class="btn btn-sm ' + (pk ? 'btn-picked' : '') + '" data-pick-cmp="' + esc(it.symbol) + '">' + (pk ? 'Dipilih' : '+ Banding') + '</button><button type="button" class="btn btn-calm btn-sm" data-open-an="SAHAM_ID|' + esc(it.symbol) + '|SWING">Analisa</button></div></td></tr>';
                      }
                      var cur = it.market === 'SAHAM_ID' ? 'IDR' : 'USD';
                      return '<tr><td><strong class="mono">' + esc(it.symbol) + '</strong><br><span class="muted" style="font-size:11px">' + esc(it.company_name || '') + '</span></td>' +
                        '<td><span class="badge badge-bull">' + esc(it.direction) + ' · ' + esc(it.trading_style || stateRek.style) + ' (' + esc(it.timeframe) + ')</span></td>' +
                        '<td><span class="badge badge-muted">' + esc(tierLabel(it.cap_tier || it.capTier)) + '</span></td>' +
                        '<td style="font-size:12px">' + esc(it.sector || '-') + '</td>' +
                        '<td class="num"><strong>Grade ' + esc(it.grade) + ' (' + it.score + '%)</strong></td>' +
                        '<td class="num">' + w.ChartUI.fmtPx(it.entry, cur) + '</td>' +
                        '<td class="num text-bear">' + w.ChartUI.fmtPx(it.sl, cur) + '</td>' +
                        '<td class="num text-bull">' + w.ChartUI.fmtPx(it.tp1, cur) + '</td>' +
                        '<td><div class="row"><button type="button" class="btn btn-sm ' + (pk ? 'btn-picked' : '') + '" data-pick-cmp="' + esc(it.symbol) + '">' + (pk ? 'Dipilih' : '+ Banding') + '</button><button type="button" class="btn btn-calm btn-sm" data-open-an="' + esc(it.market) + '|' + esc(it.symbol) + '|' + esc(it.trading_style || stateRek.style) + '">Analisa</button></div></td></tr>';
                    }).join('') +
                  '</tbody></table></div></section>'
                : '<section class="grid-3">' + items.map(function (it) {
                    var pk = isPicked(it.symbol);
                    if (stateRek.style === 'BROKSUM') {
                      return '<article class="card card-bull stack-sm">' +
                        '<div class="row-between"><strong class="h2">' + esc(it.symbol) + '</strong><span class="badge badge-bull">' + esc(it.status_bandar) + '</span></div>' +
                        '<div class="row"><span class="badge badge-indigo num">Konfluensi ' + it.confluence_score + '%</span>' + (it.cap_tier ? '<span class="badge badge-muted">' + esc(tierLabel(it.cap_tier)) + '</span>' : '') + '<span class="badge badge-muted num">Avg ' + fmtRp(it.avg_bandar_price) + '</span></div>' +
                        '<p style="font-size:13px">' + esc(it.summary_awam) + '</p>' +
                        '<div class="row-between" style="font-size:12.5px"><span>Entry: <strong>' + esc(it.entry_area) + '</strong></span><span class="text-bear">SL ' + fmtRp(it.sl_price) + '</span></div>' +
                        '<div class="row">' +
                          '<button type="button" class="btn btn-calm btn-sm" style="flex:1" data-open-an="SAHAM_ID|' + esc(it.symbol) + '|SWING">Analisa Detail</button>' +
                          '<button type="button" class="btn btn-sm ' + (pk ? 'btn-picked' : '') + '" data-pick-cmp="' + esc(it.symbol) + '">' + (pk ? '✓ Dipilih' : '+ Bandingkan') + '</button>' +
                        '</div>' +
                      '</article>';
                    }
                    var cur = it.market === 'SAHAM_ID' ? 'IDR' : 'USD';
                    var cTier = it.cap_tier || it.capTier || '';
                    var isPullback = String(it.risk_badge || '').indexOf('Pullback') > -1;
                    return '<article class="card ' + (it.direction === 'BUY' ? 'card-bull' : '') + ' stack-sm">' +
                      '<div class="row-between"><div><strong class="h2">' + esc(it.symbol) + '</strong> <span class="muted" style="font-size:12px">' + esc(it.company_name || '') + '</span></div><span class="badge badge-indigo num">Grade ' + esc(it.grade) + ' · ' + it.score + '%</span></div>' +
                      '<div class="row"><span class="badge badge-bull">' + esc(it.direction) + ' · ' + esc(it.trading_style || stateRek.style) + ' (' + esc(it.timeframe) + ')</span>' + (isPullback ? '<span class="badge badge-warn">Pullback · Antre LIMIT</span>' : '') + (cTier ? '<span class="badge badge-muted">' + esc(tierLabel(cTier)) + '</span>' : '') + (it.sector ? '<span class="badge badge-muted">' + esc(it.sector) + '</span>' : '') + (it.is_syariah ? '<span class="badge badge-info">Syariah</span>' : '') + '</div>' +
                      '<div class="row-between num" style="font-size:13px;background:var(--card);padding:8px 10px;border-radius:var(--radius-sm);border:1px solid var(--border)">' +
                        '<span>Entry <b>' + w.ChartUI.fmtPx(it.entry, cur) + '</b></span>' +
                        '<span class="text-bear">SL <b>' + w.ChartUI.fmtPx(it.sl, cur) + '</b></span>' +
                        '<span class="text-bull">TP1 <b>' + w.ChartUI.fmtPx(it.tp1, cur) + '</b></span>' +
                      '</div>' +
                      (it.fundamental_text ? '<span class="muted" style="font-size:12px">' + esc(it.fundamental_text) + '</span>' : '') +
                      '<p style="font-size:13px">' + esc(it.summary_text) + '</p>' +
                      '<div class="row">' +
                        '<button type="button" class="btn btn-calm btn-sm" style="flex:1" data-open-an="' + esc(it.market) + '|' + esc(it.symbol) + '|' + esc(it.trading_style || stateRek.style) + '">Analisa Detail</button>' +
                        '<button type="button" class="btn btn-sm ' + (pk ? 'btn-picked' : '') + '" data-pick-cmp="' + esc(it.symbol) + '">' + (pk ? '✓ Dipilih' : '+ Bandingkan') + '</button>' +
                      '</div>' +
                    '</article>';
                  }).join('') + '</section>') +

            (selList.length ? (
              '<div class="cmp-bar" role="region" aria-label="Bandingkan Emiten Terpilih">' +
                '<div class="row">' +
                  '<strong style="font-size:13px">Bandingkan (' + selList.length + '/3):</strong>' +
                  selList.map(function (s) {
                    return '<span class="cmp-chip">' + esc(s) + '<button type="button" data-unpick-cmp="' + esc(s) + '" aria-label="Hapus ' + esc(s) + '">&times;</button></span>';
                  }).join('') +
                '</div>' +
                '<div class="row">' +
                  '<button type="button" class="btn btn-sm" id="btn-rek-cmp-reset">Reset</button>' +
                  '<button type="button" class="btn btn-primary btn-sm" id="btn-rek-cmp-go"' + (selList.length < 2 ? ' disabled' : '') + '>' + w.ikon('compare', 14) + '<span>Bandingkan Sekarang</span></button>' +
                '</div>' +
              '</div>'
            ) : '') +
            '<div class="disclaimer-box"><strong>Disclaimer Riset (Non-OJK):</strong> Daftar rekomendasi ini dihasilkan secara otomatis oleh skoring teknikal deterministik dari data publik. Bukan ajakan beli/jual atau nasihat investasi resmi; tetap gunakan manajemen risiko dan batas Cut Loss Anda sendiri.</div>';

          var selMk = ctx.el.querySelector('#rek-mk');
          if (selMk) selMk.addEventListener('change', function () { stateRek.market = selMk.value; stateRek.selectedCompare = []; w.Router.muatUlang(); });
          var selSt = ctx.el.querySelector('#rek-st');
          if (selSt) selSt.addEventListener('change', function () { stateRek.style = selSt.value; w.Router.muatUlang(); });
          var selTier = ctx.el.querySelector('#rek-tier');
          if (selTier) selTier.addEventListener('change', function () { stateRek.capTier = selTier.value; drawRek(); });
          var selSec = ctx.el.querySelector('#rek-sec');
          if (selSec) selSec.addEventListener('change', function () { stateRek.sector = selSec.value; drawRek(); });
          ctx.el.querySelectorAll('[data-rvm]').forEach(function (b) {
            b.addEventListener('click', function () { stateRek.viewMode = b.getAttribute('data-rvm'); drawRek(); });
          });
          var chk = ctx.el.querySelector('#chk-syariah');
          if (chk) chk.addEventListener('change', function () { stateRek.syariahOnly = chk.checked; drawRek(); });
          var bScanRek = ctx.el.querySelector('#btn-scan-rek');
          if (bScanRek) bScanRek.addEventListener('click', function () {
            bScanRek.disabled = true; bScanRek.textContent = 'Memindai pasar...';
            w.T('screener.refresh', {}, {
              batasMs: 90000,
              sesudah: [
                ['stocks.recommend', { market: stateRek.market, style: stateRek.style, capTier: 'ALL', sector: 'ALL', syariahOnly: false }],
                ['screener.list', { market: 'ALL', capTier: 'ALL', sector: 'ALL' }]
              ]
            })
              .then(function (res) {
                w.UI.toast('Screener diperbarui (' + (res.updated || 0) + ' data live lintas 5 tingkatan).', 'ok');
                w.Router.muatUlang();
              })
              .catch(function (er) { w.UI.toast(er.message, 'err'); bScanRek.disabled = false; bScanRek.textContent = 'Scan Live'; });
          });
          var rst = ctx.el.querySelector('#btn-reset-rek');
          if (rst) rst.addEventListener('click', function () {
            var styleBerubah = stateRek.style !== 'SWING';
            stateRek.style = 'SWING'; stateRek.capTier = 'ALL'; stateRek.sector = 'ALL'; stateRek.syariahOnly = false;
            if (styleBerubah) w.Router.muatUlang(); else drawRek();
          });
          ctx.el.querySelectorAll('[data-open-an]').forEach(function (b) {
            b.addEventListener('click', function () {
              var p = b.getAttribute('data-open-an').split('|');
              bukaAnalisaUntuk(p[0], p[1], p[2]);
            });
          });
          ctx.el.querySelectorAll('[data-pick-cmp]').forEach(function (b) {
            b.addEventListener('click', function () {
              var sym = b.getAttribute('data-pick-cmp');
              var idx = stateRek.selectedCompare.indexOf(sym);
              if (idx > -1) stateRek.selectedCompare.splice(idx, 1);
              else {
                if (stateRek.selectedCompare.length >= 3) {
                  w.UI.toast('Maksimal 3 emiten untuk dibandingkan sekaligus.', 'warn');
                  return;
                }
                stateRek.selectedCompare.push(sym);
              }
              drawRek();
            });
          });
          ctx.el.querySelectorAll('[data-unpick-cmp]').forEach(function (b) {
            b.addEventListener('click', function () {
              var sym = b.getAttribute('data-unpick-cmp');
              stateRek.selectedCompare = stateRek.selectedCompare.filter(function (x) { return x !== sym; });
              drawRek();
            });
          });
          var bCmpRst = ctx.el.querySelector('#btn-rek-cmp-reset');
          if (bCmpRst) bCmpRst.addEventListener('click', function () { stateRek.selectedCompare = []; drawRek(); });
          var bCmpGo = ctx.el.querySelector('#btn-rek-cmp-go');
          if (bCmpGo) bCmpGo.addEventListener('click', function () {
            bukaBandingkanUntuk(stateRek.style === 'BROKSUM' ? 'SAHAM_ID' : stateRek.market, stateRek.selectedCompare, stateRek.style);
          });
        }
        drawRek();
      });
    }
  };

  // ==========================================================================
  // HALAMAN 4: ANALISA BROKSUM (PELACAK PER EMITEN & PELACAK PER-BROKER)
  // ==========================================================================
  var todayISO = new Date().toISOString().slice(0, 10);
  var monthAgoISO = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  var stateBrk = {
    viewTab: 'emiten',       // 'emiten' | 'broker'
    showInput: false,        // panel collapsible Input/Upload Broksum
    mode: 'paste',           // 'paste' | 'manual' | 'ai'
    symbol: 'BRIS',
    selectedBroker: 'ZP',
    dateFrom: monthAgoISO,
    dateTo: todayISO,
    datePreset: '1m',
    brokerFilter: '',
    inputDate: todayISO,
    imageB64: '',
    mime: '',
    lastResult: null
  };

  var PageBroksum = {
    judul: 'Analisa Broksum',
    muat: function () {
      if (stateBrk.viewTab === 'broker') {
        return [
          ['broksum.byBroker', { brokerCode: stateBrk.selectedBroker, dateFrom: stateBrk.dateFrom, dateTo: stateBrk.dateTo }],
          ['broksum.list', {}]
        ];
      }
      return [
        ['broksum.tracker', { symbol: stateBrk.symbol, dateFrom: stateBrk.dateFrom, dateTo: stateBrk.dateTo, brokerCode: stateBrk.brokerFilter }],
        ['broksum.list', {}]
      ];
    },
    render: function (ctx) {
      var reqPrimary = stateBrk.viewTab === 'broker'
        ? w.Q('broksum.byBroker', { brokerCode: stateBrk.selectedBroker, dateFrom: stateBrk.dateFrom, dateTo: stateBrk.dateTo })
        : w.Q('broksum.tracker', { symbol: stateBrk.symbol, dateFrom: stateBrk.dateFrom, dateTo: stateBrk.dateTo, brokerCode: stateBrk.brokerFilter });

      return Promise.all([reqPrimary, w.Q('broksum.list', {})]).then(function (all) {
        if (ctx.basi()) return;
        var primaryData = all[0] || {};
        var hist = all[1] || [];
        var brokersList = (w.Sesi.boot && w.Sesi.boot.brokersList && w.Sesi.boot.brokersList.length) ? w.Sesi.boot.brokersList : DEFAULT_BROKERS;
        var idxSugg = buildDatalistOptions('SAHAM_ID');

        function toneBadge(tone) {
          return tone === 'bull' ? 'badge-bull' : (tone === 'bear' ? 'badge-bear' : (tone === 'warn' ? 'badge-warn' : (tone === 'indigo' ? 'badge-indigo' : 'badge-muted')));
        }

        function draw() {
          var isEmiten = stateBrk.viewTab === 'emiten';
          var trk = isEmiten ? primaryData : {};
          var brkView = !isEmiten ? primaryData : {};
          var predStr = String((isEmiten ? trk.mainPrediksi : brkView.mainPrediksi) || 'NETRAL');
          var predCls = predStr.indexOf('AKUM') > -1 ? 'badge-bull' : (predStr.indexOf('SELL') > -1 || predStr.indexOf('DISTRIBUSI') > -1 ? 'badge-bear' : 'badge-warn');
          var r = stateBrk.lastResult;

          ctx.el.innerHTML =
            '<div class="stack">' +
              '<section class="card stack">' +
                '<div class="stack-sm">' +
                  '<h1 class="h1">Analisa Broksum &amp; Pelacak Arus Broker</h1>' +
                  '<p class="muted">Lacak per emiten atau per nama broker: berapa sudah beli, keluar, sisa simpan barang, floating P/L modal, dan rekomendasi saatnya masuk &amp; keluar.</p>' +
                '</div>' +
                '<div class="row">' +
                  '<div class="tabs" role="tablist" aria-label="Mode Pelacak Broksum">' +
                    '<button type="button" class="tab-btn" data-bvt="emiten" aria-selected="' + isEmiten + '">Pelacak Per Emiten</button>' +
                    '<button type="button" class="tab-btn" data-bvt="broker" aria-selected="' + (!isEmiten) + '">Pelacak Per-Broker</button>' +
                  '</div>' +
                  '<button type="button" class="btn btn-sm" id="btn-toggle-input">' + w.ikon('plus', 14) + '<span>' + (stateBrk.showInput ? 'Tutup Input Broksum' : 'Input / Upload Broksum') + '</span></button>' +
                '</div>' +
              '</section>' +

              // Panel Collapsible Input / Upload Broksum
              (stateBrk.showInput ? (
                '<div class="grid-2">' +
                  '<section class="card stack">' +
                    '<div class="row-between"><h2 class="h2">Input / Upload Data Broker Summary</h2>' +
                      '<div class="tabs" role="tablist">' +
                        '<button type="button" class="tab-btn" data-bm="paste" aria-selected="' + (stateBrk.mode === 'paste') + '">Tempel Tabel / CSV</button>' +
                        '<button type="button" class="tab-btn" data-bm="manual" aria-selected="' + (stateBrk.mode === 'manual') + '">Input Manual</button>' +
                        '<button type="button" class="tab-btn" data-bm="ai" aria-selected="' + (stateBrk.mode === 'ai') + '">Screenshot AI</button>' +
                      '</div>' +
                    '</div>' +
                    '<form id="form-broksum" class="stack">' +
                      '<div class="grid-3">' +
                        '<div class="field"><label for="bk-sym">Kode Saham IDX</label><input id="bk-sym" class="input mono" list="et-brk-sugg" value="' + esc(stateBrk.symbol) + '" required placeholder="Mis. BRIS"></div>' +
                        '<div class="field"><label for="bk-date">Tanggal Transaksi</label><input id="bk-date" class="input" type="date" value="' + esc(stateBrk.inputDate) + '" required></div>' +
                        '<div class="field"><label for="bk-nf">Net Foreign (M Rp, Opsional)</label><input id="bk-nf" class="input num" type="number" step="0.1" value="" placeholder="Mis. 14.5"></div>' +
                      '</div>' +
                      (stateBrk.mode === 'paste'
                        ? '<div class="field">' +
                            '<label for="bk-paste">Tempel Tabel Broker Summary dari Stockbit / IPOT / Mirae (Ctrl+C lalu Ctrl+V)</label>' +
                            '<textarea id="bk-paste" class="textarea mono" rows="6" placeholder="Tempel langsung tabel Stockbit (BY | B.Val | B.Lot | B.Avg | SL | S.Val | S.Lot | S.Avg), contoh:\nZP\t18.4 B\t89,120\t208\tYP\t8.1 B\t38,500\t210\nMG\t11.2 B\t53,800\t207\tPD\t5.4 B\t25,900\t211"></textarea>' +
                            '<div id="bk-paste-preview" class="muted" style="font-size:12px">Mendukung copy-paste langsung tabel Stockbit (hingga Top 15 Buyer &amp; Top 15 Seller), satuan T/B/M/K, dan format vertikal/horizontal.</div>' +
                          '</div>'
                        : stateBrk.mode === 'ai'
                          ? '<label class="dropzone" for="bk-file">' + w.ikon('upload', 22) + '<strong>' + (stateBrk.imageB64 ? 'Screenshot Broksum siap dianalisa' : 'Unggah Screenshot Broksum (Stockbit/Mirae/IPOT)') + '</strong><span class="muted" style="font-size:12px">PNG / JPG / WEBP, maks 4 MB</span><input id="bk-file" type="file" accept="image/*" class="sr-only"></label>'
                          : '<div class="stack-sm"><strong>Top 3 Net Buyer (Kode · Val Miliar · Avg Harga ' + esc(stateBrk.symbol) + ')</strong>' +
                              '<div class="grid-3"><input class="input mono" id="b1c" value="" placeholder="Kode (mis. ZP)" aria-label="Buyer 1 Kode"><input class="input num" id="b1v" type="number" step="0.1" value="" placeholder="Val (M Rp)" aria-label="Buyer 1 Val"><input class="input num" id="b1a" type="number" value="" placeholder="Avg Rp (' + (trk.lastPrice || '') + ')" aria-label="Buyer 1 Avg"></div>' +
                              '<div class="grid-3"><input class="input mono" id="b2c" value="" placeholder="Kode (mis. MG)" aria-label="Buyer 2 Kode"><input class="input num" id="b2v" type="number" step="0.1" value="" placeholder="Val (M Rp)" aria-label="Buyer 2 Val"><input class="input num" id="b2a" type="number" value="" placeholder="Avg Rp" aria-label="Buyer 2 Avg"></div>' +
                              '<div class="grid-3"><input class="input mono" id="b3c" value="" placeholder="Kode (mis. BK)" aria-label="Buyer 3 Kode"><input class="input num" id="b3v" type="number" step="0.1" value="" placeholder="Val (M Rp)" aria-label="Buyer 3 Val"><input class="input num" id="b3a" type="number" value="" placeholder="Avg Rp" aria-label="Buyer 3 Avg"></div>' +
                            '</div>' +
                            '<div class="stack-sm"><strong>Top 3 Net Seller (Kode · Val Miliar · Avg Harga)</strong>' +
                              '<div class="grid-3"><input class="input mono" id="s1c" value="" placeholder="Kode (mis. YP)" aria-label="Seller 1 Kode"><input class="input num" id="s1v" type="number" step="0.1" value="" placeholder="Val (M Rp)" aria-label="Seller 1 Val"><input class="input num" id="s1a" type="number" value="" placeholder="Avg Rp" aria-label="Seller 1 Avg"></div>' +
                              '<div class="grid-3"><input class="input mono" id="s2c" value="" placeholder="Kode (mis. PD)" aria-label="Seller 2 Kode"><input class="input num" id="s2v" type="number" step="0.1" value="" placeholder="Val (M Rp)" aria-label="Seller 2 Val"><input class="input num" id="s2a" type="number" value="" placeholder="Avg Rp" aria-label="Seller 2 Avg"></div>' +
                              '<div class="grid-3"><input class="input mono" id="s3c" value="" placeholder="Kode (mis. XL)" aria-label="Seller 3 Kode"><input class="input num" id="s3v" type="number" step="0.1" value="" placeholder="Val (M Rp)" aria-label="Seller 3 Val"><input class="input num" id="s3a" type="number" value="" placeholder="Avg Rp" aria-label="Seller 3 Avg"></div>' +
                            '</div>') +
                      '<button type="submit" class="btn btn-primary btn-block">Analisa &amp; Simpan ke Pelacak</button>' +
                    '</form>' +
                  '</section>' +
                  '<section class="card stack">' +
                    (r ? (
                      '<div class="row-between"><span class="badge ' + (r.statusBandar.indexOf('ACCUMULATION') > -1 ? 'badge-bull' : 'badge-bear') + '">' + esc(r.statusBandar) + '</span><span class="badge badge-indigo num">Konfluensi ' + r.confluenceScore + '/100</span></div>' +
                      '<div class="grid-2"><div class="card card-soft stack-sm" style="padding:12px"><span class="muted" style="font-size:12px">Avg Modal Broker</span><strong class="h2 num">Rp' + Number(r.avgBandarPrice).toLocaleString('id-ID') + '</strong></div><div class="card card-bull stack-sm" style="padding:12px"><span class="text-bull" style="font-size:12px">Area Antre Ngekor</span><strong class="h3 num text-bull">' + esc(r.entryArea) + '</strong></div></div>' +
                      '<p style="background:var(--bg);padding:12px;border-radius:var(--radius-md);border:1px solid var(--border)">' + esc(r.summaryAwam) + '</p>'
                    ) : '<div class="empty-state">' + w.ikon('users', 26) + '<p>Tempel tabel Broker Summary dari Stockbit/sekuritas, isi manual, atau unggah screenshot. Data otomatis tersimpan dan langsung muncul di Pelacak Per Emiten &amp; Pelacak Per-Broker.</p></div>') +
                  '</section>' +
                '</div>'
              ) : '') +

              '<datalist id="et-brk-sugg">' + idxSugg + '</datalist>' +

              (isEmiten ? (
                // === TAB 1: PELACAK PER EMITEN ===
                '<form id="form-trk-filter" class="card stack">' +
                  '<div class="grid-4">' +
                    '<div class="field"><label for="tf-sym">Emiten IDX</label><input id="tf-sym" class="input mono" list="et-brk-sugg" autocomplete="off" value="' + esc(stateBrk.symbol) + '" placeholder="Ketik mis. BRIS" required></div>' +
                    '<div class="field"><label>Periode Tanggal</label><button type="button" class="drp-trigger" id="btn-trk-drp"><span>' + esc(fmtShortDateID(stateBrk.dateFrom) + ' - ' + fmtShortDateID(stateBrk.dateTo)) + '</span><span class="muted">▾</span></button></div>' +
                    '<div class="field"><label for="tf-brk">Filter Broker (Opsional)</label><input id="tf-brk" class="input mono" value="' + esc(stateBrk.brokerFilter) + '" placeholder="Semua (mis. ZP)"></div>' +
                    '<div class="field" style="justify-content:flex-end"><button type="submit" class="btn btn-primary btn-block">' + w.ikon('search', 15) + '<span>Tarik Analisa</span></button></div>' +
                  '</div>' +
                  '<div class="row-between"><span class="badge ' + (trk.hasManualData ? 'badge-bull' : 'badge-indigo') + '">' + esc(trk.dataSourceLabel || 'Data Publik') + '</span><span class="muted" style="font-size:12px">Rentang aktif: ' + esc(fmtShortDateID(trk.dateFrom || stateBrk.dateFrom)) + ' s.d. ' + esc(fmtShortDateID(trk.dateTo || stateBrk.dateTo)) + ' (' + (trk.daysCount || 0) + ' hari bursa)</span></div>' +
                '</form>' +

                '<section class="grid-4">' +
                  '<div class="card card-bull stack-sm"><span class="text-bull" style="font-size:12.5px">Sudah Beli (' + (trk.daysCount || 0) + ' hari)</span><strong class="h1 num text-bull">Rp' + fmtM(trk.totalBuyVal) + ' M</strong><span class="muted" style="font-size:12px">Emiten ' + esc(trk.symbol || stateBrk.symbol) + ' · Harga ' + fmtRp(trk.lastPrice) + '</span></div>' +
                  '<div class="card card-bear stack-sm"><span class="text-bear" style="font-size:12.5px">Sudah Keluar (Jual)</span><strong class="h1 num text-bear">Rp' + fmtM(trk.totalSellVal) + ' M</strong><span class="muted" style="font-size:12px">Periode ' + esc(fmtShortDateID(trk.dateFrom || stateBrk.dateFrom)) + ' s.d. ' + esc(fmtShortDateID(trk.dateTo || stateBrk.dateTo)) + '</span></div>' +
                  '<div class="card card-soft stack-sm"><span style="font-size:12.5px">Masih Menyimpan (Net)</span><strong class="h1 num" style="color:' + ((trk.netHoldVal || 0) >= 0 ? 'var(--bull-text)' : 'var(--bear-text)') + '">' + ((trk.netHoldVal || 0) >= 0 ? '+' : '') + fmtM(trk.netHoldVal) + ' M</strong><span class="muted" style="font-size:12px">' + (trk.topHolder ? 'Holder Terbesar: ' + trk.topHolder.code + ' (+' + fmtM(trk.topHolder.netHold) + 'M)' : 'Aliran seimbang') + '</span></div>' +
                  '<div class="card stack-sm"><span class="muted" style="font-size:12.5px">Prediksi Aksi Broker</span><div><span class="badge ' + predCls + '" style="font-size:12.5px;padding:6px 10px">' + esc(predStr) + '</span></div><span class="muted" style="font-size:12px">Berbasis retensi barang &amp; floating P/L</span></div>' +
                '</section>' +

                '<section class="grid-2">' +
                  '<div class="card card-bull stack-sm"><div class="row-between"><strong class="text-bull">Rekomendasi Saatnya Masuk (Ngekor)</strong><span class="badge badge-bull">ENTRY PLAN</span></div><p style="font-size:13.5px">' + esc(trk.rekomendasiMasuk) + '</p></div>' +
                  '<div class="card card-bear stack-sm"><div class="row-between"><strong class="text-bear">Rekomendasi Saatnya Keluar (TP / Cut)</strong><span class="badge badge-bear">EXIT PLAN</span></div><p style="font-size:13.5px">' + esc(trk.rekomendasiKeluar) + '</p></div>' +
                '</section>' +

                '<div class="grid-2">' +
                  '<section class="card stack"><h2 class="h2">Grafik Beli vs Keluar &amp; Sisa Barang Per Broker</h2><div id="brk-bar-chart" class="chart-box"></div></section>' +
                  '<section class="card stack"><h2 class="h2">Kurva Akumulasi Kumulatif (' + esc(trk.symbol || stateBrk.symbol) + ' · ' + (trk.dailySeries ? trk.dailySeries.length : 0) + ' Hari)</h2><div id="brk-line-chart" class="chart-box"></div></section>' +
                '</div>' +

                '<section class="card stack">' +
                  '<div class="row-between"><h2 class="h2">Rincian Inventory &amp; Prediksi Per Broker (' + (trk.brokers || []).length + ' Broker)</h2><button type="button" class="btn btn-sm" data-open-an="SAHAM_ID|' + esc(trk.symbol || stateBrk.symbol) + '|SWING">Buka Chart ' + esc(trk.symbol || stateBrk.symbol) + '</button></div>' +
                  ((trk.brokers && trk.brokers.length)
                    ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Broker</th><th>Sudah Beli</th><th>Keluar</th><th>Masih Simpan</th><th>Avg Modal</th><th>Floating</th><th>Area Akum / Target Sell</th><th>Saat Masuk &amp; Keluar</th><th>Prediksi</th></tr></thead><tbody>' +
                        trk.brokers.map(function (b) {
                          return '<tr><td><strong class="mono" style="font-size:14px">' + esc(b.code) + '</strong><br><span class="muted" style="font-size:11px">' + b.buyDays + 'h beli · ' + b.sellDays + 'h jual</span></td>' +
                            '<td class="num text-bull">Rp' + fmtM(b.buyVal) + 'M</td>' +
                            '<td class="num text-bear">Rp' + fmtM(b.sellVal) + 'M</td>' +
                            '<td class="num"><strong style="color:' + (b.netHold >= 0 ? 'var(--bull-text)' : 'var(--bear-text)') + '">' + (b.netHold >= 0 ? '+' : '') + fmtM(b.netHold) + 'M</strong><br><span class="muted" style="font-size:11px">Retensi ' + b.retentionPct + '% · ' + (b.estLotHold >= 0 ? '+' : '') + Number(b.estLotHold || 0).toLocaleString('id-ID') + ' lot</span></td>' +
                            '<td class="num">' + (b.avgBuyPrice ? fmtRp(b.avgBuyPrice) : '-') + '</td>' +
                            '<td class="num"><span class="badge ' + (b.floatingPct >= 0 ? 'badge-bull' : 'badge-bear') + '">' + (b.floatingPct >= 0 ? '+' : '') + b.floatingPct + '%</span></td>' +
                            '<td style="font-size:12px">Akum: <b>' + esc(b.areaAkumEst) + '</b><br>Target: <b>' + (b.targetSellEst ? fmtRp(b.targetSellEst) : '-') + '</b></td>' +
                            '<td style="font-size:11.5px;max-width:210px;white-space:normal"><span class="text-bull"><b>Masuk:</b> ' + esc(b.saatMasuk || '-') + '</span><br><span class="text-bear"><b>Keluar:</b> ' + esc(b.saatKeluar || '-') + '</span></td>' +
                            '<td><span class="badge ' + toneBadge(b.prediksiTone) + '">' + esc(b.prediksi) + '</span><br><span class="muted" style="font-size:11px;display:block;max-width:190px;white-space:normal">' + esc(b.alasan) + '</span></td></tr>';
                        }).join('') +
                      '</tbody></table></div>'
                    : '<div class="empty-state"><p>Belum ada data broksum untuk filter tanggal ini. Coba perluas rentang tanggal atau tempel data Stockbit.</p></div>') +
                '</section>'
              ) : (
                // === TAB 2: PELACAK PER-BROKER (95 AB RESMI BEI) ===
                '<form id="form-bybrk-filter" class="card stack">' +
                  '<div class="grid-4">' +
                    '<div class="field"><label for="bb-search">Cari Kode / Nama Broker (' + brokersList.length + ' AB BEI)</label><input id="bb-search" class="input mono" list="et-all-brokers" value="' + esc(stateBrk.selectedBroker) + '" placeholder="Ketik kode/nama (mis. MG, ZP)" autocomplete="off"><datalist id="et-all-brokers">' +
                      brokersList.map(function (br) {
                        return '<option value="' + esc(br.code) + '">' + esc(br.code + ' - ' + br.nama + ' (' + br.tipe + ')') + '</option>';
                      }).join('') +
                    '</datalist></div>' +
                    '<div class="field"><label for="bb-code">Daftar Resmi Anggota Bursa BEI</label><select id="bb-code" class="select">' +
                      brokersList.map(function (br) {
                        return '<option value="' + esc(br.code) + '"' + (stateBrk.selectedBroker === br.code ? ' selected' : '') + '>' + esc(br.code + ' - ' + br.nama) + '</option>';
                      }).join('') +
                    '</select></div>' +
                    '<div class="field"><label>Periode Tanggal</label><button type="button" class="drp-trigger" id="btn-byb-drp"><span>' + esc(fmtShortDateID(stateBrk.dateFrom) + ' - ' + fmtShortDateID(stateBrk.dateTo)) + '</span><span class="muted">▾</span></button></div>' +
                    '<div class="field" style="justify-content:flex-end"><button type="submit" class="btn btn-primary btn-block">' + w.ikon('search', 15) + '<span>Lacak Broker</span></button></div>' +
                  '</div>' +
                  '<div class="row-between">' +
                    '<div class="row">' +
                      '<span class="badge badge-indigo">' + esc(brkView.brokerCode || stateBrk.selectedBroker) + ' · ' + esc(brkView.brokerName || 'Broker IDX') + '</span>' +
                      '<span class="badge badge-muted">' + esc(brkView.brokerType || 'Umum') + '</span>' +
                      '<span class="muted" style="font-size:12px">Periode ' + esc(fmtShortDateID(brkView.dateFrom || stateBrk.dateFrom)) + ' s.d. ' + esc(fmtShortDateID(brkView.dateTo || stateBrk.dateTo)) + '</span>' +
                    '</div>' +
                    '<div class="row">' +
                      '<span class="badge ' + (brkView.hasManualData ? 'badge-bull' : 'badge-warn') + '">' + esc(brkView.dataSourceLabel || '') + '</span>' +
                      (!brkView.hasManualData ? '<button type="button" class="btn btn-calm btn-sm" id="btn-paste-stockbit">Tempel Data Stockbit ' + esc(brkView.brokerCode || stateBrk.selectedBroker) + '</button>' : '') +
                    '</div>' +
                  '</div>' +
                '</form>' +

                '<section class="grid-4">' +
                  '<div class="card card-bull stack-sm"><span class="text-bull" style="font-size:12.5px">Total Beli Broker ' + esc(brkView.brokerCode || stateBrk.selectedBroker) + '</span><strong class="h1 num text-bull">Rp' + fmtM(brkView.totalBuyVal) + ' M</strong><span class="muted" style="font-size:12px">Pada ' + (brkView.emiten ? brkView.emiten.length : 0) + ' emiten terpantau</span></div>' +
                  '<div class="card card-bear stack-sm"><span class="text-bear" style="font-size:12.5px">Total Keluar (Jual)</span><strong class="h1 num text-bear">Rp' + fmtM(brkView.totalSellVal) + ' M</strong><span class="muted" style="font-size:12px">Rentang ' + esc(fmtShortDateID(brkView.dateFrom || stateBrk.dateFrom)) + ' s.d. ' + esc(fmtShortDateID(brkView.dateTo || stateBrk.dateTo)) + '</span></div>' +
                  '<div class="card card-soft stack-sm"><span style="font-size:12.5px">Net Simpan Barang</span><strong class="h1 num" style="color:' + ((brkView.netHoldVal || 0) >= 0 ? 'var(--bull-text)' : 'var(--bear-text)') + '">' + ((brkView.netHoldVal || 0) >= 0 ? '+' : '') + fmtM(brkView.netHoldVal) + ' M</strong><span class="muted" style="font-size:12px">' + (brkView.topPick ? 'Top Emiten: ' + brkView.topPick.symbol + ' (+' + fmtM(brkView.topPick.netHold) + 'M)' : 'Belum ada dominasi net buy') + '</span></div>' +
                  '<div class="card stack-sm"><span class="muted" style="font-size:12.5px">Status Aksi Broker</span><div><span class="badge ' + predCls + '" style="font-size:12.5px;padding:6px 10px">' + esc(predStr) + '</span></div><span class="muted" style="font-size:12px">Lintas Blue Chip, Mid &amp; Small Cap</span></div>' +
                '</section>' +

                '<section class="grid-2">' +
                  '<div class="card card-bull stack-sm"><div class="row-between"><strong class="text-bull">Rekomendasi Saatnya Masuk (Ngekor ' + esc(brkView.brokerCode || stateBrk.selectedBroker) + ')</strong><span class="badge badge-bull">ENTRY PLAN</span></div><p style="font-size:13.5px">' + esc(brkView.rekomendasiMasuk) + '</p></div>' +
                  '<div class="card card-bear stack-sm"><div class="row-between"><strong class="text-bear">Rekomendasi Saatnya Keluar</strong><span class="badge badge-bear">EXIT PLAN</span></div><p style="font-size:13.5px">' + esc(brkView.rekomendasiKeluar) + '</p></div>' +
                '</section>' +

                '<div class="grid-2">' +
                  '<section class="card stack"><h2 class="h2">Grafik Beli vs Keluar &amp; Sisa Per Emiten (' + esc(brkView.brokerCode || stateBrk.selectedBroker) + ')</h2><div id="bybrk-bar-chart" class="chart-box"></div></section>' +
                  '<section class="card stack"><h2 class="h2">Kurva Akumulasi Kumulatif Broker ' + esc(brkView.brokerCode || stateBrk.selectedBroker) + '</h2><div id="bybrk-line-chart" class="chart-box"></div></section>' +
                '</div>' +

                '<section class="card stack">' +
                  '<h2 class="h2">Daftar Emiten yang Dibeli &amp; Disimpan Broker ' + esc(brkView.brokerCode || stateBrk.selectedBroker) + ' (' + (brkView.emiten || []).length + ' Emiten)</h2>' +
                  ((brkView.emiten && brkView.emiten.length)
                    ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Emiten</th><th>Sudah Beli</th><th>Keluar</th><th>Masih Simpan</th><th>Avg Modal</th><th>Floating</th><th>Area Akum / Target Sell</th><th>Saat Masuk &amp; Keluar</th><th>Prediksi</th><th>Aksi</th></tr></thead><tbody>' +
                        brkView.emiten.map(function (em) {
                          return '<tr><td><strong class="mono" style="font-size:14px">' + esc(em.symbol) + '</strong><br><span class="badge badge-muted" style="font-size:10.5px">' + esc(tierLabel(em.capTier)) + '</span></td>' +
                            '<td class="num text-bull">Rp' + fmtM(em.buyVal) + 'M</td>' +
                            '<td class="num text-bear">Rp' + fmtM(em.sellVal) + 'M</td>' +
                            '<td class="num"><strong style="color:' + (em.netHold >= 0 ? 'var(--bull-text)' : 'var(--bear-text)') + '">' + (em.netHold >= 0 ? '+' : '') + fmtM(em.netHold) + 'M</strong><br><span class="muted" style="font-size:11px">Retensi ' + em.retentionPct + '% · ' + (em.estLotHold >= 0 ? '+' : '') + Number(em.estLotHold || 0).toLocaleString('id-ID') + ' lot</span></td>' +
                            '<td class="num">' + (em.avgBuyPrice ? fmtRp(em.avgBuyPrice) : '-') + '</td>' +
                            '<td class="num"><span class="badge ' + (em.floatingPct >= 0 ? 'badge-bull' : 'badge-bear') + '">' + (em.floatingPct >= 0 ? '+' : '') + em.floatingPct + '%</span></td>' +
                            '<td style="font-size:12px">Akum: <b>' + esc(em.areaAkumEst) + '</b><br>Target: <b>' + (em.targetSellEst ? fmtRp(em.targetSellEst) : '-') + '</b></td>' +
                            '<td style="font-size:11.5px;max-width:200px;white-space:normal"><span class="text-bull"><b>Masuk:</b> ' + esc(em.saatMasuk || '-') + '</span><br><span class="text-bear"><b>Keluar:</b> ' + esc(em.saatKeluar || '-') + '</span></td>' +
                            '<td><span class="badge ' + toneBadge(em.prediksiTone) + '">' + esc(em.prediksi) + '</span></td>' +
                            '<td><button type="button" class="btn btn-sm" data-open-an="SAHAM_ID|' + esc(em.symbol) + '|SWING">Analisa</button></td></tr>';
                        }).join('') +
                      '</tbody></table></div>'
                    : '<div class="empty-state"><p>Belum ada data arus broker untuk periode tanggal ini.</p></div>') +
                '</section>'
              )) +

              '<section class="card stack">' +
                '<h2 class="h2">Arsip Data Broksum Tersimpan (' + hist.length + ')</h2>' +
                (hist.length
                  ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Tanggal</th><th>Saham</th><th>Status</th><th>Avg Broker</th><th>Area Entry</th><th>Konfluensi</th><th>Aksi</th></tr></thead><tbody>' +
                      hist.slice(0, 20).map(function (h) {
                        return '<tr><td class="mono">' + esc(h.trade_date) + '</td><td><strong>' + esc(h.symbol) + '</strong></td><td><span class="badge ' + (String(h.status_bandar).indexOf('ACCUMULATION') > -1 ? 'badge-bull' : 'badge-bear') + '">' + esc(h.status_bandar) + '</span></td><td class="num">Rp' + Number(h.avg_bandar_price || 0).toLocaleString('id-ID') + '</td><td class="num">' + esc(h.entry_area) + '</td><td class="num"><strong>' + h.confluence_score + '%</strong></td><td><button type="button" class="btn btn-sm btn-danger-ghost" data-del-brk="' + esc(h.id) + '" aria-label="Hapus arsip broksum">' + w.ikon('trash', 15) + '</button></td></tr>';
                      }).join('') +
                    '</tbody></table></div>'
                  : '<div class="empty-state"><p>Belum ada arsip Broksum tersimpan. Klik "Input / Upload Broksum" untuk menambahkan data dari Stockbit/sekuritas.</p></div>') +
              '</section>' +
            '</div>';

          if (isEmiten) {
            w.ChartUI.renderBroksumInventoryBar(ctx.el.querySelector('#brk-bar-chart'), trk.brokers, 'code');
            w.ChartUI.renderBroksumCumulativeLine(ctx.el.querySelector('#brk-line-chart'), trk.dailySeries);
          } else {
            w.ChartUI.renderBroksumInventoryBar(ctx.el.querySelector('#bybrk-bar-chart'), brkView.emiten, 'symbol');
            w.ChartUI.renderBroksumCumulativeLine(ctx.el.querySelector('#bybrk-line-chart'), brkView.dailySeries);
          }

          ctx.el.querySelectorAll('[data-bvt]').forEach(function (b) {
            b.addEventListener('click', function () {
              stateBrk.viewTab = b.getAttribute('data-bvt');
              w.Router.muatUlang();
            });
          });
          var bTog = ctx.el.querySelector('#btn-toggle-input');
          if (bTog) bTog.addEventListener('click', function () { stateBrk.showInput = !stateBrk.showInput; draw(); });

          var bPasteStk = ctx.el.querySelector('#btn-paste-stockbit');
          if (bPasteStk) bPasteStk.addEventListener('click', function () { stateBrk.showInput = true; stateBrk.mode = 'paste'; draw(); });

          // Live preview parser saat menempel tabel Stockbit
          var taPaste = ctx.el.querySelector('#bk-paste');
          var prevBox = ctx.el.querySelector('#bk-paste-preview');
          if (taPaste && prevBox) {
            taPaste.addEventListener('input', function () {
              var parsed = parseBroksumPaste(taPaste.value, trk.lastPrice || 0);
              if (!taPaste.value.trim()) {
                prevBox.textContent = 'Mendukung copy-paste langsung tabel Stockbit (hingga Top 15 Buyer & Top 15 Seller), satuan T/B/M/K, dan format vertikal/horizontal.';
                return;
              }
              if (!parsed.buyers.length && !parsed.sellers.length) {
                prevBox.innerHTML = '<span class="text-bear">Format belum terbaca. Pastikan menyalin kolom Kode Broker, Value (B/M), dan Avg.</span>';
                return;
              }
              var bTxt = parsed.buyers.slice(0, 4).map(function (x) { return x.code + ' ' + x.val + 'M @' + x.avg; }).join(', ');
              var sTxt = parsed.sellers.slice(0, 4).map(function (x) { return x.code + ' ' + x.val + 'M @' + x.avg; }).join(', ');
              prevBox.innerHTML = '<span class="text-bull"><strong>Terbaca ' + parsed.buyers.length + ' Buyer</strong> (' + esc(bTxt) + ')</span> · <span class="text-bear"><strong>' + parsed.sellers.length + ' Seller</strong> (' + esc(sTxt) + ')</span>';
            });
          }

          var openDrp = function () {
            openDateRangePicker({
              dateFrom: stateBrk.dateFrom,
              dateTo: stateBrk.dateTo,
              preset: stateBrk.datePreset,
              onApply: function (res) {
                stateBrk.dateFrom = res.dateFrom;
                stateBrk.dateTo = res.dateTo;
                stateBrk.datePreset = res.preset;
                w.Router.muatUlang();
              }
            });
          };
          var bTrkDrp = ctx.el.querySelector('#btn-trk-drp');
          if (bTrkDrp) bTrkDrp.addEventListener('click', openDrp);
          var bBybDrp = ctx.el.querySelector('#btn-byb-drp');
          if (bBybDrp) bBybDrp.addEventListener('click', openDrp);

          var fTrk = ctx.el.querySelector('#form-trk-filter');
          if (fTrk) fTrk.addEventListener('submit', function (e) {
            e.preventDefault();
            stateBrk.symbol = ctx.el.querySelector('#tf-sym').value.trim().toUpperCase() || 'BRIS';
            stateBrk.brokerFilter = ctx.el.querySelector('#tf-brk').value.trim().toUpperCase();
            w.Router.muatUlang();
          });

          var bbSearch = ctx.el.querySelector('#bb-search');
          var bbSelect = ctx.el.querySelector('#bb-code');
          if (bbSearch && bbSelect) {
            bbSearch.addEventListener('change', function () {
              var cd = bbSearch.value.trim().toUpperCase().slice(0, 2);
              if (cd) { bbSelect.value = cd; stateBrk.selectedBroker = cd; w.Router.muatUlang(); }
            });
            bbSelect.addEventListener('change', function () {
              bbSearch.value = bbSelect.value;
            });
          }
          var fByB = ctx.el.querySelector('#form-bybrk-filter');
          if (fByB) fByB.addEventListener('submit', function (e) {
            e.preventDefault();
            var typed = (bbSearch && bbSearch.value.trim().toUpperCase().slice(0, 2)) || '';
            stateBrk.selectedBroker = typed || (bbSelect ? bbSelect.value : 'ZP');
            w.Router.muatUlang();
          });

          ctx.el.querySelectorAll('[data-open-an]').forEach(function (b) {
            b.addEventListener('click', function () {
              var p = b.getAttribute('data-open-an').split('|');
              bukaAnalisaUntuk(p[0], p[1], p[2]);
            });
          });
          ctx.el.querySelectorAll('[data-del-brk]').forEach(function (b) {
            b.addEventListener('click', function () {
              w.T('broksum.delete', { id: b.getAttribute('data-del-brk') }, {
                sesudah: [
                  ['broksum.tracker', { symbol: stateBrk.symbol, dateFrom: stateBrk.dateFrom, dateTo: stateBrk.dateTo, brokerCode: stateBrk.brokerFilter }],
                  ['broksum.byBroker', { brokerCode: stateBrk.selectedBroker, dateFrom: stateBrk.dateFrom, dateTo: stateBrk.dateTo }],
                  ['broksum.list', {}]
                ]
              }).then(function () {
                w.UI.toast('Arsip Broksum dihapus & pelacak diperbarui.', 'ok');
                w.Router.muatUlang();
              }).catch(function (er) { w.UI.toast(er.message, 'err'); });
            });
          });

          ctx.el.querySelectorAll('[data-bm]').forEach(function (b) {
            b.addEventListener('click', function () { stateBrk.mode = b.getAttribute('data-bm'); draw(); });
          });
          var bf = ctx.el.querySelector('#bk-file');
          if (bf) bf.addEventListener('change', function () {
            var f = bf.files && bf.files[0]; if (!f) return;
            var rd = new FileReader();
            rd.onload = function () { stateBrk.imageB64 = rd.result; stateBrk.mime = f.type; draw(); };
            rd.readAsDataURL(f);
          });
          var fb = ctx.el.querySelector('#form-broksum');
          if (fb) fb.addEventListener('submit', function (e) {
            e.preventDefault();
            stateBrk.symbol = ctx.el.querySelector('#bk-sym').value.trim().toUpperCase();
            stateBrk.inputDate = ctx.el.querySelector('#bk-date').value || todayISO;
            var pl = { symbol: stateBrk.symbol, tradeDate: stateBrk.inputDate, netForeign: Number(ctx.el.querySelector('#bk-nf').value || 0) };
            if (stateBrk.mode === 'paste') {
              var parsedP = parseBroksumPaste(ctx.el.querySelector('#bk-paste').value, trk.lastPrice || 0);
              if (!parsedP.buyers.length && !parsedP.sellers.length) {
                w.UI.toast('Format tabel Stockbit belum terbaca. Salin baris Kode Broker, Val (B/M), dan Avg lalu tempel ulang.', 'warn');
                return;
              }
              pl.buyers = parsedP.buyers;
              pl.sellers = parsedP.sellers;
            } else if (stateBrk.mode === 'ai') {
              pl.imageBase64 = stateBrk.imageB64; pl.mimeType = stateBrk.mime;
            } else {
              pl.buyers = [1, 2, 3].map(function (i) {
                return { code: ctx.el.querySelector('#b' + i + 'c').value.trim().toUpperCase(), val: Number(ctx.el.querySelector('#b' + i + 'v').value || 0), avg: Number(ctx.el.querySelector('#b' + i + 'a').value || 0) };
              }).filter(function (x) { return x.code && x.val > 0; });
              pl.sellers = [1, 2, 3].map(function (i) {
                return { code: ctx.el.querySelector('#s' + i + 'c').value.trim().toUpperCase(), val: Number(ctx.el.querySelector('#s' + i + 'v').value || 0), avg: Number(ctx.el.querySelector('#s' + i + 'a').value || 0) };
              }).filter(function (x) { return x.code && x.val > 0; });
            }
            var afterBrk = [
              ['broksum.tracker', { symbol: stateBrk.symbol, dateFrom: stateBrk.dateFrom, dateTo: stateBrk.dateTo, brokerCode: stateBrk.brokerFilter }],
              ['broksum.byBroker', { brokerCode: stateBrk.selectedBroker, dateFrom: stateBrk.dateFrom, dateTo: stateBrk.dateTo }],
              ['broksum.list', {}]
            ];
            w.T('broksum.analyze', pl, { sesudah: afterBrk }).then(function (res) {
              stateBrk.lastResult = res;
              stateBrk.showInput = false;
              w.UI.toast('Broksum ' + res.symbol + ' (' + res.tradeDate + ') tersimpan & pelacak diperbarui.', 'ok');
              w.Router.muatUlang();
            }).catch(function (er) { w.UI.toast(er.message, 'err'); });
          });
        }
        draw();
      });
    }
  };

  // ==========================================================================
  // HALAMAN 5: ANALISA CHART AI VISION (BEBAS API KEY WAJIB)
  // ==========================================================================
  function compressChartImage(file, cb) {
    var rd = new FileReader();
    rd.onload = function () {
      var img = new Image();
      img.onload = function () {
        var maxW = 960;
        var scale = img.width > maxW ? (maxW / img.width) : 1;
        var c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        var ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, c.width, c.height);
        cb(c.toDataURL('image/jpeg', 0.78), 'image/jpeg');
      };
      img.onerror = function () { cb(rd.result, file.type || 'image/png'); };
      img.src = rd.result;
    };
    rd.readAsDataURL(file);
  }

  var stateChartAI = { market: 'SAHAM_ID', symbol: 'BBCA', timeframe: 'D1', imgB64: '', mime: '', result: null };

  var PageChartAI = {
    judul: 'Analisa Chart AI',
    muat: function () { return []; },
    render: function (ctx) {
      function draw() {
        var r = stateChartAI.result;
        var sugg = buildDatalistOptions(stateChartAI.market);
        ctx.el.innerHTML =
          '<div class="stack">' +
            '<section class="card stack-sm"><h1 class="h1">Analisa Chart &amp; Validasi Data Publik</h1><p class="muted">Unggah screenshot chart dari sekuritas atau TradingView. Gambar otomatis dikompresi agar pembacaan Gemini Vision AI cepat dan akurat, lalu divalidasi silang ke data pasar real-time.</p></section>' +
            '<div class="grid-2">' +
              '<form id="form-chart-ai" class="card stack">' +
                '<label class="dropzone" for="cai-file">' +
                  w.ikon('scan', 24) +
                  '<strong>' + (stateChartAI.imgB64 ? 'Gambar chart siap dianalisa' : 'Pilih atau seret gambar chart ke sini') + '</strong>' +
                  '<span class="muted" style="font-size:12px">PNG / JPG / WEBP, otomatis dioptimasi untuk AI</span>' +
                  (stateChartAI.imgB64 ? '<img class="preview" src="' + stateChartAI.imgB64 + '" alt="Pratinjau chart">' : '') +
                  '<input id="cai-file" type="file" accept="image/*" class="sr-only">' +
                '</label>' +
                '<div class="grid-3">' +
                  '<div class="field"><label for="cai-mk">Market</label><select id="cai-mk" class="select">' + MARKETS.map(function (m) { return '<option value="' + m.id + '"' + (stateChartAI.market === m.id ? ' selected' : '') + '>' + m.label + '</option>'; }).join('') + '</select></div>' +
                  '<div class="field"><label for="cai-sym">Instrumen</label><input id="cai-sym" class="input mono" list="et-cai-sugg" autocomplete="off" value="' + esc(stateChartAI.symbol) + '" required><datalist id="et-cai-sugg">' + sugg + '</datalist></div>' +
                  '<div class="field"><label for="cai-tf">Timeframe</label><select id="cai-tf" class="select">' + ['M15', 'H1', 'H4', 'D1', 'W1'].map(function (t) { return '<option' + (stateChartAI.timeframe === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div>' +
                '</div>' +
                '<button type="submit" class="btn btn-primary btn-block" id="btn-run-cai">' + w.ikon('scan', 16) + '<span>Analisa Chart Sekarang</span></button>' +
              '</form>' +
              '<section class="card stack">' +
                (r ? (
                  '<div class="row-between" style="flex-wrap:wrap;gap:6px"><h2 class="h2">Hasil Ekstraksi &amp; Validasi Silang</h2><span class="badge ' + (r.aiPowered ? 'badge-bull' : 'badge-indigo') + '">' + (r.aiPowered ? ('Gemini AI (' + esc(r.aiModel || 'Flash') + ')') : 'Validasi Data Publik') + '</span></div>' +
                  (r.aiWarning ? '<div class="alert-box" style="font-size:12px">' + w.ikon('alert', 15) + '<span>' + esc(r.aiWarning) + '</span></div>' : '') +
                  '<div class="grid-2">' +
                    '<div class="card stack-sm" style="padding:12px"><span class="muted" style="font-size:12px">Pola Terdeteksi</span><strong>' + esc(r.aiExtraction.pattern || '-') + '</strong></div>' +
                    '<div class="card stack-sm" style="padding:12px"><span class="muted" style="font-size:12px">Tren &amp; Harga Aktual</span><strong class="num">' + esc(r.aiExtraction.trend) + ' · ' + esc(r.aiExtraction.lastPrice) + '</strong></div>' +
                    '<div class="card stack-sm" style="padding:12px"><span class="muted" style="font-size:12px">Support Terbaca</span><strong class="num text-bull">' + esc(r.aiExtraction.support || '-') + '</strong></div>' +
                    '<div class="card stack-sm" style="padding:12px"><span class="muted" style="font-size:12px">Resistance Terbaca</span><strong class="num text-bear">' + esc(r.aiExtraction.resistance || '-') + '</strong></div>' +
                  '</div>' +
                  '<p style="font-size:13px">' + esc(r.aiExtraction.notes || '') + '</p>' +
                  (r.crossCheck ? '<div class="card card-bull stack-sm" style="padding:12px"><strong>Validasi Engine Deterministik: ' + esc(r.crossCheck.statusLabel) + ' (Grade ' + esc(r.crossCheck.grade) + ')</strong><span class="num">Entry ' + r.crossCheck.entry + ' · SL ' + r.crossCheck.sl + ' · TP1 ' + r.crossCheck.tp1 + '</span></div>' : '')
                ) : '<div class="empty-state">' + w.ikon('scan', 28) + '<p>Unggah screenshot chart di sebelah kiri untuk memulai pembacaan level dan validasi silang.</p></div>') +
              '</section>' +
            '</div>' +
          '</div>';

        var cf = ctx.el.querySelector('#cai-file');
        if (cf) cf.addEventListener('change', function () {
          var f = cf.files && cf.files[0]; if (!f) return;
          compressChartImage(f, function (b64, mime) {
            stateChartAI.imgB64 = b64; stateChartAI.mime = mime; draw();
          });
        });
        var mkSel = ctx.el.querySelector('#cai-mk');
        if (mkSel) mkSel.addEventListener('change', function () { stateChartAI.market = mkSel.value; draw(); });
        var form = ctx.el.querySelector('#form-chart-ai');
        if (form) form.addEventListener('submit', function (e) {
          e.preventDefault();
          if (!stateChartAI.imgB64) { w.UI.toast('Pilih file gambar chart terlebih dahulu.', 'warn'); return; }
          var btn = ctx.el.querySelector('#btn-run-cai');
          if (btn) { btn.disabled = true; btn.textContent = 'Menganalisa Chart...'; }
          stateChartAI.market = ctx.el.querySelector('#cai-mk').value;
          stateChartAI.symbol = ctx.el.querySelector('#cai-sym').value.trim().toUpperCase();
          stateChartAI.timeframe = ctx.el.querySelector('#cai-tf').value;
          w.T('analyze.chart', { market: stateChartAI.market, symbol: stateChartAI.symbol, timeframe: stateChartAI.timeframe, imageBase64: stateChartAI.imgB64, mimeType: stateChartAI.mime }, { batasMs: 65000 })
            .then(function (res) { stateChartAI.result = res; draw(); })
            .catch(function (er) { w.UI.toast(er.message, 'err'); if (btn) { btn.disabled = false; btn.textContent = 'Analisa Chart Sekarang'; } });
        });
      }
      draw();
      return Promise.resolve();
    }
  };

  // ==========================================================================
  // HALAMAN BARU: PERBANDINGAN MULTI-EMITEN (COMPARE 2-3 SAHAM SEKALIGUS)
  // ==========================================================================
  var stateCmp = { market: 'SAHAM_ID', style: 'SWING', sym1: 'BBCA', sym2: 'BMRI', sym3: 'BBRI', result: null };

  var PageCompare = {
    judul: 'Bandingkan Emiten',
    muat: function () { return []; },
    render: function (ctx) {
      function runCompare() {
        var btn = ctx.el.querySelector('#btn-run-cmp');
        if (btn) { btn.disabled = true; btn.textContent = 'Membandingkan Live...'; }
        var syms = [stateCmp.sym1, stateCmp.sym2, stateCmp.sym3].filter(Boolean);
        w.API.panggil('analyze.compare', { market: stateCmp.market, style: stateCmp.style, symbols: syms }).then(function (res) {
          if (ctx.basi()) return;
          stateCmp.result = res;
          draw();
        }).catch(function (er) {
          w.UI.toast(er.message, 'err');
          if (btn) { btn.disabled = false; btn.textContent = 'Bandingkan Sekarang'; }
        });
      }

      function draw() {
        var r = stateCmp.result;
        var sugg = buildDatalistOptions(stateCmp.market);
        ctx.el.innerHTML =
          '<div class="stack">' +
            '<section class="card stack">' +
              '<div class="stack-sm"><h1 class="h1">Perbandingan Multi-Emiten</h1><p class="muted">Bandingkan 2 hingga 3 saham atau aset secara berdampingan: skor teknikal, valuasi fundamental (PER/PBV/ROE), momentum, dan Risk/Reward.</p></div>' +
              '<form id="form-compare" class="stack">' +
                '<div class="grid-5">' +
                  '<div class="field"><label for="cmp-mk">Market</label><select id="cmp-mk" class="select">' + MARKETS.map(function (m) { return '<option value="' + m.id + '"' + (stateCmp.market === m.id ? ' selected' : '') + '>' + m.label + '</option>'; }).join('') + '</select></div>' +
                  '<div class="field"><label for="cmp-st">Gaya Trading</label><select id="cmp-st" class="select">' +
                    '<option value="SWING"' + (stateCmp.style === 'SWING' ? ' selected' : '') + '>Swing (1-5 Hari)</option>' +
                    '<option value="BSJP"' + (stateCmp.style === 'BSJP' ? ' selected' : '') + '>BSJP (Sore-Pagi)</option>' +
                    '<option value="BPJS"' + (stateCmp.style === 'BPJS' ? ' selected' : '') + '>BPJS (Pagi-Sore)</option>' +
                    '<option value="DAYTRADE"' + (stateCmp.style === 'DAYTRADE' ? ' selected' : '') + '>Day Trade (H1)</option>' +
                    '<option value="POSITION"' + (stateCmp.style === 'POSITION' ? ' selected' : '') + '>Position (Minggu-Bulanan)</option>' +
                  '</select></div>' +
                  '<div class="field"><label for="cmp-s1">Emiten 1</label><input id="cmp-s1" class="input mono" list="et-cmp-sugg" autocomplete="off" value="' + esc(stateCmp.sym1) + '" required></div>' +
                  '<div class="field"><label for="cmp-s2">Emiten 2</label><input id="cmp-s2" class="input mono" list="et-cmp-sugg" autocomplete="off" value="' + esc(stateCmp.sym2) + '" required></div>' +
                  '<div class="field"><label for="cmp-s3">Emiten 3 (Opsional)</label><input id="cmp-s3" class="input mono" list="et-cmp-sugg" autocomplete="off" value="' + esc(stateCmp.sym3) + '" placeholder="Opsional"></div>' +
                '</div>' +
                '<datalist id="et-cmp-sugg">' + sugg + '</datalist>' +
                '<div><button type="submit" id="btn-run-cmp" class="btn btn-primary">' + w.ikon('compare', 16) + '<span>Bandingkan Sekarang</span></button></div>' +
              '</form>' +
            '</section>' +

            (r && r.winner ? '<section class="card card-bull stack-sm"><div class="row-between"><strong class="text-bull">Unggulan Terbaik: ' + esc(r.winner.symbol) + ' (Grade ' + esc(r.winner.grade) + ' · ' + r.winner.score + '%)</strong><span class="badge badge-bull">' + esc(r.winner.direction) + '</span></div><p style="font-size:13.5px">' + esc(r.winner.alasan) + '</p></section>' : '') +

            (r && r.items && r.items.length ? (
              '<section class="card stack">' +
                '<h2 class="h2">Tabel Perbandingan Side-by-Side</h2>' +
                '<div class="table-wrap"><table class="tbl"><thead><tr><th>Emiten</th><th>Tingkatan &amp; Sektor</th><th>Harga &amp; %</th><th>Arah &amp; Skor</th><th>RSI / RVOL</th><th>PER / PBV / ROE</th><th>Entry / SL / TP1</th><th>Aksi</th></tr></thead><tbody>' +
                  r.items.map(function (it) {
                    if (it.error) return '<tr><td><strong class="mono">' + esc(it.symbol) + '</strong></td><td colspan="7" class="text-bear">' + esc(it.error) + '</td></tr>';
                    var cur = it.currency || 'IDR';
                    var f = it.fundamental || {};
                    var ind = it.indicators || {};
                    return '<tr>' +
                      '<td><strong class="mono" style="font-size:14px">' + esc(it.symbol) + '</strong><br><span class="muted" style="font-size:11px">' + esc(it.companyName || '') + '</span></td>' +
                      '<td><span class="badge badge-muted">' + esc(tierLabel(it.capTier)) + '</span><br><span class="muted" style="font-size:11px">' + esc(it.sector || '-') + '</span></td>' +
                      '<td class="num"><strong>' + w.ChartUI.fmtPx(it.lastPrice, cur) + '</strong><br><span class="' + (it.changePct >= 0 ? 'text-bull' : 'text-bear') + '">' + (it.changePct >= 0 ? '+' : '') + it.changePct + '%</span></td>' +
                      '<td><span class="badge ' + (it.direction === 'BUY' ? 'badge-bull' : it.direction === 'SELL' ? 'badge-bear' : 'badge-muted') + '">' + esc(it.direction) + ' · Grade ' + esc(it.grade) + '</span><br><strong class="num">' + it.score + '%</strong></td>' +
                      '<td class="num">RSI ' + (ind.rsi || '-') + '<br>RVOL ' + (ind.rvol || 1) + 'x</td>' +
                      '<td class="num" style="font-size:12px">PER ' + (f.per != null ? f.per + 'x' : '-') + '<br>PBV ' + (f.pbv != null ? f.pbv + 'x' : '-') + ' · ROE ' + (f.roe != null ? f.roe + '%' : '-') + '</td>' +
                      '<td class="num" style="font-size:12px">En: <b>' + w.ChartUI.fmtPx(it.entry, cur) + '</b><br><span class="text-bear">SL: ' + w.ChartUI.fmtPx(it.sl, cur) + '</span> · <span class="text-bull">TP1: ' + w.ChartUI.fmtPx(it.tp1, cur) + '</span></td>' +
                      '<td><button type="button" class="btn btn-calm btn-sm" data-open-an="' + esc(stateCmp.market) + '|' + esc(it.symbol) + '|' + esc(stateCmp.style) + '">Buka Chart</button></td>' +
                    '</tr>';
                  }).join('') +
                '</tbody></table></div>' +
              '</section>'
            ) : '<section class="card empty-state"><p>Masukkan 2 atau 3 emiten di atas lalu klik <strong>Bandingkan Sekarang</strong>.</p></section>') +
          '</div>';

        var fCmp = ctx.el.querySelector('#form-compare');
        if (fCmp) fCmp.addEventListener('submit', function (e) {
          e.preventDefault();
          stateCmp.market = ctx.el.querySelector('#cmp-mk').value;
          stateCmp.style = ctx.el.querySelector('#cmp-st').value;
          stateCmp.sym1 = ctx.el.querySelector('#cmp-s1').value.trim().toUpperCase();
          stateCmp.sym2 = ctx.el.querySelector('#cmp-s2').value.trim().toUpperCase();
          stateCmp.sym3 = ctx.el.querySelector('#cmp-s3').value.trim().toUpperCase();
          runCompare();
        });
        var mkC = ctx.el.querySelector('#cmp-mk');
        if (mkC) mkC.addEventListener('change', function () { stateCmp.market = mkC.value; draw(); });
        ctx.el.querySelectorAll('[data-open-an]').forEach(function (b) {
          b.addEventListener('click', function () {
            var p = b.getAttribute('data-open-an').split('|');
            bukaAnalisaUntuk(p[0], p[1], p[2]);
          });
        });
      }

      draw();
      if (!stateCmp.result) runCompare();
      return Promise.resolve();
    }
  };

  function bukaBandingkanUntuk(market, symbols, style) {
    var list = (symbols || []).map(function (s) { return String(s || '').toUpperCase().trim(); }).filter(Boolean);
    if (list.length < 2) {
      w.UI.toast('Pilih minimal 2 emiten untuk dibandingkan.', 'warn');
      return;
    }
    stateCmp.market = market || 'SAHAM_ID';
    var validStyles = { SWING: 1, BSJP: 1, BPJS: 1, DAYTRADE: 1, POSITION: 1 };
    stateCmp.style = validStyles[style] ? style : 'SWING';
    stateCmp.sym1 = list[0] || '';
    stateCmp.sym2 = list[1] || '';
    stateCmp.sym3 = list[2] || '';
    stateCmp.result = null;
    location.hash = '#/compare';
  }

  w.bukaAnalisaUntuk = bukaAnalisaUntuk;
  w.bukaBandingkanUntuk = bukaBandingkanUntuk;
  w.openDateRangePicker = openDateRangePicker;
  w.PageAnalisa = PageAnalisa;
  w.PageCompare = PageCompare;
  w.PageRekomendasi = PageRekomendasi;
  w.PageBroksum = PageBroksum;
  w.PageChartAI = PageChartAI;
})(window);
