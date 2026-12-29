/**
 * pages-portfolio.js - Halaman 6 (Signal Harian & Top 5 Coin) dan
 * Halaman 7 (My Active Trades, Paper Trading Saldo Virtual, Riwayat & Win-Rate, Watchlist WA/TG).
 */
(function (w) {
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function exportCSV(filename, headers, rows) {
    var lines = [headers.join(',')].concat(rows.map(function (r) {
      return r.map(function (cell) {
        var s = String(cell == null ? '' : cell).replace(/"/g, '""');
        return '"' + s + '"';
      }).join(',');
    }));
    var blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  // ==========================================================================
  // HALAMAN 6: SIGNAL HARIAN & TOP 5 COIN (DEDUPED + FILTER TINGKATAN + PILIH BANDINGKAN)
  // ==========================================================================
  var stateScr = { market: 'ALL', capTier: 'ALL', sector: 'ALL', viewMode: 'card', selectedCompare: [], selectedMarket: '' };

  function tierLabelScr(t) {
    if (w.etTierLabel) return w.etTierLabel(t);
    var m = { BLUE_CHIP: 'Blue Chip', MID_CAP: 'Mid Cap', SMALL_CAP: 'Small Cap', MICRO_CAP: 'Micro Cap', NANO_CAP: 'Nano Cap' };
    return m[t] || '';
  }

  var SEKTOR_SCR = ['ALL', 'Keuangan & Bank', 'Energi & Tambang', 'Bahan Baku', 'Konsumer', 'Infrastruktur & Telko', 'Properti', 'Teknologi', 'Kesehatan', 'Industri', 'Transportasi'];

  var PageSignalHarian = {
    judul: 'Signal Harian',
    muat: function () { return [['screener.list', { market: stateScr.market, capTier: stateScr.capTier, sector: stateScr.sector }]]; },
    render: function (ctx) {
      return w.Q('screener.list', { market: stateScr.market, capTier: stateScr.capTier, sector: stateScr.sector }).then(function (data) {
        if (ctx.basi()) return;
        var topCoins = (data && data.topCoins) || [];
        var items = (data && data.items) || [];
        var filters = [
          { id: 'ALL', label: 'Semua Market' },
          { id: 'SAHAM_ID', label: 'Saham ID' },
          { id: 'CRYPTO', label: 'Crypto' },
          { id: 'SAHAM_AS', label: 'Saham AS' },
          { id: 'FOREX', label: 'Forex' },
          { id: 'KOMODITAS', label: 'Komoditas' }
        ];
        var tiers = [
          { id: 'ALL', label: 'Semua Tingkatan' },
          { id: 'BLUE_CHIP', label: 'Blue Chip' },
          { id: 'MID_CAP', label: 'Mid Cap' },
          { id: 'SMALL_CAP', label: 'Small Cap' },
          { id: 'MICRO_CAP', label: 'Micro Cap' },
          { id: 'NANO_CAP', label: 'Nano Cap' }
        ];
        var showTier = stateScr.market === 'ALL' || stateScr.market === 'SAHAM_ID' || stateScr.market === 'SAHAM_AS';

        function drawScr() {
          var selList = stateScr.selectedCompare;
          var isPicked = function (mk, sym) { return stateScr.selectedMarket === mk && selList.indexOf(sym) > -1; };

          ctx.el.innerHTML =
            '<section class="card stack">' +
              '<div class="row-between"><h1 class="h1">Top 5 Coin Hari Ini</h1><div class="row"><button type="button" class="btn btn-primary btn-sm" id="btn-scan-harian">' + w.ikon('refresh', 14) + '<span>Scan Pasar Live</span></button><span class="badge badge-indigo">Screener Otomatis</span></div></div>' +
              (topCoins.length
                ? '<div class="grid-5">' + topCoins.map(function (c) {
                    var pos = Number(c.change_pct || 0) >= 0;
                    return '<button type="button" class="card ' + (pos ? 'card-bull' : 'card-bear') + ' stack-sm" data-open-an="CRYPTO|' + esc(c.symbol) + '|DAYTRADE" style="text-align:left;padding:12px">' +
                      '<div class="row-between"><strong>' + esc(c.symbol.replace('USDT', '')) + '</strong><span class="badge ' + (pos ? 'badge-bull' : 'badge-bear') + ' num">' + (pos ? '+' : '') + c.change_pct + '%</span></div>' +
                      '<div class="h3 num">$' + Number(c.last_price || 0).toLocaleString('en-US') + '</div>' +
                      '<span class="muted" style="font-size:11.5px">' + esc(c.direction) + ' · Grade ' + esc(c.grade) + '</span>' +
                    '</button>';
                  }).join('') + '</div>'
                : '<p class="muted">Jalankan trigger Screener Harian di GAS untuk memperbarui Top 5 Coin.</p>') +
            '</section>' +

            '<section class="card stack">' +
              '<div class="row-between">' +
                '<div class="stack-sm"><h2 class="h2">Peluang Setup Lintas Market</h2><span class="muted" style="font-size:12px">Pilih 2-3 emiten pada market yang sama untuk dibandingkan langsung.</span></div>' +
                '<div class="tabs" role="tablist" aria-label="Mode Tampilan">' +
                  '<button type="button" class="tab-btn" data-svm="card" aria-selected="' + (stateScr.viewMode === 'card') + '">Kartu</button>' +
                  '<button type="button" class="tab-btn" data-svm="list" aria-selected="' + (stateScr.viewMode === 'list') + '">Daftar</button>' +
                '</div>' +
              '</div>' +
              '<div class="grid-3">' +
                '<div class="field"><label for="scr-mk">Market</label><select id="scr-mk" class="select">' +
                  filters.map(function (f) { return '<option value="' + f.id + '"' + (stateScr.market === f.id ? ' selected' : '') + '>' + f.label + '</option>'; }).join('') +
                '</select></div>' +
                (showTier ? '<div class="field"><label for="scr-tier">Tingkatan Saham</label><select id="scr-tier" class="select">' +
                  tiers.map(function (tr) { return '<option value="' + tr.id + '"' + (stateScr.capTier === tr.id ? ' selected' : '') + '>' + tr.label + '</option>'; }).join('') +
                '</select></div>' : '') +
                (showTier ? '<div class="field"><label for="scr-sec">Sektor</label><select id="scr-sec" class="select">' +
                  SEKTOR_SCR.map(function (sc) { return '<option value="' + esc(sc) + '"' + (stateScr.sector === sc ? ' selected' : '') + '>' + (sc === 'ALL' ? 'Semua Sektor' : esc(sc)) + '</option>'; }).join('') +
                '</select></div>' : '') +
              '</div>' +
              (items.length === 0
                ? '<div class="empty-state"><p>Belum ada setup harian untuk filter ini. Klik Scan Pasar Live untuk menarik data terbaru.</p></div>'
                : stateScr.viewMode === 'list'
                  ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Emiten</th><th>Market</th><th>Arah / Gaya</th><th>Tingkatan</th><th>Grade</th><th>Entry</th><th>TP1</th><th>Aksi</th></tr></thead><tbody>' +
                      items.map(function (it) {
                        var cur = it.market === 'SAHAM_ID' ? 'IDR' : 'USD';
                        var isBuy = it.direction === 'BUY';
                        var pk = isPicked(it.market, it.symbol);
                        return '<tr><td><strong class="mono">' + esc(it.symbol) + '</strong></td><td>' + esc(it.market) + '</td>' +
                          '<td><span class="badge ' + (isBuy ? 'badge-bull' : 'badge-bear') + '">' + esc(it.direction) + ' · ' + esc(it.trading_style || it.timeframe) + '</span></td>' +
                          '<td>' + esc(tierLabelScr(it.cap_tier || it.capTier) || '-') + '</td>' +
                          '<td class="num"><strong>' + esc(it.grade) + ' (' + it.score + '%)</strong></td>' +
                          '<td class="num">' + w.ChartUI.fmtPx(it.entry, cur) + '</td>' +
                          '<td class="num text-bull">' + w.ChartUI.fmtPx(it.tp1, cur) + '</td>' +
                          '<td><div class="row"><button type="button" class="btn btn-sm ' + (pk ? 'btn-picked' : '') + '" data-pick-scr="' + esc(it.market + '|' + it.symbol) + '">' + (pk ? 'Dipilih' : '+ Banding') + '</button><button type="button" class="btn btn-calm btn-sm" data-open-an="' + esc(it.market) + '|' + esc(it.symbol) + '|' + esc(it.trading_style || 'SWING') + '">Analisa</button></div></td></tr>';
                      }).join('') +
                    '</tbody></table></div>'
                  : '<div class="grid-3">' + items.map(function (it) {
                      var cur = it.market === 'SAHAM_ID' ? 'IDR' : 'USD';
                      var isBuy = it.direction === 'BUY';
                      var tLbl = tierLabelScr(it.cap_tier || it.capTier);
                      var pk = isPicked(it.market, it.symbol);
                      var isPullback = String(it.risk_badge || '').indexOf('Pullback') > -1;
                      return '<article class="card ' + (isBuy ? 'card-bull' : it.direction === 'SELL' ? 'card-bear' : '') + ' stack-sm">' +
                        '<div class="row-between"><strong class="h2">' + esc(it.symbol) + '</strong><span class="badge badge-indigo num">Grade ' + esc(it.grade) + ' · ' + it.score + '%</span></div>' +
                        '<div class="row"><span class="badge ' + (isBuy ? 'badge-bull' : 'badge-bear') + '">' + esc(it.direction) + ' · ' + esc(it.trading_style || it.timeframe) + '</span>' + (isPullback ? '<span class="badge badge-warn">Pullback · Antre LIMIT</span>' : '') + (tLbl ? '<span class="badge badge-muted">' + esc(tLbl) + '</span>' : '') + (it.sector ? '<span class="badge badge-muted">' + esc(it.sector) + '</span>' : '') + '<span class="badge badge-muted">' + esc(it.market) + '</span></div>' +
                        '<p style="font-size:13px">' + esc(it.summary_text) + '</p>' +
                        '<div class="row-between num" style="font-size:12.5px"><span>Entry <b>' + w.ChartUI.fmtPx(it.entry, cur) + '</b></span><span class="text-bull">TP1 <b>' + w.ChartUI.fmtPx(it.tp1, cur) + '</b></span></div>' +
                        '<div class="row">' +
                          '<button type="button" class="btn btn-calm btn-sm" style="flex:1" data-open-an="' + esc(it.market) + '|' + esc(it.symbol) + '|' + esc(it.trading_style || 'SWING') + '">Buka Analisa</button>' +
                          '<button type="button" class="btn btn-sm ' + (pk ? 'btn-picked' : '') + '" data-pick-scr="' + esc(it.market + '|' + it.symbol) + '">' + (pk ? '✓ Dipilih' : '+ Bandingkan') + '</button>' +
                        '</div>' +
                      '</article>';
                    }).join('') + '</div>') +
            '</section>' +

            (selList.length ? (
              '<div class="cmp-bar" role="region" aria-label="Bandingkan Emiten Terpilih">' +
                '<div class="row">' +
                  '<strong style="font-size:13px">Bandingkan ' + esc(stateScr.selectedMarket) + ' (' + selList.length + '/3):</strong>' +
                  selList.map(function (s) {
                    return '<span class="cmp-chip">' + esc(s) + '<button type="button" data-unpick-scr="' + esc(s) + '" aria-label="Hapus ' + esc(s) + '">&times;</button></span>';
                  }).join('') +
                '</div>' +
                '<div class="row">' +
                  '<button type="button" class="btn btn-sm" id="btn-scr-cmp-reset">Reset</button>' +
                  '<button type="button" class="btn btn-primary btn-sm" id="btn-scr-cmp-go"' + (selList.length < 2 ? ' disabled' : '') + '>' + w.ikon('compare', 14) + '<span>Bandingkan Sekarang</span></button>' +
                '</div>' +
              '</div>'
            ) : '');

          var bScanH = ctx.el.querySelector('#btn-scan-harian');
          if (bScanH) bScanH.addEventListener('click', function () {
            bScanH.disabled = true; bScanH.textContent = 'Memindai...';
            w.T('screener.refresh', {}, { sesudah: [['screener.list', { market: stateScr.market, capTier: stateScr.capTier, sector: stateScr.sector }]] })
              .then(function (r) {
                w.Data.tandaiBasi('screener.list');
                w.Data.tandaiBasi('stocks.recommend');
                w.UI.toast('Signal harian diperbarui (' + (r.updated || 0) + ' data).', 'ok');
                w.Router.muatUlang();
              })
              .catch(function (er) { w.UI.toast(er.message, 'err'); bScanH.disabled = false; bScanH.textContent = 'Scan Pasar Live'; });
          });
          var sMk = ctx.el.querySelector('#scr-mk');
          if (sMk) sMk.addEventListener('change', function () { stateScr.market = sMk.value; w.Router.muatUlang(); });
          var sTier = ctx.el.querySelector('#scr-tier');
          if (sTier) sTier.addEventListener('change', function () { stateScr.capTier = sTier.value; w.Router.muatUlang(); });
          var selScrSec = ctx.el.querySelector('#scr-sec');
          if (selScrSec) selScrSec.addEventListener('change', function () { stateScr.sector = selScrSec.value; w.Router.muatUlang(); });
          ctx.el.querySelectorAll('[data-svm]').forEach(function (b) {
            b.addEventListener('click', function () { stateScr.viewMode = b.getAttribute('data-svm'); drawScr(); });
          });
          ctx.el.querySelectorAll('[data-open-an]').forEach(function (b) {
            b.addEventListener('click', function () {
              var p = b.getAttribute('data-open-an').split('|');
              w.bukaAnalisaUntuk(p[0], p[1], p[2]);
            });
          });
          ctx.el.querySelectorAll('[data-pick-scr]').forEach(function (b) {
            b.addEventListener('click', function () {
              var p = b.getAttribute('data-pick-scr').split('|');
              var mk = p[0], sym = p[1];
              if (stateScr.selectedCompare.length && stateScr.selectedMarket && stateScr.selectedMarket !== mk) {
                stateScr.selectedCompare = [sym];
                stateScr.selectedMarket = mk;
                w.UI.toast('Market perbandingan diganti ke ' + mk + '.', 'info');
                drawScr();
                return;
              }
              stateScr.selectedMarket = mk;
              var idx = stateScr.selectedCompare.indexOf(sym);
              if (idx > -1) {
                stateScr.selectedCompare.splice(idx, 1);
                if (!stateScr.selectedCompare.length) stateScr.selectedMarket = '';
              } else {
                if (stateScr.selectedCompare.length >= 3) {
                  w.UI.toast('Maksimal 3 emiten untuk dibandingkan sekaligus.', 'warn');
                  return;
                }
                stateScr.selectedCompare.push(sym);
              }
              drawScr();
            });
          });
          ctx.el.querySelectorAll('[data-unpick-scr]').forEach(function (b) {
            b.addEventListener('click', function () {
              var sym = b.getAttribute('data-unpick-scr');
              stateScr.selectedCompare = stateScr.selectedCompare.filter(function (x) { return x !== sym; });
              if (!stateScr.selectedCompare.length) stateScr.selectedMarket = '';
              drawScr();
            });
          });
          var bScrRst = ctx.el.querySelector('#btn-scr-cmp-reset');
          if (bScrRst) bScrRst.addEventListener('click', function () { stateScr.selectedCompare = []; stateScr.selectedMarket = ''; drawScr(); });
          var bScrGo = ctx.el.querySelector('#btn-scr-cmp-go');
          if (bScrGo) bScrGo.addEventListener('click', function () {
            if (w.bukaBandingkanUntuk) w.bukaBandingkanUntuk(stateScr.selectedMarket || 'SAHAM_ID', stateScr.selectedCompare, 'SWING');
          });
        }
        drawScr();
      });
    }
  };

  // ==========================================================================
  // HALAMAN 7: ACTIVE TRADES, PAPER TRADING, RIWAYAT & WATCHLIST
  // ==========================================================================
  var statePort = { tab: 'active', search: '', outcomeFilter: 'ALL', selTrades: {}, selHist: {} };

  var PagePortfolio = {
    judul: 'Active Trades, Price Alert & Riwayat',
    muat: function () {
      return [['trades.list', {}], ['history.list', {}], ['watchlist.list', {}], ['alerts.list', {}]];
    },
    render: function (ctx) {
      return Promise.all([
        w.Q('trades.list', {}),
        w.Q('history.list', {}),
        w.Q('watchlist.list', {}),
        w.Q('alerts.list', {})
      ]).then(function (all) {
        if (ctx.basi()) return;
        var trData = all[0] || { paperBalance: 100000000, realTrades: [], paperTrades: [] };
        var histData = all[1] || { stats: { total: 0, winRate: 0, tpHit: 0, slHit: 0 }, items: [] };
        var watchList = all[2] || [];
        var alertsList = all[3] || [];

        function draw() {
          var t = statePort.tab;
          var listTrades = t === 'paper' ? trData.paperTrades : trData.realTrades;
          var filteredHist = (histData.items || []).filter(function (h) {
            if (statePort.outcomeFilter !== 'ALL' && h.outcome !== statePort.outcomeFilter) return false;
            if (statePort.search && (h.symbol + ' ' + h.market).toLowerCase().indexOf(statePort.search.toLowerCase()) < 0) return false;
            return true;
          });

          ctx.el.innerHTML =
            '<section class="card stack">' +
              '<div class="row-between"><h1 class="h1">Active Trades, Paper Trading &amp; Riwayat</h1>' +
                '<div class="row">' +
                  ((t === 'active' || t === 'paper') ? '<button type="button" class="btn btn-sm" id="btn-upd-trades">' + w.ikon('refresh', 14) + '<span>Update Harga Live</span></button>' : '') +
                  (t === 'history' ? '<button type="button" class="btn btn-sm" id="btn-eval-hist">' + w.ikon('check-circle', 14) + '<span>Evaluasi Win-Rate</span></button>' : '') +
                  '<div class="tabs" role="tablist">' +
                    '<button type="button" class="tab-btn" data-pt="active" aria-selected="' + (t === 'active') + '">Trading Plan</button>' +
                    '<button type="button" class="tab-btn" data-pt="alerts" aria-selected="' + (t === 'alerts') + '">Price Alert (' + alertsList.filter(function (a) { return a.status === 'ACTIVE'; }).length + ')</button>' +
                    '<button type="button" class="tab-btn" data-pt="paper" aria-selected="' + (t === 'paper') + '">Paper Trade</button>' +
                    '<button type="button" class="tab-btn" data-pt="history" aria-selected="' + (t === 'history') + '">Riwayat</button>' +
                    '<button type="button" class="tab-btn" data-pt="watch" aria-selected="' + (t === 'watch') + '">Watchlist</button>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</section>' +

            (t === 'paper' ? (
              '<section class="card card-soft row-between">' +
                '<div class="stack-sm"><span class="badge badge-indigo">Saldo Virtual Paper Trading</span><strong class="price-hero num">Rp' + Number(trData.paperBalance || 100000000).toLocaleString('id-ID') + '</strong><span class="muted">Berlatih disiplin eksekusi sinyal tanpa risiko uang asli.</span></div>' +
                '<button type="button" class="btn" id="btn-reset-paper">' + w.ikon('refresh', 15) + '<span>Reset Saldo ke Rp100 Jt</span></button>' +
              '</section>'
            ) : '') +

            ((t === 'active' || t === 'paper') ? (function () {
              var selTrIds = listTrades.map(function (x) { return x.id; }).filter(function (id) { return !!statePort.selTrades[id]; });
              var allTrChecked = listTrades.length > 0 && selTrIds.length === listTrades.length;
              if (listTrades.length === 0) {
                return '<section class="card empty-state"><p>Belum ada posisi ' + (t === 'paper' ? 'Paper Trading' : 'Active Trade') + '. Buka Analisa Sendiri lalu klik Ikuti Setup.</p><a href="#/analisa" class="btn btn-primary">Mulai Analisa</a></section>';
              }
              return '<section class="card row-between" style="padding:10px 14px">' +
                  '<label class="row" style="gap:8px;cursor:pointer"><input type="checkbox" id="chk-all-trades"' + (allTrChecked ? ' checked' : '') + '><span style="font-size:13px;font-weight:600">Pilih Semua (' + listTrades.length + ')</span></label>' +
                  (selTrIds.length ? '<button type="button" class="btn btn-sm btn-danger-ghost" id="btn-del-trades-bulk">' + w.ikon('trash', 14) + '<span>Hapus Terpilih (' + selTrIds.length + ')</span></button>' : '<span class="muted" style="font-size:12px">Centang kartu untuk hapus massal</span>') +
                '</section>' +
                '<section class="grid-2">' + listTrades.map(function (tr) {
                  var cur = tr.market === 'SAHAM_ID' ? 'IDR' : 'USD';
                  var pos = Number(tr.pnl_amount || 0) >= 0;
                  var slDist = Math.abs(tr.entry_actual - tr.sl) || 1;
                  var tpDist = Math.abs(tr.tp1 - tr.entry_actual) || 1;
                  var pct = Math.max(8, Math.min(95, Math.round(((tr.current_price - tr.sl) / (slDist + tpDist)) * 100)));
                  return '<article class="card stack-sm">' +
                    '<div class="row-between">' +
                      '<label class="row" style="gap:8px;cursor:pointer"><input type="checkbox" data-chk-tr="' + esc(tr.id) + '"' + (statePort.selTrades[tr.id] ? ' checked' : '') + '><strong class="h2">' + esc(tr.symbol) + '</strong> <span class="badge ' + (tr.status === 'RUNNING' ? 'badge-indigo' : 'badge-muted') + '">' + esc(tr.status) + '</span></label>' +
                      '<div class="row">' +
                        '<span class="badge ' + (pos ? 'badge-bull' : 'badge-bear') + ' num">' + (pos ? '+' : '') + Number(tr.pnl_pct || 0).toFixed(2) + '%</span>' +
                        '<button type="button" class="btn btn-sm btn-danger-ghost" data-del-tr="' + esc(tr.id) + '" aria-label="Hapus posisi">' + w.ikon('trash', 14) + '</button>' +
                      '</div>' +
                    '</div>' +
                    '<div class="row-between num" style="font-size:13px"><span>Entry <b>' + w.ChartUI.fmtPx(tr.entry_actual, cur) + '</b></span><span>Lot/Unit <b>' + tr.lot_size + '</b></span><span class="text-bull">TP1 <b>' + w.ChartUI.fmtPx(tr.tp1, cur) + '</b></span><span class="text-bear">SL <b>' + w.ChartUI.fmtPx(tr.sl, cur) + '</b></span></div>' +
                    '<div class="balance-bar"><div class="balance-buy" style="width:' + pct + '%"></div></div>' +
                    '<div class="row-between"><span class="muted" style="font-size:12px">' + (tr.alert_active ? 'Alert WA/Telegram Aktif' : 'Tanpa Alert') + '</span>' +
                      (tr.status === 'RUNNING' ? '<button type="button" class="btn btn-sm" data-close-tr="' + esc(tr.id) + '">Tutup Posisi</button>' : '<span class="muted" style="font-size:12px">Ditutup</span>') +
                    '</div>' +
                  '</article>';
                }).join('') + '</section>';
            })() : '') +

            (t === 'history' ? (function () {
              var selHIds = filteredHist.map(function (h) { return h.id; }).filter(function (id) { return !!statePort.selHist[id]; });
              var allHChecked = filteredHist.length > 0 && selHIds.length === filteredHist.length;
              return '<section class="grid-4">' +
                '<div class="card stack-sm"><span class="muted">Total Sinyal</span><strong class="h1 num">' + histData.stats.total + '</strong></div>' +
                '<div class="card card-soft stack-sm"><span class="muted">Win-Rate Aktual</span><strong class="h1 num" style="color:var(--primary-text)">' + histData.stats.winRate + '%</strong></div>' +
                '<div class="card card-bull stack-sm"><span class="text-bull">TP Hit</span><strong class="h1 num text-bull">' + histData.stats.tpHit + '</strong></div>' +
                '<div class="card card-bear stack-sm"><span class="text-bear">SL Hit</span><strong class="h1 num text-bear">' + histData.stats.slHit + '</strong></div>' +
              '</section>' +
              '<section class="card stack"><h2 class="h2">Tren Performa Win-Rate Kumulatif</h2><div id="wr-chart"></div></section>' +
              '<section class="card stack">' +
                '<div class="row-between">' +
                  '<div class="row"><input id="hist-q" class="input" style="max-width:220px" type="search" value="' + esc(statePort.search) + '" placeholder="Cari simbol..."><select id="hist-out" class="select" style="max-width:160px">' +
                    ['ALL', 'OPEN', 'TP1', 'TP2', 'TP3', 'SL', 'NO_SETUP'].map(function (o) { return '<option value="' + o + '"' + (statePort.outcomeFilter === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') +
                  '</select></div>' +
                  '<div class="row">' +
                    (selHIds.length ? '<button type="button" class="btn btn-sm btn-danger-ghost" id="btn-del-hist-bulk">' + w.ikon('trash', 14) + '<span>Hapus Terpilih (' + selHIds.length + ')</span></button>' : '') +
                    '<button type="button" class="btn btn-sm" id="btn-exp-csv">' + w.ikon('download', 15) + '<span>Ekspor CSV/Excel</span></button>' +
                    '<button type="button" class="btn btn-sm" id="btn-print-pdf">' + w.ikon('printer', 15) + '<span>Cetak PDF</span></button>' +
                  '</div>' +
                '</div>' +
                (filteredHist.length === 0
                  ? '<div class="empty-state"><p>Tidak ada riwayat sinyal yang cocok dengan filter.</p></div>'
                  : '<div class="table-wrap"><table class="tbl"><thead><tr><th style="width:34px"><input type="checkbox" id="chk-all-hist"' + (allHChecked ? ' checked' : '') + ' aria-label="Pilih semua riwayat"></th><th>Waktu</th><th>Aset</th><th>TF</th><th>Arah</th><th>Grade</th><th>Entry</th><th>SL / TP1</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
                      filteredHist.map(function (h) {
                        var cur = h.market === 'SAHAM_ID' ? 'IDR' : 'USD';
                        var bCls = h.outcome === 'SL' ? 'badge-bear' : (h.outcome.indexOf('TP') === 0 ? 'badge-bull' : 'badge-muted');
                        return '<tr><td><input type="checkbox" data-chk-hist="' + esc(h.id) + '"' + (statePort.selHist[h.id] ? ' checked' : '') + ' aria-label="Pilih ' + esc(h.symbol) + '"></td><td class="mono">' + esc(String(h.created_at || '').slice(0, 16)) + '</td><td><strong>' + esc(h.symbol) + '</strong> <span class="muted">' + esc(h.market) + '</span></td><td>' + esc(h.timeframe) + '</td><td><span class="badge ' + (h.direction === 'BUY' ? 'badge-bull' : h.direction === 'SELL' ? 'badge-bear' : 'badge-muted') + '">' + esc(h.direction) + '</span></td><td class="num">' + esc(h.grade) + ' (' + h.score + '%)</td><td class="num">' + w.ChartUI.fmtPx(h.entry, cur) + '</td><td class="num">' + w.ChartUI.fmtPx(h.sl, cur) + ' / ' + w.ChartUI.fmtPx(h.tp1, cur) + '</td><td><span class="badge ' + bCls + '">' + esc(h.outcome) + '</span></td><td><button type="button" class="btn btn-sm btn-danger-ghost" data-del-sig="' + esc(h.id) + '" aria-label="Hapus sinyal">' + w.ikon('trash', 15) + '</button></td></tr>';
                      }).join('') +
                    '</tbody></table></div>') +
              '</section>';
            })() : '') +

            (t === 'alerts' ? (
              '<section class="card stack">' +
                '<div class="row-between">' +
                  '<div class="stack-sm">' +
                    '<div class="row"><h2 class="h2">Price Alert Kustom Real-Time</h2><span class="live-pill"><span class="live-dot"></span><span>Cek Tiap 12 Detik</span></span></div>' +
                    '<p class="muted" style="font-size:13px">Saat harga menyentuh target beli atau cut loss, alarm suara &amp; notifikasi browser langsung berbunyi dalam hitungan detik + kirim WA/Telegram instan (backup server tiap 1 menit saat browser ditutup).</p>' +
                  '</div>' +
                  '<div class="row">' +
                    '<button type="button" class="btn btn-calm btn-sm" id="btn-al-notif">' + w.ikon('bell', 14) + '<span>Aktifkan Notif Browser</span></button>' +
                    '<button type="button" class="btn btn-sm" id="btn-al-test">Tes Suara Alarm</button>' +
                    '<button type="button" class="btn btn-primary btn-sm" id="btn-al-check">' + w.ikon('refresh', 14) + '<span>Cek Sekarang</span></button>' +
                  '</div>' +
                '</div>' +

                '<form id="form-price-alert" class="grid-5">' +
                  '<div class="field"><label for="al-mk">Market</label><select id="al-mk" class="select"><option value="SAHAM_ID">Saham ID</option><option value="CRYPTO">Crypto</option><option value="SAHAM_AS">Saham AS</option><option value="FOREX">Forex</option><option value="KOMODITAS">Komoditas</option></select></div>' +
                  '<div class="field"><label for="al-sym">Emiten</label><input id="al-sym" class="input mono" placeholder="Mis. BRIS" required></div>' +
                  '<div class="field"><label for="al-cond">Kondisi Alarm</label><select id="al-cond" class="select"><option value="BELOW">Turun &lt;= Target (Beli / Cut Loss)</option><option value="ABOVE">Naik &gt;= Target (Breakout / TP)</option></select></div>' +
                  '<div class="field"><label for="al-px">Harga Target</label><input id="al-px" class="input num" type="number" step="any" inputmode="decimal" placeholder="Mis. 2800" required></div>' +
                  '<div class="field"><label for="al-note">Catatan</label><input id="al-note" class="input" placeholder="Mis. Antre Beli Support"></div>' +
                  '<div class="field" style="grid-column:1/-1"><button type="submit" class="btn btn-primary">' + w.ikon('bell', 15) + '<span>Pasang Alarm Harga Real-Time</span></button></div>' +
                '</form>' +

                (alertsList.length === 0
                  ? '<div class="empty-state"><p>Belum ada Price Alert kustom. Pasang target harga beli atau cut loss di atas agar langsung diberi tahu tanpa menunggu lama.</p></div>'
                  : '<div class="table-wrap"><table class="tbl"><thead><tr><th>Emiten</th><th>Kondisi Target</th><th>Status</th><th>Harga Terpicu</th><th>Catatan</th><th>Aksi</th></tr></thead><tbody>' +
                      alertsList.map(function (al) {
                        var cur = al.market === 'SAHAM_ID' ? 'IDR' : 'USD';
                        var isAct = al.status === 'ACTIVE';
                        return '<tr><td><strong class="mono">' + esc(al.symbol) + '</strong> <span class="badge badge-muted">' + esc(al.market) + '</span></td>' +
                          '<td class="num"><span class="badge ' + (al.condition === 'ABOVE' ? 'badge-bull' : 'badge-bear') + '">' + (al.condition === 'ABOVE' ? 'Naik >= ' : 'Turun <= ') + w.ChartUI.fmtPx(al.target_price, cur) + '</span></td>' +
                          '<td><span class="badge ' + (isAct ? 'badge-indigo' : 'badge-warn') + '">' + esc(al.status) + '</span></td>' +
                          '<td class="num">' + (al.last_price ? w.ChartUI.fmtPx(al.last_price, cur) : '-') + '<br><span class="muted" style="font-size:11px">' + esc(al.triggered_at || '') + '</span></td>' +
                          '<td style="font-size:12.5px">' + esc(al.note || '-') + '</td>' +
                          '<td><button type="button" class="btn btn-sm btn-danger-ghost" data-rm-al="' + esc(al.id) + '" aria-label="Hapus alarm">' + w.ikon('trash', 15) + '</button></td></tr>';
                      }).join('') +
                    '</tbody></table></div>') +
              '</section>'
            ) : '') +

            (t === 'watch' ? (
              '<section class="card stack">' +
                '<h2 class="h2">Watchlist &amp; Notifikasi Sinyal Grade A (WA / Telegram)</h2>' +
                '<form id="form-watch" class="grid-4">' +
                  '<select id="wl-mk" class="select"><option value="SAHAM_ID">Saham ID</option><option value="CRYPTO">Crypto</option><option value="SAHAM_AS">Saham AS</option><option value="FOREX">Forex</option><option value="KOMODITAS">Komoditas</option></select>' +
                  '<input id="wl-sym" class="input mono" placeholder="Ticker (mis. BBCA)" required>' +
                  '<input id="wl-wa" class="input" type="tel" inputmode="numeric" placeholder="No WA 08xx (opsional)">' +
                  '<button type="submit" class="btn btn-primary">Tambah ke Watchlist</button>' +
                '</form>' +
                (watchList.length === 0
                  ? '<div class="empty-state"><p>Watchlist kosong. Tambahkan aset favorit untuk menerima alert otomatis saat Grade A muncul.</p></div>'
                  : '<div class="stack-sm">' + watchList.map(function (wl) {
                      return '<div class="row-between card" style="padding:12px">' +
                        '<div><strong>' + esc(wl.symbol) + '</strong> <span class="badge badge-muted">' + esc(wl.market) + '</span></div>' +
                        '<div class="row">' +
                          '<span class="badge ' + (wl.notify_wa ? 'badge-bull' : 'badge-muted') + '">WA ' + (wl.notify_wa ? 'Aktif' : 'Nonaktif') + '</span>' +
                          '<button type="button" class="btn btn-sm btn-danger-ghost" data-rm-wl="' + esc(wl.id) + '" aria-label="Hapus watchlist">' + w.ikon('trash', 15) + '</button>' +
                        '</div>' +
                      '</div>';
                    }).join('') + '</div>') +
              '</section>'
            ) : '');

          if (t === 'history') {
            var evalPts = [];
            var wCount = 0, eCount = 0;
            (histData.items || []).slice().reverse().forEach(function (h) {
              if (h.outcome === 'SL' || h.outcome.indexOf('TP') === 0) {
                eCount++; if (h.outcome !== 'SL') wCount++;
                evalPts.push({ label: h.symbol, wr: Math.round((wCount / eCount) * 100) });
              }
            });
            w.ChartUI.renderWinRateArea(ctx.el.querySelector('#wr-chart'), evalPts);
          }

          bind(filteredHist);
        }

        function bind(filteredHist) {
          ctx.el.querySelectorAll('[data-pt]').forEach(function (b) {
            b.addEventListener('click', function () { statePort.tab = b.getAttribute('data-pt'); draw(); });
          });
          var bUpdTr = ctx.el.querySelector('#btn-upd-trades');
          if (bUpdTr) bUpdTr.addEventListener('click', function () {
            bUpdTr.disabled = true; bUpdTr.textContent = 'Memperbarui...';
            w.T('trades.refreshPrices', {}, { sesudah: [['trades.list', {}]] }).then(function (r) {
              w.UI.toast('Harga & PnL ' + (r.updated || 0) + ' posisi diperbarui.', 'ok'); w.Router.muatUlang();
            }).catch(function (er) { w.UI.toast(er.message, 'err'); bUpdTr.disabled = false; });
          });
          var bEvalH = ctx.el.querySelector('#btn-eval-hist');
          if (bEvalH) bEvalH.addEventListener('click', function () {
            bEvalH.disabled = true; bEvalH.textContent = 'Mengevaluasi...';
            w.T('history.evaluate', {}, { sesudah: [['history.list', {}]] }).then(function () {
              w.UI.toast('Evaluasi sinyal OPEN terhadap harga pasar selesai.', 'ok'); w.Router.muatUlang();
            }).catch(function (er) { w.UI.toast(er.message, 'err'); bEvalH.disabled = false; });
          });
          var rp = ctx.el.querySelector('#btn-reset-paper');
          if (rp) rp.addEventListener('click', function () {
            w.T('paper.reset', {}, { sesudah: [['trades.list', {}]] }).then(function () {
              w.UI.toast('Saldo Paper Trading direset ke Rp100.000.000.', 'ok'); w.Router.muatUlang();
            });
          });
          ctx.el.querySelectorAll('[data-close-tr]').forEach(function (b) {
            b.addEventListener('click', function () {
              w.T('trades.close', { id: b.getAttribute('data-close-tr') }, { sesudah: [['trades.list', {}]] }).then(function () {
                w.UI.toast('Posisi trading ditutup.', 'ok'); w.Router.muatUlang();
              });
            });
          });
          var chkAllTr = ctx.el.querySelector('#chk-all-trades');
          if (chkAllTr) chkAllTr.addEventListener('change', function () {
            var listCur = statePort.tab === 'paper' ? trData.paperTrades : trData.realTrades;
            listCur.forEach(function (tr) { if (chkAllTr.checked) statePort.selTrades[tr.id] = 1; else delete statePort.selTrades[tr.id]; });
            draw();
          });
          ctx.el.querySelectorAll('[data-chk-tr]').forEach(function (cb) {
            cb.addEventListener('change', function () {
              var id = cb.getAttribute('data-chk-tr');
              if (cb.checked) statePort.selTrades[id] = 1; else delete statePort.selTrades[id];
              draw();
            });
          });
          ctx.el.querySelectorAll('[data-del-tr]').forEach(function (b) {
            b.addEventListener('click', function () {
              var id = b.getAttribute('data-del-tr');
              w.T('trades.delete', { ids: [id] }, { sesudah: [['trades.list', {}]] }).then(function () {
                delete statePort.selTrades[id];
                w.UI.toast('Posisi trading dihapus.', 'ok'); w.Router.muatUlang();
              }).catch(function (er) { w.UI.toast(er.message, 'err'); });
            });
          });
          var bDelTrBulk = ctx.el.querySelector('#btn-del-trades-bulk');
          if (bDelTrBulk) bDelTrBulk.addEventListener('click', function () {
            var listCur = statePort.tab === 'paper' ? trData.paperTrades : trData.realTrades;
            var ids = listCur.map(function (x) { return x.id; }).filter(function (id) { return !!statePort.selTrades[id]; });
            if (!ids.length) return;
            w.T('trades.delete', { ids: ids }, { sesudah: [['trades.list', {}]] }).then(function (res) {
              ids.forEach(function (id) { delete statePort.selTrades[id]; });
              w.UI.toast((res.deleted || ids.length) + ' posisi berhasil dihapus.', 'ok'); w.Router.muatUlang();
            }).catch(function (er) { w.UI.toast(er.message, 'err'); });
          });
          var hq = ctx.el.querySelector('#hist-q');
          if (hq) hq.addEventListener('input', function () { statePort.search = hq.value; draw(); });
          var ho = ctx.el.querySelector('#hist-out');
          if (ho) ho.addEventListener('change', function () { statePort.outcomeFilter = ho.value; draw(); });
          var bCsv = ctx.el.querySelector('#btn-exp-csv');
          if (bCsv) bCsv.addEventListener('click', function () {
            exportCSV('easytrader-riwayat-sinyal.csv',
              ['Waktu', 'Market', 'Simbol', 'TF', 'Arah', 'Grade', 'Skor', 'Entry', 'SL', 'TP1', 'Status'],
              filteredHist.map(function (h) { return [h.created_at, h.market, h.symbol, h.timeframe, h.direction, h.grade, h.score, h.entry, h.sl, h.tp1, h.outcome]; })
            );
            w.UI.toast('File CSV berhasil diunduh.', 'ok');
          });
          var bPdf = ctx.el.querySelector('#btn-print-pdf');
          if (bPdf) bPdf.addEventListener('click', function () { window.print(); });
          ctx.el.querySelectorAll('[data-del-sig]').forEach(function (b) {
            b.addEventListener('click', function () {
              var id = b.getAttribute('data-del-sig');
              w.T('history.delete', { id: id }, { sesudah: [['history.list', {}]] }).then(function () {
                delete statePort.selHist[id];
                w.UI.toast('Sinyal dihapus.', 'ok'); w.Router.muatUlang();
              });
            });
          });
          var chkAllH = ctx.el.querySelector('#chk-all-hist');
          if (chkAllH) chkAllH.addEventListener('change', function () {
            filteredHist.forEach(function (h) { if (chkAllH.checked) statePort.selHist[h.id] = 1; else delete statePort.selHist[h.id]; });
            draw();
          });
          ctx.el.querySelectorAll('[data-chk-hist]').forEach(function (cb) {
            cb.addEventListener('change', function () {
              var id = cb.getAttribute('data-chk-hist');
              if (cb.checked) statePort.selHist[id] = 1; else delete statePort.selHist[id];
              draw();
            });
          });
          var bDelHBulk = ctx.el.querySelector('#btn-del-hist-bulk');
          if (bDelHBulk) bDelHBulk.addEventListener('click', function () {
            var ids = filteredHist.map(function (h) { return h.id; }).filter(function (id) { return !!statePort.selHist[id]; });
            if (!ids.length) return;
            w.T('history.delete', { ids: ids }, { sesudah: [['history.list', {}]] }).then(function (res) {
              ids.forEach(function (id) { delete statePort.selHist[id]; });
              w.UI.toast((res.deleted || ids.length) + ' riwayat sinyal dihapus.', 'ok'); w.Router.muatUlang();
            }).catch(function (er) { w.UI.toast(er.message, 'err'); });
          });
          var bNotif = ctx.el.querySelector('#btn-al-notif');
          if (bNotif) bNotif.addEventListener('click', function () {
            if (w.LiveFeed && w.LiveFeed.requestNotifPermission) {
              w.LiveFeed.requestNotifPermission().then(function (st) {
                w.UI.toast(st === 'granted' ? 'Notifikasi push browser aktif!' : 'Izin notifikasi: ' + st, st === 'granted' ? 'ok' : 'warn');
              });
            }
          });
          var bTest = ctx.el.querySelector('#btn-al-test');
          if (bTest) bTest.addEventListener('click', function () {
            if (w.LiveFeed) w.LiveFeed.playAlarmSound();
            w.UI.toast('Tes suara alarm harga berhasil dibunyikan.', 'info');
          });
          var bChkAl = ctx.el.querySelector('#btn-al-check');
          if (bChkAl) bChkAl.addEventListener('click', function () {
            if (w.LiveFeed && w.LiveFeed.checkAlertsNow) {
              w.LiveFeed.checkAlertsNow(true).then(function (r) {
                w.UI.toast('Cek harga selesai (' + ((r && r.checked) || 0) + ' alert dipantau, ' + ((r && r.triggered && r.triggered.length) || 0) + ' kena target).', 'ok');
                w.Router.muatUlang();
              });
            }
          });
          var fAl = ctx.el.querySelector('#form-price-alert');
          if (fAl) fAl.addEventListener('submit', function (e) {
            e.preventDefault();
            w.T('alerts.create', {
              market: ctx.el.querySelector('#al-mk').value,
              symbol: ctx.el.querySelector('#al-sym').value.trim().toUpperCase(),
              condition: ctx.el.querySelector('#al-cond').value,
              targetPrice: Number(ctx.el.querySelector('#al-px').value || 0),
              note: ctx.el.querySelector('#al-note').value.trim()
            }, { sesudah: [['alerts.list', {}]] }).then(function () {
              if (w.Sesi && w.Sesi.boot && w.Sesi.boot.badges) w.Sesi.boot.badges.activeAlerts = (w.Sesi.boot.badges.activeAlerts || 0) + 1;
              w.UI.toast('Price Alert real-time berhasil dipasang!', 'ok');
              w.Router.muatUlang();
            }).catch(function (er) { w.UI.toast(er.message, 'err'); });
          });
          ctx.el.querySelectorAll('[data-rm-al]').forEach(function (b) {
            b.addEventListener('click', function () {
              w.T('alerts.remove', { id: b.getAttribute('data-rm-al') }, { sesudah: [['alerts.list', {}]] }).then(function () {
                w.UI.toast('Price Alert dihapus.', 'ok'); w.Router.muatUlang();
              });
            });
          });
          var fw = ctx.el.querySelector('#form-watch');
          if (fw) fw.addEventListener('submit', function (e) {
            e.preventDefault();
            w.T('watchlist.save', {
              market: ctx.el.querySelector('#wl-mk').value,
              symbol: ctx.el.querySelector('#wl-sym').value.trim().toUpperCase(),
              waNumber: ctx.el.querySelector('#wl-wa').value.trim(),
              notifyWa: true
            }, { sesudah: [['watchlist.list', {}]] }).then(function () {
              w.UI.toast('Aset ditambahkan ke Watchlist.', 'ok'); w.Router.muatUlang();
            }).catch(function (er) { w.UI.toast(er.message, 'err'); });
          });
          ctx.el.querySelectorAll('[data-rm-wl]').forEach(function (b) {
            b.addEventListener('click', function () {
              w.T('watchlist.remove', { id: b.getAttribute('data-rm-wl') }, { sesudah: [['watchlist.list', {}]] }).then(function () {
                w.UI.toast('Dihapus dari Watchlist.', 'ok'); w.Router.muatUlang();
              });
            });
          });
        }

        draw();
      });
    }
  };

  w.PageSignalHarian = PageSignalHarian;
  w.PagePortfolio = PagePortfolio;
})(window);
