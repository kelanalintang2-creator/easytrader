'use strict';
/**
 * api/rpc.js - Vercel Serverless Function (Singapore sin1) langsung ke Supabase & Data Pasar Publik.
 * Menghilangkan cold-start GAS (~80-150 ms per klik menu), 100% kompatibel dengan token sesi HMAC GAS.
 * Aksi khusus Google Workspace (Drive upload, MailApp, Script Properties) otomatis diarahkan ke GAS.
 */
const crypto = require('crypto');
const M = require('./_market');
const AN = require('./_analyzer');

const SESI_JAM = 24;
const ADMIN_ROLES = ['admin', 'superadmin'];

function galat(code, message) {
  const e = new Error(message || 'Terjadi kesalahan.');
  e.code = code || 'SERVER';
  return e;
}

function normalisasiUrlSupabase(raw) {
  let u = String(raw || '').trim();
  if (!u) return '';
  const mDash = u.match(/supabase\.com\/dashboard\/project\/([a-z0-9]+)/i);
  if (mDash) return 'https://' + mDash[1] + '.supabase.co';
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  const mOrig = u.match(/^(https?:\/\/[^\/\s?#]+)/i);
  return mOrig ? mOrig[1].replace(/\/+$/, '') : u.replace(/\/+$/, '');
}

function getEnvCfg() {
  const supaUrl = normalisasiUrlSupabase(process.env.SUPABASE_URL);
  const supaKey = String(process.env.SUPABASE_SERVICE_KEY || '').trim();
  const sessionSecret = String(process.env.SESSION_SECRET || '').trim();
  return { supaUrl, supaKey, sessionSecret, ready: !!(supaUrl && supaKey && sessionSecret) };
}

// ============================================================================
// 1. KRIPTOGRAFI & TOKEN SESI STATELESS (100% IDENTIK DENGAN Core.gs)
// ============================================================================
function samaAman(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function hmacSign(str, secret) {
  return crypto.createHmac('sha256', secret).update(String(str), 'utf8').digest('base64url');
}

function hashPass(pass, salt) {
  let h = String(pass);
  for (let i = 0; i < 300; i++) {
    h = crypto.createHmac('sha256', String(salt)).update(h + String(salt), 'utf8').digest('base64');
  }
  return h;
}

function buatTokenSesi(user, deviceHash, secret) {
  const now = Date.now();
  const payload = {
    u: user.id, un: user.username, r: user.role, n: user.nama || user.username,
    d: deviceHash || '', i: now, x: now + SESI_JAM * 3600000
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  return body + '.' + hmacSign(body, secret);
}

function verifikasiToken(token, secret, sesiOut) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length !== 2 || !samaAman(hmacSign(parts[0], secret), parts[1])) return null;
    const p = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    if (!p.x || p.x < Date.now()) return null;
    if (sesiOut && (p.x - Date.now()) < (SESI_JAM * 1800000)) {
      sesiOut.tokenBaru = buatTokenSesi({ id: p.u, username: p.un, role: p.r, nama: p.n }, p.d, secret);
    }
    return { id: p.u, username: p.un, role: p.r, nama: p.n, deviceHash: p.d, exp: p.x };
  } catch (e) {
    return null;
  }
}

function acak(n) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(n);
  let s = '';
  for (let i = 0; i < n; i++) s += chars[bytes[i] % chars.length];
  return s;
}

function genId(pref) {
  return pref + '-' + Date.now().toString(36).toUpperCase() + acak(4);
}

// ============================================================================
// 2. KLIEN REST SUPABASE ASINKRON (LANGSUNG SINGAPORE <-> SINGAPORE)
// ============================================================================
async function supaReq(cfg, method, path, body, extraHeaders) {
  const headers = Object.assign({
    apikey: cfg.supaKey,
    Authorization: 'Bearer ' + cfg.supaKey
  }, extraHeaders || {});
  const opts = { method: method.toUpperCase(), headers };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(cfg.supaUrl + '/rest/v1/' + path, opts);
  const text = await res.text();
  if (!res.ok) throw galat('DB_ERROR', 'Supabase HTTP ' + res.status + ': ' + text.slice(0, 220));
  return text ? JSON.parse(text) : null;
}

async function supaSelectAll(cfg, table, queryOpt) {
  const q = queryOpt ? ('&' + queryOpt) : '';
  const rows = [];
  for (let page = 0; page < 5; page++) {
    const off = page * 1000;
    const chunk = await supaReq(cfg, 'GET', `${encodeURIComponent(table)}?select=*${q}&limit=1000`, undefined, { Range: `${off}-${off + 999}` });
    if (!Array.isArray(chunk) || !chunk.length) break;
    rows.push(...chunk);
    if (chunk.length < 1000) break;
  }
  return rows;
}

// ============================================================================
// 3. HELPER PAPER TRADE (AUTO-BUY LIMIT, AUTO-SL/TP, SALDO, & REKAP)
// ============================================================================
function parseTradeMeta(tr) {
  const raw = String((tr && tr.signal_id) || '');
  const isPendingLimit = raw.indexOf('LIMIT_PENDING|') > -1;
  const mTp = raw.match(/TP_TGT:(TP[123])/);
  const tpTarget = mTp ? mTp[1] : 'TP1';
  const base = raw.replace(/LIMIT_PENDING\|/g, '').replace(/TP_TGT:TP[123]\|/g, '');
  return { isPendingLimit, tpTarget, baseSignalId: base };
}

function encodeTradeMeta(baseSignalId, isPendingLimit, tpTarget) {
  const cleanBase = String(baseSignalId || '').replace(/LIMIT_PENDING\|/g, '').replace(/TP_TGT:TP[123]\|/g, '');
  const tgt = (tpTarget === 'TP2' || tpTarget === 'TP3') ? tpTarget : 'TP1';
  return (isPendingLimit ? 'LIMIT_PENDING|' : '') + (tgt !== 'TP1' ? ('TP_TGT:' + tgt + '|') : '') + cleanBase;
}

function hiasTrade(tr) {
  if (!tr) return tr;
  const m = parseTradeMeta(tr);
  return Object.assign({}, tr, { is_pending_limit: m.isPendingLimit, tp_target: m.tpTarget });
}

function hargaTargetTP(tr) {
  const m = parseTradeMeta(tr);
  const tp1 = Number(tr.tp1 || 0), tp2 = Number(tr.tp2 || 0), tp3 = Number(tr.tp3 || 0);
  if (m.tpTarget === 'TP3' && tp3 > 0) return tp3;
  if (m.tpTarget === 'TP2' && tp2 > 0) return tp2;
  return tp1;
}

async function bacaSaldoPaper(cfg, userId, paperTradesOpt) {
  const [profs, sets] = await Promise.all([
    supaReq(cfg, 'GET', `profiles?select=id,paper_balance&id=eq.${encodeURIComponent(userId)}&limit=1`),
    supaReq(cfg, 'GET', `app_settings?select=key,value&key=eq.${encodeURIComponent('PAPER_BAL_' + userId)}&limit=1`)
  ]);
  const prof = Array.isArray(profs) && profs[0];
  if (prof && prof.paper_balance !== '' && prof.paper_balance !== null && prof.paper_balance !== undefined) {
    const n = Number(prof.paper_balance);
    if (!isNaN(n)) return n;
  }
  const st = Array.isArray(sets) && sets[0];
  if (st && st.value !== '' && st.value !== null && st.value !== undefined) {
    const ns = Number(st.value);
    if (!isNaN(ns)) return ns;
  }
  const pTrs = paperTradesOpt || await supaReq(cfg, 'GET', `active_trades?select=*&user_id=eq.${encodeURIComponent(userId)}&is_paper_trade=eq.true&limit=500`);
  let terpakai = 0, realized = 0;
  (pTrs || []).forEach((tr) => {
    const mult = tr.market === 'SAHAM_ID' ? 100 : 1;
    const lot = Math.max(1, Number(tr.lot_size || 1));
    if (tr.status === 'RUNNING') terpakai += Number(tr.entry_actual || 0) * lot * mult;
    else realized += Number(tr.pnl_amount || 0);
  });
  return Math.max(0, Number((100000000 - terpakai + realized).toFixed(2)));
}

async function simpanSaldoPaper(cfg, userId, amount) {
  const clean = Number(Number(amount || 0).toFixed(2));
  const now = M.waktuWIB();
  const profs = await supaReq(cfg, 'GET', `profiles?select=id&id=eq.${encodeURIComponent(userId)}&limit=1`);
  if (Array.isArray(profs) && profs[0]) {
    await supaReq(cfg, 'PATCH', `profiles?id=eq.${encodeURIComponent(userId)}`, { paper_balance: clean, updated_at: now }, { Prefer: 'return=minimal' });
  } else {
    await supaReq(cfg, 'POST', 'app_settings?on_conflict=key', [{
      key: 'PAPER_BAL_' + userId, value: String(clean), is_public: false, updated_at: now
    }], { Prefer: 'resolution=merge-duplicates,return=minimal' });
  }
  return clean;
}

function hitungRingkasanPaper(paperTrades, tradingBalance) {
  let invested = 0, openOrdersVal = 0, openOrderCount = 0, holdingCount = 0;
  let unrealizedPnl = 0, realizedPnl = 0, winCount = 0, lossCount = 0;
  (paperTrades || []).forEach((tr) => {
    const m = parseTradeMeta(tr);
    const mult = tr.market === 'SAHAM_ID' ? 100 : 1;
    const lot = Math.max(1, Number(tr.lot_size || 1));
    const entry = Number(tr.entry_actual || 0);
    const cur = Number(tr.current_price || entry);
    const cost = entry * lot * mult;
    const diff = tr.direction === 'SELL' ? (entry - cur) : (cur - entry);
    const pnl = tr.pnl_amount != null && tr.pnl_amount !== '' ? Number(tr.pnl_amount) : Number((diff * lot * mult).toFixed(2));
    if (tr.status === 'RUNNING') {
      if (m.isPendingLimit) { openOrdersVal += cost; openOrderCount++; }
      else { invested += cost; unrealizedPnl += pnl; holdingCount++; }
    } else {
      realizedPnl += pnl;
      if (tr.status === 'TP_HIT' || (tr.status === 'CLOSED' && pnl > 0)) winCount++;
      else if (tr.status === 'SL_HIT' || (tr.status === 'CLOSED' && pnl < 0)) lossCount++;
    }
  });
  const pnlPct = invested > 0 ? Number(((unrealizedPnl / invested) * 100).toFixed(2)) : 0;
  const totalEquity = Number((tradingBalance + openOrdersVal + invested + unrealizedPnl).toFixed(2));
  const evTot = winCount + lossCount;
  return {
    tradingBalance: Number(tradingBalance.toFixed(2)),
    invested: Number(invested.toFixed(2)),
    openOrdersVal: Number(openOrdersVal.toFixed(2)),
    openOrderCount, openCount: holdingCount,
    unrealizedPnl: Number(unrealizedPnl.toFixed(2)),
    pnlPct,
    marketValue: Number((invested + unrealizedPnl).toFixed(2)),
    totalEquity,
    realizedPnl: Number(realizedPnl.toFixed(2)),
    winCount, lossCount,
    winRate: evTot > 0 ? Math.round((winCount / evTot) * 100) : 0
  };
}

function cekLanggananAktif(profile) {
  if (!profile) return false;
  if (profile.role === 'admin' || profile.role === 'superadmin') return true;
  if (profile.status !== 'active') return false;
  if (!profile.subscription_until) return true;
  return profile.subscription_until >= M.tanggalWIB();
}

function tambahHariTanggal(baseDateStr, hari) {
  const today = M.tanggalWIB();
  const base = (baseDateStr && baseDateStr >= today) ? new Date(baseDateStr + 'T00:00:00Z') : new Date();
  base.setUTCDate(base.getUTCDate() + Number(hari || 7));
  return M.tanggalWIB(base);
}

// ============================================================================
// 4. REGISTRY AKSI SUPER CEPAT VERCEL <-> SUPABASE
// ============================================================================
const ACTIONS = {
  'auth.login': {
    publik: true,
    fn: async (ctx, p, cfg) => {
      const username = String(p.username || '').trim().toLowerCase();
      const password = String(p.password || '');
      if (!username || !password) throw galat('VALIDATION', 'Username dan password wajib diisi.');
      // Akses darurat selalu lewat GAS (hash ada di Script Properties)
      if (username === 'darurat') throw galat('FALLBACK_GAS', 'Akses darurat diproses via GAS.');
      const rows = await supaReq(cfg, 'GET', `profiles?select=*&username=eq.${encodeURIComponent(username)}&limit=1`);
      const user = Array.isArray(rows) && rows[0];
      if (!user || !samaAman(hashPass(password, user.pass_salt), user.pass_hash)) {
        throw galat('INVALID_CREDENTIALS', 'Username atau password tidak sesuai.');
      }
      if (user.status === 'suspended') throw galat('ACCOUNT_SUSPENDED', 'Akun Anda sedang ditangguhkan. Hubungi admin EasyTrader.');

      const devHash = p.deviceHash || ('web-' + acak(8));
      const devs = await supaReq(cfg, 'GET', `user_devices?select=*&user_id=eq.${encodeURIComponent(user.id)}`);
      const exDev = (devs || []).find((d) => d.device_hash === devHash);
      const now = M.waktuWIB();
      if (exDev) {
        await supaReq(cfg, 'PATCH', `user_devices?id=eq.${encodeURIComponent(exDev.id)}`, { last_active_at: now, device_label: p.deviceLabel || exDev.device_label }, { Prefer: 'return=minimal' });
      } else {
        const maxDev = Number(user.max_devices || 2);
        if (user.role === 'member' && (devs || []).length >= maxDev) {
          throw galat('DEVICE_LIMIT', `Batas maksimal ${maxDev} perangkat tercapai. Hubungi admin untuk reset perangkat.`);
        }
        await supaReq(cfg, 'POST', 'user_devices', [{ id: genId('DEV'), user_id: user.id, device_hash: devHash, device_label: String(p.deviceLabel || 'Browser').slice(0, 60), last_active_at: now }], { Prefer: 'return=minimal' });
      }
      const token = buatTokenSesi(user, devHash, cfg.sessionSecret);
      return {
        token,
        me: {
          id: user.id, username: user.username, nama: user.nama, email: user.email, no_wa: user.no_wa,
          role: user.role, status: user.status, plan_name: user.plan_name, subscription_until: user.subscription_until,
          paper_balance: Number(user.paper_balance != null ? user.paper_balance : 100000000),
          aktif: cekLanggananAktif(user)
        }
      };
    }
  },

  'auth.boot': {
    publik: false,
    fn: async (ctx, _, cfg) => {
      const u = ctx.user;
      const isAdmin = ADMIN_ROLES.indexOf(u.role) > -1;
      const [profs, settings, runTr, actAl, pendPay] = await Promise.all([
        supaReq(cfg, 'GET', `profiles?select=*&id=eq.${encodeURIComponent(u.id)}&limit=1`),
        supaReq(cfg, 'GET', 'app_settings?select=key,value'),
        supaReq(cfg, 'GET', `active_trades?select=id&user_id=eq.${encodeURIComponent(u.id)}&status=eq.RUNNING`),
        supaReq(cfg, 'GET', `price_alerts?select=id&user_id=eq.${encodeURIComponent(u.id)}&status=eq.ACTIVE`),
        isAdmin ? supaReq(cfg, 'GET', 'payments?select=id&status=eq.pending') : Promise.resolve([])
      ]);
      const prof = (Array.isArray(profs) && profs[0]) || {
        id: u.id, username: u.username, nama: u.nama, role: u.role, status: 'active',
        plan_name: u.role === 'superadmin' ? 'Operator' : 'Pro', subscription_until: '', paper_balance: 100000000
      };
      const setMap = {};
      (settings || []).forEach((s) => { setMap[s.key] = s.value; });
      let lockedMenus = [];
      try { lockedMenus = JSON.parse(setMap.LOCKED_MENUS || '[]') || []; } catch (e) {}
      return {
        me: {
          id: prof.id, username: prof.username, nama: prof.nama || prof.username,
          email: prof.email || '', no_wa: prof.no_wa || '', role: prof.role, status: prof.status,
          plan_name: prof.plan_name, subscription_until: prof.subscription_until,
          paper_balance: Number(prof.paper_balance != null ? prof.paper_balance : 100000000),
          aktif: cekLanggananAktif(prof)
        },
        badges: {
          pendingPayments: (pendPay || []).length,
          runningTrades: (runTr || []).length,
          activeAlerts: (actAl || []).length
        },
        settings: {
          appName: setMap.APP_NAME || M.APP_NAME,
          qrisMerchant: (function () { try { return (JSON.parse(setMap.PAYMENT_CONFIG || '{}').qrisMerchant) || setMap.QRIS_MERCHANT || 'EASYTRADER ID'; } catch (e) { return setMap.QRIS_MERCHANT || 'EASYTRADER ID'; } })(),
          modeDb: 'supabase-vercel',
          lockedMenus
        },
        instruments: M.DAFTAR_INSTRUMEN,
        brokersList: M.DAFTAR_BROKER_IDX,
        tierMap: M.TIER_SAHAM,
        packages: (function () {
          try {
            const arr = JSON.parse(setMap.SUBSCRIPTION_PACKAGES || 'null');
            if (Array.isArray(arr) && arr.length) return arr.filter((x) => x && x.aktif !== false);
          } catch (e) {}
          return Object.keys(M.PAKET_LANGGANAN).map((k) => Object.assign({ id: k, aktif: true }, M.PAKET_LANGGANAN[k]));
        })(),
        paymentConfig: (function () {
          let pc = {};
          try { pc = JSON.parse(setMap.PAYMENT_CONFIG || '{}') || {}; } catch (e) {}
          return {
            enableQris: pc.enableQris !== false,
            enableBank: !!pc.enableBank,
            qrisMerchant: pc.qrisMerchant || setMap.QRIS_MERCHANT || 'EASYTRADER ID',
            qrisStaticPayload: pc.qrisStaticPayload || '',
            useUniqueCode: pc.useUniqueCode !== false,
            bankAccounts: Array.isArray(pc.bankAccounts) ? pc.bankAccounts.filter((b) => b && b.aktif !== false) : []
          };
        })()
      };
    }
  },

  'market.universe': { publik: true, fn: async () => M.ambilUniverseIDX() },
  'market.quote':    { publik: true, fn: async (_, p) => M.ambilQuoteLive(p.market || 'SAHAM_ID', p.symbol || 'BBCA') },
  'dashboard.market':{ publik: false, fn: async (_, p) => M.ambilDashboardMarket((p && p.region) || 'IDX', (p && p.rangeKey) || '1D') },
  'dashboard.live':  { publik: false, fn: async (_, p) => M.ambilDashboardLive((p && p.region) || 'IDX', (p && p.rangeKey) || '1D', (p && p.symbols) || null) },

  'analyze.run': {
    publik: false,
    fn: async (ctx, p, cfg) => {
      const hasil = await AN.jalankanAnalisaTeknikal(p || {});
      const sigId = genId('SIG');
      try {
        await supaReq(cfg, 'POST', 'signal_history', [{
          id: sigId, user_id: ctx.user.id, username: ctx.user.username,
          market: hasil.market, symbol: hasil.symbol, trading_style: hasil.tradingStyle, timeframe: hasil.timeframe,
          direction: hasil.direction, grade: hasil.grade, score: hasil.score,
          entry: hasil.entry, sl: hasil.sl, tp1: hasil.tp1, tp2: hasil.tp2, tp3: hasil.tp3,
          outcome: hasil.direction === 'WAIT' ? 'NO_SETUP' : 'OPEN',
          data_source: hasil.dataSource, summary_awam: hasil.summaryAwam, summary_teknis: hasil.summaryTeknis,
          created_at: M.waktuWIB(), evaluated_at: ''
        }], { Prefer: 'return=minimal' });
        hasil.signalId = sigId;
      } catch (e) { hasil.signalId = ''; }
      return hasil;
    }
  },

  'analyze.compare': { publik: false, fn: async (_, p) => AN.bandingkanEmiten(p || {}) },

  'stocks.recommend': {
    publik: false,
    fn: async (_, p, cfg) => {
      const market = String((p && p.market) || 'SAHAM_ID').toUpperCase();
      const style = String((p && p.style) || 'SWING').toUpperCase();
      const capTier = String((p && p.capTier) || 'ALL').toUpperCase();
      const sector = String((p && p.sector) || 'ALL');
      const syariahOnly = !!(p && p.syariahOnly);

      if (style === 'BROKSUM') {
        const allBrk = await supaSelectAll(cfg, 'broksum_analyses');
        let brk = allBrk.filter((r) => String(r.status_bandar || '').indexOf('ACCUMULATION') > -1).reverse().map((r) => Object.assign({}, r, {
          cap_tier: r.cap_tier || M.tierSaham(r.symbol, 0, 'SAHAM_ID'),
          sector: r.sector || M.normalisasiSektor('', r.symbol),
          is_syariah: !!M.SAHAM_SYARIAH_IDX[r.symbol]
        }));
        if (syariahOnly) brk = brk.filter((r) => !!r.is_syariah);
        if (capTier !== 'ALL') brk = brk.filter((r) => r.cap_tier === capTier);
        if (sector !== 'ALL') brk = brk.filter((r) => r.sector === sector);
        return { style: 'BROKSUM', market: 'SAHAM_ID', capTier, sector, items: brk.slice(0, 48) };
      }

      const q = `market=eq.${encodeURIComponent(market)}` + (style !== 'ALL' ? `&trading_style=eq.${encodeURIComponent(style)}` : '') + '&direction=eq.BUY';
      const allScr = await supaSelectAll(cfg, 'daily_screener', q);
      const seen = {};
      const rows = allScr.filter((r) => {
        if (r.grade !== 'A' && r.grade !== 'B') return false;
        const isSyr = r.is_syariah === true || String(r.is_syariah).toLowerCase() === 'true' || !!M.SAHAM_SYARIAH_IDX[r.symbol];
        if (syariahOnly && !isSyr) return false;
        const tier = r.cap_tier || M.tierSaham(r.symbol, 0, market);
        const sec = r.sector || M.normalisasiSektor('', r.symbol);
        if (capTier !== 'ALL' && tier !== capTier) return false;
        if (sector !== 'ALL' && sec !== sector) return false;
        if (seen[r.symbol]) return false;
        seen[r.symbol] = 1;
        return true;
      }).map((r) => Object.assign({}, r, {
        cap_tier: r.cap_tier || M.tierSaham(r.symbol, 0, market),
        sector: r.sector || M.normalisasiSektor('', r.symbol),
        is_syariah: r.is_syariah === true || String(r.is_syariah).toLowerCase() === 'true' || !!M.SAHAM_SYARIAH_IDX[r.symbol]
      })).sort((a, b) => Number(b.score || 0) - Number(a.score || 0));

      return { style, market, capTier, sector, items: rows.slice(0, 120) };
    }
  },

  'screener.list': {
    publik: true,
    fn: async (_, p, cfg) => {
      const market = String((p && p.market) || 'ALL').toUpperCase();
      const capTier = String((p && p.capTier) || 'ALL').toUpperCase();
      const sector = String((p && p.sector) || 'ALL');
      const all = await supaSelectAll(cfg, 'daily_screener');
      const bestMap = {};
      all.forEach((r) => {
        const k = r.market + ':' + r.symbol;
        if (!bestMap[k] || Number(r.score || 0) > Number(bestMap[k].score || 0)) {
          bestMap[k] = Object.assign({}, r, {
            cap_tier: r.cap_tier || M.tierSaham(r.symbol, 0, r.market),
            sector: r.sector || M.normalisasiSektor('', r.symbol)
          });
        }
      });
      const uniqueAll = Object.keys(bestMap).map((k) => bestMap[k]).sort((a, b) => Number(b.score || 0) - Number(a.score || 0));
      const topCoins = uniqueAll.filter((r) => r.market === 'CRYPTO').slice(0, 5);
      const items = uniqueAll.filter((r) => {
        if (r.direction !== 'BUY' && r.direction !== 'SELL') return false;
        if (r.grade !== 'A' && r.grade !== 'B') return false;
        if (r.market === 'SAHAM_ID' && r.direction !== 'BUY') return false;
        if (market !== 'ALL' && r.market !== market) return false;
        if (capTier !== 'ALL' && (r.market === 'SAHAM_ID' || r.market === 'SAHAM_AS') && r.cap_tier !== capTier) return false;
        if (sector !== 'ALL' && (r.market === 'SAHAM_ID' || r.market === 'SAHAM_AS') && r.sector !== sector) return false;
        return true;
      });
      return { topCoins, items: items.slice(0, 200) };
    }
  },

  'trades.list': {
    publik: false,
    fn: async (ctx, _, cfg) => {
      const rows = await supaReq(cfg, 'GET', `active_trades?select=*&user_id=eq.${encodeURIComponent(ctx.user.id)}&order=created_at.desc&limit=500`);
      const all = (rows || []).map(hiasTrade);
      const paperTrades = all.filter((r) => r.is_paper_trade === true || String(r.is_paper_trade) === 'true');
      let paperBalance = await bacaSaldoPaper(cfg, ctx.user.id, paperTrades);
      let summary = hitungRingkasanPaper(paperTrades, paperBalance);
      // Auto-heal saldo warisan (100.000.000 utuh padahal sudah ada Invested/Open & Realized P&L 0)
      const terpakai = summary.invested + summary.openOrdersVal;
      if (paperBalance === 100000000 && summary.realizedPnl === 0 && terpakai > 0) {
        paperBalance = Math.max(0, Number((100000000 - terpakai).toFixed(2)));
        try { await simpanSaldoPaper(cfg, ctx.user.id, paperBalance); } catch (e) {}
        summary = hitungRingkasanPaper(paperTrades, paperBalance);
      }
      return {
        paperBalance,
        paperSummary: summary,
        realTrades: all.filter((r) => !(r.is_paper_trade === true || String(r.is_paper_trade) === 'true')),
        paperTrades
      };
    }
  },

  'trades.create': {
    publik: false,
    fn: async (ctx, p, cfg) => {
      if (!p.symbol || !p.entry) throw galat('VALIDATION', 'Simbol dan harga entry wajib diisi.');
      const isPaper = !!p.isPaperTrade;
      const market = String(p.market || 'SAHAM_ID');
      const entryPx = Number(p.entry);
      const lotSize = Math.max(1, Math.floor(Number(p.lotSize || 1)));
      let isLimit = !!(p.isLimitOrder || String(p.orderType || '').toUpperCase() === 'LIMIT');
      const liveRefPx = Number(p.currentPrice || 0);
      const dirOrder = String(p.direction || 'BUY');
      if (isPaper && liveRefPx > 0) {
        if (dirOrder !== 'SELL' && entryPx < liveRefPx) isLimit = true;
        else if (dirOrder === 'SELL' && entryPx > liveRefPx) isLimit = true;
      }
      const tpTarget = (p.tpTarget === 'TP2' || p.tpTarget === 'TP3') ? p.tpTarget : 'TP1';
      if (!(entryPx > 0)) throw galat('VALIDATION', 'Harga beli harus lebih dari 0.');
      const mult = market === 'SAHAM_ID' ? 100 : 1;
      const orderCost = Number((entryPx * lotSize * mult).toFixed(2));
      let sisaSaldo = null;

      if (isPaper) {
        const balNow = await bacaSaldoPaper(cfg, ctx.user.id);
        if (orderCost > balNow) {
          throw galat('VALIDATION', `Saldo Trading Balance tidak mencukupi (tersedia ${M.fmtRp(balNow)}, butuh ${M.fmtRp(orderCost)}). Kurangi jumlah lot atau atur ulang modal.`);
        }
        sisaSaldo = await simpanSaldoPaper(cfg, ctx.user.id, balNow - orderCost);
      }

      const row = {
        id: genId('TRD'), user_id: ctx.user.id,
        signal_id: encodeTradeMeta(p.signalId || '', isLimit, tpTarget),
        market, symbol: String(p.symbol).toUpperCase(), direction: dirOrder,
        entry_actual: entryPx, current_price: (isLimit && liveRefPx > 0) ? liveRefPx : entryPx,
        lot_size: lotSize, sl: Number(p.sl || 0), tp1: Number(p.tp1 || 0), tp2: Number(p.tp2 || 0), tp3: Number(p.tp3 || 0),
        is_paper_trade: isPaper, alert_active: p.alertActive !== false, status: 'RUNNING',
        pnl_amount: 0, pnl_pct: 0, created_at: M.waktuWIB(), closed_at: ''
      };
      await supaReq(cfg, 'POST', 'active_trades', [row], { Prefer: 'return=minimal' });
      return Object.assign({}, hiasTrade(row), { orderCost, paperBalance: sisaSaldo });
    }
  },

  'trades.update': {
    publik: false,
    fn: async (ctx, p, cfg) => {
      const rows = await supaReq(cfg, 'GET', `active_trades?select=*&id=eq.${encodeURIComponent(p.id || '')}&user_id=eq.${encodeURIComponent(ctx.user.id)}&limit=1`);
      const tr = Array.isArray(rows) && rows[0];
      if (!tr) throw galat('NOT_FOUND', 'Posisi tidak ditemukan.');
      if (tr.status !== 'RUNNING') throw galat('VALIDATION', 'Hanya posisi aktif atau order antre yang dapat diedit.');

      const m = parseTradeMeta(tr);
      const mult = tr.market === 'SAHAM_ID' ? 100 : 1;
      const oldEntry = Number(tr.entry_actual || 0), oldLot = Math.max(1, Number(tr.lot_size || 1));
      const newEntry = p.entry != null && Number(p.entry) > 0 ? Number(p.entry) : oldEntry;
      const newLot = p.lotSize != null ? Math.max(1, Math.floor(Number(p.lotSize))) : oldLot;
      const newSl = p.sl != null ? Math.max(0, Number(p.sl)) : Number(tr.sl || 0);
      const newTp1 = p.tp1 != null ? Math.max(0, Number(p.tp1)) : Number(tr.tp1 || 0);
      const newTp2 = p.tp2 != null ? Math.max(0, Number(p.tp2)) : Number(tr.tp2 || 0);
      const newTp3 = p.tp3 != null ? Math.max(0, Number(p.tp3)) : Number(tr.tp3 || 0);
      const newTpTgt = (p.tpTarget === 'TP1' || p.tpTarget === 'TP2' || p.tpTarget === 'TP3') ? p.tpTarget : m.tpTarget;
      const nextPending = (p.isLimitOrder === false && m.isPendingLimit) ? false : m.isPendingLimit;

      const isPaper = tr.is_paper_trade === true || String(tr.is_paper_trade) === 'true';
      let sisaSaldo = null;
      if (isPaper) {
        const deltaCost = Number(((newEntry * newLot * mult) - (oldEntry * oldLot * mult)).toFixed(2));
        const balNow = await bacaSaldoPaper(cfg, ctx.user.id);
        if (deltaCost > balNow) {
          throw galat('VALIDATION', `Saldo Trading Balance tidak cukup untuk menambah lot (tersedia ${M.fmtRp(balNow)}, butuh tambahan ${M.fmtRp(deltaCost)}).`);
        }
        sisaSaldo = await simpanSaldoPaper(cfg, ctx.user.id, balNow - deltaCost);
      }

      const curPx = Number(tr.current_price || newEntry);
      const diff = tr.direction === 'SELL' ? (newEntry - curPx) : (curPx - newEntry);
      const pnl = nextPending ? 0 : Number((diff * newLot * mult).toFixed(2));
      const pnlPct = (!nextPending && newEntry > 0) ? Number(((diff / newEntry) * 100).toFixed(2)) : 0;
      const patch = {
        signal_id: encodeTradeMeta(m.baseSignalId, nextPending, newTpTgt),
        entry_actual: newEntry, lot_size: newLot, sl: newSl, tp1: newTp1, tp2: newTp2, tp3: newTp3,
        pnl_amount: pnl, pnl_pct: pnlPct
      };
      await supaReq(cfg, 'PATCH', `active_trades?id=eq.${encodeURIComponent(tr.id)}`, patch, { Prefer: 'return=minimal' });
      return Object.assign({}, hiasTrade(Object.assign({}, tr, patch)), { paperBalance: sisaSaldo });
    }
  },

  'trades.close': {
    publik: false,
    fn: async (ctx, p, cfg) => {
      const rows = await supaReq(cfg, 'GET', `active_trades?select=*&id=eq.${encodeURIComponent(p.id || '')}&user_id=eq.${encodeURIComponent(ctx.user.id)}&limit=1`);
      const tr = Array.isArray(rows) && rows[0];
      if (!tr) throw galat('NOT_FOUND', 'Posisi tidak ditemukan.');
      if (tr.status !== 'RUNNING') throw galat('VALIDATION', 'Posisi ini sudah selesai/ditutup.');

      const m = parseTradeMeta(tr);
      const entryPx = Number(tr.entry_actual || 0);
      const closePrice = m.isPendingLimit ? entryPx : Number(p.closePrice || tr.current_price || entryPx);
      const mult = tr.market === 'SAHAM_ID' ? 100 : 1;
      const lot = Math.max(1, Number(tr.lot_size || 1));
      const cost = entryPx * lot * mult;
      const diff = m.isPendingLimit ? 0 : (tr.direction === 'SELL' ? (entryPx - closePrice) : (closePrice - entryPx));
      const pnl = Number((diff * lot * mult).toFixed(2));
      const pnlPct = (!m.isPendingLimit && entryPx > 0) ? Number(((diff / entryPx) * 100).toFixed(2)) : 0;

      await supaReq(cfg, 'PATCH', `active_trades?id=eq.${encodeURIComponent(tr.id)}`, {
        signal_id: encodeTradeMeta(m.baseSignalId, false, m.tpTarget),
        current_price: closePrice, status: 'CLOSED', pnl_amount: pnl, pnl_pct: pnlPct, closed_at: M.waktuWIB()
      }, { Prefer: 'return=minimal' });

      let newBal = null;
      if (tr.is_paper_trade === true || String(tr.is_paper_trade) === 'true') {
        const proceeds = Math.max(0, Number((cost + pnl).toFixed(2)));
        const balNow = await bacaSaldoPaper(cfg, ctx.user.id);
        newBal = await simpanSaldoPaper(cfg, ctx.user.id, balNow + proceeds);
      }
      return { id: tr.id, status: 'CLOSED', pnl, pnlPct, paperBalance: newBal };
    }
  },

  'trades.delete': {
    publik: false,
    fn: async (ctx, p, cfg) => {
      const ids = Array.isArray(p && p.ids) ? p.ids : (p && p.id ? [p.id] : []);
      if (!ids.length) return { deleted: 0 };
      const inList = ids.map((id) => encodeURIComponent(String(id))).join(',');
      const rows = await supaReq(cfg, 'GET', `active_trades?select=*&id=in.(${inList})`);
      const allowed = (rows || []).filter((r) => r.user_id === ctx.user.id || ctx.user.role === 'superadmin');
      if (!allowed.length) return { deleted: 0 };

      const refundByUser = {};
      allowed.forEach((r) => {
        const isPaper = r.is_paper_trade === true || String(r.is_paper_trade) === 'true';
        if (isPaper && r.status === 'RUNNING') {
          const mult = r.market === 'SAHAM_ID' ? 100 : 1;
          refundByUser[r.user_id] = (refundByUser[r.user_id] || 0) + (Number(r.entry_actual || 0) * Math.max(1, Number(r.lot_size || 1)) * mult);
        }
      });
      const delIds = allowed.map((r) => encodeURIComponent(r.id)).join(',');
      await supaReq(cfg, 'DELETE', `active_trades?id=in.(${delIds})`, undefined, { Prefer: 'return=minimal' });
      for (const uid of Object.keys(refundByUser)) {
        if (refundByUser[uid] > 0) {
          const curB = await bacaSaldoPaper(cfg, uid);
          await simpanSaldoPaper(cfg, uid, curB + refundByUser[uid]);
        }
      }
      return { deleted: allowed.length };
    }
  },

  'paper.reset': {
    publik: false,
    fn: async (ctx, p, cfg) => {
      let amt = Number(p && p.amount ? p.amount : 100000000);
      if (isNaN(amt) || amt < 100000) amt = 100000000;
      if (amt > 100000000000) amt = 100000000000;
      amt = Math.round(amt);

      const running = await supaReq(cfg, 'GET', `active_trades?select=*&user_id=eq.${encodeURIComponent(ctx.user.id)}&is_paper_trade=eq.true&status=eq.RUNNING`);
      let terpakai = 0;
      if (p && p.clearPositions && (running || []).length) {
        await supaReq(cfg, 'DELETE', `active_trades?user_id=eq.${encodeURIComponent(ctx.user.id)}&is_paper_trade=eq.true&status=eq.RUNNING`, undefined, { Prefer: 'return=minimal' });
      } else {
        (running || []).forEach((r) => {
          const mult = r.market === 'SAHAM_ID' ? 100 : 1;
          terpakai += Number(r.entry_actual || 0) * Math.max(1, Number(r.lot_size || 1)) * mult;
        });
      }
      const saldoKas = Math.max(0, Number((amt - terpakai).toFixed(2)));
      await simpanSaldoPaper(cfg, ctx.user.id, saldoKas);
      return { paperBalance: saldoKas, modalAwal: amt, terpakai };
    }
  },

  'trades.refreshPrices': {
    publik: false,
    fn: async (ctx, p, cfg) => {
      const run = await supaReq(cfg, 'GET', `active_trades?select=*&user_id=eq.${encodeURIComponent(ctx.user.id)}&status=eq.RUNNING&limit=25`);
      if (!Array.isArray(run) || !run.length) return { updated: 0, events: [], paperBalance: await bacaSaldoPaper(cfg, ctx.user.id) };

      const overridePx = (p && p.testPrices) ? p.testPrices : null;
      const batchPx = overridePx ? {} : await M.ambilQuoteBatch(run);
      const now = M.waktuWIB();
      const events = [];
      let updated = 0;
      let saldoDelta = 0;

      await Promise.all(run.map(async (tr) => {
        const k = String(tr.market).toUpperCase() + ':' + String(tr.symbol).toUpperCase().replace('.JK', '');
        const px = overridePx && overridePx[k] > 0 ? Number(overridePx[k]) : Number(batchPx[k] || 0);
        if (!(px > 0)) return;
        const m = parseTradeMeta(tr);
        const mult = tr.market === 'SAHAM_ID' ? 100 : 1;
        const lot = Math.max(1, Number(tr.lot_size || 1));
        const entryPx = Number(tr.entry_actual || 0);
        const cost = entryPx * lot * mult;
        const isPaper = tr.is_paper_trade === true || String(tr.is_paper_trade) === 'true';

        if (m.isPendingLimit) {
          const hitLim = tr.direction === 'SELL' ? (px >= entryPx) : (px <= entryPx);
          if (hitLim) {
            const diffF = tr.direction === 'SELL' ? (entryPx - px) : (px - entryPx);
            const pnlF = Number((diffF * lot * mult).toFixed(2));
            const pnlPctF = entryPx > 0 ? Number(((diffF / entryPx) * 100).toFixed(2)) : 0;
            await supaReq(cfg, 'PATCH', `active_trades?id=eq.${encodeURIComponent(tr.id)}`, {
              signal_id: encodeTradeMeta(m.baseSignalId, false, m.tpTarget),
              current_price: px, pnl_amount: pnlF, pnl_pct: pnlPctF
            }, { Prefer: 'return=minimal' });
            events.push({ event: 'LIMIT_FILLED', id: tr.id, symbol: tr.symbol, market: tr.market, price: px, entry: entryPx, lot });
          } else {
            await supaReq(cfg, 'PATCH', `active_trades?id=eq.${encodeURIComponent(tr.id)}`, { current_price: px, pnl_amount: 0, pnl_pct: 0 }, { Prefer: 'return=minimal' });
          }
          updated++;
          return;
        }

        const slPx = Number(tr.sl || 0), tpPx = hargaTargetTP(tr);
        let hitStatus = '';
        if (tr.direction === 'SELL') {
          if (slPx > 0 && px >= slPx) hitStatus = 'SL_HIT';
          else if (tpPx > 0 && px <= tpPx) hitStatus = 'TP_HIT';
        } else {
          if (slPx > 0 && px <= slPx) hitStatus = 'SL_HIT';
          else if (tpPx > 0 && px >= tpPx) hitStatus = 'TP_HIT';
        }
        const diff = tr.direction === 'SELL' ? (entryPx - px) : (px - entryPx);
        const pnl = Number((diff * lot * mult).toFixed(2));
        const pnlPct = entryPx > 0 ? Number(((diff / entryPx) * 100).toFixed(2)) : 0;

        if (hitStatus) {
          await supaReq(cfg, 'PATCH', `active_trades?id=eq.${encodeURIComponent(tr.id)}`, {
            current_price: px, status: hitStatus, pnl_amount: pnl, pnl_pct: pnlPct, closed_at: now
          }, { Prefer: 'return=minimal' });
          if (isPaper) saldoDelta += Math.max(0, Number((cost + pnl).toFixed(2)));
          events.push({ event: hitStatus, id: tr.id, symbol: tr.symbol, market: tr.market, price: px, pnl, pnlPct, tpTarget: m.tpTarget });
        } else {
          await supaReq(cfg, 'PATCH', `active_trades?id=eq.${encodeURIComponent(tr.id)}`, { current_price: px, pnl_amount: pnl, pnl_pct: pnlPct }, { Prefer: 'return=minimal' });
        }
        updated++;
      }));

      let finalBal = await bacaSaldoPaper(cfg, ctx.user.id);
      if (saldoDelta > 0) finalBal = await simpanSaldoPaper(cfg, ctx.user.id, finalBal + saldoDelta);
      return { updated, events, paperBalance: finalBal };
    }
  },

  'alerts.list': {
    publik: false,
    fn: async (ctx, _, cfg) => (await supaReq(cfg, 'GET', `price_alerts?select=*&user_id=eq.${encodeURIComponent(ctx.user.id)}&order=created_at.desc&limit=200`)) || []
  },

  'alerts.create': {
    publik: false,
    fn: async (ctx, p, cfg) => {
      const sym = String((p && p.symbol) || '').toUpperCase().replace('.JK', '').trim();
      const target = Number((p && p.targetPrice) || 0);
      if (!sym || target <= 0) throw galat('VALIDATION', 'Simbol emiten dan harga target wajib diisi.');
      const row = {
        id: genId('ALR'), user_id: ctx.user.id, market: String((p && p.market) || 'SAHAM_ID').toUpperCase(),
        symbol: sym, condition: String((p && p.condition) || 'BELOW').toUpperCase() === 'ABOVE' ? 'ABOVE' : 'BELOW',
        target_price: target, note: String((p && p.note) || '').slice(0, 120),
        notify_wa: p.notifyWa !== false, notify_tg: !!(p && p.notifyTg), wa_number: String((p && p.waNumber) || ''),
        status: 'ACTIVE', last_price: 0, triggered_at: '', created_at: M.waktuWIB()
      };
      await supaReq(cfg, 'POST', 'price_alerts', [row], { Prefer: 'return=minimal' });
      return row;
    }
  },

  'alerts.remove': {
    publik: false,
    fn: async (ctx, p, cfg) => {
      await supaReq(cfg, 'DELETE', `price_alerts?id=eq.${encodeURIComponent(p.id || '')}&user_id=eq.${encodeURIComponent(ctx.user.id)}`, undefined, { Prefer: 'return=minimal' });
      return { removed: true };
    }
  },

  'alerts.checkLive': {
    publik: false,
    fn: async (ctx, _, cfg) => {
      const active = await supaReq(cfg, 'GET', `price_alerts?select=*&user_id=eq.${encodeURIComponent(ctx.user.id)}&status=eq.ACTIVE`);
      if (!Array.isArray(active) || !active.length) return { checked: 0, prices: {}, triggered: [], waktu: M.waktuWIB() };
      const prices = await M.ambilQuoteBatch(active);
      const triggered = [];
      const now = M.waktuWIB();
      await Promise.all(active.map(async (al) => {
        const k = String(al.market).toUpperCase() + ':' + String(al.symbol).toUpperCase().replace('.JK', '');
        const px = Number(prices[k] || 0);
        if (!(px > 0)) return;
        const tgt = Number(al.target_price || 0);
        if ((al.condition === 'ABOVE' && px >= tgt) || (al.condition === 'BELOW' && px <= tgt)) {
          await supaReq(cfg, 'PATCH', `price_alerts?id=eq.${encodeURIComponent(al.id)}`, { status: 'TRIGGERED', last_price: px, triggered_at: now }, { Prefer: 'return=minimal' });
          triggered.push({ id: al.id, market: al.market, symbol: al.symbol, condition: al.condition, target_price: tgt, last_price: px, note: al.note, triggered_at: now });
        }
      }));
      return { checked: active.length, prices, triggered, waktu: now };
    }
  },

  'history.list': {
    publik: false,
    fn: async (ctx, _, cfg) => {
      const q = ADMIN_ROLES.indexOf(ctx.user.role) > -1 ? 'order=created_at.desc&limit=100' : `user_id=eq.${encodeURIComponent(ctx.user.id)}&order=created_at.desc&limit=100`;
      const rows = (await supaReq(cfg, 'GET', `signal_history?select=*&${q}`)) || [];
      const evalRows = rows.filter((r) => r.outcome === 'TP1' || r.outcome === 'TP2' || r.outcome === 'TP3' || r.outcome === 'SL');
      const wins = evalRows.filter((r) => r.outcome !== 'SL').length;
      const sls = evalRows.filter((r) => r.outcome === 'SL').length;
      return { stats: { total: rows.length, winRate: evalRows.length ? Math.round((wins / evalRows.length) * 100) : 0, tpHit: wins, slHit: sls }, items: rows };
    }
  },

  'history.delete': {
    publik: false,
    fn: async (ctx, p, cfg) => {
      const ids = Array.isArray(p.ids) ? p.ids : (p.id ? [p.id] : []);
      if (!ids.length) return { deleted: 0 };
      const inList = ids.map((id) => encodeURIComponent(String(id))).join(',');
      const q = ctx.user.role === 'superadmin' ? `id=in.(${inList})` : `id=in.(${inList})&user_id=eq.${encodeURIComponent(ctx.user.id)}`;
      await supaReq(cfg, 'DELETE', `signal_history?${q}`, undefined, { Prefer: 'return=minimal' });
      return { deleted: ids.length };
    }
  },

  'watchlist.list': {
    publik: false,
    fn: async (ctx, _, cfg) => (await supaReq(cfg, 'GET', `watchlists?select=*&user_id=eq.${encodeURIComponent(ctx.user.id)}&order=created_at.desc`)) || []
  },

  'watchlist.save': {
    publik: false,
    fn: async (ctx, p, cfg) => {
      const symbol = String(p.symbol || '').toUpperCase().trim();
      const market = String(p.market || 'SAHAM_ID').toUpperCase();
      if (!symbol) throw galat('VALIDATION', 'Simbol aset wajib diisi.');
      const ex = await supaReq(cfg, 'GET', `watchlists?select=*&user_id=eq.${encodeURIComponent(ctx.user.id)}&symbol=eq.${encodeURIComponent(symbol)}&market=eq.${encodeURIComponent(market)}&limit=1`);
      if (Array.isArray(ex) && ex[0]) {
        const patch = { notify_wa: !!p.notifyWa, notify_tg: !!p.notifyTg, wa_number: String(p.waNumber || ex[0].wa_number || ''), tg_chat_id: String(p.tgChatId || ex[0].tg_chat_id || '') };
        await supaReq(cfg, 'PATCH', `watchlists?id=eq.${encodeURIComponent(ex[0].id)}`, patch, { Prefer: 'return=minimal' });
        return Object.assign({}, ex[0], patch);
      }
      const row = { id: genId('WTL'), user_id: ctx.user.id, market, symbol, notify_wa: p.notifyWa !== false, notify_tg: !!p.notifyTg, wa_number: String(p.waNumber || ''), tg_chat_id: String(p.tgChatId || ''), created_at: M.waktuWIB() };
      await supaReq(cfg, 'POST', 'watchlists', [row], { Prefer: 'return=minimal' });
      return row;
    }
  },

  'watchlist.remove': {
    publik: false,
    fn: async (ctx, p, cfg) => {
      await supaReq(cfg, 'DELETE', `watchlists?id=eq.${encodeURIComponent(p.id || '')}&user_id=eq.${encodeURIComponent(ctx.user.id)}`, undefined, { Prefer: 'return=minimal' });
      return { removed: true };
    }
  },

  'broksum.list': {
    publik: false,
    fn: async (ctx, _, cfg) => {
      const q = ADMIN_ROLES.indexOf(ctx.user.role) > -1 ? 'order=created_at.desc&limit=50' : `user_id=eq.${encodeURIComponent(ctx.user.id)}&order=created_at.desc&limit=50`;
      return (await supaReq(cfg, 'GET', `broksum_analyses?select=*&${q}`)) || [];
    }
  },

  'broksum.delete': {
    publik: false,
    fn: async (ctx, p, cfg) => {
      const q = ctx.user.role === 'superadmin' ? `id=eq.${encodeURIComponent(p.id || '')}` : `id=eq.${encodeURIComponent(p.id || '')}&user_id=eq.${encodeURIComponent(ctx.user.id)}`;
      await supaReq(cfg, 'DELETE', `broksum_analyses?${q}`, undefined, { Prefer: 'return=minimal' });
      return { deleted: true };
    }
  },

  'admin.summary': {
    roles: ADMIN_ROLES,
    fn: async (_, __, cfg) => {
      const [members, pendPay, trials, signals, logs] = await Promise.all([
        supaReq(cfg, 'GET', 'profiles?select=*&role=eq.member&limit=1000'),
        supaReq(cfg, 'GET', 'payments?select=id&status=eq.pending'),
        supaReq(cfg, 'GET', 'trial_codes?select=*&is_revoked=eq.false'),
        supaReq(cfg, 'GET', 'signal_history?select=*&order=created_at.desc&limit=200'),
        supaReq(cfg, 'GET', 'activity_logs?select=*&order=created_at.desc&limit=15')
      ]);
      const mems = members || [];
      const activeSubs = mems.filter(cekLanggananAktif).length;
      const activeTrials = (trials || []).filter((r) => Number(r.used_count || 0) < Number(r.max_uses || 1)).length;
      const sigs = signals || [];
      const evals = sigs.filter((s) => s.outcome === 'TP1' || s.outcome === 'TP2' || s.outcome === 'TP3' || s.outcome === 'SL');
      const winRate = evals.length ? Math.round((evals.filter((s) => s.outcome !== 'SL').length / evals.length) * 100) : 0;
      return {
        kpi: { totalMembers: mems.length, pendingPayments: (pendPay || []).length, activeSubs, activeTrials, globalWinRate: winRate },
        recentLogs: logs || [],
        recentSignals: sigs.slice(0, 10)
      };
    }
  },

  'admin.payments': { roles: ADMIN_ROLES, fn: async (_, __, cfg) => (await supaReq(cfg, 'GET', 'payments?select=*&order=created_at.desc&limit=200')) || [] },
  'admin.members': {
    roles: ADMIN_ROLES,
    fn: async (_, __, cfg) => {
      const [mems, devs] = await Promise.all([
        supaReq(cfg, 'GET', 'profiles?select=*&role=eq.member&order=created_at.desc&limit=500'),
        supaReq(cfg, 'GET', 'user_devices?select=user_id')
      ]);
      const dc = {};
      (devs || []).forEach((d) => { dc[d.user_id] = (dc[d.user_id] || 0) + 1; });
      return (mems || []).map((m) => ({
        id: m.id, username: m.username, nama: m.nama, email: m.email, no_wa: m.no_wa,
        status: m.status, plan_name: m.plan_name, subscription_until: m.subscription_until,
        devicesUsed: dc[m.id] || 0, maxDevices: Number(m.max_devices || 2), created_at: m.created_at
      }));
    }
  },
  'admin.trials': { roles: ADMIN_ROLES, fn: async (_, __, cfg) => (await supaReq(cfg, 'GET', 'trial_codes?select=*&order=created_at.desc&limit=200')) || [] },
  'admin.createTrial': {
    roles: ADMIN_ROLES,
    fn: async (ctx, p, cfg) => {
      const pkt = M.PAKET_LANGGANAN[p.planName || '7 Hari'] || M.PAKET_LANGGANAN['7 Hari'];
      const row = {
        id: genId('TRL'), code: 'ET-' + acak(4) + '-' + acak(4),
        plan_name: pkt.nama, duration_days: pkt.hari, max_uses: Math.max(1, Number(p.maxUses || 1)),
        used_count: 0, expires_at: tambahHariTanggal(null, Number(p.validDays || 30)),
        note: String(p.note || ''), is_revoked: false, created_by: ctx.user.username, created_at: M.waktuWIB()
      };
      await supaReq(cfg, 'POST', 'trial_codes', [row], { Prefer: 'return=minimal' });
      return row;
    }
  },
  'admin.revokeTrial': {
    roles: ADMIN_ROLES,
    fn: async (_, p, cfg) => {
      await supaReq(cfg, 'PATCH', `trial_codes?id=eq.${encodeURIComponent(p.id || '')}`, { is_revoked: true }, { Prefer: 'return=minimal' });
      return { id: p.id, is_revoked: true };
    }
  },
  'admin.logs': {
    roles: ADMIN_ROLES,
    fn: async (_, __, cfg) => {
      const [logs, signals] = await Promise.all([
        supaReq(cfg, 'GET', 'activity_logs?select=*&order=created_at.desc&limit=100'),
        supaReq(cfg, 'GET', 'signal_history?select=*&order=created_at.desc&limit=100')
      ]);
      return { logs: logs || [], signals: signals || [] };
    }
  },
  'admin.lockedMenusSave': {
    roles: ADMIN_ROLES,
    fn: async (_, p, cfg) => {
      const arr = Array.isArray(p && p.lockedMenus) ? p.lockedMenus : [];
      const allowed = { dashboard: 1, analisa: 1, compare: 1, rekomendasi: 1, broksum: 1, chart: 1, harian: 1, trades: 1 };
      const clean = [];
      arr.forEach((m) => { const k = String(m || '').trim(); if (allowed[k] && clean.indexOf(k) < 0) clean.push(k); });
      await supaReq(cfg, 'POST', 'app_settings?on_conflict=key', [{ key: 'LOCKED_MENUS', value: JSON.stringify(clean), is_public: true, updated_at: M.waktuWIB() }], { Prefer: 'resolution=merge-duplicates,return=minimal' });
      return { lockedMenus: clean };
    }
  },
  'crm.list': { roles: ADMIN_ROLES, fn: async (_, __, cfg) => (await supaReq(cfg, 'GET', 'crm_kontak?select=*&order=dibuat_pada.desc&limit=300')) || [] },

  'payment.config': {
    publik: true,
    fn: async (_, __, cfg) => {
      const rows = await supaReq(cfg, 'GET', 'app_settings?select=key,value');
      const map = {};
      (rows || []).forEach((r) => { map[r.key] = r.value; });
      let pkgs = null;
      try { pkgs = JSON.parse(map.SUBSCRIPTION_PACKAGES || 'null'); } catch (e) {}
      if (!Array.isArray(pkgs) || !pkgs.length) {
        pkgs = [
          { id: 'PKG-1B', nama: '1 Bulan', hari: 30, harga: 79000, hargaCoret: 99000, badge: 'Fleksibel', badgeTone: 'muted', aktif: true },
          { id: 'PKG-6B', nama: '6 Bulan', hari: 180, harga: 349000, hargaCoret: 474000, badge: 'Hemat 26%', badgeTone: 'bull', aktif: true }
        ];
      }
      let pc = {};
      try { pc = JSON.parse(map.PAYMENT_CONFIG || '{}') || {}; } catch (e) {}
      const bankAccounts = Array.isArray(pc.bankAccounts) ? pc.bankAccounts.filter((b) => b && b.aktif !== false) : [];
      return {
        packages: pkgs.filter((x) => x && x.aktif !== false),
        paymentConfig: {
          enableQris: pc.enableQris !== false,
          enableBank: !!pc.enableBank && bankAccounts.length > 0,
          qrisMerchant: pc.qrisMerchant || map.QRIS_MERCHANT || 'EASYTRADER ID',
          qrisStaticPayload: pc.qrisStaticPayload || '',
          useUniqueCode: pc.useUniqueCode !== false,
          bankAccounts
        }
      };
    }
  },

  'payment.checkVoucher': {
    publik: true,
    fn: async (_, p, cfg) => {
      const code = String((p && p.code) || '').trim().toUpperCase();
      const amount = Math.max(0, Number((p && p.amount) || 0));
      if (!code) throw appError('VALIDATION', 'Masukkan kode voucher terlebih dahulu.');
      const rows = await supaReq(cfg, 'GET', 'app_settings?select=key,value&key=eq.PROMO_VOUCHERS&limit=1');
      let list = [];
      try { list = JSON.parse((rows && rows[0] && rows[0].value) || '[]') || []; } catch (e) {}
      const v = list.find((x) => x && String(x.code || '').toUpperCase() === code && x.aktif !== false);
      if (!v) throw appError('NOT_FOUND', 'Kode voucher tidak ditemukan atau sudah tidak aktif.');
      if (Number(v.maxUses || 0) > 0 && Number(v.usedCount || 0) >= Number(v.maxUses)) {
        throw appError('LIMIT_REACHED', 'Kuota pemakaian kode voucher ini sudah habis.');
      }
      if (Number(v.minAmount || 0) > 0 && amount < Number(v.minAmount)) {
        throw appError('VALIDATION', 'Minimal transaksi untuk voucher ini adalah Rp' + Number(v.minAmount).toLocaleString('id-ID'));
      }
      let discount = v.type === 'percent'
        ? Math.round(amount * (Math.min(100, Math.max(0, Number(v.value || 0))) / 100))
        : Math.round(Math.max(0, Number(v.value || 0)));
      discount = Math.min(amount, discount);
      return { valid: true, code: v.code, type: v.type, value: Number(v.value || 0), discount, finalAmount: Math.max(0, amount - discount) };
    }
  },

  'payment.submit': {
    publik: true,
    fn: async (_, p, cfg) => {
      const username = String((p && p.username) || '').trim().toLowerCase();
      if (!username) throw appError('VALIDATION', 'Username akun wajib diisi agar admin dapat mengaktifkan langganan Anda.');
      const rows = await supaReq(cfg, 'GET', 'app_settings?select=key,value');
      const map = {};
      (rows || []).forEach((r) => { map[r.key] = r.value; });
      let pkgs = [];
      try { pkgs = JSON.parse(map.SUBSCRIPTION_PACKAGES || '[]') || []; } catch (e) {}
      if (!pkgs.length) {
        pkgs = [
          { id: 'PKG-1B', nama: '1 Bulan', hari: 30, harga: 79000, aktif: true },
          { id: 'PKG-6B', nama: '6 Bulan', hari: 180, harga: 349000, aktif: true }
        ];
      }
      const planId = String((p && p.planId) || '');
      const planName = String((p && p.planName) || '1 Bulan');
      const paket = pkgs.find((x) => (planId && x.id === planId) || x.nama === planName) || pkgs[0];

      let finalAmount = Number(paket.harga || 0);
      const voucherCode = String((p && p.voucherCode) || '').trim().toUpperCase();
      let voucherNote = '';
      if (voucherCode) {
        let vList = [];
        try { vList = JSON.parse(map.PROMO_VOUCHERS || '[]') || []; } catch (e) {}
        const vi = vList.findIndex((x) => x && String(x.code || '').toUpperCase() === voucherCode && x.aktif !== false);
        if (vi > -1) {
          const v = vList[vi];
          const okQuota = !(Number(v.maxUses || 0) > 0 && Number(v.usedCount || 0) >= Number(v.maxUses));
          if (okQuota) {
            const disc = v.type === 'percent' ? Math.round(finalAmount * (Math.min(100, Number(v.value || 0)) / 100)) : Math.round(Number(v.value || 0));
            finalAmount = Math.max(0, finalAmount - Math.min(finalAmount, disc));
            voucherNote = 'Voucher:' + v.code + '(-Rp' + Math.min(Number(paket.harga || 0), disc).toLocaleString('id-ID') + ')';
            vList[vi].usedCount = Number(vList[vi].usedCount || 0) + 1;
            try {
              await supaReq(cfg, 'POST', 'app_settings?on_conflict=key', [{ key: 'PROMO_VOUCHERS', value: JSON.stringify(vList), is_public: false, updated_at: M.waktuWIB() }], { Prefer: 'resolution=merge-duplicates,return=minimal' });
            } catch (e) {}
          }
        }
      }

      let pc = {};
      try { pc = JSON.parse(map.PAYMENT_CONFIG || '{}') || {}; } catch (e) {}
      const method = String((p && p.method) || 'QRIS').toUpperCase();
      const uniq = (method === 'BANK' && pc.useUniqueCode !== false) ? Math.min(999, Math.max(0, Math.round(Number((p && p.uniqueCode) || 0)))) : 0;
      if (uniq > 0) finalAmount += uniq;

      let methodLabel = method === 'BANK' ? 'Transfer Bank' : 'QRIS Dinamis';
      if (method === 'BANK' && p && p.bankId && Array.isArray(pc.bankAccounts)) {
        const bnk = pc.bankAccounts.find((b) => b.id === p.bankId);
        if (bnk) methodLabel = 'Transfer ' + bnk.bank + ' (' + bnk.noRek + ')';
      }
      const userNote = String((p && p.note) || '').trim().slice(0, 120);
      const fullNote = [methodLabel, voucherNote, uniq ? ('KodeUnik:' + uniq) : '', userNote].filter(Boolean).join(' · ').slice(0, 200);

      const users = await supaReq(cfg, 'GET', `profiles?select=id,username&username=eq.${encodeURIComponent(username)}&limit=1`);
      const user = Array.isArray(users) && users[0];
      const proofB64 = String((p && p.proofBase64) || '');
      const proofUrl = (proofB64.indexOf('data:image/') === 0 && proofB64.length <= 220000) ? proofB64 : '';
      const qrisRef = (method === 'BANK' ? 'TRF-' : 'QRIS-') + crypto.randomUUID().slice(0, 8).toUpperCase();

      const inserted = await supaReq(cfg, 'POST', 'payments', [{
        id: genId('PAY'),
        user_id: user ? user.id : ('PENDING-' + username),
        username,
        plan_name: paket.nama,
        duration_days: Number(paket.hari || 30),
        amount: finalAmount,
        qris_ref: qrisRef,
        proof_url: proofUrl,
        note: fullNote,
        status: 'pending',
        reviewed_by: '',
        reviewed_at: '',
        created_at: M.waktuWIB()
      }]);
      const row = (Array.isArray(inserted) && inserted[0]) || { id: '', qris_ref: qrisRef };
      return { paymentId: row.id, qrisRef: row.qris_ref || qrisRef, amount: finalAmount, status: 'pending' };
    }
  },

  'payment.status': {
    publik: true,
    fn: async (_, p, cfg) => {
      const username = String((p && p.username) || '').trim().toLowerCase();
      const qrisRef = String((p && p.qrisRef) || '').trim().toUpperCase();
      if (!username && !qrisRef) throw appError('VALIDATION', 'Masukkan username atau kode referensi.');
      const filter = qrisRef
        ? `qris_ref=eq.${encodeURIComponent(qrisRef)}`
        : `username=eq.${encodeURIComponent(username)}`;
      const rows = await supaReq(cfg, 'GET', `payments?select=id,username,plan_name,amount,qris_ref,note,status,created_at,reviewed_at&${filter}&order=created_at.desc&limit=5`);
      return rows || [];
    }
  },

  'admin.paymentConfigGet': {
    roles: ADMIN_ROLES,
    fn: async (_, __, cfg) => {
      const rows = await supaReq(cfg, 'GET', 'app_settings?select=key,value');
      const map = {};
      (rows || []).forEach((r) => { map[r.key] = r.value; });
      let packages = null;
      try { packages = JSON.parse(map.SUBSCRIPTION_PACKAGES || 'null'); } catch (e) {}
      if (!Array.isArray(packages) || !packages.length) {
        packages = [
          { id: 'PKG-1B', nama: '1 Bulan', hari: 30, harga: 79000, hargaCoret: 99000, badge: 'Fleksibel', badgeTone: 'muted', aktif: true },
          { id: 'PKG-6B', nama: '6 Bulan', hari: 180, harga: 349000, hargaCoret: 474000, badge: 'Hemat 26%', badgeTone: 'bull', aktif: true }
        ];
      }
      let paymentConfig = {};
      try { paymentConfig = JSON.parse(map.PAYMENT_CONFIG || '{}') || {}; } catch (e) {}
      let vouchers = [];
      try { vouchers = JSON.parse(map.PROMO_VOUCHERS || '[]') || []; } catch (e) {}
      return {
        packages,
        paymentConfig: {
          enableQris: paymentConfig.enableQris !== false,
          enableBank: !!paymentConfig.enableBank,
          qrisMerchant: paymentConfig.qrisMerchant || map.QRIS_MERCHANT || 'EASYTRADER ID',
          qrisStaticPayload: paymentConfig.qrisStaticPayload || '',
          useUniqueCode: paymentConfig.useUniqueCode !== false,
          adminWa: paymentConfig.adminWa || '',
          bankAccounts: Array.isArray(paymentConfig.bankAccounts) ? paymentConfig.bankAccounts : []
        },
        vouchers
      };
    }
  },

  'admin.paymentConfigSave': {
    roles: ADMIN_ROLES,
    fn: async (_, p, cfg) => {
      const upserts = [];
      const now = M.waktuWIB();
      if (Array.isArray(p && p.packages)) {
        const cleanPkgs = p.packages.filter((x) => x && x.nama).map((x, idx) => ({
          id: String(x.id || ('PKG-' + (idx + 1))),
          nama: String(x.nama).trim().slice(0, 40),
          hari: Math.max(1, Math.round(Number(x.hari || 30))),
          harga: Math.max(0, Math.round(Number(x.harga || 0))),
          hargaCoret: Math.max(0, Math.round(Number(x.hargaCoret || 0))),
          badge: String(x.badge || '').trim().slice(0, 24),
          badgeTone: ['bull', 'indigo', 'warn', 'muted'].indexOf(x.badgeTone) > -1 ? x.badgeTone : 'muted',
          aktif: x.aktif !== false
        }));
        upserts.push({ key: 'SUBSCRIPTION_PACKAGES', value: JSON.stringify(cleanPkgs), is_public: true, updated_at: now });
      }
      if (p && p.paymentConfig) {
        const pc = p.paymentConfig;
        const cleanPc = {
          enableQris: pc.enableQris !== false,
          enableBank: !!pc.enableBank,
          qrisMerchant: String(pc.qrisMerchant || 'EASYTRADER ID').trim().slice(0, 40),
          qrisStaticPayload: String(pc.qrisStaticPayload || '').trim(),
          useUniqueCode: pc.useUniqueCode !== false,
          adminWa: String(pc.adminWa || '').trim().slice(0, 30),
          bankAccounts: Array.isArray(pc.bankAccounts) ? pc.bankAccounts.filter((b) => b && b.bank && b.noRek).map((b, idx) => ({
            id: String(b.id || ('BNK-' + (idx + 1))),
            bank: String(b.bank).trim().slice(0, 24),
            noRek: String(b.noRek).trim().slice(0, 36),
            atasNama: String(b.atasNama || '').trim().slice(0, 50),
            aktif: b.aktif !== false
          })) : []
        };
        upserts.push({ key: 'PAYMENT_CONFIG', value: JSON.stringify(cleanPc), is_public: false, updated_at: now });
        upserts.push({ key: 'QRIS_MERCHANT', value: cleanPc.qrisMerchant, is_public: true, updated_at: now });
      }
      if (Array.isArray(p && p.vouchers)) {
        const cleanV = p.vouchers.filter((v) => v && v.code).map((v, idx) => ({
          id: String(v.id || ('VCH-' + (idx + 1))),
          code: String(v.code).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24),
          type: v.type === 'nominal' ? 'nominal' : 'percent',
          value: Math.max(0, Number(v.value || 0)),
          minAmount: Math.max(0, Number(v.minAmount || 0)),
          maxUses: Math.max(0, Math.round(Number(v.maxUses || 0))),
          usedCount: Math.max(0, Math.round(Number(v.usedCount || 0))),
          aktif: v.aktif !== false
        }));
        upserts.push({ key: 'PROMO_VOUCHERS', value: JSON.stringify(cleanV), is_public: false, updated_at: now });
      }
      if (upserts.length) {
        await supaReq(cfg, 'POST', 'app_settings?on_conflict=key', upserts, { Prefer: 'resolution=merge-duplicates,return=minimal' });
      }
      return { saved: true };
    }
  },

  'analyze.chart': {
    publik: false,
    fn: async (_, p, cfg) => {
      if (!p || !p.imageBase64) throw appError('VALIDATION', 'Unggah gambar chart terlebih dahulu.');
      let key = process.env.GEMINI_API_KEY || '';
      if (!key) {
        try {
          const rows = await supaReq(cfg, 'GET', 'app_settings?select=value&key=eq.GEMINI_API_KEY&limit=1');
          key = (rows && rows[0] && rows[0].value) ? String(rows[0].value).trim() : '';
        } catch (e) {}
      }
      if (!key) throw appError('FALLBACK_GAS', 'GEMINI_API_KEY belum diset di Vercel Env / app_settings, dialihkan ke GAS.');

      const market = String(p.market || 'SAHAM_ID').toUpperCase();
      const symbol = String(p.symbol || 'BBCA').toUpperCase().trim();
      const timeframe = String(p.timeframe || 'D1').toUpperCase();
      const cleanB64 = String(p.imageBase64 || '').replace(/^data:[^;]+;base64,/, '');
      const cleanMime = p.mimeType || 'image/jpeg';
      const prompt = 'Kamu analis teknikal profesional. Analisa screenshot chart trading untuk ' + symbol + ' (timeframe ' + timeframe + '). ' +
        'Baca harga terakhir yang terlihat di sumbu harga, pola candlestick/chart, area support terdekat, area resistance terdekat, indikator yang tampak, dan arah tren. ' +
        'Kembalikan JSON murni saja tanpa teks lain: {"lastPrice":0,"pattern":"","trend":"BULLISH|BEARISH|SIDEWAYS","support":0,"resistance":0,"notes":"penjelasan singkat padat bahasa Indonesia"}';

      // Auto-discover active Gemini models directly from Google API so model rotation never breaks
      const scoreModel = (name) => {
        const n = String(name || '').toLowerCase();
        if (n.indexOf('gemini') < 0) return -1;
        if (/embedding|imagen|veo|tts|aqa|robotics|audio|computer-use|deep-research|image-generation|live|learnlm|gemma/.test(n)) return -1;
        let sc = 0;
        const ver = n.match(/gemini-(\d+(?:\.\d+)?)/);
        if (ver) sc += parseFloat(ver[1]) * 100;
        if (n.indexOf('flash-lite') > -1) sc += 25;
        else if (n.indexOf('flash') > -1) sc += 40;
        else if (n.indexOf('pro') > -1) sc += 15;
        if (n.indexOf('latest') > -1) sc += 10;
        if (/exp|preview/.test(n)) sc -= 5;
        return sc;
      };
      let models = [];
      try {
        const lr = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=100&key=${encodeURIComponent(key)}`);
        if (lr.ok) {
          const lj = await lr.json();
          const scored = (lj.models || [])
            .filter((m) => (m.supportedGenerationMethods || []).indexOf('generateContent') > -1)
            .map((m) => { const id = String(m.name || '').replace(/^models\//, ''); return { id, sc: scoreModel(id) }; })
            .filter((x) => x.sc > 0)
            .sort((a, b) => b.sc - a.sc);
          models = scored.slice(0, 6).map((x) => x.id);
        }
      } catch (e) {}
      models = models.slice(0, 3);
      ['gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-flash-latest'].forEach((fb) => {
        if (models.length < 4 && models.indexOf(fb) < 0) models.push(fb);
      });

      let ai = null, aiPowered = false, aiModel = '';
      const errs = [];
      const tStart = Date.now();
      for (let mi = 0; mi < models.length && !ai; mi++) {
        if (Date.now() - tStart > 18000) { errs.push('Batas waktu Gemini tercapai'); break; }
        const model = models[mi];
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
        const genCfg = { temperature: 0.1, maxOutputTokens: 1024 };
        if (/2\.5/.test(model)) genCfg.thinkingConfig = { thinkingBudget: 0 };
        try {
          const resp = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: cleanMime, data: cleanB64 } }] }],
              generationConfig: genCfg
            })
          });
          const rawText = await resp.text();
          if (resp.ok) {
            const j = JSON.parse(rawText);
            const parts = (j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
            const nonThought = parts.filter((pt) => pt && pt.text && !pt.thought).map((pt) => pt.text);
            const raw = (nonThought.length ? nonThought : parts.filter((pt) => pt && pt.text).map((pt) => pt.text)).join('\n').trim();
            if (raw) {
              const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
              try { ai = JSON.parse(cleaned); } catch (e) { const m = cleaned.match(/\{[\s\S]*\}/); if (m) ai = JSON.parse(m[0]); }
              if (ai) { aiPowered = true; aiModel = model; }
            } else {
              errs.push(model + ': respons kosong');
            }
          } else {
            let apiMsg = '';
            try { const ej = JSON.parse(rawText); apiMsg = ej && ej.error && ej.error.message ? ej.error.message : ''; } catch (e2) {}
            const detail = model + ' HTTP ' + resp.status + (apiMsg ? (': ' + apiMsg.slice(0, 120)) : '');
            errs.push(detail);
            if (resp.status === 401 || resp.status === 403 || (resp.status === 400 && /API key not valid/i.test(apiMsg))) break;
          }
        } catch (e) { errs.push(model + ': ' + e.message); }
      }

      const tech = await AN.jalankanAnalisaTeknikal({
        market, symbol,
        style: timeframe === 'M15' ? 'SCALPING' : (timeframe === 'H1' ? 'DAYTRADE' : (timeframe === 'W1' ? 'POSITION' : 'SWING')),
        livePrice: ai ? Number(ai.lastPrice || 0) : 0,
        allowIntraday: true, fresh: true
      });
      if (!ai) {
        ai = {
          lastPrice: tech.lastPrice,
          pattern: tech.indicators.bos === 'BULLISH' ? 'Break of Structure Bullish' : (tech.indicators.bos === 'BEARISH' ? 'Break of Structure Bearish' : 'Konsolidasi / Pullback EMA20'),
          trend: tech.direction === 'BUY' ? 'BULLISH' : (tech.direction === 'SELL' ? 'BEARISH' : 'SIDEWAYS'),
          support: tech.sl, resistance: tech.tp1,
          notes: 'Divalidasi langsung dari data publik real-time (' + tech.dataSource + ').'
        };
      }
      return { aiExtraction: ai, crossCheck: tech, verified: true, aiPowered, aiModel, aiWarning: aiPowered ? '' : ('Gemini API gagal: ' + (errs[0] || 'tidak ada model aktif')) };
    }
  }
};

// ============================================================================
// 5. EKSEKUTOR AKSI & HANDLER HTTP VERCEL SERVERLESS
// ============================================================================
async function jalankanAksi(req, cfg) {
  const action = String(req.action || '');
  const meta = ACTIONS[action];
  if (!meta) return { ok: false, success: false, fallbackGas: true, error: { code: 'FALLBACK_GAS', message: 'Aksi dialihkan ke GAS: ' + action } };

  const p = req.payload || {};
  const sesi = {};
  let user = null;

  if (!meta.publik) {
    user = verifikasiToken(req.token, cfg.sessionSecret, sesi);
    if (!user) return { ok: false, success: false, error: { code: 'AUTH_REQUIRED', message: 'Sesi login berakhir. Silakan masuk kembali.' } };
    if (meta.roles && meta.roles.indexOf(user.role) < 0) {
      return { ok: false, success: false, error: { code: 'FORBIDDEN', message: 'Anda tidak memiliki hak akses untuk fitur ini.' } };
    }
  }

  try {
    const data = await meta.fn({ user }, p, cfg);
    const out = { ok: true, success: true, data };
    if (sesi.tokenBaru) out.tokenBaru = sesi.tokenBaru;
    return out;
  } catch (err) {
    if (err.code === 'FALLBACK_GAS') return { ok: false, success: false, fallbackGas: true, error: { code: 'FALLBACK_GAS', message: err.message } };
    return { ok: false, success: false, error: { code: err.code || 'SERVER', message: err.message }, message: err.message };
  }
}

async function handler(req, res) {
  const t0 = Date.now();
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method === 'OPTIONS') { res.status(204).end(); return; }

  const cfg = getEnvCfg();
  if (req.method === 'GET') {
    const q = req.query || {};
    if (q.action === 'screener.list' && cfg.ready) {
      const r = await jalankanAksi({ action: 'screener.list', token: '', payload: { market: q.market || 'ALL' } }, cfg);
      r.ms = Date.now() - t0; r.v = M.APP_VERSION; r.engine = 'vercel-sin1';
      res.status(200).json(r); return;
    }
    res.status(200).json({
      ok: true, success: true, engine: 'vercel-sin1', ready: cfg.ready,
      data: { app: M.APP_NAME, versi: M.APP_VERSION, mode_db: cfg.ready ? 'supabase-vercel' : 'fallback-gas', waktu: M.waktuWIB() },
      ms: Date.now() - t0, v: M.APP_VERSION
    });
    return;
  }

  if (!cfg.ready) {
    res.status(200).json({
      ok: false, success: false, fallbackGas: true, engine: 'vercel-sin1',
      error: { code: 'RPC_UNCONFIGURED', message: 'Environment Variable SUPABASE_URL / SUPABASE_SERVICE_KEY / SESSION_SECRET belum diisi di Vercel.' },
      ms: Date.now() - t0
    });
    return;
  }

  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  } catch (e) {
    res.status(400).json({ ok: false, success: false, error: { code: 'VALIDATION', message: 'Format JSON tidak valid.' } });
    return;
  }

  let out;
  if (body.action === 'batch') {
    const calls = (body.payload && body.payload.calls) || [];
    const results = await Promise.all(calls.slice(0, 10).map((c) => jalankanAksi({ action: c.action, token: body.token, payload: c.payload || {} }, cfg)));
    out = { ok: true, success: true, data: results };
  } else {
    const sesudah = body.payload && body.payload._sesudah;
    if (sesudah) delete body.payload._sesudah;
    out = await jalankanAksi(body, cfg);
    if (out.ok && Array.isArray(sesudah) && sesudah.length) {
      const tok = out.tokenBaru || (out.data && out.data.token) || body.token;
      out.sesudah = await Promise.all(sesudah.slice(0, 6).map((item) => jalankanAksi({ action: item[0], token: tok, payload: item[1] || {} }, cfg)));
    }
  }

  out.ms = Date.now() - t0;
  out.v = M.APP_VERSION;
  out.engine = 'vercel-sin1';
  res.status(200).json(out);
}

module.exports = handler;
module.exports._internals = { ACTIONS, jalankanAksi, buatTokenSesi, verifikasiToken, hashPass };
