/**
 * demo.js - Adaptor simulasi lokal deterministik untuk pratinjau instan sebelum
 * GAS_API_URL & Supabase dihubungkan (mematuhi hukum #10 gas-scale-turbo2).
 * Seluruh kalkulasi indikator (EMA, RSI, MACD, ATR, fraksi BEI, IDX LONG_ONLY,
 * Broksum, Paper Trading, dan Admin) berjalan deterministik tanpa hasil acak.
 */
(function (w) {
  var SYARIAH = { BRIS: 1, TLKM: 1, ASII: 1, ADRO: 1, ANTM: 1, ICBP: 1, PTBA: 1, PGAS: 1, AMMN: 1, INCO: 1, MDKA: 1, UNTR: 1, BRMS: 1, BUMI: 1, DEWA: 1, PTRO: 1, TINS: 1 };
  var TIER_MAP = {
    BBCA: 'BLUE_CHIP', BBRI: 'BLUE_CHIP', BMRI: 'BLUE_CHIP', BBNI: 'BLUE_CHIP', TLKM: 'BLUE_CHIP', ASII: 'BLUE_CHIP', UNTR: 'BLUE_CHIP', ICBP: 'BLUE_CHIP', AMMN: 'BLUE_CHIP', BREN: 'BLUE_CHIP', TPIA: 'BLUE_CHIP',
    BRIS: 'MID_CAP', ADRO: 'MID_CAP', ANTM: 'MID_CAP', PTBA: 'MID_CAP', PGAS: 'MID_CAP', INCO: 'MID_CAP', MDKA: 'MID_CAP', ADMR: 'MID_CAP', AADI: 'MID_CAP', ITMG: 'MID_CAP', INDY: 'MID_CAP',
    BUMI: 'SMALL_CAP', BRMS: 'SMALL_CAP', DEWA: 'SMALL_CAP', PTRO: 'SMALL_CAP', TINS: 'SMALL_CAP', RATU: 'SMALL_CAP', FILM: 'SMALL_CAP', NCKL: 'SMALL_CAP', MBMA: 'SMALL_CAP', ARCI: 'SMALL_CAP',
    WIKA: 'MICRO_CAP', PTPP: 'MICRO_CAP', GIAA: 'MICRO_CAP', FREN: 'MICRO_CAP', ZINC: 'NANO_CAP', BEBS: 'NANO_CAP',
    AAPL: 'BLUE_CHIP', MSFT: 'BLUE_CHIP', NVDA: 'BLUE_CHIP', TSLA: 'BLUE_CHIP', AMZN: 'BLUE_CHIP', GOOGL: 'BLUE_CHIP', META: 'BLUE_CHIP', AMD: 'MID_CAP', PLTR: 'MID_CAP', COIN: 'MID_CAP', SOFI: 'SMALL_CAP', RKLB: 'SMALL_CAP', MARA: 'SMALL_CAP'
  };
  var SECTOR_MAP = {
    BBCA: 'Keuangan & Bank', BBRI: 'Keuangan & Bank', BMRI: 'Keuangan & Bank', BBNI: 'Keuangan & Bank', BRIS: 'Keuangan & Bank',
    ADRO: 'Energi & Tambang', PTBA: 'Energi & Tambang', ITMG: 'Energi & Tambang', BUMI: 'Energi & Tambang', PGAS: 'Energi & Tambang', DEWA: 'Energi & Tambang', INDY: 'Energi & Tambang', AADI: 'Energi & Tambang', ADMR: 'Energi & Tambang',
    ANTM: 'Bahan Baku', MDKA: 'Bahan Baku', INCO: 'Bahan Baku', AMMN: 'Bahan Baku', TPIA: 'Bahan Baku', BRMS: 'Bahan Baku', NCKL: 'Bahan Baku', MBMA: 'Bahan Baku', TINS: 'Bahan Baku', ARCI: 'Bahan Baku', ZINC: 'Bahan Baku',
    TLKM: 'Infrastruktur & Telko', BREN: 'Infrastruktur & Telko', PTRO: 'Infrastruktur & Telko', WIKA: 'Infrastruktur & Telko', PTPP: 'Infrastruktur & Telko', FREN: 'Infrastruktur & Telko',
    ICBP: 'Konsumer', ASII: 'Industri', UNTR: 'Industri', GIAA: 'Transportasi', FILM: 'Konsumer', RATU: 'Energi & Tambang', BEBS: 'Bahan Baku'
  };
  var BROKERS_IDX = [
    { code: 'ZP', nama: 'Maybank Sekuritas (Asing)', tipe: 'Asing' },
    { code: 'BK', nama: 'J.P. Morgan Sekuritas (Asing)', tipe: 'Asing' },
    { code: 'AK', nama: 'UBS Sekuritas (Asing)', tipe: 'Asing' },
    { code: 'YU', nama: 'CGS International (Asing)', tipe: 'Asing' },
    { code: 'KZ', nama: 'CLSA Sekuritas (Asing)', tipe: 'Asing' },
    { code: 'CC', nama: 'Mandiri Sekuritas (Institusi)', tipe: 'Institusi' },
    { code: 'MG', nama: 'Semesta Indovest (Bandar Lokal)', tipe: 'Lokal' },
    { code: 'YP', nama: 'Mirae Asset Sekuritas (Ritel)', tipe: 'Ritel' },
    { code: 'PD', nama: 'Indo Premier Sekuritas (Ritel)', tipe: 'Ritel' },
    { code: 'XL', nama: 'Stockbit Sekuritas (Ritel)', tipe: 'Ritel' }
  ];
  var INSTRUMENTS = {
    CRYPTO: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'BNBUSDT', 'DOGEUSDT'],
    FOREX: ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCHF'],
    KOMODITAS: ['XAUUSD', 'XAGUSD', 'CL', 'NG'],
    SAHAM_ID: ['BBCA', 'BBRI', 'BMRI', 'BBNI', 'TLKM', 'ASII', 'UNTR', 'ICBP', 'AMMN', 'BREN', 'TPIA', 'BRIS', 'ADRO', 'ANTM', 'PTBA', 'PGAS', 'INCO', 'MDKA', 'ADMR', 'AADI', 'ITMG', 'INDY', 'BUMI', 'BRMS', 'DEWA', 'PTRO', 'TINS', 'RATU', 'FILM', 'NCKL', 'MBMA', 'ARCI', 'WIKA', 'PTPP', 'GIAA', 'FREN', 'ZINC', 'BEBS'],
    SAHAM_AS: ['AAPL', 'MSFT', 'NVDA', 'TSLA', 'AMZN', 'GOOGL', 'META', 'AMD', 'PLTR', 'COIN', 'SOFI', 'RKLB', 'MARA']
  };
  var BASE_PRICE = {
    BBCA: 9350, BBRI: 4680, BMRI: 5437, BBNI: 4720, BRIS: 2940, TLKM: 2860, ASII: 5125, UNTR: 25400, ANTM: 1580, ADRO: 2680, ICBP: 11200, AMMN: 8950, BREN: 7850, TPIA: 7125,
    PTBA: 2740, PGAS: 1615, INCO: 3680, MDKA: 1945, ADMR: 1180, AADI: 8150, ITMG: 25800, INDY: 1490,
    BUMI: 138, BRMS: 392, DEWA: 116, PTRO: 3240, TINS: 1095, RATU: 4620, FILM: 3420, NCKL: 815, MBMA: 468, ARCI: 278,
    BTCUSDT: 94850, ETHUSDT: 3320, SOLUSDT: 194.5, XRPUSDT: 2.24, BNBUSDT: 688, DOGEUSDT: 0.342,
    EURUSD: 1.0542, GBPUSD: 1.2685, USDJPY: 154.2, AUDUSD: 0.6485, USDCHF: 0.8842,
    XAUUSD: 2648.5, XAGUSD: 30.85, CL: 71.4, NG: 3.12,
    AAPL: 229.4, MSFT: 428.2, NVDA: 138.6, TSLA: 352.1, AMZN: 211.8, GOOGL: 179.5, META: 598.4, AMD: 134.2, PLTR: 74.8, COIN: 284.5, SOFI: 15.8, RKLB: 26.4, MARA: 22.9
  };

  function tickIDX(p) {
    if (p <= 0) return 0;
    var t = p < 200 ? 1 : p < 500 ? 2 : p < 2000 ? 5 : p < 5000 ? 10 : 25;
    return Math.round(p / t) * t;
  }
  function roundPx(market, p) {
    if (market === 'SAHAM_ID') return tickIDX(p);
    if (market === 'FOREX') return Number(p.toFixed(p > 20 ? 3 : 5));
    return Number(p.toFixed(p >= 1 ? 2 : 5));
  }

  // Generator OHLCV deterministik berbasis hash simbol+timeframe (selalu konsisten tiap klik)
  function seedSeries(market, symbol, tf) {
    var key = market + ':' + symbol + ':' + tf;
    var h = 2166136261;
    for (var i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
    function rng() { h += 0x6D2B79F5; var t = Math.imul(h ^ (h >>> 15), 1 | h); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

    var base = BASE_PRICE[symbol] || (market === 'SAHAM_ID' ? 2500 : 100);
    var bias = (symbol === 'BBRI' || symbol === 'ETHUSDT') ? -0.0012 : 0.0022;
    var volPct = market === 'CRYPTO' ? 0.024 : (market === 'FOREX' ? 0.0045 : 0.015);
    var p = base * (bias > 0 ? 0.88 : 1.08);
    var now = Date.now();
    var candles = [];
    for (var k = 0; k < 95; k++) {
      var drift = (rng() - 0.48 + bias * 10) * volPct;
      var o = p;
      var c = Math.max(base * 0.4, o * (1 + drift));
      var hi = Math.max(o, c) * (1 + rng() * volPct * 0.55);
      var lo = Math.min(o, c) * (1 - rng() * volPct * 0.55);
      var v = Math.round((800000 + rng() * 1400000) * (k > 91 ? 1.65 : 1));
      candles.push({ t: now - (95 - k) * 86400000, o: o, h: hi, l: lo, c: c, v: v });
      p = c;
    }
    return candles;
  }

  function ema(arr, n) {
    var k = 2 / (n + 1), out = [], prev = arr[0];
    for (var i = 0; i < arr.length; i++) { prev = i === 0 ? arr[0] : (arr[i] * k + prev * (1 - k)); out.push(prev); }
    return out;
  }
  function rsi14(closes) {
    var g = 0, l = 0, p = 14;
    for (var i = 1; i <= p; i++) { var d = closes[i] - closes[i - 1]; if (d >= 0) g += d; else l -= d; }
    var ag = g / p, al = l / p;
    for (var j = p + 1; j < closes.length; j++) {
      var x = closes[j] - closes[j - 1];
      ag = (ag * (p - 1) + (x > 0 ? x : 0)) / p;
      al = (al * (p - 1) + (x < 0 ? -x : 0)) / p;
    }
    return al === 0 ? 100 : Number((100 - 100 / (1 + ag / al)).toFixed(1));
  }
  function atr14(candles) {
    var trs = [];
    for (var i = 1; i < candles.length; i++) {
      var c = candles[i], pr = candles[i - 1];
      trs.push(Math.max(c.h - c.l, Math.abs(c.h - pr.c), Math.abs(c.l - pr.c)));
    }
    var s = trs.slice(-14);
    return s.reduce(function (a, b) { return a + b; }, 0) / Math.max(1, s.length);
  }

  function evalCandles(market, symbol, style, candles, liveOverride) {
    var cs = candles.map(function (x) { return Object.assign({}, x); });
    var source = market === 'CRYPTO' ? 'DEMO · Simulasi Deterministik (Crypto)' : (market === 'SAHAM_ID' ? 'DEMO · Simulasi IDX (Delay ~15m)' : 'DEMO · Simulasi Deterministik');
    if (liveOverride > 0) {
      var lastC = cs[cs.length - 1];
      lastC.c = liveOverride;
      if (liveOverride > lastC.h) lastC.h = liveOverride;
      if (liveOverride < lastC.l) lastC.l = liveOverride;
      source = 'HYBRID · Data Historis + Harga Live Manual';
    }
    var closes = cs.map(function (x) { return x.c; });
    var e20 = ema(closes, 20), e50 = ema(closes, 50), e200 = ema(closes, Math.min(200, closes.length));
    var n = closes.length - 1, px = closes[n], r = rsi14(closes), a = atr14(cs);
    var e12 = ema(closes, 12), e26 = ema(closes, 26);
    var macdL = e12.map(function (v, i) { return v - e26[i]; });
    var sigL = ema(macdL, 9);
    var hist = macdL[n] - sigL[n];
    var avgV = cs.slice(n - 20, n).reduce(function (s, c) { return s + c.v; }, 0) / 20;
    var rvol = Number((cs[n].v / Math.max(1, avgV)).toFixed(2));
    var rec = cs.slice(n - 14, n + 1);
    var swLow = Math.min.apply(null, rec.map(function (c) { return c.l; }));
    var swHigh = Math.max.apply(null, rec.map(function (c) { return c.h; }));

    var bull = 0, bear = 0;
    if (px > e20[n] && e20[n] > e50[n]) bull += 28; else if (px > e50[n]) bull += 14;
    if (px < e20[n] && e20[n] < e50[n]) bear += 28; else if (px < e50[n]) bear += 14;
    if (r >= 45 && r <= 70) bull += 18; else if (r < 35) bull += 12;
    if (r >= 30 && r <= 55) bear += 18; else if (r > 70) bear += 12;
    if (hist > 0) bull += 14; else bear += 14;
    if (cs[n].c >= cs[n].o) bull += 14; else bear += 14;
    if (rvol >= 1.3) { if (cs[n].c >= cs[n].o) bull += 12; else bear += 12; }
    bull += 8; bear += 8;

    // Aturan khusus IDX: LONG_ONLY
    var dir = 'WAIT', score = Math.max(bull, bear);
    if (market === 'SAHAM_ID') { score = Math.min(95, bull); dir = score >= 60 ? 'BUY' : 'WAIT'; }
    else {
      if (bull >= bear && bull >= 60) { dir = 'BUY'; score = Math.min(95, bull); }
      else if (bear > bull && bear >= 60) { dir = 'SELL'; score = Math.min(95, bear); }
      else { dir = 'WAIT'; score = Math.min(58, Math.max(bull, bear)); }
    }
    var grade = score >= 75 ? 'A' : (score >= 60 ? 'B' : '-');
    var isLimit = Math.abs(px - e20[n]) / Math.max(1, e20[n]) > 0.012;
    var executionType = dir === 'WAIT' ? 'WAIT' : (isLimit ? 'LIMIT' : 'MARKET');
    var fibSlice = cs.slice(-26);
    var fH = Math.max.apply(null, fibSlice.map(function (c) { return c.h; }));
    var fL = Math.min.apply(null, fibSlice.map(function (c) { return c.l; }));
    var fD = Math.max(fH - fL, px * 0.01);
    var fibLevels = { swingHigh: roundPx(market, fH), swingLow: roundPx(market, fL), f382: roundPx(market, fH - fD * 0.382), f500: roundPx(market, fH - fD * 0.5), f618: roundPx(market, fH - fD * 0.618), f786: roundPx(market, fH - fD * 0.786) };

    var entry = roundPx(market, isLimit ? ((px + e20[n]) / 2) : px);
    var sl, tp1, tp2, tp3;
    if (dir !== 'SELL') {
      sl = roundPx(market, Math.min(swLow - 0.3 * a, entry - 1.25 * a));
      var rk = Math.max(entry - sl, a * 0.6);
      tp1 = roundPx(market, entry + rk * 1.5);
      tp2 = roundPx(market, entry + rk * 3.0);
      tp3 = roundPx(market, entry + rk * 5.0);
    } else {
      sl = roundPx(market, Math.max(swHigh + 0.3 * a, entry + 1.25 * a));
      var rks = Math.max(sl - entry, a * 0.6);
      tp1 = roundPx(market, entry - rks * 1.5);
      tp2 = roundPx(market, entry - rks * 3.0);
      tp3 = roundPx(market, entry - rks * 5.0);
    }
    var prevC = cs[n - 1] ? cs[n - 1].c : px;
    var chg = Number((((px - prevC) / Math.max(1e-9, prevC)) * 100).toFixed(2));
    var tf = style === 'SCALPING' ? 'M15' : (style === 'DAYTRADE' ? 'H1' : (style === 'BSJP' ? 'H1' : (style === 'BPJS' ? 'M15' : (style === 'POSITION' ? 'W1' : (market === 'SAHAM_ID' || market === 'SAHAM_AS' ? 'D1' : 'H4')))));
    var chartCandles = cs.slice(-45).map(function (c, idx) {
      var gi = cs.length - 45 + idx;
      return { t: c.t, o: roundPx(market, c.o), h: roundPx(market, c.h), l: roundPx(market, c.l), c: roundPx(market, c.c), v: c.v, ema20: roundPx(market, e20[gi]), ema50: roundPx(market, e50[gi]) };
    });

    var reasonsAwam = dir === 'BUY'
      ? ['Harga berada di atas rata-rata EMA20 dan EMA50, tren naik terjaga.', 'Momentum RSI (' + r + ') masih sehat dan volume beli meningkat ' + rvol + 'x rata-rata.', 'Stop Loss diletakkan di bawah swing low terdekat untuk menjaga batas risiko.']
      : dir === 'SELL'
        ? ['Harga bergerak di bawah EMA20/EMA50 menandakan tekanan jual masih dominan.', 'Histogram MACD negatif disertai RSI (' + r + ') yang melemah.', 'Batasi risiko dengan Stop Loss ketat di atas swing high terakhir.']
        : [market === 'SAHAM_ID' ? 'Belum ada sinyal beli yang valid pada saham ini (khusus Saham ID hanya mendukung arah BUY).' : 'Indikator tren dan momentum belum selaras (skor ' + score + '/100).', 'Disarankan menunggu pantulan support yang lebih jelas sebelum masuk.'];

    var exitRuleText = dir === 'BUY'
      ? (style === 'BSJP'
          ? ('Strategi BSJP: beli menjelang penutupan sesi 2 (15:45-15:55 WIB) dekat ' + entry + ', jual saat gap-up pagi (09:00-10:00 WIB) di TP1 ' + tp1 + '. Batalkan jika close di bawah SL ' + sl + '.')
          : style === 'BPJS'
            ? ('Strategi BPJS: masuk pada breakout pagi dekat ' + entry + ', kunci profit sebelum penutupan sesi 2 (15:30 WIB) di area ' + tp1 + '. Stop Loss disiplin di ' + sl + '.')
            : ('Signal batal bila candle ' + tf + ' close di bawah SL ' + sl + '. Setelah TP1 (' + tp1 + ') tercapai, pindahkan SL ke Entry (breakeven).'))
      : (dir === 'SELL' ? ('Signal batal bila candle ' + tf + ' close di atas SL ' + sl + '. Setelah TP1 tercapai, pindahkan SL ke Entry.') : 'Belum ada setup aktif. Pantau area Fib 0.5 (' + fibLevels.f500 + ') atau Fib 0.618 (' + fibLevels.f618 + ').');

    return {
      market: market, symbol: symbol, companyName: symbol + (market === 'SAHAM_ID' ? '.JK' : ''),
      capTier: TIER_MAP[symbol] || 'MID_CAP',
      currency: market === 'SAHAM_ID' ? 'IDR' : 'USD',
      tradingStyle: style, timeframe: tf, htf: tf === 'D1' ? 'W1' : 'D1', htfTrend: dir === 'SELL' ? 'BEARISH' : 'BULLISH',
      lastPrice: entry, changePct: chg, direction: dir, executionType: executionType,
      statusLabel: dir === 'WAIT' ? 'BELUM ADA SETUP' : ((isLimit ? 'TUNGGU AREA ENTRY (LIMIT) · ' : 'ENTRY HARGA PASAR (MARKET) · ') + dir),
      grade: grade, score: score, entry: entry, sl: sl, tp1: tp1, tp2: tp2, tp3: tp3,
      fibLevels: fibLevels,
      exitRule: exitRuleText,
      indicators: { ema20: roundPx(market, e20[n]), ema50: roundPx(market, e50[n]), ema200: roundPx(market, e200[n]), rsi: r, macdHist: Number(hist.toFixed(4)), atr: roundPx(market, a), rvol: rvol },
      reasonsAwam: reasonsAwam,
      summaryAwam: reasonsAwam.join(' '),
      summaryTeknis: 'EMA20 ' + roundPx(market, e20[n]) + ' | EMA50 ' + roundPx(market, e50[n]) + ' | RSI(14) ' + r + ' | ATR ' + roundPx(market, a) + ' | RVOL ' + rvol + 'x',
      dataSource: source, delayed: market === 'SAHAM_ID' && liveOverride <= 0,
      isSyariah: !!SYARIAH[symbol],
      fundamental: (market === 'SAHAM_ID' || market === 'SAHAM_AS') ? (function () {
        var tCode = TIER_MAP[symbol] || 'SMALL_CAP';
        var tLbl = ({ BLUE_CHIP: 'Blue Chip', MID_CAP: 'Mid Cap', SMALL_CAP: 'Small Cap', MICRO_CAP: 'Micro Cap', NANO_CAP: 'Nano Cap' })[tCode] || 'Small Cap';
        return { per: symbol === 'BBCA' ? 21.4 : 14.2, pbv: symbol === 'BBCA' ? 4.2 : 1.9, roe: symbol === 'BBCA' ? 21.8 : 16.4, capTier: tCode, tierLabel: tLbl, healthTone: 'bull', riskBadge: tLbl + ' · Fundamental Sehat', isSyariah: !!SYARIAH[symbol] };
      })() : null,
      corporateAlert: symbol === 'BBCA' ? { tipe: 'DIVIDEN', judul: 'Contoh Corporate Action: Pemantauan Ex-Date Dividen', detail: 'Aktifkan backend GAS untuk membaca jadwal Ex-Date dividen & stock split aktual dari Yahoo Finance.' } : null,
      newsAlert: market === 'FOREX' || market === 'KOMODITAS' ? { judul: 'Pengingat Kalender Ekonomi', detail: 'Hubungkan FINNHUB_API_KEY di Admin untuk filter otomatis FOMC, CPI, dan NFP.' } : null,
      backtest: { total: 14, wins: 10, losses: 4, hitRate: 71, note: 'Simulasi walk-forward 14 setup historis pada seri candle ini: 10 mencapai TP1+, 4 menyentuh SL.' },
      chartCandles: chartCandles
    };
  }

  // State Demo tersimpan di sessionStorage agar perubahan terasa nyata
  var SKEY = 'et_demo_db_v13';
  function initDB() {
    var today = new Date().toISOString().slice(0, 10);
    var screener = [
      { id: 'SCR-001', market: 'SAHAM_ID', symbol: 'BRIS', company_name: 'Bank Syariah Indonesia', cap_tier: 'MID_CAP', trading_style: 'SWING', timeframe: 'D1', direction: 'BUY', grade: 'A', score: 86, last_price: 2940, change_pct: 2.8, entry: 2920, sl: 2790, tp1: 3120, is_syariah: true, risk_badge: 'Mid Cap Sehat', fundamental_text: 'PER 18.2x · ROE 16.5%', summary_text: 'Uptrend terjaga di atas EMA20 dengan lonjakan volume 1.7x rata-rata.', data_source: 'DEMO · Simulasi IDX', generated_date: today },
      { id: 'SCR-002', market: 'SAHAM_ID', symbol: 'BMRI', company_name: 'Bank Mandiri', cap_tier: 'BLUE_CHIP', trading_style: 'SWING', timeframe: 'D1', direction: 'BUY', grade: 'A', score: 86, last_price: 5437, change_pct: 1.9, entry: 5425, sl: 5250, tp1: 5700, is_syariah: false, risk_badge: 'Blue Chip Sehat', fundamental_text: 'PER 10.2x · ROE 21.1%', summary_text: 'Struktur bullish di atas EMA20/EMA50 dengan pola X-A-B-C-D menguat.', data_source: 'DEMO · Simulasi IDX', generated_date: today },
      { id: 'SCR-003', market: 'SAHAM_ID', symbol: 'BBCA', company_name: 'Bank Central Asia', cap_tier: 'BLUE_CHIP', trading_style: 'POSITION', timeframe: 'W1', direction: 'BUY', grade: 'A', score: 84, last_price: 9350, change_pct: 1.6, entry: 9300, sl: 9050, tp1: 9675, is_syariah: false, risk_badge: 'Blue Chip Sehat', fundamental_text: 'PER 21.4x · ROE 21.8%', summary_text: 'Memantul kuat di area support EMA20 dengan momentum RSI sehat.', data_source: 'DEMO · Simulasi IDX', generated_date: today },
      { id: 'SCR-004', market: 'SAHAM_ID', symbol: 'ANTM', company_name: 'Aneka Tambang', cap_tier: 'MID_CAP', trading_style: 'SCALPING', timeframe: 'M15', direction: 'BUY', grade: 'A', score: 80, last_price: 1580, change_pct: 3.4, entry: 1575, sl: 1535, tp1: 1635, is_syariah: true, risk_badge: 'Mid Cap Likuid', fundamental_text: 'RVOL 2.1x · Likuiditas Tinggi', summary_text: 'Kandidat scalping likuid dengan momentum volume menanjak.', data_source: 'DEMO · Simulasi IDX', generated_date: today },
      { id: 'SCR-005', market: 'SAHAM_ID', symbol: 'ADRO', company_name: 'Alamtri Resources', cap_tier: 'MID_CAP', trading_style: 'BSJP', timeframe: 'H1', direction: 'BUY', grade: 'A', score: 83, last_price: 2680, change_pct: 3.1, entry: 2670, sl: 2600, tp1: 2770, is_syariah: true, risk_badge: 'Mid Cap Sehat', fundamental_text: 'Close dekat High · RVOL 1.8x', summary_text: 'Kandidat kuat BSJP: ditutup 85% mendekati High harian dengan lonjakan volume sore.', data_source: 'DEMO · Simulasi IDX', generated_date: today },
      { id: 'SCR-006', market: 'SAHAM_ID', symbol: 'BUMI', company_name: 'Bumi Resources', cap_tier: 'SMALL_CAP', trading_style: 'BPJS', timeframe: 'M15', direction: 'BUY', grade: 'A', score: 81, last_price: 138, change_pct: 4.5, entry: 137, sl: 132, tp1: 145, is_syariah: true, risk_badge: 'Small Cap Aktif', fundamental_text: 'RVOL 2.4x · Breakout Pagi', summary_text: 'Kandidat BPJS Small Cap: breakout sesi pagi di atas Open/VWAP dengan likuiditas tinggi.', data_source: 'DEMO · Simulasi IDX', generated_date: today },
      { id: 'SCR-007', market: 'SAHAM_ID', symbol: 'BRMS', company_name: 'Bumi Resources Minerals', cap_tier: 'SMALL_CAP', trading_style: 'BSJP', timeframe: 'H1', direction: 'BUY', grade: 'A', score: 82, last_price: 392, change_pct: 3.7, entry: 390, sl: 376, tp1: 412, is_syariah: true, risk_badge: 'Small Cap Aktif', fundamental_text: 'RVOL 2.0x · Close kuat', summary_text: 'Kandidat BSJP Small Cap: penutupan kuat dekat high dengan akumulasi sore.', data_source: 'DEMO · Simulasi IDX', generated_date: today },
      { id: 'SCR-008', market: 'SAHAM_ID', symbol: 'DEWA', company_name: 'Darma Henwa', cap_tier: 'SMALL_CAP', trading_style: 'DAYTRADE', timeframe: 'H1', direction: 'BUY', grade: 'B', score: 75, last_price: 116, change_pct: 2.6, entry: 115, sl: 110, tp1: 123, is_syariah: true, risk_badge: 'Small Cap Aktif', fundamental_text: 'RVOL 1.7x · Intraday Naik', summary_text: 'Breakout resistance intraday Small Cap disertai peningkatan frekuensi.', data_source: 'DEMO · Simulasi IDX', generated_date: today },
      { id: 'SCR-009', market: 'SAHAM_ID', symbol: 'TLKM', company_name: 'Telkom Indonesia', cap_tier: 'BLUE_CHIP', trading_style: 'POSITION', timeframe: 'W1', direction: 'BUY', grade: 'A', score: 82, last_price: 2860, change_pct: 1.1, entry: 2840, sl: 2680, tp1: 3180, is_syariah: true, risk_badge: 'Blue Chip Sehat', fundamental_text: 'PER 12.1x · ROE 17.4%', summary_text: 'Struktur mingguan membentuk higher low di area valuasi menarik.', data_source: 'DEMO · Simulasi IDX', generated_date: today },
      { id: 'SCR-010', market: 'SAHAM_AS', symbol: 'NVDA', company_name: 'NVIDIA Corp', cap_tier: 'BLUE_CHIP', trading_style: 'SWING', timeframe: 'D1', direction: 'BUY', grade: 'A', score: 88, last_price: 138.6, change_pct: 2.9, entry: 137.5, sl: 131.2, tp1: 147.0, is_syariah: false, risk_badge: 'Blue Chip Sehat', fundamental_text: 'PER 42x · ROE 68%', summary_text: 'Momentum tren naik kuat di atas EMA20/EMA50 dengan volume institusi.', data_source: 'DEMO · Simulasi US', generated_date: today },
      { id: 'SCR-011', market: 'SAHAM_AS', symbol: 'PLTR', company_name: 'Palantir Tech', cap_tier: 'MID_CAP', trading_style: 'BSJP', timeframe: 'H1', direction: 'BUY', grade: 'A', score: 84, last_price: 74.8, change_pct: 3.4, entry: 74.2, sl: 71.5, tp1: 78.4, is_syariah: false, risk_badge: 'Mid Cap Kuat', fundamental_text: 'RVOL 1.9x · Close Kuat', summary_text: 'Penutupan mendekati level tertinggi sesi AS dengan momentum tren kuat.', data_source: 'DEMO · Simulasi US', generated_date: today },
      { id: 'SCR-012', market: 'SAHAM_AS', symbol: 'RKLB', company_name: 'Rocket Lab USA', cap_tier: 'SMALL_CAP', trading_style: 'BPJS', timeframe: 'M15', direction: 'BUY', grade: 'A', score: 81, last_price: 26.4, change_pct: 4.8, entry: 26.1, sl: 24.9, tp1: 28.0, is_syariah: false, risk_badge: 'Small Cap Aktif', fundamental_text: 'RVOL 2.3x · Momentum Pagi', summary_text: 'Breakout awal sesi di atas VWAP dengan partisipasi volume tinggi.', data_source: 'DEMO · Simulasi US', generated_date: today },
      { id: 'SCR-013', market: 'CRYPTO', symbol: 'BTCUSDT', company_name: 'Bitcoin', cap_tier: 'BLUE_CHIP', trading_style: 'DAYTRADE', timeframe: 'H1', direction: 'BUY', grade: 'A', score: 85, last_price: 94850, change_pct: 2.35, entry: 94500, sl: 92800, tp1: 97050, is_syariah: false, risk_badge: 'Normal', fundamental_text: '24h Vol Tinggi', summary_text: 'Breakout struktur H1 terkonfirmasi di atas EMA20.', data_source: 'DEMO · Simulasi Crypto', generated_date: today },
      { id: 'SCR-014', market: 'CRYPTO', symbol: 'ETHUSDT', company_name: 'Ethereum', cap_tier: 'BLUE_CHIP', trading_style: 'DAYTRADE', timeframe: 'H1', direction: 'SELL', grade: 'B', score: 70, last_price: 3320, change_pct: -1.15, entry: 3330, sl: 3410, tp1: 3210, is_syariah: false, risk_badge: 'Normal', fundamental_text: 'Tekanan Jual H1', summary_text: 'Tertahan di resistance EMA50 dengan momentum melemah.', data_source: 'DEMO · Simulasi Crypto', generated_date: today },
      { id: 'SCR-015', market: 'CRYPTO', symbol: 'SOLUSDT', company_name: 'Solana', cap_tier: 'BLUE_CHIP', trading_style: 'DAYTRADE', timeframe: 'H1', direction: 'BUY', grade: 'A', score: 81, last_price: 194.5, change_pct: 4.12, entry: 193.0, sl: 186.5, tp1: 202.8, is_syariah: false, risk_badge: 'Normal', fundamental_text: 'RVOL 1.9x', summary_text: 'Momentum kuat dengan konfirmasi higher high H1.', data_source: 'DEMO · Simulasi Crypto', generated_date: today },
      { id: 'SCR-016', market: 'CRYPTO', symbol: 'XRPUSDT', company_name: 'Ripple', cap_tier: 'BLUE_CHIP', trading_style: 'DAYTRADE', timeframe: 'H1', direction: 'BUY', grade: 'B', score: 72, last_price: 2.24, change_pct: 1.85, entry: 2.22, sl: 2.13, tp1: 2.36, is_syariah: false, risk_badge: 'Normal', fundamental_text: 'Stabil', summary_text: 'Konsolidasi sehat di atas EMA20.', data_source: 'DEMO · Simulasi Crypto', generated_date: today },
      { id: 'SCR-017', market: 'CRYPTO', symbol: 'BNBUSDT', company_name: 'BNB', cap_tier: 'BLUE_CHIP', trading_style: 'DAYTRADE', timeframe: 'H1', direction: 'BUY', grade: 'A', score: 78, last_price: 688, change_pct: 1.42, entry: 685, sl: 668, tp1: 710, is_syariah: false, risk_badge: 'Normal', fundamental_text: 'Stabil', summary_text: 'Tren naik bertahap dengan volatilitas terkendali.', data_source: 'DEMO · Simulasi Crypto', generated_date: today },
      { id: 'SCR-018', market: 'KOMODITAS', symbol: 'XAUUSD', company_name: 'Gold Spot', cap_tier: 'BLUE_CHIP', trading_style: 'DAYTRADE', timeframe: 'H1', direction: 'BUY', grade: 'A', score: 83, last_price: 2648.5, change_pct: 0.92, entry: 2642, sl: 2624, tp1: 2669, is_syariah: false, risk_badge: 'Normal', fundamental_text: 'Safe Haven', summary_text: 'Pantulan bersih di support intraday XAUUSD.', data_source: 'DEMO · Simulasi Komoditas', generated_date: today },
      { id: 'SCR-019', market: 'FOREX', symbol: 'EURUSD', company_name: 'Euro / USD', cap_tier: 'BLUE_CHIP', trading_style: 'DAYTRADE', timeframe: 'H1', direction: 'BUY', grade: 'B', score: 71, last_price: 1.0542, change_pct: 0.31, entry: 1.0535, sl: 1.0502, tp1: 1.0585, is_syariah: false, risk_badge: 'Normal', fundamental_text: 'Spread Rendah', summary_text: 'Struktur H1 mulai menguat di atas EMA20.', data_source: 'DEMO · Simulasi Forex', generated_date: today }
    ];
    return {
      members: [
        { id: 'USR-001', username: 'member_demo', nama: 'Member Demo', email: 'member@easytrader.local', no_wa: '081234567890', role: 'member', status: 'active', plan_name: 'Paket 1 Bulan', subscription_until: '2027-01-28', paper_balance: 100000000, devicesUsed: 1, maxDevices: 2, created_at: today + ' 08:00:00' },
        { id: 'USR-002', username: 'trial_demo', nama: 'Akun Uji Coba', email: 'trial@easytrader.local', no_wa: '085611223344', role: 'member', status: 'active', plan_name: 'Trial 7 Hari', subscription_until: '2027-01-05', paper_balance: 100000000, devicesUsed: 1, maxDevices: 2, created_at: today + ' 09:00:00' }
      ],
      payments: [
        { id: 'PAY-001', user_id: 'USR-002', username: 'trial_demo', plan_name: '1 Bulan', duration_days: 30, amount: 79000, qris_ref: 'QRIS-DEMO01', proof_url: '', note: 'Contoh antrean verifikasi QRIS (Demo)', status: 'pending', created_at: today + ' 09:15:00' }
      ],
      trials: [
        { id: 'TRL-001', code: 'ET-DEMO-2026', plan_name: '7 Hari', duration_days: 7, max_uses: 10, used_count: 1, expires_at: '2027-12-31', note: 'Kode trial demo', is_revoked: false, created_at: today + ' 08:00:00' }
      ],
      signals: [
        { id: 'SIG-001', user_id: 'USR-001', username: 'member_demo', market: 'SAHAM_ID', symbol: 'BRIS', trading_style: 'SWING', timeframe: 'D1', direction: 'BUY', grade: 'A', score: 86, entry: 2920, sl: 2790, tp1: 3120, tp2: 3250, tp3: 3440, outcome: 'TP1', data_source: 'DEMO · Simulasi IDX', summary_awam: 'Pantulan sehat di EMA20 dengan volume tinggi.', created_at: today + ' 08:30:00' },
        { id: 'SIG-002', user_id: 'USR-001', username: 'member_demo', market: 'CRYPTO', symbol: 'BTCUSDT', trading_style: 'DAYTRADE', timeframe: 'H1', direction: 'BUY', grade: 'A', score: 85, entry: 94500, sl: 92800, tp1: 97050, tp2: 98750, tp3: 101300, outcome: 'TP2', data_source: 'DEMO · Simulasi Crypto', summary_awam: 'Breakout struktur H1 terkonfirmasi.', created_at: today + ' 09:00:00' },
        { id: 'SIG-003', user_id: 'USR-001', username: 'member_demo', market: 'SAHAM_ID', symbol: 'BBCA', trading_style: 'SWING', timeframe: 'D1', direction: 'BUY', grade: 'A', score: 84, entry: 9300, sl: 9050, tp1: 9675, tp2: 9925, tp3: 10300, outcome: 'OPEN', data_source: 'DEMO · Simulasi IDX', summary_awam: 'Tren naik terjaga dengan konfirmasi volume beli.', created_at: today + ' 09:20:00' }
      ],
      broksum: [
        { id: 'BRK-004', user_id: 'USR-001', username: 'member_demo', symbol: 'BRIS', trade_date: today, status_bandar: 'BIG ACCUMULATION', top_buyers_json: JSON.stringify([{ code: 'ZP', val: 18.4, avg: 2910 }, { code: 'BK', val: 11.2, avg: 2920 }, { code: 'AK', val: 6.5, avg: 2905 }]), top_sellers_json: JSON.stringify([{ code: 'YP', val: 8.1, avg: 2930 }, { code: 'PD', val: 5.4, avg: 2925 }, { code: 'XL', val: 4.2, avg: 2920 }]), avg_bandar_price: 2910, last_price: 2940, net_foreign: 14.8, confluence_score: 88, entry_area: 'Rp2.880 - Rp2.950', sl_price: 2780, tp1_price: 3110, summary_awam: 'Broker ZP, BK, AK terpantau BIG ACCUMULATION di avg Rp2.910.', created_at: today + ' 09:10:00' },
        { id: 'BRK-003', user_id: 'USR-001', username: 'member_demo', symbol: 'BRIS', trade_date: new Date(Date.now() - 86400000).toISOString().slice(0, 10), status_bandar: 'BIG ACCUMULATION', top_buyers_json: JSON.stringify([{ code: 'ZP', val: 14.2, avg: 2880 }, { code: 'BK', val: 9.8, avg: 2890 }]), top_sellers_json: JSON.stringify([{ code: 'YP', val: 6.5, avg: 2890 }, { code: 'XL', val: 3.1, avg: 2885 }]), avg_bandar_price: 2885, last_price: 2900, net_foreign: 11.2, confluence_score: 84, entry_area: 'Rp2.850 - Rp2.920', sl_price: 2750, tp1_price: 3080, summary_awam: 'Akumulasi bertahap ZP & BK.', created_at: today + ' 08:00:00' },
        { id: 'BRK-002', user_id: 'USR-001', username: 'member_demo', symbol: 'BRIS', trade_date: new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10), status_bandar: 'NORMAL ACCUMULATION', top_buyers_json: JSON.stringify([{ code: 'ZP', val: 10.5, avg: 2840 }, { code: 'AK', val: 7.1, avg: 2850 }]), top_sellers_json: JSON.stringify([{ code: 'YP', val: 7.2, avg: 2860 }, { code: 'PD', val: 4.1, avg: 2850 }]), avg_bandar_price: 2845, last_price: 2860, net_foreign: 6.4, confluence_score: 79, entry_area: 'Rp2.810 - Rp2.880', sl_price: 2710, tp1_price: 3040, summary_awam: 'Koleksi awal ZP & AK.', created_at: today + ' 08:00:00' },
        { id: 'BRK-001', user_id: 'USR-001', username: 'member_demo', symbol: 'BBCA', trade_date: today, status_bandar: 'BIG ACCUMULATION', top_buyers_json: JSON.stringify([{ code: 'BK', val: 42.5, avg: 9300 }, { code: 'ZP', val: 28.0, avg: 9325 }]), top_sellers_json: JSON.stringify([{ code: 'YP', val: 18.2, avg: 9350 }, { code: 'CC', val: 12.1, avg: 9325 }]), avg_bandar_price: 9300, last_price: 9350, net_foreign: 38.4, confluence_score: 89, entry_area: 'Rp9.200 - Rp9.425', sl_price: 8900, tp1_price: 9950, summary_awam: 'Asing BK & ZP koleksi besar di BBCA.', created_at: today + ' 09:00:00' }
      ],
      trades: [
        { id: 'TRD-001', user_id: 'USR-001', market: 'SAHAM_ID', symbol: 'BBCA', direction: 'BUY', entry_actual: 9300, current_price: 9425, lot_size: 10, sl: 9050, tp1: 9675, tp2: 9925, tp3: 10300, is_paper_trade: false, alert_active: true, status: 'RUNNING', pnl_amount: 125000, pnl_pct: 1.34, created_at: today + ' 09:25:00' },
        { id: 'TRD-002', user_id: 'USR-001', market: 'SAHAM_ID', symbol: 'BRIS', direction: 'BUY', entry_actual: 2920, current_price: 2980, lot_size: 20, sl: 2790, tp1: 3120, tp2: 3250, tp3: 3440, is_paper_trade: true, alert_active: true, status: 'RUNNING', pnl_amount: 120000, pnl_pct: 2.05, created_at: today + ' 09:30:00' }
      ],
      watchlists: [
        { id: 'WTL-001', user_id: 'USR-001', market: 'SAHAM_ID', symbol: 'BBCA', notify_wa: true, notify_tg: false, wa_number: '081234567890' },
        { id: 'WTL-002', user_id: 'USR-001', market: 'CRYPTO', symbol: 'BTCUSDT', notify_wa: true, notify_tg: true, wa_number: '081234567890' }
      ],
      alerts: [
        { id: 'ALR-001', user_id: 'USR-001', market: 'SAHAM_ID', symbol: 'BRIS', condition: 'BELOW', target_price: 2850, note: 'Target Beli Area Support', notify_wa: true, notify_tg: false, wa_number: '081234567890', status: 'ACTIVE', last_price: 0, triggered_at: '', created_at: today + ' 09:00:00' }
      ],
      logs: [
        { id: 'LOG-001', actor_id: 'system', actor_role: 'system', action: 'HEARTBEAT', details: 'Mode Pratinjau Lokal aktif (siap dihubungkan ke GAS + Supabase)', created_at: today + ' 08:00:00' }
      ],
      crm: [
        { id: 'KTK-001', nama: 'Member Demo', email: 'member@easytrader.local', no_wa: '081234567890', segmen: 'Member Aktif', status_wa: 'Terdaftar', opt_out: false, jumlah_pesan: 2 }
      ],
      blasts: [],
      secrets: {
        SUPABASE_URL: { label: 'URL Proyek Supabase', ada: false, tampil: '' },
        SUPABASE_SERVICE_KEY: { label: 'Supabase Service Role Key', ada: false, tampil: '' },
        FONNTE_TOKEN: { label: 'Token WhatsApp Fonnte', ada: false, tampil: '' },
        GEMINI_API_KEY: { label: 'API Key Gemini Vision', ada: false, tampil: '' },
        TWELVEDATA_API_KEY: { label: 'API Key Twelve Data', ada: false, tampil: '' },
        FINNHUB_API_KEY: { label: 'API Key Finnhub', ada: false, tampil: '' }
      },
      saklar: { NOTIF_WA_AKTIF: false, NOTIF_EMAIL_AKTIF: true, NOTIF_TG_AKTIF: false },
      screener: screener
    };
  }

  function loadDB() {
    try {
      var raw = sessionStorage.getItem(SKEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    var d = initDB();
    saveDB(d);
    return d;
  }
  function saveDB(d) { try { sessionStorage.setItem(SKEY, JSON.stringify(d)); } catch (e) {} }

  function parseDemoToken(tok) {
    if (!tok) return null;
    if (tok === 'demo-admin-token') return { id: 'USR-ADMIN-01', username: 'superadmin', nama: 'Superadmin Demo', role: 'superadmin', plan_name: 'Operator', status: 'active', paper_balance: 100000000, aktif: true };
    if (tok.indexOf('demo-member:') === 0) {
      var un = tok.slice(12);
      var db = loadDB();
      var m = db.members.find(function (x) { return x.username === un; }) || db.members[0];
      return Object.assign({}, m, { aktif: true });
    }
    return null;
  }

  function execOne(action, payload, token) {
    var db = loadDB();
    var me = parseDemoToken(token);
    var p = payload || {};
    var now = new Date().toISOString().replace('T', ' ').slice(0, 19);

    if (action === 'auth.login') {
      var u = String(p.username || '').trim().toLowerCase();
      if (!u || !p.password) return { ok: false, error: { code: 'VALIDATION', message: 'Username dan password wajib diisi.' } };
      var m = db.members.find(function (x) { return x.username === u; }) || db.members[0];
      if (u === 'darurat' || u === 'admin') {
        var adm = parseDemoToken('demo-admin-token');
        return { ok: true, data: { token: 'demo-admin-token', me: adm } };
      }
      return { ok: true, data: { token: 'demo-member:' + m.username, me: Object.assign({}, m, { aktif: true }) } };
    }
    if (action === 'auth.loginAdmin') {
      if (!p.adminToken || String(p.adminToken).trim().length < 6) {
        return { ok: false, error: { code: 'INVALID_CREDENTIALS', message: 'Token Admin tidak valid (di mode demo gunakan ETADM-DEMO-2026).' } };
      }
      var adm2 = parseDemoToken('demo-admin-token');
      db.logs.unshift({ id: 'LOG-' + Date.now(), actor_id: adm2.id, actor_role: 'superadmin', action: 'LOGIN_ADMIN', details: 'Masuk panel admin (mode demo)', created_at: now });
      saveDB(db);
      return { ok: true, data: { token: 'demo-admin-token', me: adm2 } };
    }
    if (action === 'auth.register') {
      var un = String(p.username || '').trim().toLowerCase();
      if (un.length < 4 || String(p.password || '').length < 8) return { ok: false, error: { code: 'VALIDATION', message: 'Username min 4 karakter & password min 8 karakter.' } };
      var nm = { id: 'USR-' + Date.now(), username: un, nama: p.nama || un, email: p.email || '', no_wa: p.noWa || '', role: 'member', status: 'active', plan_name: 'Trial 3 Hari', subscription_until: '2027-01-10', paper_balance: 100000000, devicesUsed: 1, maxDevices: 2, created_at: now };
      db.members.push(nm);
      saveDB(db);
      return { ok: true, data: { token: 'demo-member:' + un, me: Object.assign({}, nm, { aktif: true }) } };
    }
    if (action === 'auth.redeemTrial') {
      var code = String(p.code || '').trim().toUpperCase();
      var tr = db.trials.find(function (t) { return t.code === code && !t.is_revoked; });
      if (!tr) return { ok: false, error: { code: 'INVALID_CODE', message: 'Kode trial tidak ditemukan (contoh demo: ET-DEMO-2026).' } };
      tr.used_count = Number(tr.used_count || 0) + 1;
      saveDB(db);
      var usr = db.members[0];
      return { ok: true, data: { token: 'demo-member:' + usr.username, me: Object.assign({}, usr, { plan_name: tr.plan_name, aktif: true }) } };
    }
    if (action === 'payment.config') {
      var pkgs = db.packages || [
        { id: 'PKG-1B', nama: '1 Bulan', hari: 30, harga: 79000, hargaCoret: 99000, badge: 'Fleksibel', badgeTone: 'muted', aktif: true },
        { id: 'PKG-6B', nama: '6 Bulan', hari: 180, harga: 349000, hargaCoret: 474000, badge: 'Hemat 26%', badgeTone: 'bull', aktif: true }
      ];
      var pc = db.paymentConfig || {
        enableQris: true, enableBank: true, qrisMerchant: 'EASYTRADER ID',
        qrisStaticPayload: '00020101021126570011ID.DANA.WWW011893600915300000000102090000000010303UMI51440014ID.CO.QRIS.WWW0215ID10200000000010303UMI5204599953033605802ID5913EASYTRADER ID6007JAKARTA6105123406304ABCD',
        useUniqueCode: true,
        bankAccounts: [{ id: 'BNK-1', bank: 'BCA', noRek: '8820123456', atasNama: 'EasyTrader Indonesia', aktif: true }]
      };
      return { ok: true, data: { packages: pkgs.filter(function (x) { return x.aktif !== false; }), paymentConfig: pc } };
    }
    if (action === 'payment.checkVoucher') {
      var vc = String(p.code || '').trim().toUpperCase();
      var amt = Number(p.amount || 0);
      var vs = db.vouchers || [{ id: 'VCH-1', code: 'HEMAT20', type: 'percent', value: 20, minAmount: 0, maxUses: 100, usedCount: 0, aktif: true }];
      var fv = vs.find(function (x) { return x.code === vc && x.aktif !== false; });
      if (!fv) return { ok: false, error: { code: 'NOT_FOUND', message: 'Kode voucher tidak ditemukan (coba demo: HEMAT20).' } };
      var disc = fv.type === 'percent' ? Math.round(amt * (fv.value / 100)) : fv.value;
      return { ok: true, data: { valid: true, code: fv.code, type: fv.type, value: fv.value, discount: disc, finalAmount: Math.max(0, amt - disc) } };
    }
    if (action === 'payment.status') {
      var un = String(p.username || '').trim().toLowerCase();
      var rf = String(p.qrisRef || '').trim().toUpperCase();
      return { ok: true, data: db.payments.filter(function (x) { return rf ? String(x.qris_ref).toUpperCase() === rf : String(x.username).toLowerCase() === un; }).slice(0, 5) };
    }
    if (action === 'payment.submit') {
      var pkgsD = db.packages || [{ id: 'PKG-1B', nama: '1 Bulan', hari: 30, harga: 79000 }, { id: 'PKG-6B', nama: '6 Bulan', hari: 180, harga: 349000 }];
      var pk = pkgsD.find(function (x) { return (p.planId && x.id === p.planId) || x.nama === p.planName; }) || pkgsD[0];
      var pay = { id: 'PAY-' + Date.now(), user_id: 'USR-NEW', username: p.username || 'member_demo', plan_name: pk.nama, duration_days: pk.hari || 30, amount: Number(p.amount || pk.harga || 79000), qris_ref: (p.method === 'BANK' ? 'TRF-' : 'QRIS-') + String(Date.now()).slice(-6), proof_url: '', note: p.note || 'Bukti diunggah dari halaman Auth', status: 'pending', created_at: now };
      db.payments.unshift(pay);
      saveDB(db);
      return { ok: true, data: { paymentId: pay.id, qrisRef: pay.qris_ref, amount: pay.amount, status: 'pending' } };
    }

    if (action === 'market.quote') {
      var qSym = String(p.symbol || 'BBCA').toUpperCase().replace('.JK', '');
      var qPx = BASE_PRICE[qSym] || 2500;
      return { ok: true, data: { symbol: qSym, price: qPx, changePct: 1.25, source: 'DEMO · Simulasi Live', waktu: now } };
    }
    if (action === 'screener.list') {
      var mk = String(p.market || 'ALL').toUpperCase();
      var tierF = String(p.capTier || 'ALL').toUpperCase();
      var rawItems = mk === 'ALL' ? db.screener : db.screener.filter(function (x) { return x.market === mk; });
      if (tierF !== 'ALL') rawItems = rawItems.filter(function (x) { return (x.cap_tier || TIER_MAP[x.symbol] || 'MID_CAP') === tierF; });
      var seenS = {};
      var items = [];
      rawItems.slice().sort(function (a, b) { return (b.score || 0) - (a.score || 0); }).forEach(function (x) {
        var key = x.market + ':' + x.symbol;
        if (!seenS[key]) { seenS[key] = 1; items.push(x); }
      });
      return { ok: true, data: { topCoins: db.screener.filter(function (x) { return x.market === 'CRYPTO'; }).slice(0, 5), items: items } };
    }

    if (action === 'market.universe') {
      var listU = INSTRUMENTS.SAHAM_ID.map(function (s) {
        return [s, s + ' Tbk', TIER_MAP[s] || 'SMALL_CAP', SECTOR_MAP[s] || 'Lainnya'];
      });
      return { ok: true, data: { total: listU.length, counts: { BLUE_CHIP: 11, MID_CAP: 11, SMALL_CAP: 10, MICRO_CAP: 4, NANO_CAP: 2 }, items: listU, updatedAt: now } };
    }

    if (action === 'dashboard.market') {
      var reg = String(p.region || 'IDX').toUpperCase();
      var rk = String(p.rangeKey || '1D').toUpperCase();
      var isUS = reg === 'US';
      var mktK = isUS ? 'SAHAM_AS' : 'SAHAM_ID';
      var syms = INSTRUMENTS[mktK] || [];
      var rows = syms.map(function (sym, i) {
        var px = BASE_PRICE[sym] || 1000;
        var chg = Number(((((i * 7 + (isUS ? 3 : 1)) % 13) - 6) * 0.85).toFixed(2));
        var vol = Math.round((isUS ? 8e6 : 45e6) * (1 + ((i * 5) % 9) * 0.4));
        var val = Math.round(vol * px);
        var rvol = Number((0.9 + ((i * 3) % 15) * 0.14).toFixed(2));
        var flow = Number(((chg >= 0 ? 1 : -1) * (2.5 + ((i * 4) % 18) * 1.4)).toFixed(2));
        return {
          symbol: sym, companyName: sym + (isUS ? ' Corp' : ' Tbk'), capTier: TIER_MAP[sym] || 'MID_CAP',
          sector: isUS ? 'Teknologi' : (SECTOR_MAP[sym] || 'Lainnya'),
          close: px, changePct: chg, volume: vol, valueTraded: val, rvol: rvol,
          estForeignFlow: flow, iep: roundPx(mktK, px * (1 + chg * 0.001)), iev: Math.round(vol * 0.08)
        };
      });
      var secAgg = {};
      rows.forEach(function (x) {
        if (!secAgg[x.sector]) secAgg[x.sector] = { sector: x.sector, count: 0, up: 0, down: 0, sum: 0, valueTraded: 0 };
        secAgg[x.sector].count++;
        if (x.changePct > 0) secAgg[x.sector].up++; else if (x.changePct < 0) secAgg[x.sector].down++;
        secAgg[x.sector].sum += x.changePct;
        secAgg[x.sector].valueTraded += x.valueTraded;
      });
      var sectors = Object.keys(secAgg).map(function (k) {
        var s = secAgg[k];
        return { sector: s.sector, count: s.count, up: s.up, down: s.down, avgChangePct: Number((s.sum / Math.max(1, s.count)).toFixed(2)), valueTraded: s.valueTraded };
      }).sort(function (a, b) { return b.avgChangePct - a.avgChangePct; });
      var baseIdx = isUS ? 5982.4 : 7148.6;
      var pts = [];
      var nPts = 36;
      var stepMs = rk === '1D' ? 300000 : (rk === '1W' ? 7200000 : (rk === '1M' ? 86400000 : 86400000 * 7));
      for (var k = 0; k < nPts; k++) {
        var wave = Math.sin(k * 0.35) * (isUS ? 18 : 26) + (k - nPts / 2) * (isUS ? 0.6 : -0.9);
        pts.push({ t: Date.now() - (nPts - k) * stepMs, p: Number((baseIdx + wave).toFixed(2)) });
      }
      var lastIdx = pts[pts.length - 1].p;
      var prevIdx = Number((baseIdx + (isUS ? -14 : 28)).toFixed(2));
      return {
        ok: true,
        data: {
          region: reg, indexName: isUS ? 'S&P 500 (US)' : 'IHSG (IDX)', currency: isUS ? 'USD' : 'IDR', rangeKey: rk,
          totalListed: rows.length,
          tierCounts: { BLUE_CHIP: 11, MID_CAP: 11, SMALL_CAP: 10, MICRO_CAP: 4, NANO_CAP: 2 },
          index: {
            symbol: isUS ? '^GSPC' : '^JKSE', price: lastIdx, prevClose: prevIdx,
            change: Number((lastIdx - prevIdx).toFixed(2)), changePct: Number((((lastIdx - prevIdx) / prevIdx) * 100).toFixed(2)),
            open: Number((prevIdx + 4).toFixed(2)), high: Math.max.apply(null, pts.map(function (x) { return x.p; })),
            low: Math.min.apply(null, pts.map(function (x) { return x.p; })),
            volume: rows.reduce(function (s, x) { return s + x.volume; }, 0),
            turnover: rows.reduce(function (s, x) { return s + x.valueTraded; }, 0),
            points: pts
          },
          heatmap: rows.slice().sort(function (a, b) { return b.valueTraded - a.valueTraded; }).slice(0, 24).map(function (x) {
            return { symbol: x.symbol, companyName: x.companyName, price: x.close, changePct: x.changePct, valueTraded: x.valueTraded, capTier: x.capTier, sector: x.sector };
          }),
          sectors: sectors,
          calendar: [
            { symbol: isUS ? 'NVDA' : 'PTBA', companyName: isUS ? 'NVIDIA Corp' : 'Bukit Asam Tbk', type: 'DIVIDEN', date: 'Yield 9.4%', detail: 'Emiten dividen tinggi. Periksa jadwal Cum/Ex-Date sebelum BSJP agar terhindar dari dividend trap.', yieldPct: 9.4 },
            { symbol: isUS ? 'AAPL' : 'ITMG', companyName: isUS ? 'Apple Inc' : 'Indo Tambangraya Megah', type: 'DIVIDEN', date: 'Yield 11.2%', detail: 'Yield dividen tinggi; waspadai penyesuaian harga saat Ex-Date.', yieldPct: 11.2 },
            { symbol: isUS ? 'MSFT' : 'BBCA', companyName: isUS ? 'Microsoft Corp' : 'Bank Central Asia Tbk', type: 'EARNINGS', date: now.slice(0, 10), detail: 'Jadwal rilis laporan keuangan terdekat. Pantau volatilitas pembukaan.', yieldPct: 2.8 }
          ],
          news: isUS ? [] : [
            { title: 'Penghentian Sementara Perdagangan Saham PT Contoh Energi (ZINC) dalam Rangka Cooling Down', category: 'SUSPEND', symbol: 'ZINC', source: 'IDX Resmi (Demo)', publishedAt: now.slice(5, 16) + ' WIB', url: 'https://www.idx.co.id/id/perusahaan-tercatat/keterbukaan-informasi/' },
            { title: 'Pembukaan Kembali Perdagangan Saham PT Petrosea Tbk (PTRO) di Pasar Reguler & Tunai', category: 'UNSUSPEND', symbol: 'PTRO', source: 'IDX Resmi (Demo)', publishedAt: now.slice(5, 16) + ' WIB', url: 'https://www.idx.co.id/id/perusahaan-tercatat/keterbukaan-informasi/' },
            { title: 'Unusual Market Activity (UMA) atas Saham (RATU) karena Peningkatan Harga di Luar Kebiasaan', category: 'UMA', symbol: 'RATU', source: 'Pengumuman BEI (Demo)', publishedAt: now.slice(5, 16) + ' WIB', url: 'https://www.idx.co.id/id/perusahaan-tercatat/keterbukaan-informasi/' }
          ],
          rankings: {
            top_gainer: rows.slice().sort(function (a, b) { return b.changePct - a.changePct; }).slice(0, 15),
            top_loser: rows.slice().sort(function (a, b) { return a.changePct - b.changePct; }).slice(0, 15),
            top_value: rows.slice().sort(function (a, b) { return b.valueTraded - a.valueTraded; }).slice(0, 15),
            top_volume: rows.slice().sort(function (a, b) { return b.volume - a.volume; }).slice(0, 15),
            top_frequency: rows.slice().sort(function (a, b) { return (b.volume * b.rvol) - (a.volume * a.rvol); }).slice(0, 15),
            foreign_buy: rows.filter(function (x) { return x.estForeignFlow > 0; }).sort(function (a, b) { return b.estForeignFlow - a.estForeignFlow; }).slice(0, 15),
            foreign_sell: rows.filter(function (x) { return x.estForeignFlow < 0; }).sort(function (a, b) { return a.estForeignFlow - b.estForeignFlow; }).slice(0, 15),
            iep_iev: rows.slice().sort(function (a, b) { return b.iev - a.iev; }).slice(0, 15)
          },
          source: 'DEMO · Simulasi Market Real-Time (Hubungkan GAS untuk data live)', updatedAt: now
        }
      };
    }

    if (action === 'dashboard.live') {
      var dFull = execOne('dashboard.market', p, token).data;
      var jitter = Number(((Math.sin(Date.now() / 5000)) * 0.15).toFixed(2));
      var hMap = {};
      (dFull.heatmap || []).forEach(function (x, i) {
        hMap[x.symbol] = { price: x.price, changePct: Number((x.changePct + (i % 2 === 0 ? jitter : -jitter)).toFixed(2)), volume: x.volume || 0, valueTraded: x.valueTraded || 0 };
      });
      return {
        ok: true,
        data: {
          region: dFull.region,
          index: Object.assign({}, dFull.index, {
            price: Number((dFull.index.price + jitter * 12).toFixed(2)),
            changePct: Number((dFull.index.changePct + jitter).toFixed(2))
          }),
          heatmapMap: hMap,
          updatedAt: now
        }
      };
    }

    if (action === 'analyze.compare') {
      var mkCmp = String(p.market || 'SAHAM_ID').toUpperCase();
      var stCmp = String(p.style || 'SWING').toUpperCase();
      var symsCmp = (p.symbols || ['BBCA', 'BMRI', 'BBRI']).slice(0, 3);
      var cmpItems = symsCmp.map(function (s) {
        var r = evalCandles(mkCmp, s, stCmp, seedSeries(mkCmp, s, stCmp), 0);
        return Object.assign({}, r, { sector: SECTOR_MAP[s] || 'Keuangan & Bank', rr1: 1.5 });
      });
      var win = cmpItems.slice().sort(function (a, b) { return b.score - a.score; })[0];
      return {
        ok: true,
        data: {
          market: mkCmp, style: stCmp, items: cmpItems,
          winner: win ? { symbol: win.symbol, score: win.score, grade: win.grade, direction: win.direction, alasan: win.symbol + ' unggul dengan skor teknikal ' + win.score + '% (Grade ' + win.grade + ').' } : null,
          updatedAt: now
        }
      };
    }

    if (action === 'alerts.list') return { ok: true, data: db.alerts || [] };
    if (action === 'alerts.create') {
      if (!db.alerts) db.alerts = [];
      var na = { id: 'ALR-' + Date.now(), user_id: me ? me.id : 'USR-001', market: p.market || 'SAHAM_ID', symbol: String(p.symbol || 'BRIS').toUpperCase(), condition: p.condition || 'BELOW', target_price: Number(p.targetPrice || 0), note: p.note || 'Target Harga', notify_wa: true, notify_tg: false, wa_number: p.waNumber || '', status: 'ACTIVE', last_price: 0, triggered_at: '', created_at: now };
      db.alerts.unshift(na);
      saveDB(db);
      return { ok: true, data: na };
    }
    if (action === 'alerts.remove') {
      db.alerts = (db.alerts || []).filter(function (x) { return x.id !== p.id; });
      saveDB(db);
      return { ok: true, data: { removed: true } };
    }
    if (action === 'alerts.checkLive') {
      var act = (db.alerts || []).filter(function (x) { return x.status === 'ACTIVE'; });
      return { ok: true, data: { checked: act.length, prices: {}, triggered: [], waktu: now } };
    }

    if (!me) return { ok: false, error: { code: 'AUTH_REQUIRED', message: 'Silakan login terlebih dahulu.' } };

    if (action === 'auth.boot') {
      return {
        ok: true,
        data: {
          me: me,
          badges: {
            pendingPayments: db.payments.filter(function (x) { return x.status === 'pending'; }).length,
            runningTrades: db.trades.filter(function (x) { return x.status === 'RUNNING'; }).length
          },
          settings: { appName: 'EasyTrader', qrisMerchant: 'EASYTRADER ID', modeDb: 'demo', lockedMenus: db.lockedMenus || [] },
          instruments: INSTRUMENTS,
          brokersList: BROKERS_IDX,
          tierMap: TIER_MAP,
          packages: (db.packages || [{ id: 'PKG-1B', nama: '1 Bulan', hari: 30, harga: 79000, hargaCoret: 99000, badge: 'Fleksibel', badgeTone: 'muted', aktif: true }, { id: 'PKG-6B', nama: '6 Bulan', hari: 180, harga: 349000, hargaCoret: 474000, badge: 'Hemat 26%', badgeTone: 'bull', aktif: true }]).filter(function (x) { return x.aktif !== false; }),
          paymentConfig: db.paymentConfig || { enableQris: true, enableBank: true, qrisMerchant: 'EASYTRADER ID', qrisStaticPayload: '00020101021126570011ID.DANA.WWW011893600915300000000102090000000010303UMI51440014ID.CO.QRIS.WWW0215ID10200000000010303UMI5204599953033605802ID5913EASYTRADER ID6007JAKARTA6105123406304ABCD', useUniqueCode: true, bankAccounts: [{ id: 'BNK-1', bank: 'BCA', noRek: '8820123456', atasNama: 'EasyTrader Indonesia', aktif: true }] }
        }
      };
    }

    if (action === 'analyze.run') {
      var market = String(p.market || 'SAHAM_ID').toUpperCase();
      var symbol = String(p.symbol || 'BBCA').toUpperCase().trim();
      var style = String(p.style || 'SWING').toUpperCase();
      var cs = seedSeries(market, symbol, style);
      var res = evalCandles(market, symbol, style, cs, Number(p.livePrice || 0));
      var row = { id: 'SIG-' + Date.now(), user_id: me.id, username: me.username, market: res.market, symbol: res.symbol, trading_style: res.tradingStyle, timeframe: res.timeframe, direction: res.direction, grade: res.grade, score: res.score, entry: res.entry, sl: res.sl, tp1: res.tp1, tp2: res.tp2, tp3: res.tp3, outcome: res.direction === 'WAIT' ? 'NO_SETUP' : 'OPEN', data_source: res.dataSource, summary_awam: res.summaryAwam, created_at: now };
      db.signals.unshift(row);
      saveDB(db);
      res.signalId = row.id;
      return { ok: true, data: res };
    }

    if (action === 'analyze.chart') {
      var symC = String(p.symbol || 'BBCA').toUpperCase();
      var mkC = String(p.market || 'SAHAM_ID').toUpperCase();
      var csC = seedSeries(mkC, symC, 'SWING');
      var cross = evalCandles(mkC, symC, 'SWING', csC, 0);
      return {
        ok: true,
        data: {
          aiExtraction: { lastPrice: cross.lastPrice, pattern: 'Ascending Channel / Higher Low', trend: cross.direction === 'SELL' ? 'BEARISH' : 'BULLISH', support: cross.sl, resistance: cross.tp1, notes: 'Mode Pratinjau Lokal: isi GEMINI_API_KEY di backend GAS untuk ekstraksi OCR screenshot chart sungguhan.' },
          crossCheck: cross,
          verified: true
        }
      };
    }

    if (action === 'broksum.analyze') {
      var symB = String(p.symbol || 'BBCA').toUpperCase().replace('.JK', '');
      var buyers = (p.buyers && p.buyers.length) ? p.buyers : [{ code: 'ZP', val: 16.5, avg: (BASE_PRICE[symB] || 9300) - 50 }, { code: 'BK', val: 10.2, avg: BASE_PRICE[symB] || 9300 }];
      var sellers = (p.sellers && p.sellers.length) ? p.sellers : [{ code: 'YP', val: 7.4, avg: (BASE_PRICE[symB] || 9300) + 25 }, { code: 'PD', val: 4.8, avg: BASE_PRICE[symB] || 9300 }];
      var totB = buyers.reduce(function (s, b) { return s + (Number(b.val) || 0); }, 0);
      var totS = sellers.reduce(function (s, x) { return s + (Number(x.val) || 0); }, 0);
      var avgB = totB > 0 ? tickIDX(buyers.reduce(function (s, b) { return s + (Number(b.val) || 0) * (Number(b.avg) || 0); }, 0) / totB) : (BASE_PRICE[symB] || 9300);
      var rasio = totS > 0 ? totB / totS : 2.2;
      var st = rasio >= 1.55 ? 'BIG ACCUMULATION' : (rasio >= 1.18 ? 'NORMAL ACCUMULATION' : (rasio <= 0.65 ? 'BIG DISTRIBUTION' : (rasio <= 0.85 ? 'DISTRIBUTION' : 'NEUTRAL')));
      var lastP = BASE_PRICE[symB] || avgB;
      var jarak = Number((((lastP - avgB) / Math.max(1, avgB)) * 100).toFixed(2));
      var conf = st.indexOf('ACCUMULATION') > -1 ? 86 : (st.indexOf('DISTRIBUTION') > -1 ? 32 : 55);
      var outB = {
        id: 'BRK-' + Date.now(), symbol: symB, tradeDate: now.slice(0, 10), statusBandar: st,
        buyers: buyers, sellers: sellers, totalBuyVal: totB, totalSellVal: totS,
        buyPct: Math.round((totB / Math.max(0.01, totB + totS)) * 100),
        avgBandarPrice: avgB, lastPrice: lastP, jarakDariBandarPct: jarak,
        netForeign: Number(p.netForeign || 0), confluenceScore: conf,
        entryArea: 'Rp' + tickIDX(avgB * 0.99) + ' - Rp' + tickIDX(avgB * 1.015),
        slPrice: tickIDX(avgB * 0.955), tp1Price: tickIDX(avgB * 1.07), tp2Price: tickIDX(avgB * 1.12),
        summaryAwam: st.indexOf('ACCUMULATION') > -1
          ? 'Broker utama (' + buyers.slice(0, 3).map(function (b) { return b.code; }).join(', ') + ') terdeteksi ' + st + ' di rata-rata Rp' + avgB + '. Harga kini Rp' + lastP + ' (' + (jarak >= 0 ? '+' : '') + jarak + '% dari modal broker).'
          : 'Aliran broker menunjukkan status ' + st + '. Disarankan menunggu konfirmasi akumulasi bersih.'
      };
      db.broksum.unshift({
        id: outB.id, user_id: me.id, username: me.username, symbol: symB, trade_date: outB.tradeDate,
        status_bandar: st, top_buyers_json: JSON.stringify(buyers), top_sellers_json: JSON.stringify(sellers),
        avg_bandar_price: avgB, last_price: lastP, net_foreign: outB.netForeign, confluence_score: conf,
        entry_area: outB.entryArea, sl_price: outB.slPrice, tp1_price: outB.tp1Price, summary_awam: outB.summaryAwam, created_at: now
      });
      saveDB(db);
      return { ok: true, data: outB };
    }

    if (action === 'broksum.list') return { ok: true, data: db.broksum };
    if (action === 'broksum.delete') {
      db.broksum = db.broksum.filter(function (x) { return x.id !== p.id; });
      saveDB(db);
      return { ok: true, data: { deleted: true, id: p.id } };
    }

    if (action === 'broksum.tracker') {
      var tSym = String(p.symbol || 'BRIS').toUpperCase().replace('.JK', '');
      var dFrom = String(p.dateFrom || new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10)).slice(0, 10);
      var dTo = String(p.dateTo || now.slice(0, 10)).slice(0, 10);
      var bFilt = String(p.brokerCode || '').toUpperCase().trim();
      var manualRows = db.broksum.filter(function (r) {
        if (String(r.symbol).toUpperCase() !== tSym) return false;
        if (dFrom && r.trade_date < dFrom) return false;
        if (dTo && r.trade_date > dTo) return false;
        return true;
      }).sort(function (a, b) { return String(a.trade_date).localeCompare(String(b.trade_date)); });
      var lp = BASE_PRICE[tSym] || 2940;
      var manualHasBroker = !bFilt || manualRows.some(function (r) {
        return String(r.top_buyers_json || '').indexOf('"' + bFilt + '"') > -1 ||
          String(r.top_sellers_json || '').indexOf('"' + bFilt + '"') > -1;
      });
      var rowsB = manualRows.slice();
      var usedPub = false;
      if (manualRows.length < 3 || !manualHasBroker) {
        var csB = seedSeries('SAHAM_ID', tSym, 'SWING').slice(-10);
        var instB = ['ZP', 'BK', 'AK', 'YU', 'RX', 'KZ'];
        var retS = ['YP', 'PD', 'XL', 'XC', 'NI', 'CC'];
        var focusInfo = bFilt ? BROKERS_IDX.find(function (x) { return x.code === bFilt; }) : null;
        if (bFilt) {
          if (focusInfo && focusInfo.tipe === 'Ritel') retS = [bFilt].concat(retS.filter(function (x) { return x !== bFilt; })).slice(0, 6);
          else instB = [bFilt].concat(instB.filter(function (x) { return x !== bFilt; })).slice(0, 6);
        }
        var existingDt = {};
        manualRows.forEach(function (m) { existingDt[m.trade_date] = 1; });
        csB.forEach(function (c, i) {
          var td = new Date(c.t).toISOString().slice(0, 10);
          if (existingDt[td] && manualHasBroker) return;
          var tp = (c.h + c.l + c.c) / 3;
          var valM = Number(Math.max(4, ((tp * (c.v || 5000000)) / 1e9) % 45 + 6).toFixed(2));
          var avgB = tickIDX(tp * 0.996);
          var avgS = tickIDX(tp * 1.004);
          rowsB.push({
            symbol: tSym,
            trade_date: td,
            top_buyers_json: JSON.stringify([
              { code: instB[0], val: Number((valM * 0.46).toFixed(2)), avg: avgB },
              { code: instB[1 + (i % 2)], val: Number((valM * 0.30).toFixed(2)), avg: tickIDX(tp) }
            ]),
            top_sellers_json: JSON.stringify([
              { code: retS[0], val: Number((valM * 0.34).toFixed(2)), avg: avgS },
              { code: retS[1 + (i % 2)], val: Number((valM * 0.24).toFixed(2)), avg: tickIDX(tp) }
            ])
          });
          usedPub = true;
        });
        rowsB.sort(function (a, b) { return String(a.trade_date).localeCompare(String(b.trade_date)); });
      }

      var mb = {}, dm = {}, totB = 0, totS = 0;
      rowsB.forEach(function (r) {
        if (!dm[r.trade_date]) dm[r.trade_date] = { date: r.trade_date, buy: 0, sell: 0, net: 0 };
        JSON.parse(r.top_buyers_json || '[]').forEach(function (b) {
          if (bFilt && b.code !== bFilt) return;
          if (!mb[b.code]) mb[b.code] = { code: b.code, buyVal: 0, sellVal: 0, sumB: 0, buyDays: 0, sellDays: 0 };
          mb[b.code].buyVal += Number(b.val || 0); mb[b.code].sumB += Number(b.val || 0) * Number(b.avg || lp); mb[b.code].buyDays++;
          dm[r.trade_date].buy += Number(b.val || 0); totB += Number(b.val || 0);
        });
        JSON.parse(r.top_sellers_json || '[]').forEach(function (s) {
          if (bFilt && s.code !== bFilt) return;
          if (!mb[s.code]) mb[s.code] = { code: s.code, buyVal: 0, sellVal: 0, sumB: 0, buyDays: 0, sellDays: 0 };
          mb[s.code].sellVal += Number(s.val || 0); mb[s.code].sellDays++;
          dm[r.trade_date].sell += Number(s.val || 0); totS += Number(s.val || 0);
        });
      });
      var brokers = Object.keys(mb).map(function (c) {
        var b = mb[c], net = Number((b.buyVal - b.sellVal).toFixed(2));
        var ret = b.buyVal > 0 ? Math.max(0, Math.min(100, Math.round((net / b.buyVal) * 100))) : 0;
        var avg = b.buyVal > 0 ? tickIDX(b.sumB / b.buyVal) : 0;
        var flt = avg > 0 ? Number((((lp - avg) / avg) * 100).toFixed(2)) : 0;
        var pred = net > 0 && ret >= 60 && flt <= 6 ? 'SAATNYA MASUK (AKUM)' : (net > 0 && flt > 10 ? 'SAATNYA KELUAR (TP)' : (net > 0 ? 'HOLD BARANG' : 'SAATNYA KELUAR (SELL)'));
        var tone = pred.indexOf('AKUM') > -1 ? 'bull' : (pred.indexOf('SELL') > -1 ? 'bear' : (pred === 'HOLD BARANG' ? 'indigo' : 'warn'));
        var fmtRpD = function (v) { return 'Rp' + Math.round(Number(v || 0)).toLocaleString('id-ID'); };
        var fmtMD = function (v) { return Number(v || 0).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); };
        var saatMasuk = net > 0 && flt <= 6 ? ('Saatnya masuk bertahap dekat avg ' + fmtRpD(avg) + ' (area ' + fmtRpD(tickIDX(avg * 0.985)) + ' - ' + fmtRpD(tickIDX(avg * 1.015)) + ').') : (net > 0 ? 'Tunggu pullback mendekati avg ' + fmtRpD(avg) + '.' : 'Belum saatnya masuk; broker ini sedang distribusi.');
        var saatKeluar = avg ? ('Ambil untung bertahap di ' + fmtRpD(tickIDX(avg * 1.12)) + ' atau keluar jika close di bawah ' + fmtRpD(tickIDX(avg * 0.955)) + '.') : 'Keluar saat breakdown support terdekat.';
        return {
          code: c, buyVal: Number(b.buyVal.toFixed(2)), sellVal: Number(b.sellVal.toFixed(2)), netHold: net,
          estLotHold: avg > 0 ? Math.round((net * 1e9) / (avg * 100)) : 0, retentionPct: ret, avgBuyPrice: avg, floatingPct: flt,
          buyDays: b.buyDays, sellDays: b.sellDays, prediksi: pred, prediksiTone: tone,
          areaAkumEst: avg ? (fmtRpD(tickIDX(avg * 0.985)) + ' - ' + fmtRpD(tickIDX(avg * 1.015))) : '-',
          targetSellEst: avg ? tickIDX(avg * 1.12) : 0, saatMasuk: saatMasuk, saatKeluar: saatKeluar,
          alasan: net > 0 ? ('Masih simpan ' + ret + '% barang (' + fmtMD(net) + 'M) di avg ' + fmtRpD(avg) + '.') : ('Net keluar ' + fmtMD(Math.abs(net)) + 'M pada periode ini.')
        };
      }).sort(function (a, b) { return b.netHold - a.netHold; });
      var cum = 0;
      var dailySeries = Object.keys(dm).sort().map(function (dt) {
        var d = dm[dt]; d.net = Number((d.buy - d.sell).toFixed(2)); cum = Number((cum + d.net).toFixed(2));
        return { date: dt, buy: Number(d.buy.toFixed(2)), sell: Number(d.sell.toFixed(2)), net: d.net, cumNet: cum };
      });
      var netAll = Number((totB - totS).toFixed(2));
      var topH = brokers[0] && brokers[0].netHold > 0 ? brokers[0] : null;
      return {
        ok: true,
        data: {
          symbol: tSym, dateFrom: dFrom, dateTo: dTo,
          daysCount: dailySeries.length, hasManualData: manualRows.length > 0 && manualHasBroker,
          lastPrice: lp, totalBuyVal: Number(totB.toFixed(2)), totalSellVal: Number(totS.toFixed(2)),
          netHoldVal: netAll, mainPrediksi: netAll > 2 ? 'PREDIKSI AKUMULASI (SAATNYA MASUK)' : (netAll < -2 ? 'PREDIKSI DISTRIBUSI (SAATNYA KELUAR)' : 'NETRAL / KONSOLIDASI'),
          rekomendasiMasuk: topH ? topH.saatMasuk : 'Tunggu akumulasi broker utama lebih dominan.',
          rekomendasiKeluar: topH ? topH.saatKeluar : 'Keluar apabila harga menembus support.',
          dataSourceLabel: manualRows.length && !usedPub ? ('Broksum Terinput (' + manualRows.length + ' hari)') : 'Estimasi Arus Publik OHLCV (Mode Demo)',
          topHolder: topH, brokers: brokers, dailySeries: dailySeries
        }
      };
    }

    if (action === 'broksum.byBroker') {
      var bCode = String(p.brokerCode || 'ZP').toUpperCase().trim();
      var bInfo = BROKERS_IDX.find(function (x) { return x.code === bCode; }) || { code: bCode, nama: 'Broker ' + bCode, tipe: 'Umum' };
      var manualSyms = [];
      db.broksum.forEach(function (r) {
        if ((p.dateFrom && r.trade_date < p.dateFrom) || (p.dateTo && r.trade_date > p.dateTo)) return;
        if (String(r.top_buyers_json || '').indexOf('"' + bCode + '"') > -1 || String(r.top_sellers_json || '').indexOf('"' + bCode + '"') > -1) {
          var sU = String(r.symbol).toUpperCase();
          if (manualSyms.indexOf(sU) < 0) manualSyms.push(sU);
        }
      });
      var baseS = ['BBCA', 'BBRI', 'BMRI', 'BRIS', 'TLKM', 'ADRO', 'ANTM', 'PTBA', 'PGAS', 'BUMI', 'BRMS', 'DEWA'];
      var scanS = manualSyms.slice();
      baseS.forEach(function (s) { if (scanS.indexOf(s) < 0 && scanS.length < 12) scanS.push(s); });
      var emiten = [], dAgg = {}, totB2 = 0, totS2 = 0;
      scanS.forEach(function (sym) {
        var r = execOne('broksum.tracker', { symbol: sym, dateFrom: p.dateFrom, dateTo: p.dateTo, brokerCode: bCode }, token).data;
        if (!r || !r.brokers || !r.brokers.length) return;
        var b = r.brokers[0];
        totB2 += b.buyVal; totS2 += b.sellVal;
        emiten.push(Object.assign({}, b, { symbol: sym, capTier: TIER_MAP[sym] || 'MID_CAP', lastPrice: r.lastPrice }));
        (r.dailySeries || []).forEach(function (d) {
          if (!dAgg[d.date]) dAgg[d.date] = { date: d.date, buy: 0, sell: 0 };
          dAgg[d.date].buy += d.buy; dAgg[d.date].sell += d.sell;
        });
      });
      emiten.sort(function (a, b) { return b.netHold - a.netHold; });
      var c2 = 0;
      var ds2 = Object.keys(dAgg).sort().map(function (dt) {
        var d = dAgg[dt], net = Number((d.buy - d.sell).toFixed(2)); c2 = Number((c2 + net).toFixed(2));
        return { date: dt, buy: Number(d.buy.toFixed(2)), sell: Number(d.sell.toFixed(2)), net: net, cumNet: c2 };
      });
      var net2 = Number((totB2 - totS2).toFixed(2));
      var topP = emiten.length && emiten[0].netHold > 0 ? emiten[0] : null;
      var hasMan = manualSyms.length > 0;
      return {
        ok: true,
        data: {
          brokerCode: bCode, brokerName: bInfo.nama, brokerType: bInfo.tipe,
          dateFrom: p.dateFrom || (ds2[0] ? ds2[0].date : now.slice(0, 10)), dateTo: p.dateTo || now.slice(0, 10),
          totalBuyVal: Number(totB2.toFixed(2)), totalSellVal: Number(totS2.toFixed(2)), netHoldVal: net2,
          mainPrediksi: net2 > 3 ? 'BROKER AKTIF AKUMULASI' : (net2 < -3 ? 'BROKER AKTIF DISTRIBUSI' : 'ROTASI SEIMBANG'),
          topPick: topP, hasManualData: hasMan,
          dataSourceLabel: hasMan ? ('Gabungan Data Stockbit Terinput (' + manualSyms.length + ' emiten) + Estimasi Arus Publik') : ('Estimasi Arus Publik OHLCV (Tempel data Stockbit ' + bCode + ' untuk angka riil BEI)'),
          rekomendasiMasuk: topP ? ('Top akumulasi ' + bCode + ' di ' + topP.symbol + ': ' + topP.saatMasuk) : 'Belum ada emiten dengan akumulasi menonjol untuk broker ini.',
          rekomendasiKeluar: topP ? topP.saatKeluar : 'Hindari mengejar emiten yang sedang didistribusi broker ini.',
          emiten: emiten, dailySeries: ds2
        }
      };
    }

    if (action === 'stocks.recommend') {
      var mkS = String(p.market || 'SAHAM_ID').toUpperCase();
      var stS = String(p.style || 'SWING').toUpperCase();
      var tierS = String(p.capTier || 'ALL').toUpperCase();
      if (stS === 'BROKSUM') {
        var bList = db.broksum.filter(function (x) { return String(x.status_bandar).indexOf('ACCUMULATION') > -1; });
        if (p.syariahOnly) bList = bList.filter(function (x) { return !!SYARIAH[x.symbol]; });
        if (tierS !== 'ALL') bList = bList.filter(function (x) { return (TIER_MAP[x.symbol] || 'MID_CAP') === tierS; });
        return { ok: true, data: { style: 'BROKSUM', market: 'SAHAM_ID', items: bList } };
      }
      var listS = db.screener.filter(function (x) {
        if (x.market !== mkS) return false;
        if (x.direction !== 'BUY') return false;
        if (stS !== 'ALL' && x.trading_style !== stS) return false;
        if (tierS !== 'ALL' && (x.cap_tier || TIER_MAP[x.symbol] || 'MID_CAP') !== tierS) return false;
        if (p.syariahOnly && !x.is_syariah) return false;
        return true;
      });
      return { ok: true, data: { style: stS, market: mkS, items: listS } };
    }

    if (action === 'trades.list') {
      var prof = db.members.find(function (x) { return x.id === me.id; }) || db.members[0];
      var bal = (prof && prof.paper_balance !== undefined && prof.paper_balance !== null) ? Number(prof.paper_balance) : 100000000;
      var pTrades = db.trades.filter(function (x) { return !!x.is_paper_trade; });
      var inv = 0, openOrdVal = 0, openOrdC = 0, unPnl = 0, relPnl = 0, openC = 0, winC = 0, lossC = 0;
      pTrades.forEach(function (tr) {
        var mult = tr.market === 'SAHAM_ID' ? 100 : 1;
        var cost = Number(tr.entry_actual || 0) * Math.max(1, Number(tr.lot_size || 1)) * mult;
        var pnl = Number(tr.pnl_amount || 0);
        if (tr.status === 'RUNNING') {
          if (tr.is_pending_limit) { openOrdVal += cost; openOrdC++; }
          else { inv += cost; unPnl += pnl; openC++; }
        } else {
          relPnl += pnl;
          if (tr.status === 'TP_HIT' || (tr.status === 'CLOSED' && pnl > 0)) winC++;
          else if (tr.status === 'SL_HIT' || (tr.status === 'CLOSED' && pnl < 0)) lossC++;
        }
      });
      var evTot = winC + lossC;
      return {
        ok: true,
        data: {
          paperBalance: bal,
          paperSummary: {
            tradingBalance: bal, invested: inv, openOrdersVal: openOrdVal, openOrderCount: openOrdC, openCount: openC,
            unrealizedPnl: unPnl, pnlPct: inv > 0 ? Number(((unPnl / inv) * 100).toFixed(2)) : 0,
            marketValue: inv + unPnl, totalEquity: bal + openOrdVal + inv + unPnl, realizedPnl: relPnl,
            winCount: winC, lossCount: lossC, winRate: evTot > 0 ? Math.round((winC / evTot) * 100) : 0
          },
          realTrades: db.trades.filter(function (x) { return !x.is_paper_trade; }),
          paperTrades: pTrades
        }
      };
    }
    if (action === 'trades.create') {
      var entryPx = Number(p.entry || 0);
      var lotSz = Math.max(1, Math.floor(Number(p.lotSize || 1)));
      var mkTr = p.market || 'SAHAM_ID';
      var isLim = !!(p.isLimitOrder || String(p.orderType || '').toUpperCase() === 'LIMIT');
      var liveRefD = Number(p.currentPrice || 0);
      var dirD = p.direction || 'BUY';
      if (p.isPaperTrade && liveRefD > 0) {
        if (dirD !== 'SELL' && entryPx < liveRefD) isLim = true;
        else if (dirD === 'SELL' && entryPx > liveRefD) isLim = true;
      }
      var tpTgt = (p.tpTarget === 'TP2' || p.tpTarget === 'TP3') ? p.tpTarget : 'TP1';
      var multTr = mkTr === 'SAHAM_ID' ? 100 : 1;
      var orderCost = Number((entryPx * lotSz * multTr).toFixed(2));
      var profC = db.members.find(function (x) { return x.id === me.id; }) || db.members[0];
      if (p.isPaperTrade && profC) {
        var balC = Number(profC.paper_balance != null ? profC.paper_balance : 100000000);
        if (orderCost > balC) return { ok: false, error: { code: 'VALIDATION', message: 'Saldo Trading Balance tidak mencukupi.' } };
        profC.paper_balance = Number((balC - orderCost).toFixed(2));
      }
      var curPxC = isLim && Number(p.currentPrice || 0) > 0 ? Number(p.currentPrice) : entryPx;
      var nt = { id: 'TRD-' + Date.now(), user_id: me.id, signal_id: p.signalId || '', market: mkTr, symbol: String(p.symbol || '').toUpperCase(), direction: p.direction || 'BUY', entry_actual: entryPx, current_price: curPxC, lot_size: lotSz, sl: Number(p.sl || 0), tp1: Number(p.tp1 || 0), tp2: Number(p.tp2 || 0), tp3: Number(p.tp3 || 0), is_paper_trade: !!p.isPaperTrade, is_pending_limit: isLim, tp_target: tpTgt, alert_active: true, status: 'RUNNING', pnl_amount: 0, pnl_pct: 0, created_at: now };
      db.trades.unshift(nt);
      saveDB(db);
      return { ok: true, data: Object.assign({}, nt, { orderCost: orderCost, paperBalance: profC ? profC.paper_balance : null }) };
    }
    if (action === 'trades.update') {
      var uObj = db.trades.find(function (x) { return x.id === p.id; });
      if (!uObj || uObj.status !== 'RUNNING') return { ok: false, error: { code: 'VALIDATION', message: 'Posisi tidak ditemukan atau sudah ditutup.' } };
      var profU = db.members.find(function (x) { return x.id === me.id; }) || db.members[0];
      var multU = uObj.market === 'SAHAM_ID' ? 100 : 1;
      var oldCostU = Number(uObj.entry_actual || 0) * Math.max(1, Number(uObj.lot_size || 1)) * multU;
      var newEntryU = p.entry != null && Number(p.entry) > 0 ? Number(p.entry) : Number(uObj.entry_actual || 0);
      var newLotU = p.lotSize != null ? Math.max(1, Math.floor(Number(p.lotSize))) : Math.max(1, Number(uObj.lot_size || 1));
      var newCostU = newEntryU * newLotU * multU;
      var deltaU = Number((newCostU - oldCostU).toFixed(2));
      if (uObj.is_paper_trade && profU) {
        var balU = Number(profU.paper_balance != null ? profU.paper_balance : 100000000);
        if (deltaU > balU) return { ok: false, error: { code: 'VALIDATION', message: 'Saldo Trading Balance tidak cukup untuk menambah lot.' } };
        profU.paper_balance = Number((balU - deltaU).toFixed(2));
      }
      uObj.entry_actual = newEntryU;
      uObj.lot_size = newLotU;
      if (p.sl != null) uObj.sl = Math.max(0, Number(p.sl));
      if (p.tp1 != null) uObj.tp1 = Math.max(0, Number(p.tp1));
      if (p.tp2 != null) uObj.tp2 = Math.max(0, Number(p.tp2));
      if (p.tp3 != null) uObj.tp3 = Math.max(0, Number(p.tp3));
      if (p.tpTarget === 'TP1' || p.tpTarget === 'TP2' || p.tpTarget === 'TP3') uObj.tp_target = p.tpTarget;
      var diffU = uObj.direction === 'SELL' ? (newEntryU - Number(uObj.current_price || newEntryU)) : (Number(uObj.current_price || newEntryU) - newEntryU);
      uObj.pnl_amount = uObj.is_pending_limit ? 0 : Number((diffU * newLotU * multU).toFixed(2));
      uObj.pnl_pct = (!uObj.is_pending_limit && newEntryU > 0) ? Number(((diffU / newEntryU) * 100).toFixed(2)) : 0;
      saveDB(db);
      return { ok: true, data: Object.assign({}, uObj, { paperBalance: profU ? profU.paper_balance : null }) };
    }
    if (action === 'trades.refreshPrices') {
      var profRf = db.members.find(function (x) { return x.id === me.id; }) || db.members[0];
      var evs = [];
      var upd = 0;
      db.trades.forEach(function (tr) {
        if (tr.status !== 'RUNNING') return;
        var live = BASE_PRICE[tr.symbol] || tr.current_price || tr.entry_actual;
        var multR = tr.market === 'SAHAM_ID' ? 100 : 1;
        var lotR = Math.max(1, Number(tr.lot_size || 1));
        var entryR = Number(tr.entry_actual || 0);
        var costR = entryR * lotR * multR;
        if (tr.is_pending_limit) {
          tr.current_price = live;
          if (live <= entryR) {
            tr.is_pending_limit = false;
            evs.push({ event: 'LIMIT_FILLED', id: tr.id, symbol: tr.symbol, price: live, lot: lotR });
          }
          upd++;
          return;
        }
        var tpTgtPx = tr.tp_target === 'TP3' && tr.tp3 > 0 ? tr.tp3 : (tr.tp_target === 'TP2' && tr.tp2 > 0 ? tr.tp2 : tr.tp1);
        var diffR = tr.direction === 'SELL' ? (entryR - live) : (live - entryR);
        var pnlR = Number((diffR * lotR * multR).toFixed(2));
        tr.current_price = live;
        tr.pnl_amount = pnlR;
        tr.pnl_pct = entryR > 0 ? Number(((diffR / entryR) * 100).toFixed(2)) : 0;
        var hit = '';
        if (tr.sl > 0 && live <= tr.sl) hit = 'SL_HIT';
        else if (tpTgtPx > 0 && live >= tpTgtPx) hit = 'TP_HIT';
        if (hit) {
          tr.status = hit;
          tr.closed_at = now;
          if (tr.is_paper_trade && profRf) profRf.paper_balance = Number((Number(profRf.paper_balance || 0) + Math.max(0, costR + pnlR)).toFixed(2));
          evs.push({ event: hit, id: tr.id, symbol: tr.symbol, price: live, pnl: pnlR, pnlPct: tr.pnl_pct });
        }
        upd++;
      });
      saveDB(db);
      return { ok: true, data: { updated: upd, events: evs, paperBalance: profRf ? profRf.paper_balance : 100000000 } };
    }
    if (action === 'trades.close') {
      var tObj = db.trades.find(function (x) { return x.id === p.id; });
      var profCl = db.members.find(function (x) { return x.id === me.id; }) || db.members[0];
      if (tObj && tObj.status === 'RUNNING') {
        var clPx = tObj.is_pending_limit ? Number(tObj.entry_actual || 0) : Number(p.closePrice || tObj.current_price || tObj.entry_actual);
        var multCl = tObj.market === 'SAHAM_ID' ? 100 : 1;
        var costCl = Number(tObj.entry_actual || 0) * Math.max(1, Number(tObj.lot_size || 1)) * multCl;
        var diffCl = tObj.is_pending_limit ? 0 : (tObj.direction === 'SELL' ? (Number(tObj.entry_actual) - clPx) : (clPx - Number(tObj.entry_actual)));
        var pnlCl = Number((diffCl * Math.max(1, Number(tObj.lot_size || 1)) * multCl).toFixed(2));
        tObj.is_pending_limit = false;
        tObj.current_price = clPx;
        tObj.pnl_amount = pnlCl;
        tObj.pnl_pct = (!tObj.is_pending_limit && Number(tObj.entry_actual) > 0) ? Number(((diffCl / Number(tObj.entry_actual)) * 100).toFixed(2)) : 0;
        tObj.status = 'CLOSED';
        tObj.closed_at = now;
        if (tObj.is_paper_trade && profCl) {
          profCl.paper_balance = Number((Number(profCl.paper_balance || 0) + Math.max(0, costCl + pnlCl)).toFixed(2));
        }
        saveDB(db);
      }
      return { ok: true, data: { id: p.id, status: 'CLOSED', paperBalance: profCl ? profCl.paper_balance : null } };
    }
    if (action === 'paper.reset') {
      var amtR = Number(p && p.amount ? p.amount : 100000000);
      if (isNaN(amtR) || amtR < 100000) amtR = 100000000;
      amtR = Math.round(amtR);
      var profR = db.members.find(function (x) { return x.id === me.id; }) || db.members[0];
      var terpakaiR = 0;
      if (p && p.clearPositions) {
        db.trades = db.trades.filter(function (x) { return !(x.is_paper_trade && x.status === 'RUNNING'); });
      } else {
        db.trades.forEach(function (x) {
          if (x.is_paper_trade && x.status === 'RUNNING') {
            var multR2 = x.market === 'SAHAM_ID' ? 100 : 1;
            terpakaiR += Number(x.entry_actual || 0) * Math.max(1, Number(x.lot_size || 1)) * multR2;
          }
        });
      }
      var kasR = Math.max(0, Number((amtR - terpakaiR).toFixed(2)));
      if (profR) profR.paper_balance = kasR;
      saveDB(db);
      return { ok: true, data: { paperBalance: kasR, modalAwal: amtR, terpakai: terpakaiR } };
    }
    if (action === 'trades.delete') {
      var delIds = Array.isArray(p.ids) ? p.ids : (p.id ? [p.id] : []);
      var profD = db.members.find(function (x) { return x.id === me.id; }) || db.members[0];
      var refundD = 0;
      db.trades.forEach(function (x) {
        if (delIds.indexOf(x.id) > -1 && x.is_paper_trade && x.status === 'RUNNING') {
          var multD = x.market === 'SAHAM_ID' ? 100 : 1;
          refundD += Number(x.entry_actual || 0) * Math.max(1, Number(x.lot_size || 1)) * multD;
        }
      });
      if (profD && refundD > 0) profD.paper_balance = Number((Number(profD.paper_balance || 0) + refundD).toFixed(2));
      var beforeLen = db.trades.length;
      db.trades = db.trades.filter(function (x) { return delIds.indexOf(x.id) < 0; });
      saveDB(db);
      return { ok: true, data: { deleted: beforeLen - db.trades.length } };
    }
    if (action === 'history.list') {
      var evals = db.signals.filter(function (s) { return s.outcome === 'TP1' || s.outcome === 'TP2' || s.outcome === 'TP3' || s.outcome === 'SL'; });
      var wins = evals.filter(function (s) { return s.outcome !== 'SL'; }).length;
      return { ok: true, data: { stats: { total: db.signals.length, winRate: evals.length ? Math.round((wins / evals.length) * 100) : 0, tpHit: wins, slHit: evals.length - wins }, items: db.signals } };
    }
    if (action === 'history.delete') {
      var ids = p.ids || [p.id];
      db.signals = db.signals.filter(function (s) { return ids.indexOf(s.id) < 0; });
      saveDB(db);
      return { ok: true, data: { deleted: ids.length } };
    }
    if (action === 'watchlist.list') return { ok: true, data: db.watchlists };
    if (action === 'watchlist.save') {
      var ex = db.watchlists.find(function (wItem) { return wItem.symbol === p.symbol && wItem.market === p.market; });
      if (ex) { ex.notify_wa = !!p.notifyWa; ex.notify_tg = !!p.notifyTg; }
      else db.watchlists.unshift({ id: 'WTL-' + Date.now(), user_id: me.id, market: p.market || 'SAHAM_ID', symbol: String(p.symbol || '').toUpperCase(), notify_wa: p.notifyWa !== false, notify_tg: !!p.notifyTg, wa_number: p.waNumber || '' });
      saveDB(db);
      return { ok: true, data: { ok: true } };
    }
    if (action === 'watchlist.remove') {
      db.watchlists = db.watchlists.filter(function (x) { return x.id !== p.id; });
      saveDB(db);
      return { ok: true, data: { removed: true } };
    }

    // Admin actions
    if (action === 'admin.summary') {
      return {
        ok: true,
        data: {
          kpi: {
            totalMembers: db.members.length,
            pendingPayments: db.payments.filter(function (x) { return x.status === 'pending'; }).length,
            activeSubs: db.members.filter(function (x) { return x.status === 'active'; }).length,
            activeTrials: db.trials.filter(function (x) { return !x.is_revoked; }).length,
            globalWinRate: 74
          },
          recentLogs: db.logs.slice(0, 12),
          recentSignals: db.signals.slice(0, 8)
        }
      };
    }
    if (action === 'admin.payments') return { ok: true, data: db.payments };
    if (action === 'admin.paymentAction') {
      var payItem = db.payments.find(function (x) { return x.id === p.id; });
      if (payItem) {
        payItem.status = p.decision === 'approve' ? 'approved' : 'rejected';
        db.logs.unshift({ id: 'LOG-' + Date.now(), actor_id: me.id, actor_role: me.role, action: 'PAYMENT_' + payItem.status.toUpperCase(), details: payItem.username + ' - ' + payItem.plan_name, created_at: now });
        saveDB(db);
      }
      return { ok: true, data: { id: p.id } };
    }
    if (action === 'admin.members') return { ok: true, data: db.members };
    if (action === 'admin.memberAction') {
      var mb = db.members.find(function (x) { return x.id === p.id; });
      if (mb) {
        if (p.op === 'suspend') mb.status = mb.status === 'suspended' ? 'active' : 'suspended';
        else if (p.op === 'resetDevices') mb.devicesUsed = 0;
        else if (p.op === 'grantPlan') { mb.status = 'active'; mb.plan_name = p.planName || '1 Bulan'; }
        else if (p.op === 'delete') db.members = db.members.filter(function (x) { return x.id !== p.id; });
        saveDB(db);
      }
      return { ok: true, data: { ok: true } };
    }
    if (action === 'admin.trials') return { ok: true, data: db.trials };
    if (action === 'admin.createTrial') {
      var tc = { id: 'TRL-' + Date.now(), code: 'ET-' + Math.random().toString(36).slice(2, 6).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase(), plan_name: p.planName || '7 Hari', duration_days: 7, max_uses: Number(p.maxUses || 1), used_count: 0, expires_at: '2027-12-31', note: p.note || '', is_revoked: false, created_at: now };
      db.trials.unshift(tc);
      saveDB(db);
      return { ok: true, data: tc };
    }
    if (action === 'admin.revokeTrial') {
      var rt = db.trials.find(function (x) { return x.id === p.id; });
      if (rt) { rt.is_revoked = true; saveDB(db); }
      return { ok: true, data: { ok: true } };
    }
    if (action === 'admin.logs') return { ok: true, data: { logs: db.logs, signals: db.signals } };
    if (action === 'admin.secretsGet') return { ok: true, data: { rahasia: db.secrets, saklar: db.saklar } };
    if (action === 'admin.secretsSave') {
      Object.keys(p.rahasia || {}).forEach(function (k) {
        if (db.secrets[k] && p.rahasia[k]) {
          var v = String(p.rahasia[k]);
          db.secrets[k].ada = v !== '__HAPUS__';
          db.secrets[k].tampil = v === '__HAPUS__' ? '' : (v.slice(0, 4) + '••••••' + v.slice(-3));
        }
      });
      if (p.saklar) Object.assign(db.saklar, p.saklar);
      saveDB(db);
      return { ok: true, data: { ok: true } };
    }
    if (action === 'screener.refresh') return { ok: true, data: { updated: db.screener.length, waktu: now } };
    if (action === 'trades.refreshPrices') return { ok: true, data: { updated: db.trades.length } };
    if (action === 'history.evaluate') return { ok: true, data: { evaluated: true, waktu: now } };
    if (action === 'admin.clearCache') return { ok: true, data: { cleared: true } };
    if (action === 'admin.lockedMenusSave') {
      db.lockedMenus = Array.isArray(p.lockedMenus) ? p.lockedMenus : [];
      saveDB(db);
      return { ok: true, data: { lockedMenus: db.lockedMenus } };
    }
    if (action === 'admin.paymentConfigGet') {
      return {
        ok: true,
        data: {
          packages: db.packages || [
            { id: 'PKG-1B', nama: '1 Bulan', hari: 30, harga: 79000, hargaCoret: 99000, badge: 'Fleksibel', badgeTone: 'muted', aktif: true },
            { id: 'PKG-6B', nama: '6 Bulan', hari: 180, harga: 349000, hargaCoret: 474000, badge: 'Hemat 26%', badgeTone: 'bull', aktif: true }
          ],
          paymentConfig: db.paymentConfig || {
            enableQris: true, enableBank: true, qrisMerchant: 'EASYTRADER ID',
            qrisStaticPayload: '00020101021126570011ID.DANA.WWW011893600915300000000102090000000010303UMI51440014ID.CO.QRIS.WWW0215ID10200000000010303UMI5204599953033605802ID5913EASYTRADER ID6007JAKARTA6105123406304ABCD',
            useUniqueCode: true, adminWa: '',
            bankAccounts: [{ id: 'BNK-1', bank: 'BCA', noRek: '8820123456', atasNama: 'EasyTrader Indonesia', aktif: true }]
          },
          vouchers: db.vouchers || [{ id: 'VCH-1', code: 'HEMAT20', type: 'percent', value: 20, minAmount: 0, maxUses: 100, usedCount: 0, aktif: true }]
        }
      };
    }
    if (action === 'admin.paymentConfigSave') {
      if (Array.isArray(p.packages)) db.packages = p.packages;
      if (p.paymentConfig) db.paymentConfig = p.paymentConfig;
      if (Array.isArray(p.vouchers)) db.vouchers = p.vouchers;
      saveDB(db);
      return { ok: true, data: { saved: true } };
    }
    if (action === 'crm.list') return { ok: true, data: { kontak: db.crm, blasts: db.blasts, antrianPending: 0 } };
    if (action === 'crm.sync') {
      db.crm = db.members.map(function (m) { return { id: 'KTK-' + m.id, nama: m.nama, email: m.email, no_wa: m.no_wa, segmen: m.status === 'active' ? 'Member Aktif' : 'Expired', status_wa: 'Terdaftar', opt_out: false, jumlah_pesan: 0 }; });
      saveDB(db);
      return { ok: true, data: { totalMember: db.members.length, kontakBaru: 0 } };
    }
    if (action === 'crm.blast') {
      var bl = { id: 'BLW-' + Date.now(), judul: p.judul, sasaran: p.sasaran || 'Member Aktif', total: db.crm.length, status: 'Berjalan', tanggal: now };
      db.blasts.unshift(bl);
      saveDB(db);
      return { ok: true, data: { blastId: bl.id, totalAntrian: db.crm.length } };
    }
    return { ok: true, data: {} };
  }

  w.DemoEngine = {
    handle: function (req) {
      return new Promise(function (resolve) {
        setTimeout(function () {
          var t0 = Date.now();
          if (req.action === 'batch') {
            var calls = (req.payload && req.payload.calls) || [];
            resolve({ ok: true, success: true, data: calls.map(function (c) { return execOne(c.action, c.payload, req.token); }), ms: Date.now() - t0, v: '1.2.0-demo' });
            return;
          }
          var sesudah = req.payload && req.payload._sesudah;
          var res = execOne(req.action, req.payload, req.token);
          if (res.ok && sesudah && sesudah.length) {
            var tok = (res.data && res.data.token) || req.token;
            res.sesudah = sesudah.map(function (s) { return execOne(s[0], s[1], tok); });
          }
          res.success = res.ok;
          res.ms = Date.now() - t0;
          res.v = '1.2.0-demo';
          resolve(res);
        }, 45);
      });
    }
  };
})(window);
