/**
 * pages-dashboard.js - Halaman Dashboard Market Real-Time (IHSG & S&P 500 US):
 * Pencarian emiten ber-autocomplete seluruh bursa (~900+ emiten IDX lintas 5 tingkatan),
 * toggle Heatmap & Grafik Indeks (1D/1W/1M/1Y), slider range Terendah-Tertinggi,
 * Widget Rotasi Sektor + Filter Sektor, Berita Realtime IDX (termasuk Suspend & Unsuspend),
 * Kalender Dividen & Earnings, serta 8 Rekap Peringkat Pasar (semua tabel sortable Asc/Desc).
 */
(function (w) {
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function fmtCompact(val, cur) {
    var n = Number(val || 0);
    var abs = Math.abs(n);
    var pref = cur === 'IDR' ? 'Rp' : (cur === 'USD' ? '$' : '');
    if (abs >= 1e12) return pref + (n / 1e12).toFixed(2) + 'T';
    if (abs >= 1e9)  return pref + (n / 1e9).toFixed(2) + 'B';
    if (abs >= 1e6)  return pref + (n / 1e6).toFixed(2) + 'M';
    if (abs >= 1e3)  return pref + (n / 1e3).toFixed(1) + 'K';
    return pref + Math.round(n).toLocaleString('id-ID');
  }

  function tierLabel(t) {
    var map = {
      BLUE_CHIP: 'Blue Chip',
      MID_CAP: 'Mid Cap',
      SMALL_CAP: 'Small Cap',
      MICRO_CAP: 'Micro Cap',
      NANO_CAP: 'Nano Cap'
    };
    return map[t] || t || 'Saham';
  }
  w.etTierLabel = tierLabel;

  function heatmapTileClass(pct) {
    var v = Number(pct || 0);
    if (v >= 2) return 'hm-bull-strong';
    if (v > 0) return 'hm-bull';
    if (v <= -2) return 'hm-bear-strong';
    if (v < 0) return 'hm-bear';
    return 'hm-flat';
  }

  var stateDash = {
    region: 'IDX',      // 'IDX' | 'US'
    view: 'heatmap',    // 'heatmap' | 'chart'
    rangeKey: '1D',     // '1D' | '1W' | '1M' | '1Y'
    rankTab: 'top_gainer',
    sectorFilter: 'ALL',
    newsTab: 'ALL'      // 'ALL' | 'SUSPEND' | 'KORPORASI'
  };

  var RANK_TABS = [
    { id: 'top_gainer',   label: 'Top Gainer' },
    { id: 'top_loser',    label: 'Top Loser' },
    { id: 'top_value',    label: 'Top Value' },
    { id: 'top_volume',   label: 'Top Volume' },
    { id: 'top_frequency',label: 'Top Frequency' },
    { id: 'foreign_buy',  label: 'Net Foreign Buy' },
    { id: 'foreign_sell', label: 'Net Foreign Sell' },
    { id: 'iep_iev',      label: 'IEP / IEV' }
  ];

  // Utilitas global untuk daftar saran emiten lintas market (menggabungkan ~900+ emiten IDX dari market.universe!)
  function getSuggestions(marketFilter) {
    var inst = (w.Sesi && w.Sesi.boot && w.Sesi.boot.instruments) || {};
    var tiers = (w.Sesi && w.Sesi.boot && w.Sesi.boot.tierMap) || {};
    var out = [];
    var seen = {};

    // Masukkan seluruh emiten IDX terdaftar dari cache market.universe jika sudah tersedia
    if (!marketFilter || marketFilter === 'SAHAM_ID') {
      var uniKey = w.Data ? w.Data.kunci('market.universe', {}) : '';
      var uniEntry = (w.Data && w.Data.c && w.Data.c[uniKey]) || null;
      var uniItems = (uniEntry && uniEntry.d && uniEntry.d.items) || [];
      uniItems.forEach(function (row) {
        var sym = row[0];
        if (!sym || seen['SAHAM_ID:' + sym]) return;
        seen['SAHAM_ID:' + sym] = 1;
        out.push({
          symbol: sym,
          market: 'SAHAM_ID',
          label: sym + ' · ' + (row[1] || sym) + ' (' + tierLabel(row[2]) + (row[3] ? ' · ' + row[3] : '') + ')'
        });
      });
    }

    var mkList = marketFilter ? [marketFilter] : ['SAHAM_ID', 'SAHAM_AS', 'CRYPTO', 'FOREX', 'KOMODITAS'];
    mkList.forEach(function (mk) {
      var syms = inst[mk] || [];
      syms.forEach(function (sym) {
        if (seen[mk + ':' + sym]) return;
        seen[mk + ':' + sym] = 1;
        var tier = tiers[sym] ? (' · ' + tierLabel(tiers[sym])) : '';
        out.push({ symbol: sym, market: mk, label: sym + ' (' + mk.replace('_', ' ') + tier + ')' });
      });
    });
    return out;
  }
  w.getTickerSuggestions = getSuggestions;

  function newsBadge(cat) {
    if (cat === 'SUSPEND') return '<span class="badge badge-bear">SUSPEND</span>';
    if (cat === 'UNSUSPEND') return '<span class="badge badge-bull">UNSUSPEND</span>';
    if (cat === 'UMA') return '<span class="badge badge-warn">UMA</span>';
    if (cat === 'KORPORASI') return '<span class="badge badge-info">KORPORASI</span>';
    return '<span class="badge badge-indigo">BERITA IDX</span>';
  }

  var PageDashboard = {
    judul: 'Dashboard Market',
    muat: function () {
      return [['dashboard.market', { region: stateDash.region, rangeKey: stateDash.rangeKey }]];
    },
    render: function (ctx) {
      // Muat universe IDX di latar belakang tanpa memblokir render Dashboard
      if (w.Data) w.Data.prefetch([['market.universe', {}]], false);

      return w.Q('dashboard.market', { region: stateDash.region, rangeKey: stateDash.rangeKey }, { ttl: 180000 }).then(function (data) {
        if (ctx.basi()) return;
        data = data || { indexName: 'IHSG (IDX)', currency: 'IDR', index: {}, heatmap: [], rankings: {}, sectors: [], calendar: [], news: [] };
        var idx = data.index || {};
        var cur = data.currency || (stateDash.region === 'US' ? 'USD' : 'IDR');
        var mktKey = stateDash.region === 'US' ? 'SAHAM_AS' : 'SAHAM_ID';
        var isPos = Number(idx.changePct || 0) >= 0;

        var low = Number(idx.low || idx.price || 0);
        var high = Number(idx.high || idx.price || 0);
        var curP = Number(idx.price || 0);
        var dotPct = (high > low) ? Math.max(4, Math.min(96, Math.round(((curP - low) / (high - low)) * 100))) : 50;

        var heatmap = data.heatmap || [];
        var sectors = data.sectors || [];
        var calendar = data.calendar || [];
        var allNews = data.news || [];
        var sugg = getSuggestions(mktKey);
        var tc = data.tierCounts || {};

        function drawDash(targetEl) {
          var el = targetEl || document.getElementById('page-slot') || ctx.el;
          var filteredNews = allNews.filter(function (n) {
            if (stateDash.newsTab === 'SUSPEND') return n.category === 'SUSPEND' || n.category === 'UNSUSPEND';
            if (stateDash.newsTab === 'KORPORASI') return n.category === 'UMA' || n.category === 'KORPORASI';
            return true;
          });
          var rawRank = (data.rankings && data.rankings[stateDash.rankTab]) || [];
          var activeRows = stateDash.sectorFilter === 'ALL'
            ? rawRank
            : rawRank.filter(function (r) { return (r.sector || '') === stateDash.sectorFilter; });

          function colMetricHeader() {
            if (stateDash.rankTab === 'top_value') return 'Nilai Transaksi';
            if (stateDash.rankTab === 'top_volume') return 'Volume';
            if (stateDash.rankTab === 'top_frequency') return 'Aktivitas / RVOL';
            if (stateDash.rankTab === 'foreign_buy' || stateDash.rankTab === 'foreign_sell') return 'Est. Foreign Flow';
            if (stateDash.rankTab === 'iep_iev') return 'IEP / IEV';
            return 'Nilai Transaksi';
          }

          function colMetricCell(r) {
            if (stateDash.rankTab === 'top_volume') return fmtCompact(r.volume, '');
            if (stateDash.rankTab === 'top_frequency') return Number(r.rvol || 1).toFixed(2) + 'x Avg';
            if (stateDash.rankTab === 'foreign_buy' || stateDash.rankTab === 'foreign_sell') {
              var fv = Number(r.estForeignFlow || 0);
              var unit = cur === 'IDR' ? 'M' : 'M USD';
              return '<strong class="' + (fv >= 0 ? 'text-bull' : 'text-bear') + '">' + (fv >= 0 ? '+' : '') + fv.toFixed(1) + ' ' + unit + '</strong>';
            }
            if (stateDash.rankTab === 'iep_iev') {
              return '<b>' + w.ChartUI.fmtPx(r.iep || r.close, cur) + '</b> <span class="muted">(' + fmtCompact(r.iev || 0, '') + ')</span>';
            }
            return fmtCompact(r.valueTraded, cur);
          }

          el.innerHTML =
          '<div class="stack">' +
            // Header & Pencarian Seluruh Emiten
            '<section class="card stack">' +
              '<div class="row-between">' +
                '<div class="stack-sm">' +
                  '<h1 class="h1">Dashboard Market Real-Time</h1>' +
                  '<p class="muted">Rekap IHSG &amp; Saham AS, rotasi sektor, berita resmi IDX (Suspend/Unsuspend), kalender dividen, dan 8 peringkat pasar.</p>' +
                '</div>' +
                '<div class="row">' +
                  '<div class="tabs" role="tablist" aria-label="Pilih Bursa">' +
                    '<button type="button" class="tab-btn" data-reg="IDX" aria-selected="' + (stateDash.region === 'IDX') + '">IHSG (IDX)</button>' +
                    '<button type="button" class="tab-btn" data-reg="US" aria-selected="' + (stateDash.region === 'US') + '">Saham AS (US)</button>' +
                  '</div>' +
                  '<button type="button" class="btn btn-sm" id="btn-dash-ref">' + w.ikon('refresh', 14) + '<span>Segarkan</span></button>' +
                '</div>' +
              '</div>' +

              '<form id="form-dash-search" class="row" style="gap:8px">' +
                '<div style="flex:1">' +
                  '<input id="dash-q" class="input mono" type="search" list="et-dash-sugg" placeholder="Cari dari ' + (data.totalListed || sugg.length) + '+ emiten terdaftar (mis. BBCA, BUMI, WIKA, NVDA)..." autocomplete="off">' +
                  '<datalist id="et-dash-sugg">' +
                    sugg.slice(0, 1000).map(function (s) { return '<option value="' + esc(s.symbol) + '">' + esc(s.label) + '</option>'; }).join('') +
                  '</datalist>' +
                '</div>' +
                '<button type="submit" class="btn btn-primary">' + w.ikon('search', 15) + '<span>Buka Analisa</span></button>' +
              '</form>' +

              (data.totalListed ? (
                '<div class="row" style="font-size:12px">' +
                  '<span class="badge badge-indigo">Tercatat: ' + data.totalListed + ' Emiten</span>' +
                  '<span class="badge badge-muted">Blue Chip: ' + (tc.BLUE_CHIP || 0) + '</span>' +
                  '<span class="badge badge-muted">Mid Cap: ' + (tc.MID_CAP || 0) + '</span>' +
                  '<span class="badge badge-muted">Small Cap: ' + (tc.SMALL_CAP || 0) + '</span>' +
                  '<span class="badge badge-muted">Micro Cap: ' + (tc.MICRO_CAP || 0) + '</span>' +
                  '<span class="badge badge-muted">Nano Cap: ' + (tc.NANO_CAP || 0) + '</span>' +
                '</div>'
              ) : '') +
            '</section>' +

            // Kartu Indeks: Heatmap / Chart + Range Bar + Open/Vol/T.Over (Auto-Update Real-Time tiap 15 detik!)
            '<section class="card stack">' +
              '<div class="row-between">' +
                '<div class="row" style="gap:10px;align-items:baseline">' +
                  '<span id="dash-idx-bar" class="idx-bar ' + (isPos ? 'idx-bull' : 'idx-bear') + '" aria-hidden="true"></span>' +
                  '<strong class="h1">' + esc(stateDash.region === 'US' ? 'S&P 500' : 'IHSG') + '</strong>' +
                  '<span id="dash-idx-price" class="price-hero num">' + Number(idx.price || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + '</span>' +
                  '<span id="dash-idx-chg" class="badge ' + (isPos ? 'badge-bull' : 'badge-bear') + ' num" style="font-size:13px">' +
                    (isPos ? '+' : '') + Number(idx.change || 0).toFixed(2) + ' (' + (isPos ? '+' : '') + Number(idx.changePct || 0).toFixed(2) + '%)' +
                  '</span>' +
                  '<span class="live-pill" title="Data bergerak otomatis tiap 15 detik tanpa refresh"><span class="live-dot"></span><span>LIVE</span></span>' +
                '</div>' +
                '<div class="tabs" role="tablist" aria-label="Tampilan Indeks">' +
                  '<button type="button" class="tab-btn" data-dview="heatmap" aria-selected="' + (stateDash.view === 'heatmap') + '">Heatmap</button>' +
                  '<button type="button" class="tab-btn" data-dview="chart" aria-selected="' + (stateDash.view === 'chart') + '">Chart</button>' +
                '</div>' +
              '</div>' +

              (stateDash.view === 'heatmap'
                ? (heatmap.length
                    ? '<div class="heatmap-grid" aria-label="Heatmap Saham Teraktif">' +
                        heatmap.map(function (h, i) {
                          var sz = i < 2 ? 'hm-lg' : (i < 6 ? 'hm-md' : '');
                          return '<button type="button" class="hm-tile ' + sz + ' ' + heatmapTileClass(h.changePct) + '" data-hm-sym="' + esc(h.symbol) + '" data-hm-pct="' + Number(h.changePct || 0) + '" data-open-an="' + mktKey + '|' + esc(h.symbol) + '|SWING" title="' + esc(h.companyName || h.symbol) + ' · ' + esc(h.sector || '') + ' · Klik untuk analisa">' +
                            '<strong class="hm-sym">' + esc(h.symbol) + '</strong>' +
                            '<span class="hm-pct num">' + (h.changePct >= 0 ? '+' : '') + Number(h.changePct || 0).toFixed(2) + '%</span>' +
                          '</button>';
                        }).join('') +
                      '</div>'
                    : '<div class="empty-state"><p>Data heatmap sedang diperbarui dari pasar publik.</p></div>')
                : '<div class="stack-sm">' +
                    '<div id="dash-idx-chart" class="chart-box"></div>' +
                    '<div class="tabs" role="tablist" aria-label="Rentang Grafik Indeks">' +
                      ['1D', '1W', '1M', '1Y'].map(function (rk) {
                        return '<button type="button" class="tab-btn" style="flex:1" data-rk="' + rk + '" aria-selected="' + (stateDash.rangeKey === rk) + '">' + rk + '</button>';
                      }).join('') +
                    '</div>' +
                  '</div>') +

              '<div class="stack-sm" style="border-top:1px solid var(--border);padding-top:14px">' +
                '<div class="row-between" style="font-size:13px">' +
                  '<div><span class="muted" style="display:block;font-size:11.5px">Terendah</span><strong id="dash-low" class="num">' + Number(low).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + '</strong></div>' +
                  '<div style="text-align:right"><span class="muted" style="display:block;font-size:11.5px">Tertinggi</span><strong id="dash-high" class="num">' + Number(high).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + '</strong></div>' +
                '</div>' +
                '<div class="range-track" aria-hidden="true"><span id="dash-dot" class="range-dot" style="left:' + dotPct + '%"></span></div>' +
                '<div class="grid-3" style="padding-top:6px">' +
                  '<div><span class="muted" style="display:block;font-size:12px">Open</span><strong id="dash-open" class="h3 num">' + Number(idx.open || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + '</strong></div>' +
                  '<div style="text-align:center"><span class="muted" style="display:block;font-size:12px">Volume</span><strong id="dash-vol" class="h3 num">' + fmtCompact(idx.volume || 0, '') + '</strong></div>' +
                  '<div style="text-align:right"><span class="muted" style="display:block;font-size:12px">T.Over</span><strong id="dash-tover" class="h3 num">' + fmtCompact(idx.turnover || 0, cur) + '</strong></div>' +
                '</div>' +
                '<div class="row-between" style="font-size:11.5px;padding-top:4px"><span class="muted">' + esc(data.source || 'Data Publik') + '</span><span id="dash-upd-ts" class="muted mono">Live Update: ' + esc(data.updatedAt || '-') + '</span></div>' +
              '</div>' +
            '</section>' +

            // Widget Rotasi Sektor (klik untuk filter tabel ranking)
            (sectors.length ? (
              '<section class="card stack">' +
                '<div class="row-between">' +
                  '<div class="stack-sm"><h2 class="h2">Rotasi Sektor ' + esc(stateDash.region === 'US' ? 'Saham AS' : 'IDX-IC') + '</h2><p class="muted" style="font-size:12.5px">Klik sektor untuk menyaring daftar peringkat saham di bawah.</p></div>' +
                  (stateDash.sectorFilter !== 'ALL' ? '<button type="button" class="btn btn-sm" data-sec="ALL">Tampilkan Semua Sektor</button>' : '<span class="badge badge-muted">Klik Sektor untuk Filter</span>') +
                '</div>' +
                '<div class="sector-grid">' +
                  sectors.slice(0, 10).map(function (s) {
                    var up = s.avgChangePct >= 0;
                    return '<button type="button" class="sector-card ' + (stateDash.sectorFilter === s.sector ? 'active' : '') + '" data-sec="' + esc(s.sector) + '">' +
                      '<strong style="font-size:12.5px">' + esc(s.sector) + '</strong>' +
                      '<div class="row-between"><span class="num ' + (up ? 'text-bull' : 'text-bear') + '" style="font-weight:700;font-size:13px">' + (up ? '+' : '') + s.avgChangePct + '%</span><span class="muted" style="font-size:11px">' + s.up + '↑ / ' + s.down + '↓</span></div>' +
                      '<span class="muted" style="font-size:11px">' + s.count + ' emiten</span>' +
                    '</button>';
                  }).join('') +
                '</div>' +
              '</section>'
            ) : '') +

            // 8 Kategori Peringkat Pasar (Sortable Ascending / Descending di setiap kolom!)
            '<section class="card stack">' +
              '<div class="row-between">' +
                '<div class="row"><h2 class="h2">Rekap Peringkat Pasar (' + esc(stateDash.region === 'US' ? 'Saham AS' : 'IDX Indonesia') + ')</h2>' +
                  (stateDash.sectorFilter !== 'ALL' ? '<span class="badge badge-indigo">Sektor: ' + esc(stateDash.sectorFilter) + '</span>' : '') +
                '</div>' +
                '<span class="muted" style="font-size:12px">Klik judul kolom untuk urutkan Asc/Desc</span>' +
              '</div>' +
              '<div class="tabs" role="tablist" aria-label="Kategori Peringkat Pasar">' +
                RANK_TABS.map(function (t) {
                  return '<button type="button" role="tab" class="tab-btn" data-rtab="' + t.id + '" aria-selected="' + (stateDash.rankTab === t.id) + '">' + t.label + '</button>';
                }).join('') +
              '</div>' +

              (activeRows.length === 0
                ? '<div class="empty-state"><p>Tidak ada saham pada sektor/kategori ini. Klik <strong>Tampilkan Semua Sektor</strong> untuk melihat daftar penuh.</p></div>'
                : '<div class="table-wrap"><table class="tbl"><thead><tr><th>Emiten</th><th>Tingkatan</th><th>Sektor</th><th>Harga</th><th>Perubahan</th><th>' + colMetricHeader() + '</th><th>Aksi</th></tr></thead><tbody>' +
                    activeRows.map(function (r) {
                      var up = Number(r.changePct || 0) >= 0;
                      return '<tr>' +
                        '<td><strong class="mono">' + esc(r.symbol) + '</strong><br><span class="muted" style="font-size:11.5px">' + esc(r.companyName || r.symbol) + '</span></td>' +
                        '<td><span class="badge badge-muted">' + esc(tierLabel(r.capTier)) + '</span></td>' +
                        '<td style="font-size:12px">' + esc(r.sector || '-') + '</td>' +
                        '<td class="num"><strong>' + w.ChartUI.fmtPx(r.close, cur) + '</strong></td>' +
                        '<td class="num"><span class="badge ' + (up ? 'badge-bull' : 'badge-bear') + '">' + (up ? '+' : '') + Number(r.changePct || 0).toFixed(2) + '%</span></td>' +
                        '<td class="num">' + colMetricCell(r) + '</td>' +
                        '<td><button type="button" class="btn btn-sm" data-open-an="' + mktKey + '|' + esc(r.symbol) + '|SWING">Analisa</button></td>' +
                      '</tr>';
                    }).join('') +
                  '</tbody></table></div>') +
            '</section>' +

            // Berita Realtime IDX (Suspend / Unsuspend / UMA) + Kalender Dividen & Earnings
            '<div class="grid-2">' +
              '<section class="card stack">' +
                '<div class="row-between">' +
                  '<h2 class="h2">Berita Realtime IDX &amp; Suspend/Unsuspend</h2>' +
                  '<div class="tabs" role="tablist">' +
                    '<button type="button" class="tab-btn" data-ntab="ALL" aria-selected="' + (stateDash.newsTab === 'ALL') + '">Semua</button>' +
                    '<button type="button" class="tab-btn" data-ntab="SUSPEND" aria-selected="' + (stateDash.newsTab === 'SUSPEND') + '">Suspend/Unsuspend</button>' +
                    '<button type="button" class="tab-btn" data-ntab="KORPORASI" aria-selected="' + (stateDash.newsTab === 'KORPORASI') + '">UMA &amp; Aksi</button>' +
                  '</div>' +
                '</div>' +
                (filteredNews.length === 0
                  ? '<div class="empty-state"><p>' + (stateDash.region === 'US' ? 'Berita resmi BEI & Suspend/Unsuspend tampil pada mode IHSG (IDX).' : 'Belum ada pengumuman untuk filter ini pada sesi bursa saat ini.') + '</p></div>'
                  : '<div class="stack-sm">' + filteredNews.slice(0, 8).map(function (n) {
                      return '<article class="news-item">' +
                        '<div class="row-between">' +
                          '<div class="row">' + newsBadge(n.category) + (n.symbol ? '<span class="badge badge-muted mono">' + esc(n.symbol) + '</span>' : '') + '</div>' +
                          '<span class="muted mono" style="font-size:11px">' + esc(n.publishedAt || '') + '</span>' +
                        '</div>' +
                        '<strong style="font-size:13.5px;line-height:1.4">' + esc(n.title) + '</strong>' +
                        '<div class="row-between" style="font-size:12px">' +
                          '<span class="muted">Sumber: ' + esc(n.source || 'IDX') + '</span>' +
                          '<div class="row">' +
                            (n.symbol ? '<button type="button" class="btn btn-sm" style="min-height:28px;padding:0 8px;font-size:11.5px" data-open-an="SAHAM_ID|' + esc(n.symbol) + '|SWING">Analisa ' + esc(n.symbol) + '</button>' : '') +
                            (n.url ? '<a href="' + esc(n.url) + '" target="_blank" rel="noopener noreferrer" class="btn btn-sm" style="min-height:28px;padding:0 8px;font-size:11.5px">Baca</a>' : '') +
                          '</div>' +
                        '</div>' +
                      '</article>';
                    }).join('') + '</div>') +
              '</section>' +

              '<section class="card stack">' +
                '<div class="row-between"><h2 class="h2">Kalender Dividen &amp; Earnings Terdekat</h2><span class="badge badge-warn">Anti Dividend Trap</span></div>' +
                (calendar.length === 0
                  ? '<div class="empty-state"><p>Tidak ada jadwal dividen tinggi atau rilis laporan keuangan besar dalam jendela 45 hari.</p></div>'
                  : '<div class="table-wrap"><table class="tbl" style="min-width:420px"><thead><tr><th>Emiten</th><th>Agenda</th><th>Jadwal / Yield</th><th>Aksi</th></tr></thead><tbody>' +
                      calendar.map(function (ev) {
                        return '<tr>' +
                          '<td><strong class="mono">' + esc(ev.symbol) + '</strong><br><span class="muted" style="font-size:11px">' + esc(ev.companyName || '') + '</span></td>' +
                          '<td><span class="badge ' + (ev.type === 'EARNINGS' ? 'badge-indigo' : 'badge-bull') + '">' + esc(ev.type) + '</span><br><span class="muted" style="font-size:11px;display:block;max-width:210px;white-space:normal">' + esc(ev.detail) + '</span></td>' +
                          '<td class="num"><strong>' + esc(ev.date) + '</strong></td>' +
                          '<td><button type="button" class="btn btn-sm" data-open-an="' + mktKey + '|' + esc(ev.symbol) + '|SWING">Cek</button></td>' +
                        '</tr>';
                      }).join('') +
                    '</tbody></table></div>') +
              '</section>' +
            '</div>' +
          '</div>';

          if (stateDash.view === 'chart') {
            w.ChartUI.renderIndexLineChart(el.querySelector('#dash-idx-chart'), idx, stateDash.rangeKey);
          }

          // Bindings 0ms instan lokal untuk tab/filter di dalam Dashboard
          el.querySelectorAll('[data-reg]').forEach(function (b) {
            b.addEventListener('click', function () {
              stateDash.region = b.getAttribute('data-reg');
              stateDash.sectorFilter = 'ALL';
              w.Router.muatUlang();
            });
          });
          el.querySelectorAll('[data-dview]').forEach(function (b) {
            b.addEventListener('click', function () { stateDash.view = b.getAttribute('data-dview'); drawDash(); });
          });
          el.querySelectorAll('[data-rk]').forEach(function (b) {
            b.addEventListener('click', function () { stateDash.rangeKey = b.getAttribute('data-rk'); w.Router.muatUlang(); });
          });
          el.querySelectorAll('[data-rtab]').forEach(function (b) {
            b.addEventListener('click', function () { stateDash.rankTab = b.getAttribute('data-rtab'); drawDash(); });
          });
          el.querySelectorAll('[data-sec]').forEach(function (b) {
            b.addEventListener('click', function () {
              var val = b.getAttribute('data-sec');
              stateDash.sectorFilter = (stateDash.sectorFilter === val && val !== 'ALL') ? 'ALL' : val;
              drawDash();
            });
          });
          el.querySelectorAll('[data-ntab]').forEach(function (b) {
            b.addEventListener('click', function () { stateDash.newsTab = b.getAttribute('data-ntab'); drawDash(); });
          });
          var bRef = el.querySelector('#btn-dash-ref');
          if (bRef) bRef.addEventListener('click', function () {
            w.Data.tandaiBasi('dashboard.market');
            w.Q('dashboard.market', { region: stateDash.region, rangeKey: stateDash.rangeKey }, { paksa: true }).then(function () { w.Router.muatUlang(); });
            w.UI.toast('Menyegarkan data market publik...', 'info');
          });
          var fSearch = el.querySelector('#form-dash-search');
          if (fSearch) fSearch.addEventListener('submit', function (e) {
            e.preventDefault();
            var q = (el.querySelector('#dash-q').value || '').trim().toUpperCase();
            if (!q) return;
            w.bukaAnalisaUntuk(mktKey, q, 'SWING');
          });
          el.querySelectorAll('[data-open-an]').forEach(function (b) {
            b.addEventListener('click', function () {
              var p = b.getAttribute('data-open-an').split('|');
              w.bukaAnalisaUntuk(p[0], p[1], p[2]);
            });
          });
        }

        drawDash(ctx.el);

        // Hidupkan Auto-Update Real-Time Dashboard (tiap 25 detik tanpa refresh halaman!)
        if (w.LiveFeed && w.LiveFeed.startDashboard) {
          var hmSyms = heatmap.map(function (h) { return h.symbol; });
          w.LiveFeed.startDashboard(stateDash.region, stateDash.rangeKey, hmSyms, function (tick) {
            if (ctx.basi()) return;
            var root = document.getElementById('page-slot');
            if (!root) return;
            if (tick.index && tick.index.price) {
              var ni = tick.index;
              var pos = Number(ni.changePct || 0) >= 0;
              var pEl = root.querySelector('#dash-idx-price');
              var cEl = root.querySelector('#dash-idx-chg');
              var bEl = root.querySelector('#dash-idx-bar');
              var lEl = root.querySelector('#dash-low');
              var hEl = root.querySelector('#dash-high');
              var dEl = root.querySelector('#dash-dot');
              var vEl = root.querySelector('#dash-vol');
              if (pEl) pEl.textContent = Number(ni.price).toLocaleString('id-ID', { maximumFractionDigits: 2 });
              if (cEl) {
                cEl.textContent = (pos ? '+' : '') + Number(ni.change || 0).toFixed(2) + ' (' + (pos ? '+' : '') + Number(ni.changePct || 0).toFixed(2) + '%)';
                cEl.className = 'badge ' + (pos ? 'badge-bull' : 'badge-bear') + ' num';
              }
              if (bEl) bEl.className = 'idx-bar ' + (pos ? 'idx-bull' : 'idx-bear');
              if (lEl && ni.low) lEl.textContent = Number(ni.low).toLocaleString('id-ID', { maximumFractionDigits: 2 });
              if (hEl && ni.high) hEl.textContent = Number(ni.high).toLocaleString('id-ID', { maximumFractionDigits: 2 });
              if (dEl && ni.high > ni.low) dEl.style.left = Math.max(4, Math.min(96, Math.round(((ni.price - ni.low) / (ni.high - ni.low)) * 100))) + '%';
              if (vEl && ni.volume) vEl.textContent = fmtCompact(ni.volume, '');
            }
            if (tick.heatmapMap) {
              root.querySelectorAll('[data-hm-sym]').forEach(function (tile) {
                var s = tile.getAttribute('data-hm-sym');
                var hm = tick.heatmapMap[s];
                if (!hm) return;
                var prevPct = Number(tile.getAttribute('data-hm-pct') || 0);
                var nextPct = Number(hm.changePct || 0);
                if (prevPct !== nextPct) {
                  tile.setAttribute('data-hm-pct', String(nextPct));
                  tile.classList.remove('hm-bull-strong', 'hm-bull', 'hm-bear-strong', 'hm-bear', 'hm-flat', 'flash-up', 'flash-down');
                  tile.classList.add(heatmapTileClass(nextPct), nextPct > prevPct ? 'flash-up' : 'flash-down');
                  var pctEl = tile.querySelector('.hm-pct');
                  if (pctEl) pctEl.textContent = (nextPct >= 0 ? '+' : '') + nextPct.toFixed(2) + '%';
                }
              });
            }
            var tsEl = root.querySelector('#dash-upd-ts');
            if (tsEl && tick.updatedAt) tsEl.textContent = 'Live Update: ' + tick.updatedAt;
          });
        }
      });
    }
  };

  w.PageDashboard = PageDashboard;
})(window);
