'use strict';
/**
 * _analyzer.js - Mesin analisa teknikal deterministik EasyTrader versi Node.js asinkron
 * (paralel LTF + HTF via Promise.all -> ~180-380 ms di Vercel Singapore).
 */
const M = require('./_market');

function hitungEMA(arr, period) {
  if (!arr.length) return [];
  const k = 2 / (period + 1);
  const out = [arr[0]];
  for (let i = 1; i < arr.length; i++) out.push(arr[i] * k + out[i - 1] * (1 - k));
  return out;
}

function hitungVWAP(candles) {
  if (!candles || !candles.length) return 0;
  const slice = candles.slice(Math.max(0, candles.length - 20));
  let sumPV = 0, sumV = 0;
  for (let i = 0; i < slice.length; i++) {
    const tp = (slice[i].h + slice[i].l + slice[i].c) / 3;
    const v = Math.max(1, Number(slice[i].v || 0));
    sumPV += tp * v;
    sumV += v;
  }
  return sumV > 0 ? (sumPV / sumV) : slice[slice.length - 1].c;
}

function hitungRSI(closes, period) {
  period = period || 14;
  if (closes.length <= period) return 50;
  let gain = 0, loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) gain += d; else loss -= d;
  }
  let avgG = gain / period, avgL = loss / period;
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    avgG = (avgG * (period - 1) + (d > 0 ? d : 0)) / period;
    avgL = (avgL * (period - 1) + (d < 0 ? -d : 0)) / period;
  }
  if (avgL === 0) return 100;
  const rs = avgG / avgL;
  return Number((100 - 100 / (1 + rs)).toFixed(1));
}

function hitungMACD(closes) {
  const e12 = hitungEMA(closes, 12);
  const e26 = hitungEMA(closes, 26);
  const macdLine = closes.map((_, i) => e12[i] - e26[i]);
  const sigLine = hitungEMA(macdLine, 9);
  const n = macdLine.length - 1;
  const hist = macdLine[n] - sigLine[n];
  const prevHist = n > 0 ? (macdLine[n - 1] - sigLine[n - 1]) : hist;
  return { line: Number(macdLine[n].toFixed(4)), signal: Number(sigLine[n].toFixed(4)), hist: Number(hist.toFixed(4)), rising: hist > prevHist };
}

function hitungATR(candles, period) {
  period = period || 14;
  if (candles.length < 2) return 0;
  const trs = [];
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i], p = candles[i - 1];
    trs.push(Math.max(c.h - c.l, Math.abs(c.h - p.c), Math.abs(c.l - p.c)));
  }
  const sl = trs.slice(-period);
  return sl.reduce((s, v) => s + v, 0) / Math.max(1, sl.length);
}

function hitungPivotXABCD(cs) {
  if (!cs || cs.length < 15) return [];
  const len = cs.length;
  const seg = (from, to, pickMax) => {
    let bestIdx = from, bestVal = pickMax ? -Infinity : Infinity;
    for (let i = Math.max(0, from); i <= Math.min(len - 1, to); i++) {
      const val = pickMax ? cs[i].h : cs[i].l;
      if ((pickMax && val > bestVal) || (!pickMax && val < bestVal)) { bestVal = val; bestIdx = i; }
    }
    return { idx: bestIdx, price: bestVal };
  };
  const x = seg(Math.floor(len * 0.48), Math.floor(len * 0.62), true);
  const a = seg(Math.floor(len * 0.62), Math.floor(len * 0.74), false);
  const b = seg(Math.floor(len * 0.74), Math.floor(len * 0.84), true);
  const c = seg(Math.floor(len * 0.84), Math.floor(len * 0.92), false);
  const d = seg(Math.floor(len * 0.92), len - 1, true);
  return [
    { label: 'X', idx: x.idx, price: x.price },
    { label: 'A', idx: a.idx, price: a.price },
    { label: 'B', idx: b.idx, price: b.price },
    { label: 'C', idx: c.idx, price: c.price },
    { label: 'D', idx: d.idx, price: d.price }
  ];
}

function evaluasiCandleSet(market, candles, htfTrend, tfLabel, styleOpt, tvMetaOpt) {
  tfLabel = tfLabel || 'D1';
  const style = String(styleOpt || 'SWING').toUpperCase();
  const closes = candles.map((c) => c.c);
  const ema9 = hitungEMA(closes, 9);
  const ema20 = hitungEMA(closes, 20);
  const ema50 = hitungEMA(closes, 50);
  const ema200 = hitungEMA(closes, Math.min(200, closes.length));
  const vwap = hitungVWAP(candles);
  const rsi = hitungRSI(closes, 14);
  const macd = hitungMACD(closes);
  const atr = hitungATR(candles, 14);

  const n = closes.length - 1;
  const price = closes[n];
  const e9 = ema9[n], e20 = ema20[n], e50 = ema50[n], e200 = ema200[n];

  const volSlice = candles.slice(Math.max(0, n - 20), n);
  const avgVol = volSlice.reduce((s, c) => s + (c.v || 0), 0) / Math.max(1, volSlice.length);
  const rawRvol = avgVol > 0 ? (candles[n].v / avgVol) : 1;
  let rvol = Number(rawRvol.toFixed(2));
  if ((tfLabel === 'W1' || tfLabel === '1M') && rawRvol < 0.65) {
    if (tvMetaOpt && Number(tvMetaOpt.rvol || 0) > 0) rvol = Number(Number(tvMetaOpt.rvol).toFixed(2));
    else if (n > 0 && avgVol > 0 && candles[n - 1].v > 0) rvol = Number((candles[n - 1].v / avgVol).toFixed(2));
  }

  const recent = candles.slice(Math.max(0, n - 15), n + 1);
  const swingLow = Math.min(...recent.map((c) => c.l));
  const swingHigh = Math.max(...recent.map((c) => c.h));
  const prev10 = candles.slice(Math.max(0, n - 11), n);
  const prevHigh10 = prev10.length ? Math.max(...prev10.map((c) => c.h)) : price;
  const prevLow10 = prev10.length ? Math.min(...prev10.map((c) => c.l)) : price;
  const prevCloseHigh10 = prev10.length ? Math.max(...prev10.map((c) => c.c)) : price;
  const prevCloseLow10 = prev10.length ? Math.min(...prev10.map((c) => c.c)) : price;

  const candleBull = candles[n].c >= candles[n].o;
  const bosBull = price > prevCloseHigh10 || (candles[n].h > prevHigh10 && candleBull);
  const bosBear = price < prevCloseLow10 || (candles[n].l < prevLow10 && !candleBull);

  let bullScore = 0, bearScore = 0;
  if (price > e20 && e20 > e50) bullScore += 18;
  else if (price > e50) bullScore += 10;
  if (htfTrend === 'BULLISH' || (htfTrend === 'NEUTRAL' && price > e200)) bullScore += 12;

  if (price < e20 && e20 < e50) bearScore += 18;
  else if (price < e50) bearScore += 10;
  if (htfTrend === 'BEARISH' || (htfTrend === 'NEUTRAL' && price < e200)) bearScore += 12;

  const jarakKeEma20 = e20 > 0 ? Math.abs(price - e20) / e20 : 0;
  if (bosBull) bullScore += 15;
  if (jarakKeEma20 <= 0.035 && price >= e50 * 0.98) bullScore += 10;
  if (bosBear) bearScore += 15;
  if (jarakKeEma20 <= 0.035 && price <= e50 * 1.02) bearScore += 10;

  if (rsi >= 45 && rsi <= 68) bullScore += 12;
  else if (rsi > 68 && rsi <= 80 && bosBull) bullScore += 8;
  else if (rsi < 35) bullScore += 8;
  if (macd.hist > 0 || macd.rising) bullScore += 8;

  if (rsi >= 32 && rsi <= 55) bearScore += 12;
  else if (rsi >= 20 && rsi < 32 && bosBear) bearScore += 8;
  else if (rsi > 70) bearScore += 8;
  if (macd.hist < 0 || !macd.rising) bearScore += 8;

  if (candleBull) bullScore += 7;
  if (rvol >= 1.3 && candleBull) bullScore += 8;
  else if (rvol >= 1.0 && candleBull) bullScore += 4;
  if (!candleBull) bearScore += 7;
  if (rvol >= 1.3 && !candleBull) bearScore += 8;
  else if (rvol >= 1.0 && !candleBull) bearScore += 4;

  const atrPct = price > 0 ? (atr / price) * 100 : 0;
  if (atrPct >= 0.4 && atrPct <= 8.0) { bullScore += 10; bearScore += 10; }
  else { bullScore += 5; bearScore += 5; }

  const lastRng = Math.max(candles[n].h - candles[n].l, price * 0.002);
  const closeStrength = (candles[n].c - candles[n].l) / lastRng;
  const aboveVwap = vwap > 0 && price >= vwap;
  if (style === 'BSJP' && closeStrength >= 0.70 && candleBull && rvol >= 1.2) bullScore = Math.min(96, bullScore + 10);
  if (style === 'BPJS') {
    if (aboveVwap && price >= e9 && candleBull && rvol >= 1.2) bullScore = Math.min(96, bullScore + 12);
    else if (!aboveVwap) bullScore = Math.max(0, bullScore - 8);
  }
  if (style === 'SCALPING' || style === 'DAYTRADE') {
    if (aboveVwap && price >= e9 && e9 >= e20) bullScore = Math.min(96, bullScore + 8);
    if (!aboveVwap && price <= e9 && e9 <= e20) bearScore = Math.min(96, bearScore + 8);
  }

  let direction = 'WAIT', score = Math.max(bullScore, bearScore);
  if (market === 'SAHAM_ID') {
    score = bullScore;
    direction = score >= 60 ? 'BUY' : 'WAIT';
  } else {
    if (bullScore >= bearScore && bullScore >= 60) { direction = 'BUY'; score = bullScore; }
    else if (bearScore > bullScore && bearScore >= 60) { direction = 'SELL'; score = bearScore; }
    else { direction = 'WAIT'; score = Math.max(bullScore, bearScore); }
  }

  const grade = score >= 75 ? 'A' : (score >= 60 ? 'B' : '-');
  const isLimit = jarakKeEma20 > 0.012;
  const executionType = direction === 'WAIT' ? 'WAIT' : (isLimit ? 'LIMIT' : 'MARKET');
  const statusLabel = direction === 'WAIT'
    ? 'BELUM ADA SETUP'
    : (isLimit ? 'TUNGGU AREA ENTRY (LIMIT) · ' + direction : 'ENTRY HARGA PASAR (MARKET) · ' + direction);

  const fibSlice = candles.slice(Math.max(0, n - 25), n + 1);
  const fibHigh = Math.max(...fibSlice.map((c) => c.h));
  const fibLow = Math.min(...fibSlice.map((c) => c.l));
  const fibDiff = Math.max(fibHigh - fibLow, price * 0.01);
  const fibLevels = {
    swingHigh: M.bulatkanHarga(market, fibHigh),
    swingLow: M.bulatkanHarga(market, fibLow),
    f382: M.bulatkanHarga(market, fibHigh - fibDiff * 0.382),
    f500: M.bulatkanHarga(market, fibHigh - fibDiff * 0.500),
    f618: M.bulatkanHarga(market, fibHigh - fibDiff * 0.618),
    f786: M.bulatkanHarga(market, fibHigh - fibDiff * 0.786)
  };

  const safeAtr = atr > 0 ? atr : price * 0.02;
  let entry = price, sl = price, tp1 = price, tp2 = price, tp3 = price;
  if (direction === 'BUY' || direction === 'WAIT') {
    if (style === 'BSJP') {
      entry = M.bulatkanHarga(market, price);
      sl = M.bulatkanHarga(market, entry * 0.98);
      tp1 = M.bulatkanHarga(market, entry * 1.025);
      tp2 = M.bulatkanHarga(market, entry * 1.045);
      tp3 = M.bulatkanHarga(market, entry * 1.07);
    } else if (style === 'BPJS') {
      entry = M.bulatkanHarga(market, price);
      sl = M.bulatkanHarga(market, entry * 0.982);
      tp1 = M.bulatkanHarga(market, entry * 1.025);
      tp2 = M.bulatkanHarga(market, entry * 1.045);
      tp3 = M.bulatkanHarga(market, entry * 1.065);
    } else if (style === 'POSITION') {
      entry = M.bulatkanHarga(market, isLimit ? ((price + e20) / 2) : price);
      let slPos = Math.min(swingLow - 0.5 * safeAtr, entry - 1.85 * safeAtr);
      if (slPos >= entry) slPos = entry - 1.85 * safeAtr;
      sl = M.bulatkanHarga(market, Math.max(entry * 0.80, slPos));
      const riskP = Math.max(entry - sl, safeAtr * 0.8);
      tp1 = M.bulatkanHarga(market, entry + riskP * 2.0);
      tp2 = M.bulatkanHarga(market, entry + riskP * 4.0);
      tp3 = M.bulatkanHarga(market, entry + riskP * 6.5);
    } else {
      entry = M.bulatkanHarga(market, isLimit ? ((price + e20) / 2) : price);
      let slRaw = Math.min(swingLow - 0.3 * safeAtr, entry - 1.25 * safeAtr);
      if (slRaw >= entry) slRaw = entry - 1.25 * safeAtr;
      sl = M.bulatkanHarga(market, Math.max(entry * 0.88, slRaw));
      const risk = Math.max(entry - sl, safeAtr * 0.5);
      tp1 = M.bulatkanHarga(market, entry + risk * 1.5);
      tp2 = M.bulatkanHarga(market, entry + risk * 3.0);
      tp3 = M.bulatkanHarga(market, entry + risk * 5.0);
    }
  } else {
    entry = M.bulatkanHarga(market, isLimit ? ((price + e20) / 2) : price);
    const atrMultS = style === 'POSITION' ? 1.85 : 1.25;
    const slBear = Math.max(swingHigh + 0.3 * safeAtr, entry + atrMultS * safeAtr);
    sl = M.bulatkanHarga(market, Math.min(entry * (style === 'POSITION' ? 1.20 : 1.12), slBear));
    const riskS = Math.max(sl - entry, safeAtr * 0.5);
    tp1 = M.bulatkanHarga(market, entry - riskS * (style === 'POSITION' ? 2.0 : 1.5));
    tp2 = M.bulatkanHarga(market, entry - riskS * (style === 'POSITION' ? 4.0 : 3.0));
    tp3 = M.bulatkanHarga(market, entry - riskS * (style === 'POSITION' ? 6.5 : 5.0));
  }

  const maxRecentVol = Math.max(...candles.slice(Math.max(0, n - 10), n + 1).map((c) => c.v || 0));
  const whaleAvgRatio = avgVol > 0 ? Number((maxRecentVol / avgVol).toFixed(1)) : 1.0;
  const fmtL = (v) => market === 'SAHAM_ID' ? M.fmtRp(v) : String(v);
  const exitRule = style === 'BSJP'
    ? `Strategi BSJP: Antre beli menjelang penutupan (15:45-15:55 WIB) di sekitar ${fmtL(entry)}, jual bertahap besok pagi (09:05-09:30 WIB) di TP1 ${fmtL(tp1)} / TP2 ${fmtL(tp2)}. Disiplin Cut Loss bila turun di bawah ${fmtL(sl)}.`
    : (style === 'BPJS'
      ? `Strategi BPJS (H1 + VWAP): Masuk saat momentum pagi di atas VWAP ${fmtL(M.bulatkanHarga(market, vwap))} sekitar ${fmtL(entry)}, amankan profit sebelum penutupan sore di TP1 ${fmtL(tp1)} / TP2 ${fmtL(tp2)}. Cut Loss ketat di bawah ${fmtL(sl)}.`
      : (style === 'POSITION'
        ? `Strategi Position (Minggu-Bulanan): Akumulasi bertahap dekat ${fmtL(entry)} dengan horizon beberapa minggu hingga bulanan. Batal jika candle mingguan (W1) close di bawah SL ${fmtL(sl)}. Kunci profit bertahap di TP1 (${fmtL(tp1)}) hingga TP3 (${fmtL(tp3)}).`
        : (style === 'SWING' && direction === 'BUY'
          ? `Strategi Swing (1-5 Hari): Masuk di area ${fmtL(entry)} dengan target 1-5 hari bursa menuju TP1 (${fmtL(tp1)}) / TP2 (${fmtL(tp2)}). Signal batal bila candle ${tfLabel} close di bawah SL ${fmtL(sl)}; pindahkan SL ke breakeven setelah TP1 tercapai.`
          : (direction === 'BUY'
            ? `Signal batal bila candle ${tfLabel} close di bawah SL ${fmtL(sl)}. Setelah TP1 (${fmtL(tp1)}) tercapai, pindahkan SL ke harga Entry (breakeven) untuk mengamankan modal.`
            : (direction === 'SELL'
              ? `Signal batal bila candle ${tfLabel} close di atas SL ${fmtL(sl)}. Setelah TP1 (${fmtL(tp1)}) tercapai, pindahkan SL ke harga Entry (breakeven).`
              : `Belum ada setup aktif. Pantau reaksi harga di area Fib 0.5 (${fmtL(fibLevels.f500)}) atau Fib 0.618 (${fmtL(fibLevels.f618)}).`)))));

  const reasonsAwam = [];
  const isIntraday = (style === 'SCALPING' || style === 'DAYTRADE' || style === 'BPJS');
  if (direction === 'BUY') {
    reasonsAwam.push(`Tren utama searah: harga berada di atas ${isIntraday ? `EMA9 (${fmtL(M.bulatkanHarga(market, e9))}), VWAP (${fmtL(M.bulatkanHarga(market, vwap))}) & ` : ''}EMA20 (${fmtL(M.bulatkanHarga(market, e20))}) / EMA50 (${fmtL(M.bulatkanHarga(market, e50))}).`);
    reasonsAwam.push(`Momentum: RSI(14) di level ${rsi} dengan MACD histogram ${macd.hist >= 0 ? 'positif' : 'mulai membaik'} dan ATR ${atrPct.toFixed(2)}% dari harga.`);
    reasonsAwam.push(`Struktur pasar: ${bosBull ? 'Break of Structure (BOS) bullish terkonfirmasi.' : 'Struktur konsolidasi sehat di atas area support.'}`);
    reasonsAwam.push(`Konfirmasi volume: RVOL ${rvol}x rata-rata (puncak Whale Volume ${whaleAvgRatio}x avg).`);
    reasonsAwam.push(`Area entry ${executionType}: ${fmtL(entry)} dengan SL terukur di ${fmtL(sl)} serta target bertingkat ${style === 'POSITION' ? 'RR 2 / 4 / 6.5 (Minggu-Bulanan).' : 'RR 1.5 / 3 / 5.'}`);
  } else if (direction === 'SELL') {
    reasonsAwam.push(`Tren turun dominan: harga ditutup di bawah EMA20 (${fmtL(M.bulatkanHarga(market, e20))}) & EMA50 (${fmtL(M.bulatkanHarga(market, e50))}).`);
    reasonsAwam.push(`Momentum melemah: RSI(14) ${rsi} dengan MACD histogram negatif dan ATR ${atrPct.toFixed(2)}%.`);
    reasonsAwam.push(`Struktur pasar: ${bosBear ? 'Break of Structure (BOS) bearish terdeteksi.' : 'Tekanan jual konsisten di bawah resistance.'}`);
    reasonsAwam.push(`Konfirmasi volume: RVOL ${rvol}x rata-rata (puncak volume ${whaleAvgRatio}x avg).`);
  } else {
    reasonsAwam.push(`Kondisi tren belum cukup kuat untuk rekomendasi beli pada aset ini${market === 'SAHAM_ID' ? ' (aturan khusus IDX hanya arah BUY)' : ''}.`);
    reasonsAwam.push(`Posisi RSI(14) saat ini ${rsi}, VWAP ${fmtL(M.bulatkanHarga(market, vwap))} dengan volume ${rvol}x rata-rata. Tunggu pantulan di area support atau breakout terkonfirmasi.`);
  }

  return {
    direction, executionType, statusLabel, grade, score, entry, sl, tp1, tp2, tp3,
    fibLevels, exitRule, whaleAvgRatio, reasonsAwam,
    summaryTeknis: `EMA9:${M.bulatkanHarga(market, e9)} | EMA20:${M.bulatkanHarga(market, e20)} | EMA50:${M.bulatkanHarga(market, e50)} | VWAP:${M.bulatkanHarga(market, vwap)} | RSI14:${rsi} | MACD:${macd.hist} | ATR:${atrPct.toFixed(2)}% | RVOL:${rvol}x | HTF:${htfTrend}`,
    indicators: {
      ema9: M.bulatkanHarga(market, e9), ema20: M.bulatkanHarga(market, e20), ema50: M.bulatkanHarga(market, e50),
      ema200: M.bulatkanHarga(market, e200), vwap: M.bulatkanHarga(market, vwap), rsi, macdHist: macd.hist,
      atrPct: Number(atrPct.toFixed(2)), rvol, bosBull, bosBear
    }
  };
}

function jalankanBacktestRingan(candles, market) {
  if (!candles || candles.length < 40) {
    return {
      sample: 0, winRate: 0, hitRate: 0, tpHit: 0, slHit: 0,
      note: 'Data historis belum mencukupi untuk mini-backtest pada timeframe ini.'
    };
  }
  const closes = candles.map((c) => c.c);
  const ema20 = hitungEMA(closes, 20);
  let wins = 0, losses = 0;
  for (let i = 22; i < candles.length - 6; i += 3) {
    if (closes[i] > ema20[i] && closes[i] > closes[i - 1]) {
      const en = closes[i], sl = en * 0.96, tp = en * 1.05;
      for (let j = i + 1; j <= Math.min(candles.length - 1, i + 7); j++) {
        if (candles[j].l <= sl) { losses++; break; }
        if (candles[j].h >= tp) { wins++; break; }
      }
    }
  }
  const total = wins + losses;
  const wr = total > 0 ? Math.round((wins / total) * 100) : 0;
  return {
    sample: total, winRate: wr, hitRate: wr, tpHit: wins, slHit: losses,
    note: total > 0
      ? `Dari ${total} sinyal pantulan EMA20 historis terakhir, ${wins} mencapai target profit (+5%) dan ${losses} menyentuh SL (-4%).`
      : 'Belum ada sinyal historis yang memenuhi syarat EMA20 pada rentang candle ini.'
  };
}

async function jalankanAnalisaTeknikal(p) {
  const market = String(p.market || 'SAHAM_ID').toUpperCase();
  const symbol = String(p.symbol || 'BBCA').toUpperCase().replace('.JK', '').trim();
  const style = String(p.style || 'SWING').toUpperCase();
  const tfMap = {
    SCALPING: { ltf: 'M15', htf: 'H1' },
    DAYTRADE: { ltf: 'H1',  htf: 'D1' },
    BSJP:     { ltf: 'D1',  htf: 'W1' },
    BPJS:     { ltf: 'H1',  htf: 'D1' },
    SWING:    { ltf: 'D1',  htf: 'W1' },
    POSITION: { ltf: 'W1',  htf: '1M' }
  };
  let pairTF = tfMap[style] || { ltf: 'D1', htf: 'W1' };
  if (p.timeframe) pairTF = { ltf: String(p.timeframe).toUpperCase(), htf: pairTF.htf };

  let [feedLTF, feedHTF] = await Promise.all([
    M.fetchOHLCV(market, symbol, pairTF.ltf, !!p.paksaSegar),
    M.fetchOHLCV(market, symbol, pairTF.htf, false)
  ]);

  if ((!feedLTF || !feedLTF.candles || feedLTF.candles.length < 20) && (pairTF.ltf === 'M15' || pairTF.ltf === 'H1')) {
    feedLTF = await M.fetchOHLCV(market, symbol, 'D1', !!p.paksaSegar);
    pairTF = { ltf: 'D1', htf: 'W1' };
  }
  if (!feedLTF || !feedLTF.candles || feedLTF.candles.length < 15) {
    const err = new Error('Data pasar untuk ' + symbol + ' (' + market + ') tidak ditemukan atau belum tersedia.');
    err.code = 'DATA_NOT_FOUND';
    throw err;
  }

  const candles = feedLTF.candles.map((c) => Object.assign({}, c));
  const lastCandle = candles[candles.length - 1];
  const prevCandle = candles[candles.length - 2] || lastCandle;
  const tvMeta = feedLTF.tvMeta || null;
  if (tvMeta && tvMeta.close > 0) {
    lastCandle.c = tvMeta.close;
    if (tvMeta.high > lastCandle.h) lastCandle.h = tvMeta.high;
    if (tvMeta.low > 0 && tvMeta.low < lastCandle.l) lastCandle.l = tvMeta.low;
  }

  let htfTrend = 'NEUTRAL';
  if (feedHTF && feedHTF.candles && feedHTF.candles.length >= 20) {
    const hc = feedHTF.candles.map((c) => c.c);
    const he20 = hitungEMA(hc, 20), he50 = hitungEMA(hc, 50);
    const lastH = hc[hc.length - 1];
    if (lastH > he20[he20.length - 1] && he20[he20.length - 1] >= he50[he50.length - 1]) htfTrend = 'BULLISH';
    else if (lastH < he20[he20.length - 1] && he20[he20.length - 1] <= he50[he50.length - 1]) htfTrend = 'BEARISH';
  }

  const evaluasi = evaluasiCandleSet(market, candles, htfTrend, pairTF.ltf, style, tvMeta);
  const fundamental = M.ambilFundamentalRingkas(market, symbol, tvMeta);
  const backtest = jalankanBacktestRingan(candles, market);
  const changePct = tvMeta && tvMeta.changePct != null
    ? tvMeta.changePct
    : (prevCandle.c > 0 ? Number((((lastCandle.c - prevCandle.c) / prevCandle.c) * 100).toFixed(2)) : 0);

  const closes = candles.map((c) => c.c);
  const ema20Arr = hitungEMA(closes, 20);
  const ema50Arr = hitungEMA(closes, 50);
  const startIdx = Math.max(0, candles.length - 45);
  const chartCandles = [];
  for (let i = startIdx; i < candles.length; i++) {
    chartCandles.push({
      t: candles[i].t,
      o: M.bulatkanHarga(market, candles[i].o),
      h: M.bulatkanHarga(market, candles[i].h),
      l: M.bulatkanHarga(market, candles[i].l),
      c: M.bulatkanHarga(market, candles[i].c),
      v: candles[i].v,
      ema20: M.bulatkanHarga(market, ema20Arr[i]),
      ema50: M.bulatkanHarga(market, ema50Arr[i])
    });
  }

  return {
    market, symbol,
    companyName: feedLTF.companyName || symbol,
    capTier: M.tierSaham(symbol, tvMeta ? tvMeta.marketCap : 0, market),
    sector: (tvMeta && tvMeta.sector) ? tvMeta.sector : M.normalisasiSektor('', symbol),
    currency: feedLTF.currency || (market === 'SAHAM_ID' ? 'IDR' : 'USD'),
    tradingStyle: style,
    timeframe: pairTF.ltf,
    htf: pairTF.htf,
    htfTrend,
    lastPrice: M.bulatkanHarga(market, lastCandle.c),
    changePct,
    direction: evaluasi.direction,
    executionType: evaluasi.executionType,
    statusLabel: evaluasi.statusLabel,
    grade: evaluasi.grade,
    score: evaluasi.score,
    entry: evaluasi.entry,
    sl: evaluasi.sl,
    tp1: evaluasi.tp1,
    tp2: evaluasi.tp2,
    tp3: evaluasi.tp3,
    fibLevels: evaluasi.fibLevels,
    xabcd: hitungPivotXABCD(chartCandles),
    exitRule: evaluasi.exitRule,
    whaleAvgRatio: evaluasi.whaleAvgRatio,
    indicators: evaluasi.indicators,
    reasonsAwam: evaluasi.reasonsAwam,
    summaryAwam: evaluasi.reasonsAwam.join(' '),
    summaryTeknis: evaluasi.summaryTeknis,
    dataSource: feedLTF.source,
    delayed: !!feedLTF.delayed,
    isSyariah: !!M.SAHAM_SYARIAH_IDX[symbol],
    fundamental,
    corporateAlert: feedLTF.corporateAlert || null,
    newsAlert: null,
    backtest,
    chartCandles
  };
}

async function bandingkanEmiten(p) {
  const market = String(p.market || 'SAHAM_ID').toUpperCase();
  const style = String(p.style || 'SWING').toUpperCase();
  const raw = Array.isArray(p.symbols) ? p.symbols : String(p.symbols || 'BBCA,BBRI').split(/[\s,;]+/);
  const syms = [];
  raw.forEach((s) => {
    const clean = String(s || '').toUpperCase().replace('.JK', '').trim();
    if (clean && syms.indexOf(clean) < 0 && syms.length < 3) syms.push(clean);
  });
  if (syms.length < 2) {
    const err = new Error('Masukkan minimal 2 emiten untuk dibandingkan (maks 3 emiten).');
    err.code = 'VALIDATION';
    throw err;
  }
  const results = await Promise.all(syms.map((sym) => jalankanAnalisaTeknikal({ market, symbol: sym, style }).catch(() => null)));
  const items = results.filter(Boolean).map((r) => {
    const riskPct = r.entry > 0 ? Number((Math.abs(r.entry - r.sl) / r.entry * 100).toFixed(2)) : 0;
    const rewardPct = r.entry > 0 ? Number((Math.abs(r.tp1 - r.entry) / r.entry * 100).toFixed(2)) : 0;
    return {
      symbol: r.symbol, companyName: r.companyName, market: r.market, currency: r.currency,
      capTier: r.capTier, sector: r.sector, isSyariah: r.isSyariah,
      lastPrice: r.lastPrice, changePct: r.changePct, direction: r.direction,
      statusLabel: r.statusLabel, grade: r.grade, score: r.score,
      entry: r.entry, sl: r.sl, tp1: r.tp1, tp2: r.tp2, tp3: r.tp3,
      riskPct, rewardPct, rr: riskPct > 0 ? Number((rewardPct / riskPct).toFixed(2)) : 0,
      rsi: r.indicators ? r.indicators.rsi : 50,
      rvol: r.indicators ? r.indicators.rvol : 1,
      htfTrend: r.htfTrend, fundamental: r.fundamental, backtest: r.backtest,
      summaryAwam: r.reasonsAwam ? r.reasonsAwam[0] : ''
    };
  });
  items.sort((a, b) => (b.score - a.score) || ((b.direction === 'BUY' ? 1 : 0) - (a.direction === 'BUY' ? 1 : 0)));
  return { market, style, items, winner: items[0] || null, updatedAt: M.waktuWIB() };
}

module.exports = { jalankanAnalisaTeknikal, bandingkanEmiten };
