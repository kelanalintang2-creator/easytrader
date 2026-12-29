/**
 * chart.js - Grafik Candlestick Mapping Pro (Tema Terang sesuai Gambar 1:
 * Fib Circle, Fib Retracement, Harmonic X-A-B-C-D cyan, EMA20/50,
 * Panah Proyeksi Zigzag ENTRY->TP1->TP2->TP3, Whale/Smart Money Volume >=1.6x Avg,
 * Legenda 2 baris), Grafik Indeks IHSG/US (1D/1W/1M/1Y), Grafik Per-Broker / Per-Emiten,
 * Kurva Kumulatif Tanggal, Grafik Win-Rate, dan Ekspor PNG.
 */
(function (w) {
  function fmtPx(val, cur) {
    var n = Number(val || 0);
    if (cur === 'IDR') return 'Rp' + Math.round(n).toLocaleString('id-ID');
    if (n >= 100) return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return n.toFixed(n > 1 ? 3 : 5);
  }

  function fmtM(val) {
    return Number(val || 0).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }

  function fmtRp(val) {
    return 'Rp' + Math.round(Number(val || 0)).toLocaleString('id-ID');
  }

  function fmtNumShort(val, cur) {
    var n = Number(val || 0);
    if (cur === 'IDR') return Math.round(n).toLocaleString('id-ID');
    if (n >= 100) return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return n.toFixed(n > 1 ? 3 : 5);
  }

  function fmtDateTick(ts, tf) {
    if (!ts) return '';
    var d = new Date(Number(ts));
    if (isNaN(d.getTime())) return '';
    var bln = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    var dd = d.getDate() + ' ' + bln[d.getMonth()];
    if (tf === 'M15' || tf === 'H1' || tf === 'H4') {
      var hh = String(d.getHours()).padStart(2, '0');
      var mm = String(d.getMinutes()).padStart(2, '0');
      return dd + ', ' + hh + '.' + mm;
    }
    return dd;
  }

  function computeFallbackXABCD(cs) {
    if (!cs || cs.length < 15) return [];
    var len = cs.length;
    var seg = function (from, to, pickMax) {
      var bestIdx = from, bestVal = pickMax ? -Infinity : Infinity;
      for (var i = Math.max(0, from); i <= Math.min(len - 1, to); i++) {
        var v = pickMax ? cs[i].h : cs[i].l;
        if ((pickMax && v > bestVal) || (!pickMax && v < bestVal)) { bestVal = v; bestIdx = i; }
      }
      return { idx: bestIdx, price: bestVal };
    };
    var pX = seg(Math.floor(len * 0.48), Math.floor(len * 0.62), true);
    var pA = seg(Math.floor(len * 0.62), Math.floor(len * 0.74), false);
    var pB = seg(Math.floor(len * 0.74), Math.floor(len * 0.84), true);
    var pC = seg(Math.floor(len * 0.84), Math.floor(len * 0.92), false);
    var pD = seg(Math.floor(len * 0.92), len - 1, true);
    return [
      { label: 'X', idx: pX.idx, price: pX.price, pos: 'top' },
      { label: 'A', idx: pA.idx, price: pA.price, pos: 'bottom' },
      { label: 'B', idx: pB.idx, price: pB.price, pos: 'top' },
      { label: 'C', idx: pC.idx, price: pC.price, pos: 'bottom' },
      { label: 'D', idx: pD.idx, price: pD.price, pos: 'top' }
    ];
  }

  // ==========================================================================
  // 1. CHART MAPPING PRO (TEMA TERANG, FIB CIRCLE, X-A-B-C-D, PROYEKSI ZIGZAG)
  // ==========================================================================
  function renderCandlestick(container, data) {
    if (!container || !data || !data.chartCandles || !data.chartCandles.length) return;
    var candles = data.chartCandles;
    var cur = data.currency || 'IDR';
    var tf = data.timeframe || 'D1';
    var W = 820, H = 520;
    var padL = 62, padR = 114, padT = 56, mainB = 342;
    var volTop = 366, volB = 434;
    var projReserve = 175;
    var plotW = W - padL - padR;
    var candleAreaW = plotW - projReserve;
    var plotH = mainB - padT;

    var prices = [];
    candles.forEach(function (c) { prices.push(c.h, c.l); });
    if (data.direction !== 'WAIT') {
      [data.entry, data.sl, data.tp1, data.tp2, data.tp3].forEach(function (lv) { if (lv) prices.push(lv); });
    }
    var minP = Math.min.apply(null, prices);
    var maxP = Math.max.apply(null, prices);
    var span = Math.max(maxP - minP, minP * 0.015, 1);
    minP -= span * 0.08;
    maxP += span * 0.08;

    function yOf(p) { return padT + ((maxP - p) / (maxP - minP)) * plotH; }
    var step = candleAreaW / candles.length;
    var cw = Math.max(3, Math.min(8.5, step * 0.62));

    var avgVol = candles.reduce(function (s, c) { return s + (c.v || 0); }, 0) / Math.max(1, candles.length);
    var maxVol = Math.max.apply(null, candles.map(function (c) { return c.v || 1; })) || 1;
    var whaleRatio = avgVol > 0 ? Number((maxVol / avgVol).toFixed(1)) : 1.0;

    // Latar belakang tetap terang bersih (#FFFFFF / #F8FAFC) sesuai revisi #1
    var bgMain = '#FFFFFF';
    var bgSub = '#F8FAFC';
    var inkMain = '#0F172A';
    var inkMute = '#475569';
    var gridCol = '#E2E8F0';
    var xSplit = padL + candleAreaW;

    var svg = [];
    svg.push('<svg id="et-main-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Chart Mapping Pro ' + data.symbol + '" style="width:100%;height:auto;display:block;border-radius:10px;border:1px solid #E2E8F0">');
    svg.push('<defs>');
    svg.push('<clipPath id="et-main-clip"><rect x="' + padL + '" y="' + padT + '" width="' + plotW + '" height="' + plotH + '"/></clipPath>');
    svg.push('<marker id="et-arr-bull" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#059669"/></marker>');
    svg.push('<marker id="et-arr-bear" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#DC2626"/></marker>');
    svg.push('</defs>');

    // Background putih terang
    svg.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="' + bgMain + '"/>');
    svg.push('<rect x="' + padL + '" y="' + padT + '" width="' + plotW + '" height="' + plotH + '" fill="' + bgSub + '"/>');

    // Header atas: SYMBOL TF Mapping (BUY) | Potensial: 86%
    var styleTag = data.tradingStyle ? (' [' + data.tradingStyle + ']') : '';
    var headTitle = data.symbol + ' ' + tf + styleTag + ' Mapping (' + (data.direction || 'WAIT') + ') | Potensial: ' + (data.score || 0) + '%';
    svg.push('<text x="' + padL + '" y="26" fill="' + inkMain + '" font-size="16" font-weight="800" font-family="var(--f-head),sans-serif">' + headTitle + '</text>');

    // Pill indikator kiri atas: EMA20 · EMA50 · RSI
    var ind = data.indicators || {};
    var pillTxt = 'EMA20 ' + fmtNumShort(ind.ema20 || 0, cur) + '  ·  EMA50 ' + fmtNumShort(ind.ema50 || 0, cur) + '  ·  RSI ' + (ind.rsi || '-');
    svg.push('<rect x="' + (padL + 6) + '" y="' + (padT + 6) + '" width="318" height="24" rx="5" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1"/>');
    svg.push('<text x="' + (padL + 16) + '" y="' + (padT + 22) + '" fill="' + inkMain + '" font-size="11.5" font-weight="600" font-family="var(--f-mono),monospace">' + pillTxt + '</text>');

    // Watermark diagonal halus di tengah plot
    svg.push('<g clip-path="url(#et-main-clip)">');
    svg.push('<text x="' + (padL + plotW * 0.44) + '" y="' + (padT + plotH * 0.56) + '" text-anchor="middle" transform="rotate(-14 ' + (padL + plotW * 0.44) + ' ' + (padT + plotH * 0.56) + ')" fill="#0F172A" opacity="0.05" font-size="52" font-weight="800" font-family="var(--f-head),sans-serif">EasyTrader</text>');

    // Grid horizontal & sumbu harga Y kiri (5 tick)
    for (var g = 0; g <= 4; g++) {
      var gp = minP + ((maxP - minP) * g) / 4;
      var gy = yOf(gp);
      svg.push('<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="' + gridCol + '" stroke-width="1"/>');
    }

    // Fib Circle (4 busur konsentris putus-putus di sisi kiri bawah seperti Gambar 1)
    var fibCx = padL + 4;
    var fibCy = mainB - 24;
    var fibRadii = [
      { lbl: 'F0.382', r: 54 },
      { lbl: 'F0.5',   r: 72 },
      { lbl: 'F0.618', r: 90 },
      { lbl: 'F0.786', r: 112 }
    ];
    fibRadii.forEach(function (fc) {
      svg.push('<circle cx="' + fibCx + '" cy="' + fibCy + '" r="' + fc.r + '" fill="none" stroke="#B45309" stroke-width="1.15" stroke-dasharray="5 4" opacity="0.48"/>');
      svg.push('<text x="' + (fibCx + fc.r * 0.58).toFixed(1) + '" y="' + (fibCy - fc.r * 0.80).toFixed(1) + '" fill="#92400E" font-size="9.5" font-weight="700" font-family="var(--f-mono),monospace">' + fc.lbl + '</text>');
    });

    // Fib Retracement horizontal putus-putus
    var fib = data.fibLevels;
    if (fib) {
      [fib.f382, fib.f500, fib.f618, fib.f786].forEach(function (fv) {
        if (!fv) return;
        var fy = yOf(fv);
        if (fy < padT + 4 || fy > mainB - 4) return;
        svg.push('<line x1="' + padL + '" y1="' + fy.toFixed(1) + '" x2="' + xSplit.toFixed(1) + '" y2="' + fy.toFixed(1) + '" stroke="#0284C7" stroke-width="0.9" stroke-dasharray="4 4" opacity="0.45"/>');
      });
    }

    // Garis pemisah vertikal area candle vs proyeksi
    svg.push('<line x1="' + xSplit.toFixed(1) + '" y1="' + padT + '" x2="' + xSplit.toFixed(1) + '" y2="' + mainB + '" stroke="#94A3B8" stroke-width="1" stroke-dasharray="4 4"/>');

    // Zona Entry / SL / TP
    var hasSetup = data.direction !== 'WAIT' && data.entry && data.sl && data.tp1;
    if (hasSetup) {
      var yEn = yOf(data.entry), ySl = yOf(data.sl), yT1 = yOf(data.tp1);
      var yT2 = yOf(data.tp2 || data.tp1), yT3 = yOf(data.tp3 || data.tp2 || data.tp1);
      var isBuy = data.direction === 'BUY';

      // Shading TP zone (area proyeksi kanan)
      var tpYTop = Math.min(yEn, yT3);
      var tpH = Math.max(16, Math.abs(yT3 - yEn));
      svg.push('<rect x="' + xSplit.toFixed(1) + '" y="' + tpYTop.toFixed(1) + '" width="' + projReserve + '" height="' + tpH.toFixed(1) + '" fill="#10B981" opacity="0.11"/>');

      // Shading Entry zone (horizontal tipis)
      svg.push('<rect x="' + padL + '" y="' + (yEn - 6).toFixed(1) + '" width="' + plotW + '" height="12" fill="#D97706" opacity="0.14"/>');

      // Shading SL zone
      var slTop = isBuy ? ySl : padT;
      var slH = isBuy ? Math.max(12, mainB - ySl) : Math.max(12, ySl - padT);
      svg.push('<rect x="' + padL + '" y="' + slTop.toFixed(1) + '" width="' + plotW + '" height="' + slH.toFixed(1) + '" fill="#EF4444" opacity="0.08"/>');

      // Garis level putus-putus horizontal
      [
        { y: yT3, col: '#047857' },
        { y: yT2, col: '#059669' },
        { y: yT1, col: '#059669' },
        { y: yEn, col: '#B45309' },
        { y: ySl, col: '#DC2626' }
      ].forEach(function (lv) {
        svg.push('<line x1="' + padL + '" y1="' + lv.y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + lv.y.toFixed(1) + '" stroke="' + lv.col + '" stroke-width="1.25" stroke-dasharray="5 4" opacity="0.85"/>');
      });
    }

    // EMA20 (emas) & EMA50 (biru)
    var p20 = [], p50 = [];
    candles.forEach(function (c, i) {
      var x = padL + i * step + step / 2;
      if (c.ema20) p20.push((i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + yOf(c.ema20).toFixed(1));
      if (c.ema50) p50.push((i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + yOf(c.ema50).toFixed(1));
    });
    if (p50.length) svg.push('<path d="' + p50.join(' ') + '" fill="none" stroke="#2563EB" stroke-width="1.7" opacity="0.88"/>');
    if (p20.length) svg.push('<path d="' + p20.join(' ') + '" fill="none" stroke="#D97706" stroke-width="2"/>');

    // Candlesticks
    candles.forEach(function (c, i) {
      var x = padL + i * step + step / 2;
      var bull = c.c >= c.o;
      var col = bull ? '#059669' : '#DC2626';
      var yH = yOf(c.h), yL = yOf(c.l), yO = yOf(c.o), yC = yOf(c.c);
      var top = Math.min(yO, yC), bh = Math.max(2, Math.abs(yC - yO));
      svg.push('<line x1="' + x.toFixed(1) + '" y1="' + yH.toFixed(1) + '" x2="' + x.toFixed(1) + '" y2="' + yL.toFixed(1) + '" stroke="' + col + '" stroke-width="1.35"/>');
      svg.push('<rect x="' + (x - cw / 2).toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + cw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="1.2" fill="' + col + '" data-cidx="' + i + '"/>');
    });

    // Pola Harmonic X-A-B-C-D (garis cyan & 5 node berlabel seperti Gambar 1)
    var xabcd = (data.xabcd && data.xabcd.length === 5) ? data.xabcd : computeFallbackXABCD(candles);
    if (xabcd.length === 5) {
      var xPts = xabcd.map(function (pt) {
        var cx = padL + Math.min(candles.length - 1, Math.max(0, pt.idx)) * step + step / 2;
        var cy = yOf(pt.price);
        return { x: cx, y: cy, label: pt.label, pos: pt.pos };
      });
      svg.push('<polyline points="' + xPts.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ') + '" fill="none" stroke="#0284C7" stroke-width="2" stroke-linejoin="round"/>');
      xPts.forEach(function (p) {
        svg.push('<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="4.2" fill="#0EA5E9" stroke="#FFFFFF" stroke-width="1.5"/>');
        var ly = p.pos === 'bottom' ? (p.y + 15) : (p.y - 9);
        svg.push('<text x="' + p.x.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="middle" fill="#0369A1" font-size="11.5" font-weight="800" font-family="var(--f-mono),monospace">' + p.label + '</text>');
      });
    }

    // Panah Proyeksi Zigzag (ENTRY -> TP1 -> pb1 -> TP2 -> pb2 -> TP3)
    if (hasSetup) {
      var yEn2 = yOf(data.entry), yT1b = yOf(data.tp1);
      var yT2b = yOf(data.tp2 || data.tp1), yT3b = yOf(data.tp3 || data.tp2 || data.tp1);
      var isBuy2 = data.direction === 'BUY';
      var projCol = isBuy2 ? '#059669' : '#DC2626';
      var markerId = isBuy2 ? 'url(#et-arr-bull)' : 'url(#et-arr-bear)';

      var xE = xSplit + 6;
      var xT1 = xSplit + 36;
      var xP1 = xSplit + 66;
      var xT2 = xSplit + 96;
      var xP2 = xSplit + 126;
      var xT3 = xSplit + 158;
      var yP1 = yT1b + (yEn2 - yT1b) * 0.28;
      var yP2 = yT2b + (yT1b - yT2b) * 0.28;

      svg.push('<text x="' + (xSplit + 6).toFixed(1) + '" y="' + (padT + 16) + '" fill="' + inkMute + '" font-size="10.5" font-weight="700" font-family="var(--f-mono),monospace">PROYEKSI ' + (data.executionType || 'LIMIT') + ' -&gt;</text>');
      svg.push('<polyline points="' +
        xE.toFixed(1) + ',' + yEn2.toFixed(1) + ' ' +
        xT1.toFixed(1) + ',' + yT1b.toFixed(1) + ' ' +
        xP1.toFixed(1) + ',' + yP1.toFixed(1) + ' ' +
        xT2.toFixed(1) + ',' + yT2b.toFixed(1) + ' ' +
        xP2.toFixed(1) + ',' + yP2.toFixed(1) + ' ' +
        xT3.toFixed(1) + ',' + yT3b.toFixed(1) +
        '" fill="none" stroke="' + projCol + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" marker-end="' + markerId + '"/>');

      // Node & label titik proyeksi
      var lblOff = isBuy2 ? -9 : 14;
      svg.push('<circle cx="' + xE.toFixed(1) + '" cy="' + yEn2.toFixed(1) + '" r="4.5" fill="#D97706" stroke="#FFFFFF" stroke-width="1.5"/>');
      svg.push('<text x="' + xE.toFixed(1) + '" y="' + (yEn2 + lblOff).toFixed(1) + '" text-anchor="middle" fill="#B45309" font-size="10.5" font-weight="800" font-family="var(--f-mono),monospace">ENTRY</text>');
      [
        { x: xT1, y: yT1b, t: 'TP1' },
        { x: xP1, y: yP1,  t: '' },
        { x: xT2, y: yT2b, t: 'TP2' },
        { x: xP2, y: yP2,  t: '' },
        { x: xT3, y: yT3b, t: 'TP3' }
      ].forEach(function (nd) {
        svg.push('<circle cx="' + nd.x.toFixed(1) + '" cy="' + nd.y.toFixed(1) + '" r="' + (nd.t ? '4' : '3.2') + '" fill="' + projCol + '" stroke="#FFFFFF" stroke-width="1.4"/>');
        if (nd.t) svg.push('<text x="' + nd.x.toFixed(1) + '" y="' + (nd.y + lblOff).toFixed(1) + '" text-anchor="middle" fill="' + (isBuy2 ? '#047857' : '#B91C1C') + '" font-size="10.5" font-weight="800" font-family="var(--f-mono),monospace">' + nd.t + '</text>');
      });
    }

    svg.push('</g>'); // end clipPath

    // Label sumbu Y kiri (di luar clip)
    for (var g2 = 0; g2 <= 4; g2++) {
      var gp2 = minP + ((maxP - minP) * g2) / 4;
      var gy2 = yOf(gp2);
      svg.push('<text x="' + (padL - 8) + '" y="' + (gy2 + 4).toFixed(1) + '" text-anchor="end" fill="' + inkMute + '" font-size="10.5" font-family="var(--f-mono),monospace">' + fmtNumShort(gp2, cur) + '</text>');
    }

    // Kotak label harga sumbu kanan berbingkai (persis Gambar 1, kontras terang AA)
    if (hasSetup) {
      var tags = [
        { y: yOf(data.tp3 || data.tp1), col: '#047857', bg: '#ECFDF5', txt: 'TP3 ' + fmtNumShort(data.tp3, cur) },
        { y: yOf(data.tp2 || data.tp1), col: '#047857', bg: '#ECFDF5', txt: 'TP2 ' + fmtNumShort(data.tp2, cur) },
        { y: yOf(data.tp1),             col: '#047857', bg: '#ECFDF5', txt: 'TP1 ' + fmtNumShort(data.tp1, cur) },
        { y: yOf(data.entry),           col: '#92400E', bg: '#FFFBEB', txt: 'ENTRY ' + fmtNumShort(data.entry, cur) },
        { y: yOf(data.sl),              col: '#B91C1C', bg: '#FEF2F2', txt: 'SL ' + fmtNumShort(data.sl, cur) }
      ];
      // Anti-tumpuk sederhana bila 2 tag terlalu berdekatan
      tags.sort(function (a, b) { return a.y - b.y; });
      for (var ti = 1; ti < tags.length; ti++) {
        if (tags[ti].y - tags[ti - 1].y < 22) tags[ti].y = tags[ti - 1].y + 22;
      }
      tags.forEach(function (tg) {
        var ty = Math.max(padT + 10, Math.min(mainB - 8, tg.y));
        svg.push('<rect x="' + (W - padR + 6) + '" y="' + (ty - 10).toFixed(1) + '" width="102" height="20" rx="4" fill="' + tg.bg + '" stroke="' + tg.col + '" stroke-width="1.25"/>');
        svg.push('<text x="' + (W - padR + 57) + '" y="' + (ty + 4).toFixed(1) + '" text-anchor="middle" fill="' + tg.col + '" font-size="10" font-weight="700" font-family="var(--f-mono),monospace">' + tg.txt + '</text>');
      });
    }

    // Sub-panel Whale / Smart Money Volume
    svg.push('<line x1="' + padL + '" y1="' + (mainB + 10) + '" x2="' + (W - padR) + '" y2="' + (mainB + 10) + '" stroke="' + gridCol + '" stroke-width="1.2"/>');
    svg.push('<text x="' + padL + '" y="' + (volTop - 4) + '" fill="#92400E" font-size="11" font-weight="700" font-family="var(--f-mono),monospace">Whale / Smart Money Volume ' + whaleRatio + 'x Avg (kuning &gt;= 1.6x avg)</text>');

    candles.forEach(function (c, i) {
      var x = padL + i * step + step / 2;
      var bull = c.c >= c.o;
      var vh = Math.max(2, ((c.v || 0) / maxVol) * (volB - volTop));
      var isWhale = avgVol > 0 && (c.v || 0) >= avgVol * 1.6;
      var vCol = isWhale ? '#D97706' : (bull ? '#059669' : '#DC2626');
      svg.push('<rect x="' + (x - cw / 2).toFixed(1) + '" y="' + (volB - vh).toFixed(1) + '" width="' + cw.toFixed(1) + '" height="' + vh.toFixed(1) + '" rx="1" fill="' + vCol + '" opacity="' + (isWhale ? '0.96' : '0.62') + '" data-cidx="' + i + '"/>');
    });

    // Sumbu X tanggal (3 label merata)
    var xIdxs = [0, Math.floor(candles.length / 2), candles.length - 1];
    xIdxs.forEach(function (ci) {
      var c = candles[ci];
      if (!c) return;
      var x = padL + ci * step + step / 2;
      svg.push('<text x="' + x.toFixed(1) + '" y="' + (volB + 17) + '" text-anchor="' + (ci === 0 ? 'start' : ci === candles.length - 1 ? 'end' : 'middle') + '" fill="' + inkMute + '" font-size="10.5" font-family="var(--f-mono),monospace">' + fmtDateTick(c.t, tf) + '</text>');
    });
    svg.push('<text x="' + (W - 10) + '" y="' + (volB + 17) + '" text-anchor="end" fill="#92400E" font-size="12" font-weight="700" font-family="var(--f-head),sans-serif">EasyTrader</text>');

    // Legenda 2 baris di bagian bawah (persis Gambar 1)
    var legY1 = 478, legY2 = 502;
    svg.push('<rect x="' + padL + '" y="' + (legY1 - 9) + '" width="16" height="9" rx="2" fill="#D97706" opacity="0.8"/>');
    svg.push('<text x="' + (padL + 22) + '" y="' + legY1 + '" fill="#92400E" font-size="11.5" font-weight="600" font-family="var(--f-mono),monospace">Entry zone</text>');

    svg.push('<rect x="' + (padL + 126) + '" y="' + (legY1 - 9) + '" width="16" height="9" rx="2" fill="#DC2626" opacity="0.8"/>');
    svg.push('<text x="' + (padL + 148) + '" y="' + legY1 + '" fill="#B91C1C" font-size="11.5" font-weight="600" font-family="var(--f-mono),monospace">SL zone</text>');

    svg.push('<rect x="' + (padL + 228) + '" y="' + (legY1 - 9) + '" width="16" height="9" rx="2" fill="#059669" opacity="0.85"/>');
    svg.push('<text x="' + (padL + 250) + '" y="' + legY1 + '" fill="#047857" font-size="11.5" font-weight="600" font-family="var(--f-mono),monospace">TP zone + proyeksi</text>');

    svg.push('<line x1="' + (padL + 412) + '" y1="' + (legY1 - 4) + '" x2="' + (padL + 432) + '" y2="' + (legY1 - 4) + '" stroke="#0284C7" stroke-width="1.8" stroke-dasharray="4 3"/>');
    svg.push('<text x="' + (padL + 438) + '" y="' + legY1 + '" fill="#0369A1" font-size="11.5" font-weight="600" font-family="var(--f-mono),monospace">Fib retracement</text>');

    svg.push('<circle cx="' + (padL + 8) + '" cy="' + (legY2 - 4) + '" r="6" fill="none" stroke="#B45309" stroke-width="1.4" stroke-dasharray="3 2"/>');
    svg.push('<text x="' + (padL + 22) + '" y="' + legY2 + '" fill="#92400E" font-size="11.5" font-weight="600" font-family="var(--f-mono),monospace">Fib circle</text>');

    svg.push('<text x="' + (padL + 148) + '" y="' + legY2 + '" fill="#0369A1" font-size="11.5" font-weight="700" font-family="var(--f-mono),monospace">X-A-B-C-D</text>');
    svg.push('<text x="' + (padL + 258) + '" y="' + legY2 + '" fill="#92400E" font-size="11.5" font-weight="600" font-family="var(--f-mono),monospace">Volume (kuning &gt;=1.6x avg)</text>');

    svg.push('</svg>');

    var last = candles[candles.length - 1];
    container.innerHTML =
      '<div class="chart-tooltip" id="et-chart-tip">' +
      '<span>O: <b>' + fmtPx(last.o, cur) + '</b></span>' +
      '<span>H: <b>' + fmtPx(last.h, cur) + '</b></span>' +
      '<span>L: <b>' + fmtPx(last.l, cur) + '</b></span>' +
      '<span>C: <b>' + fmtPx(last.c, cur) + '</b></span>' +
      '<span>EMA20: <b style="color:#B45309">' + fmtPx(last.ema20, cur) + '</b></span>' +
      '<span>EMA50: <b style="color:#2563EB">' + fmtPx(last.ema50, cur) + '</b></span>' +
      '</div>' + svg.join('');

    var tip = container.querySelector('#et-chart-tip');
    var svgEl = container.querySelector('svg');
    if (svgEl && tip) {
      var showCandle = function (e) {
        var idx = e.target && e.target.getAttribute && e.target.getAttribute('data-cidx');
        if (idx == null) return;
        var c = candles[Number(idx)];
        if (!c) return;
        tip.innerHTML =
          '<span>Tgl: <b>' + fmtDateTick(c.t, tf) + '</b></span>' +
          '<span>O: <b>' + fmtPx(c.o, cur) + '</b></span>' +
          '<span>H: <b>' + fmtPx(c.h, cur) + '</b></span>' +
          '<span>L: <b>' + fmtPx(c.l, cur) + '</b></span>' +
          '<span>C: <b>' + fmtPx(c.c, cur) + '</b></span>' +
          '<span>Vol: <b>' + Number(c.v || 0).toLocaleString('id-ID') + '</b></span>';
      };
      svgEl.addEventListener('mouseover', showCandle);
      svgEl.addEventListener('click', showCandle);
    }
  }

  // ==========================================================================
  // 2. GRAFIK INDEKS IHSG / S&P 500 (SESUAI GAMBAR 7: 1D / 1W / 1M / 1Y)
  // ==========================================================================
  function renderIndexLineChart(container, indexData, rangeKey) {
    if (!container) return;
    var pts = (indexData && indexData.points) || [];
    if (pts.length < 2) {
      container.innerHTML = '<div class="empty-state"><p>Data grafik indeks sedang dimuat atau bursa belum buka.</p></div>';
      return;
    }
    var W = 680, H = 260, padL = 58, padR = 20, padT = 18, padB = 34;
    var prices = pts.map(function (p) { return p.p; });
    if (indexData.prevClose) prices.push(indexData.prevClose);
    var minP = Math.min.apply(null, prices);
    var maxP = Math.max.apply(null, prices);
    var span = Math.max(maxP - minP, minP * 0.002, 1);
    minP -= span * 0.08;
    maxP += span * 0.08;

    function yOf(v) { return padT + ((maxP - v) / (maxP - minP)) * (H - padT - padB); }
    var step = (W - padL - padR) / (pts.length - 1);
    var coords = pts.map(function (pt, i) { return { x: padL + i * step, y: yOf(pt.p), p: pt.p, t: pt.t }; });

    var lineD = coords.map(function (c, i) { return (i === 0 ? 'M' : 'L') + c.x.toFixed(1) + ' ' + c.y.toFixed(1); }).join(' ');
    var areaD = lineD + ' L ' + coords[coords.length - 1].x.toFixed(1) + ' ' + (H - padB) + ' L ' + coords[0].x.toFixed(1) + ' ' + (H - padB) + ' Z';
    var lastPt = coords[coords.length - 1];

    var svg = [];
    svg.push('<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafik Indeks ' + (indexData.symbol || '') + '" style="width:100%;height:auto;display:block">');
    svg.push('<defs><linearGradient id="et-idx-grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#4F46E5" stop-opacity="0.22"/><stop offset="100%" stop-color="#4F46E5" stop-opacity="0.01"/></linearGradient></defs>');
    svg.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="var(--card)" rx="8"/>');

    for (var g = 0; g <= 4; g++) {
      var gp = minP + ((maxP - minP) * g) / 4;
      var gy = yOf(gp);
      svg.push('<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--border)" stroke-width="1"/>');
      svg.push('<text x="' + (padL - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" fill="var(--ink-muted)" font-size="10.5" font-family="var(--f-mono),monospace">' + Math.round(gp).toLocaleString('id-ID') + '</text>');
    }

    if (indexData.prevClose) {
      var yPrev = yOf(indexData.prevClose);
      svg.push('<line x1="' + padL + '" y1="' + yPrev.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + yPrev.toFixed(1) + '" stroke="var(--ink-muted)" stroke-width="1.2" stroke-dasharray="5 4" opacity="0.7"/>');
    }

    svg.push('<path d="' + areaD + '" fill="url(#et-idx-grad)"/>');
    svg.push('<path d="' + lineD + '" fill="none" stroke="#4F46E5" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>');
    svg.push('<circle cx="' + lastPt.x.toFixed(1) + '" cy="' + lastPt.y.toFixed(1) + '" r="4" fill="#4F46E5" stroke="#FFFFFF" stroke-width="1.5"/>');

    // Label harga terakhir dekat ujung kanan
    var lblVal = Number(lastPt.p || 0).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    svg.push('<rect x="' + Math.min(W - padR - 86, lastPt.x - 42).toFixed(1) + '" y="' + Math.max(padT + 2, lastPt.y - 24).toFixed(1) + '" width="84" height="19" rx="4" fill="#4F46E5"/>');
    svg.push('<text x="' + Math.min(W - padR - 44, lastPt.x).toFixed(1) + '" y="' + Math.max(padT + 15, lastPt.y - 11).toFixed(1) + '" text-anchor="middle" fill="#FFFFFF" font-size="10.5" font-weight="700" font-family="var(--f-mono),monospace">' + lblVal + '</text>');

    // Sumbu X (5 label waktu/tanggal merata)
    var tickCount = 5;
    for (var ti = 0; ti < tickCount; ti++) {
      var idx = Math.min(coords.length - 1, Math.round((ti * (coords.length - 1)) / (tickCount - 1)));
      var d = new Date(Number(coords[idx].t));
      var lbl = '';
      if (!isNaN(d.getTime())) {
        if (rangeKey === '1D') lbl = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
        else lbl = d.getDate() + '/' + (d.getMonth() + 1);
      }
      svg.push('<text x="' + coords[idx].x.toFixed(1) + '" y="' + (H - 10) + '" text-anchor="' + (ti === 0 ? 'start' : ti === tickCount - 1 ? 'end' : 'middle') + '" fill="var(--ink-muted)" font-size="10.5" font-family="var(--f-mono),monospace">' + lbl + '</text>');
    }

    svg.push('</svg>');
    container.innerHTML = svg.join('');
  }

  // ==========================================================================
  // 3. GRAFIK BELI vs KELUAR vs SISA BARANG (REUSABLE: PER-BROKER & PER-EMITEN)
  // ==========================================================================
  function renderBroksumInventoryBar(container, items, labelKey) {
    if (!container) return;
    if (!items || !items.length) {
      container.innerHTML = '<div class="empty-state"><p>Belum ada data arus broker untuk periode tanggal ini.</p></div>';
      return;
    }
    var key = labelKey || 'code';
    var list = items.slice(0, 8);
    var maxV = Math.max.apply(null, list.map(function (b) { return Math.max(b.buyVal, b.sellVal, Math.abs(b.netHold), 1); }));
    var rowH = 42, padL = 56, padR = 92, W = 540, H = list.length * rowH + 28;
    var barMaxW = W - padL - padR;

    var parts = ['<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafik perbandingan beli, keluar, dan sisa barang" style="width:100%;height:auto;display:block">'];
    parts.push('<text x="' + padL + '" y="14" fill="#047857" font-size="10.5" font-weight="700" font-family="var(--f-mono)">■ Beli (M)</text>');
    parts.push('<text x="' + (padL + 84) + '" y="14" fill="#B91C1C" font-size="10.5" font-weight="700" font-family="var(--f-mono)">■ Keluar (M)</text>');
    parts.push('<text x="' + (W - padR + 8) + '" y="14" fill="var(--ink-muted)" font-size="10.5" font-weight="700" font-family="var(--f-mono)">Sisa Simpan</text>');

    list.forEach(function (b, i) {
      var y = 26 + i * rowH;
      var wBuy = Math.max(2, (b.buyVal / maxV) * barMaxW);
      var wSell = Math.max(2, (b.sellVal / maxV) * barMaxW);
      var netCol = b.netHold >= 0 ? '#047857' : '#B91C1C';
      parts.push('<text x="6" y="' + (y + 20) + '" fill="var(--ink)" font-size="12.5" font-weight="700" font-family="var(--f-mono)">' + (b[key] || '-') + '</text>');
      parts.push('<rect x="' + padL + '" y="' + (y + 4) + '" width="' + wBuy.toFixed(1) + '" height="11" rx="3" fill="#059669"/>');
      parts.push('<rect x="' + padL + '" y="' + (y + 18) + '" width="' + wSell.toFixed(1) + '" height="11" rx="3" fill="#DC2626" opacity="0.85"/>');
      parts.push('<text x="' + (W - padR + 8) + '" y="' + (y + 19) + '" fill="' + netCol + '" font-size="12" font-weight="700" font-family="var(--f-mono)">' + (b.netHold >= 0 ? '+' : '') + fmtM(b.netHold) + 'M</text>');
      parts.push('<line x1="0" y1="' + (y + rowH - 2) + '" x2="' + W + '" y2="' + (y + rowH - 2) + '" stroke="var(--border)" stroke-width="0.7"/>');
    });
    parts.push('</svg>');
    container.innerHTML = parts.join('');
  }

  // ==========================================================================
  // 4. GRAFIK KUMULATIF AKUMULASI BROKER PER TANGGAL (ANTI-TUMPUK MULTI-TANGGAL)
  // ==========================================================================
  function renderBroksumCumulativeLine(container, dailySeries) {
    if (!container) return;
    if (!dailySeries || !dailySeries.length) {
      container.innerHTML = '<div class="empty-state"><p>Belum ada seri tanggal dalam rentang ini.</p></div>';
      return;
    }
    var W = 540, H = 220, padL = 48, padR = 16, padT = 22, padB = 32;
    var vals = dailySeries.map(function (d) { return d.cumNet; }).concat([0]);
    var minV = Math.min.apply(null, vals), maxV = Math.max.apply(null, vals);
    var span = Math.max(maxV - minV, 1);
    minV -= span * 0.12; maxV += span * 0.12;

    function yOf(v) { return padT + ((maxV - v) / (maxV - minV)) * (H - padT - padB); }
    var step = dailySeries.length > 1 ? ((W - padL - padR) / (dailySeries.length - 1)) : 0;
    var pts = dailySeries.map(function (d, i) {
      var x = dailySeries.length > 1 ? (padL + i * step) : (W / 2);
      return { x: x, y: yOf(d.cumNet), d: d };
    });

    var yZero = yOf(0);
    var trendCol = dailySeries[dailySeries.length - 1].cumNet >= 0 ? '#047857' : '#B91C1C';
    var lineD = pts.map(function (p, i) { return (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ' ' + p.y.toFixed(1); }).join(' ');
    var areaD = pts.length > 1 ? (lineD + ' L ' + pts[pts.length - 1].x.toFixed(1) + ' ' + yZero.toFixed(1) + ' L ' + pts[0].x.toFixed(1) + ' ' + yZero.toFixed(1) + ' Z') : '';

    var parts = ['<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Kurva akumulasi kumulatif broker per tanggal" style="width:100%;height:auto;display:block">'];
    parts.push('<line x1="' + padL + '" y1="' + yZero.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + yZero.toFixed(1) + '" stroke="var(--border-strong)" stroke-dasharray="4 3"/>');
    parts.push('<text x="4" y="' + (yZero + 4).toFixed(1) + '" fill="var(--ink-muted)" font-size="10" font-family="var(--f-mono)">0M</text>');
    parts.push('<text x="4" y="' + (padT + 8) + '" fill="var(--ink-muted)" font-size="10" font-family="var(--f-mono)">' + Math.round(maxV).toLocaleString('id-ID') + 'M</text>');
    if (minV < -1) parts.push('<text x="4" y="' + (H - padB) + '" fill="var(--ink-muted)" font-size="10" font-family="var(--f-mono)">' + Math.round(minV).toLocaleString('id-ID') + 'M</text>');
    if (areaD) parts.push('<path d="' + areaD + '" fill="' + trendCol + '" opacity="0.14"/>');
    if (pts.length > 1) parts.push('<path d="' + lineD + '" fill="none" stroke="' + trendCol + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>');

    var labelEvery = Math.max(1, Math.ceil(pts.length / 6));
    pts.forEach(function (p, idx) {
      var showDot = pts.length <= 16 || idx === pts.length - 1 || idx % 2 === 0;
      if (showDot) {
        parts.push('<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (pts.length > 15 ? '3.2' : '4.2') + '" fill="' + trendCol + '" stroke="#FFFFFF" stroke-width="1.3"><title>' + p.d.date + ': Net Harian ' + (p.d.net >= 0 ? '+' : '') + fmtM(p.d.net) + 'M | Kumulatif ' + (p.d.cumNet >= 0 ? '+' : '') + fmtM(p.d.cumNet) + 'M</title></circle>');
      }
      if (idx === 0 || idx === pts.length - 1 || idx % labelEvery === 0) {
        parts.push('<text x="' + p.x.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + (idx === 0 ? 'start' : idx === pts.length - 1 ? 'end' : 'middle') + '" fill="var(--ink-muted)" font-size="10" font-family="var(--f-mono)">' + p.d.date.slice(5) + '</text>');
      }
    });
    parts.push('</svg>');
    container.innerHTML = parts.join('');
  }

  function renderWinRateArea(container, points) {
    if (!container) return;
    if (!points || points.length < 2) {
      container.innerHTML = '<div class="empty-state"><p>Minimal 2 sinyal terevaluasi untuk menampilkan tren Win-Rate.</p></div>';
      return;
    }
    var W = 600, H = 160, pad = 24;
    var step = (W - pad * 2) / (points.length - 1);
    var coords = points.map(function (pt, i) {
      var x = pad + i * step;
      var y = H - pad - (Math.max(0, Math.min(100, pt.wr)) / 100) * (H - pad * 2);
      return [x, y];
    });
    var lineD = coords.map(function (c, i) { return (i === 0 ? 'M' : 'L') + c[0].toFixed(1) + ' ' + c[1].toFixed(1); }).join(' ');
    var areaD = lineD + ' L ' + coords[coords.length - 1][0].toFixed(1) + ' ' + (H - pad) + ' L ' + pad + ' ' + (H - pad) + ' Z';
    container.innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafik tren Win-Rate sinyal" style="width:100%;height:auto">' +
      '<line x1="' + pad + '" y1="' + (H - pad) + '" x2="' + (W - pad) + '" y2="' + (H - pad) + '" stroke="var(--border)" stroke-width="1"/>' +
      '<line x1="' + pad + '" y1="' + (H / 2) + '" x2="' + (W - pad) + '" y2="' + (H / 2) + '" stroke="var(--border)" stroke-dasharray="3 3"/>' +
      '<path d="' + areaD + '" fill="#4F46E5" opacity="0.14"/>' +
      '<path d="' + lineD + '" fill="none" stroke="#4F46E5" stroke-width="2.4" stroke-linecap="round"/>' +
      coords.map(function (c, i) {
        return '<circle cx="' + c[0].toFixed(1) + '" cy="' + c[1].toFixed(1) + '" r="3.5" fill="#4F46E5"><title>' + points[i].label + ': ' + points[i].wr + '%</title></circle>';
      }).join('') +
      '</svg>';
  }

  function downloadChartPNG(svgId, filename) {
    var svg = document.getElementById(svgId || 'et-main-svg');
    if (!svg) return false;
    var clone = svg.cloneNode(true);
    var xml = new XMLSerializer().serializeToString(clone)
      .replace(/var\(--f-head\)/g, 'sans-serif')
      .replace(/var\(--f-mono\)/g, 'monospace');
    var img = new Image();
    img.onload = function () {
      var canvas = document.createElement('canvas');
      canvas.width = 1640;
      canvas.height = 1040;
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      var a = document.createElement('a');
      a.download = (filename || 'easytrader-mapping') + '.png';
      a.href = canvas.toDataURL('image/png');
      a.click();
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    return true;
  }

  w.ChartUI = {
    fmtPx: fmtPx,
    fmtM: fmtM,
    fmtRp: fmtRp,
    renderCandlestick: renderCandlestick,
    renderIndexLineChart: renderIndexLineChart,
    renderBroksumInventoryBar: renderBroksumInventoryBar,
    renderBroksumCumulativeLine: renderBroksumCumulativeLine,
    renderWinRateArea: renderWinRateArea,
    downloadChartPNG: downloadChartPNG
  };
})(window);
