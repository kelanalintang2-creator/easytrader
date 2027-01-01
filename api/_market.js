'use strict';
/**
 * _market.js - Modul data pasar publik asinkron (TradingView, Binance Vision, Yahoo Finance, IDX)
 * untuk Vercel Serverless Function (/api/rpc) di region Singapore (sin1).
 * 0 dependensi eksternal (pure Node.js fetch + RAM TTL cache hangat).
 */

const APP_VERSION = '1.3.6';
const APP_NAME = 'EasyTrader';

const PAKET_LANGGANAN = {
  '1 Hari':   { nama: '1 Hari',   hari: 1,   harga: 15000 },
  '7 Hari':   { nama: '7 Hari',   hari: 7,   harga: 59000 },
  '1 Bulan':  { nama: '1 Bulan',  hari: 30,  harga: 79000 },
  '6 Bulan':  { nama: '6 Bulan',  hari: 180, harga: 349000 },
  '12 Bulan': { nama: '12 Bulan', hari: 365, harga: 599000 }
};

const SAHAM_SYARIAH_IDX = {
  BRIS: 1, TLKM: 1, ASII: 1, ADRO: 1, ANTM: 1, ICBP: 1, INDF: 1, KLBF: 1,
  UNVR: 1, PTBA: 1, ITMG: 1, INCO: 1, MDKA: 1, PGAS: 1, SMGR: 1, INTP: 1,
  EXCL: 1, ISAT: 1, MAPI: 1, ACES: 1, ERAA: 1, CPIN: 1, JPFA: 1, UNTR: 1,
  AKRA: 1, MEDC: 1, HRUM: 1, TPIA: 1, BRPT: 1, AMMN: 1, PGEO: 1, NCKL: 1,
  MYOR: 1, SIDO: 1, MIKA: 1, HEAL: 1, SILO: 1, PWON: 1, BSDE: 1, CTRA: 1,
  SMRA: 1, JSMR: 1, GOTO: 1, BUKA: 1, EMTK: 1, SCMA: 1, ESSA: 1, MBMA: 1
};

const DAFTAR_INSTRUMEN = {
  CRYPTO:    ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'BNBUSDT', 'DOGEUSDT', 'AVAXUSDT', 'LINKUSDT', 'ADAUSDT', 'SUIUSDT'],
  FOREX:     ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCHF', 'EURJPY', 'GBPJPY'],
  KOMODITAS: ['XAUUSD', 'XAGUSD', 'CL', 'NG'],
  SAHAM_ID:  [
    'BBCA', 'BBRI', 'BMRI', 'BBNI', 'BRIS', 'TLKM', 'ASII', 'AMMN', 'BREN', 'TPIA', 'ICBP', 'UNTR', 'ADRO', 'CPIN',
    'ANTM', 'PTBA', 'PGAS', 'MDKA', 'INCO', 'KLBF', 'MAPI', 'AKRA', 'MEDC', 'ITMG', 'HRUM', 'PWON', 'CTRA', 'BSDE',
    'EXCL', 'ISAT', 'JPFA', 'NCKL', 'MBMA', 'BRMS', 'PTRO', 'AADI', 'ADMR',
    'BUMI', 'DEWA', 'ARCI', 'TINS', 'ACES', 'ERAA', 'ESSA', 'SIDO', 'MIKA', 'GOTO', 'BUKA', 'SCMA', 'INDY', 'RATU', 'FILM', 'SMRA', 'ELSA', 'RAJA', 'DOID'
  ],
  SAHAM_AS:  [
    'AAPL', 'MSFT', 'NVDA', 'TSLA', 'AMZN', 'GOOGL', 'META', 'AMD', 'NFLX', 'JPM', 'V', 'WMT',
    'PLTR', 'COIN', 'SOFI', 'RIVN', 'SNAP', 'HOOD', 'SMCI', 'ARM', 'MSTR', 'IONQ', 'SOUN'
  ]
};

const TIER_SAHAM = {
  BBCA: 'BLUE_CHIP', BBRI: 'BLUE_CHIP', BMRI: 'BLUE_CHIP', BBNI: 'BLUE_CHIP', BRIS: 'BLUE_CHIP',
  TLKM: 'BLUE_CHIP', ASII: 'BLUE_CHIP', AMMN: 'BLUE_CHIP', BREN: 'BLUE_CHIP', TPIA: 'BLUE_CHIP',
  ICBP: 'BLUE_CHIP', INDF: 'BLUE_CHIP', UNTR: 'BLUE_CHIP', ADRO: 'BLUE_CHIP', CPIN: 'BLUE_CHIP', UNVR: 'BLUE_CHIP',
  ANTM: 'MID_CAP', PTBA: 'MID_CAP', PGAS: 'MID_CAP', MDKA: 'MID_CAP', INCO: 'MID_CAP',
  KLBF: 'MID_CAP', MAPI: 'MID_CAP', AKRA: 'MID_CAP', MEDC: 'MID_CAP', ITMG: 'MID_CAP',
  HRUM: 'MID_CAP', PWON: 'MID_CAP', CTRA: 'MID_CAP', BSDE: 'MID_CAP', EXCL: 'MID_CAP',
  ISAT: 'MID_CAP', JPFA: 'MID_CAP', NCKL: 'MID_CAP', MBMA: 'MID_CAP', BRMS: 'MID_CAP',
  PTRO: 'MID_CAP', AADI: 'MID_CAP', ADMR: 'MID_CAP', SMGR: 'MID_CAP', INTP: 'MID_CAP',
  BUMI: 'SMALL_CAP', DEWA: 'SMALL_CAP', ARCI: 'SMALL_CAP', TINS: 'SMALL_CAP', ACES: 'SMALL_CAP',
  ERAA: 'SMALL_CAP', ESSA: 'SMALL_CAP', SIDO: 'SMALL_CAP', MIKA: 'SMALL_CAP', GOTO: 'SMALL_CAP',
  BUKA: 'SMALL_CAP', SCMA: 'SMALL_CAP', INDY: 'SMALL_CAP', RATU: 'SMALL_CAP', FILM: 'SMALL_CAP',
  SMRA: 'SMALL_CAP', ELSA: 'SMALL_CAP', RAJA: 'SMALL_CAP', DOID: 'SMALL_CAP', EMTK: 'SMALL_CAP',
  WIKA: 'MICRO_CAP', PTPP: 'MICRO_CAP', ADHI: 'MICRO_CAP', WSKT: 'MICRO_CAP', GIAA: 'MICRO_CAP',
  MPPA: 'MICRO_CAP', LPKR: 'MICRO_CAP', MLPL: 'MICRO_CAP', KRAS: 'MICRO_CAP', SOCI: 'MICRO_CAP',
  FREN: 'MICRO_CAP', ZINC: 'NANO_CAP', BEBS: 'NANO_CAP', KAYU: 'NANO_CAP', REAL: 'NANO_CAP',
  AAPL: 'BLUE_CHIP', MSFT: 'BLUE_CHIP', NVDA: 'BLUE_CHIP', TSLA: 'BLUE_CHIP', AMZN: 'BLUE_CHIP',
  GOOGL: 'BLUE_CHIP', META: 'BLUE_CHIP', JPM: 'BLUE_CHIP', V: 'BLUE_CHIP', WMT: 'BLUE_CHIP',
  AMD: 'MID_CAP', NFLX: 'MID_CAP', PLTR: 'MID_CAP', COIN: 'MID_CAP', ARM: 'MID_CAP', MSTR: 'MID_CAP', SMCI: 'MID_CAP',
  SOFI: 'SMALL_CAP', RIVN: 'SMALL_CAP', SNAP: 'SMALL_CAP', HOOD: 'SMALL_CAP', IONQ: 'SMALL_CAP', SOUN: 'SMALL_CAP'
};

const DAFTAR_BROKER_IDX = [
  { code: 'AD', nama: 'OSO Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'AF', nama: 'Harita Kencana Sekuritas', tipe: 'Lokal' },
  { code: 'AG', nama: 'Kiwoom Sekuritas Indonesia', tipe: 'Asing' },
  { code: 'AH', nama: 'Shinhan Sekuritas Indonesia', tipe: 'Asing' },
  { code: 'AI', nama: 'UOB Kay Hian Sekuritas', tipe: 'Asing' },
  { code: 'AK', nama: 'UBS Sekuritas Indonesia', tipe: 'Asing' },
  { code: 'AN', nama: 'Wanteg Sekuritas', tipe: 'Lokal' },
  { code: 'AO', nama: 'ERDIKHA ELIT SEKURITAS', tipe: 'Lokal' },
  { code: 'AP', nama: 'Pacific Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'AR', nama: 'Binaartha Sekuritas', tipe: 'Lokal' },
  { code: 'AT', nama: 'Phintraco Sekuritas', tipe: 'Ritel' },
  { code: 'AZ', nama: 'Sucor Sekuritas', tipe: 'Institusi' },
  { code: 'BB', nama: 'Verdhana Sekuritas Indonesia', tipe: 'Asing' },
  { code: 'BF', nama: 'Inti Fikasa Sekuritas', tipe: 'Lokal' },
  { code: 'BK', nama: 'J.P. Morgan Sekuritas Indonesia', tipe: 'Asing' },
  { code: 'BQ', nama: 'Korea Investment and Sekuritas Indonesia', tipe: 'Asing' },
  { code: 'BR', nama: 'Trust Sekuritas', tipe: 'Lokal' },
  { code: 'BS', nama: 'Equity Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'CC', nama: 'Mandiri Sekuritas', tipe: 'BUMN' },
  { code: 'CD', nama: 'Mega Capital Sekuritas', tipe: 'Institusi' },
  { code: 'CP', nama: 'KB Valbury Sekuritas', tipe: 'Ritel' },
  { code: 'DD', nama: 'Makindo Sekuritas', tipe: 'Lokal' },
  { code: 'DH', nama: 'Sinarmas Sekuritas', tipe: 'Institusi' },
  { code: 'DP', nama: 'DBS Vickers Sekuritas Indonesia', tipe: 'Asing' },
  { code: 'DR', nama: 'RHB Sekuritas Indonesia', tipe: 'Asing' },
  { code: 'DU', nama: 'KAF Sekuritas Indonesia', tipe: 'Asing' },
  { code: 'DX', nama: 'Bahana Sekuritas', tipe: 'BUMN' },
  { code: 'EL', nama: 'Evergreen Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'EP', nama: 'MNC Sekuritas', tipe: 'Ritel' },
  { code: 'ES', nama: 'Ekokapital Sekuritas', tipe: 'Lokal' },
  { code: 'FO', nama: 'Forte Global Sekuritas', tipe: 'Lokal' },
  { code: 'FS', nama: 'Yuanta Sekuritas Indonesia', tipe: 'Asing' },
  { code: 'FZ', nama: 'Waterfront Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'GA', nama: 'BNC Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'GI', nama: 'Webull Sekuritas Indonesia', tipe: 'Ritel' },
  { code: 'GR', nama: 'Panin Sekuritas Tbk', tipe: 'Ritel' },
  { code: 'GW', nama: 'HSBC Sekuritas Indonesia', tipe: 'Asing' },
  { code: 'HD', nama: 'KGI Sekuritas Indonesia', tipe: 'Asing' },
  { code: 'HP', nama: 'Henan Putihrai Sekuritas', tipe: 'Lokal' },
  { code: 'IC', nama: 'Integrity Capital Sekuritas', tipe: 'Lokal' },
  { code: 'ID', nama: 'Anugerah Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'IF', nama: 'Samuel Sekuritas Indonesia', tipe: 'Institusi' },
  { code: 'IH', nama: 'Pacific 2000 Sekuritas', tipe: 'Lokal' },
  { code: 'II', nama: 'Danatama Makmur Sekuritas', tipe: 'Lokal' },
  { code: 'IN', nama: 'Investindo Nusantara Sekuritas', tipe: 'Lokal' },
  { code: 'IP', nama: 'Yugen Bertumbuh Sekuritas', tipe: 'Lokal' },
  { code: 'IT', nama: 'Inti Teladan Sekuritas', tipe: 'Lokal' },
  { code: 'IU', nama: 'Indo Capital Sekuritas', tipe: 'Lokal' },
  { code: 'KI', nama: 'Ciptadana Sekuritas Asia', tipe: 'Institusi' },
  { code: 'KK', nama: 'Phillip Sekuritas Indonesia', tipe: 'Ritel' },
  { code: 'KS', nama: 'Karta Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'KZ', nama: 'CLSA Sekuritas Indonesia', tipe: 'Asing' },
  { code: 'LG', nama: 'Trimegah Sekuritas Indonesia Tbk', tipe: 'Institusi' },
  { code: 'LH', nama: 'Royal Investium Sekuritas', tipe: 'Lokal' },
  { code: 'LS', nama: 'Reliance Sekuritas Indonesia Tbk', tipe: 'Lokal' },
  { code: 'MG', nama: 'Semesta Indovest Sekuritas', tipe: 'Lokal' },
  { code: 'MI', nama: 'Victoria Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'MK', nama: 'Ekuator Swarna Sekuritas', tipe: 'Lokal' },
  { code: 'MU', nama: 'Minna Padi Investama Sekuritas Tbk', tipe: 'Lokal' },
  { code: 'NI', nama: 'BNI Sekuritas', tipe: 'BUMN' },
  { code: 'OD', nama: 'BRI Danareksa Sekuritas', tipe: 'BUMN' },
  { code: 'OK', nama: 'NET Sekuritas', tipe: 'Lokal' },
  { code: 'PC', nama: 'FAC Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'PD', nama: 'Indo Premier Sekuritas', tipe: 'Ritel' },
  { code: 'PF', nama: 'Danasakti Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'PG', nama: 'Panca Global Sekuritas', tipe: 'Lokal' },
  { code: 'PI', nama: 'Magenta Kapital Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'PO', nama: 'Pilarmas Investindo Sekuritas', tipe: 'Lokal' },
  { code: 'PP', nama: 'Aldiracita Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'PS', nama: 'Paramitra Alfa Sekuritas', tipe: 'Lokal' },
  { code: 'QA', nama: 'Tuntun Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'RB', nama: 'Ina Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'RF', nama: 'Buana Capital Sekuritas', tipe: 'Institusi' },
  { code: 'RG', nama: 'Profindo Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'RO', nama: 'Pluang Maju Sekuritas', tipe: 'Ritel' },
  { code: 'RS', nama: 'Yulie Sekuritas Indonesia Tbk', tipe: 'Lokal' },
  { code: 'RX', nama: 'Macquarie Sekuritas Indonesia', tipe: 'Asing' },
  { code: 'SA', nama: 'Elit Sukses Sekuritas', tipe: 'Lokal' },
  { code: 'SF', nama: 'Surya Fajar Sekuritas', tipe: 'Lokal' },
  { code: 'SH', nama: 'Artha Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'SQ', nama: 'BCA Sekuritas', tipe: 'Institusi' },
  { code: 'SS', nama: 'Supra Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'TP', nama: 'OCBC Sekuritas Indonesia', tipe: 'Asing' },
  { code: 'TS', nama: 'Dwidana Sakti Sekuritas', tipe: 'Lokal' },
  { code: 'XA', nama: 'NH Korindo Sekuritas Indonesia', tipe: 'Asing' },
  { code: 'XC', nama: 'Ajaib Sekuritas Asia', tipe: 'Ritel' },
  { code: 'XL', nama: 'Stockbit Sekuritas Digital', tipe: 'Ritel' },
  { code: 'YB', nama: 'Yakin Bertumbuh Sekuritas', tipe: 'Lokal' },
  { code: 'YJ', nama: 'Lotus Andalan Sekuritas', tipe: 'Lokal' },
  { code: 'YO', nama: 'Amantara Sekuritas Indonesia', tipe: 'Lokal' },
  { code: 'YP', nama: 'Mirae Asset Sekuritas Indonesia', tipe: 'Ritel' },
  { code: 'YU', nama: 'CGS International Sekuritas Indonesia', tipe: 'Asing' },
  { code: 'ZP', nama: 'Maybank Sekuritas Indonesia', tipe: 'Asing' },
  { code: 'ZR', nama: 'Bumiputera Sekuritas', tipe: 'Lokal' }
];

const SEKTOR_MAP_TV = {
  'finance': 'Keuangan & Bank', 'financial': 'Keuangan & Bank', 'financial services': 'Keuangan & Bank', 'banks': 'Keuangan & Bank',
  'energy minerals': 'Energi & Tambang', 'energy': 'Energi & Tambang', 'oil & gas': 'Energi & Tambang',
  'non-energy minerals': 'Bahan Baku', 'process industries': 'Bahan Baku', 'basic materials': 'Bahan Baku', 'materials': 'Bahan Baku', 'chemicals': 'Bahan Baku',
  'consumer non-durables': 'Konsumer', 'consumer durables': 'Konsumer', 'consumer services': 'Konsumer', 'consumer cyclicals': 'Konsumer',
  'consumer defensive': 'Konsumer', 'consumer staples': 'Konsumer', 'retail trade': 'Konsumer', 'retail': 'Konsumer', 'food & beverage': 'Konsumer',
  'communications': 'Infrastruktur & Telko', 'communication services': 'Infrastruktur & Telko', 'telecommunications': 'Infrastruktur & Telko', 'utilities': 'Infrastruktur & Telko', 'infrastructure': 'Infrastruktur & Telko',
  'technology services': 'Teknologi', 'electronic technology': 'Teknologi', 'technology': 'Teknologi', 'software': 'Teknologi',
  'health technology': 'Kesehatan', 'health services': 'Kesehatan', 'healthcare': 'Kesehatan', 'pharmaceuticals': 'Kesehatan',
  'producer manufacturing': 'Industri', 'industrial services': 'Industri', 'commercial services': 'Industri', 'industrials': 'Industri', 'distribution services': 'Industri', 'miscellaneous': 'Industri',
  'transportation': 'Transportasi', 'logistics': 'Transportasi', 'real estate': 'Properti', 'property': 'Properti'
};

const SEKTOR_MANUAL = {
  BBCA: 'Keuangan & Bank', BBRI: 'Keuangan & Bank', BMRI: 'Keuangan & Bank', BBNI: 'Keuangan & Bank', BRIS: 'Keuangan & Bank', BBTN: 'Keuangan & Bank', BINA: 'Keuangan & Bank',
  ADRO: 'Energi & Tambang', PTBA: 'Energi & Tambang', ITMG: 'Energi & Tambang', MEDC: 'Energi & Tambang', PGAS: 'Energi & Tambang', BUMI: 'Energi & Tambang', DEWA: 'Energi & Tambang', AKRA: 'Energi & Tambang', INDY: 'Energi & Tambang', ELSA: 'Energi & Tambang', RAJA: 'Energi & Tambang', DOID: 'Energi & Tambang', HRUM: 'Energi & Tambang', AADI: 'Energi & Tambang', ADMR: 'Energi & Tambang',
  ANTM: 'Bahan Baku', INCO: 'Bahan Baku', MDKA: 'Bahan Baku', AMMN: 'Bahan Baku', TPIA: 'Bahan Baku', BRPT: 'Bahan Baku', NCKL: 'Bahan Baku', MBMA: 'Bahan Baku', BRMS: 'Bahan Baku', ARCI: 'Bahan Baku', TINS: 'Bahan Baku', ESSA: 'Bahan Baku', SMGR: 'Bahan Baku', INTP: 'Bahan Baku', GULA: 'Bahan Baku',
  ICBP: 'Konsumer', INDF: 'Konsumer', UNVR: 'Konsumer', MYOR: 'Konsumer', CPIN: 'Konsumer', JPFA: 'Konsumer', MAPI: 'Konsumer', ACES: 'Konsumer', ERAA: 'Konsumer', SIDO: 'Konsumer', ULTJ: 'Konsumer', WIIM: 'Konsumer',
  TLKM: 'Infrastruktur & Telko', EXCL: 'Infrastruktur & Telko', ISAT: 'Infrastruktur & Telko', BREN: 'Infrastruktur & Telko', PGEO: 'Infrastruktur & Telko', JSMR: 'Infrastruktur & Telko',
  PWON: 'Properti', BSDE: 'Properti', CTRA: 'Properti', SMRA: 'Properti',
  GOTO: 'Teknologi', BUKA: 'Teknologi', EMTK: 'Teknologi', SCMA: 'Teknologi',
  KLBF: 'Kesehatan', MIKA: 'Kesehatan', HEAL: 'Kesehatan', SILO: 'Kesehatan',
  ASII: 'Industri', UNTR: 'Industri', PTRO: 'Industri', SMSM: 'Industri'
};

// RAM TTL Cache (hangat antar-invokasi Vercel Singapore -> 0ms!)
const _MEM_CACHE = new Map();
function cacheGet(k) {
  const e = _MEM_CACHE.get(k);
  if (!e) return null;
  if (Date.now() > e.exp) { _MEM_CACHE.delete(k); return null; }
  return e.v;
}
function cacheSet(k, v, ttlSec) {
  if (_MEM_CACHE.size > 300) {
    const firstKey = _MEM_CACHE.keys().next().value;
    if (firstKey) _MEM_CACHE.delete(firstKey);
  }
  _MEM_CACHE.set(k, { v: v, exp: Date.now() + (ttlSec || 120) * 1000 });
}

function waktuWIB(d) {
  const dt = d || new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  }).formatToParts(dt);
  const m = {};
  parts.forEach((p) => { m[p.type] = p.value; });
  return `${m.year}-${m.month}-${m.day} ${m.hour}:${m.minute}:${m.second}`;
}

function tanggalWIB(d) {
  return waktuWIB(d).slice(0, 10);
}

function bulatkanFraksiIDX(harga) {
  const p = Number(harga) || 0;
  if (p <= 0) return 0;
  const tick = p < 200 ? 1 : p < 500 ? 2 : p < 2000 ? 5 : p < 5000 ? 10 : 25;
  return Math.round(p / tick) * tick;
}

function bulatkanHarga(market, harga) {
  const p = Number(harga) || 0;
  if (market === 'SAHAM_ID') return bulatkanFraksiIDX(p);
  if (market === 'FOREX') return Number(p.toFixed(p > 20 ? 3 : 5));
  if (p < 1) return Number(p.toFixed(5));
  if (p < 100) return Number(p.toFixed(3));
  return Number(p.toFixed(2));
}

function fmtRp(v) {
  const n = Number(v || 0);
  if (!isFinite(n)) return 'Rp0';
  const sign = n < 0 ? '-' : '';
  return sign + 'Rp' + Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function tierSaham(symbol, marketCap, marketOpt) {
  const sym = String(symbol || '').toUpperCase().replace('.JK', '');
  const mc = Number(marketCap || 0);
  if (mc > 0) {
    if (marketOpt === 'SAHAM_AS') {
      if (mc >= 10e9) return 'BLUE_CHIP';
      if (mc >= 2e9) return 'MID_CAP';
      if (mc >= 300e6) return 'SMALL_CAP';
      if (mc >= 50e6) return 'MICRO_CAP';
      return 'NANO_CAP';
    }
    if (mc >= 50e12) return 'BLUE_CHIP';
    if (mc >= 10e12) return 'MID_CAP';
    if (mc >= 2e12) return 'SMALL_CAP';
    if (mc >= 500e9) return 'MICRO_CAP';
    return 'NANO_CAP';
  }
  return TIER_SAHAM[sym] || 'SMALL_CAP';
}

function normalisasiSektor(rawTvSector, symbolOpt) {
  const sym = String(symbolOpt || '').toUpperCase().replace('.JK', '');
  const raw = String(rawTvSector || '').trim();
  if (raw) {
    const low = raw.toLowerCase();
    if (SEKTOR_MAP_TV[low]) return SEKTOR_MAP_TV[low];
    if (/bank|financ|insur|capital|invest|credit/.test(low)) return 'Keuangan & Bank';
    if (/energy|oil|gas|coal|fuel/.test(low)) return 'Energi & Tambang';
    if (/mineral|material|metal|mining|chemical|steel|paper|cement|wood/.test(low)) return 'Bahan Baku';
    if (/consumer|retail|food|beverage|tobacco|apparel|household|restaurant|hotel/.test(low)) return 'Konsumer';
    if (/comm|telecom|utilit|infra|power|water|toll|media/.test(low)) return 'Infrastruktur & Telko';
    if (/real estate|propert|reit/.test(low)) return 'Properti';
    if (/tech|software|internet|semiconductor|electronic/.test(low)) return 'Teknologi';
    if (/health|pharma|hospital|medical|biotech/.test(low)) return 'Kesehatan';
    if (/transport|logistic|shipping|airline|freight|marine/.test(low)) return 'Transportasi';
    if (/industr|manufactur|machin|construct|engineer|commercial|service|distribut|auto/.test(low)) return 'Industri';
  }
  return SEKTOR_MANUAL[sym] || 'Industri';
}

function tvTicker(market, sym) {
  sym = String(sym || '').toUpperCase().replace('.JK', '').trim();
  if (market === 'SAHAM_ID') return 'IDX:' + sym;
  if (market === 'CRYPTO') {
    let s = sym.replace(/[^A-Z0-9]/g, '');
    if (s.indexOf('USDT') < 0) s += 'USDT';
    return 'BINANCE:' + s;
  }
  if (market === 'FOREX') return 'FX:' + sym.replace(/[^A-Z]/g, '');
  if (market === 'KOMODITAS') {
    const m = { XAUUSD: 'OANDA:XAUUSD', XAGUSD: 'OANDA:XAGUSD', CL: 'TVC:USOIL', NG: 'TVC:NGAS', GOLD: 'OANDA:XAUUSD', OIL: 'TVC:USOIL' };
    return m[sym] || ('OANDA:' + sym);
  }
  const nyse = { BABA: 1, JPM: 1, V: 1, MA: 1, WMT: 1, KO: 1, DIS: 1, BA: 1, NKE: 1, XOM: 1 };
  return (nyse[sym] ? 'NYSE:' : 'NASDAQ:') + sym;
}

const TV_SCAN_COLS = [
  'name', 'description', 'close', 'change', 'volume',
  'relative_volume_10d_calc', 'RSI', 'EMA20', 'EMA50', 'EMA200',
  'MACD.macd', 'MACD.signal', 'ATR', 'Recommend.All',
  'price_earnings_ttm', 'price_book_fq', 'return_on_equity',
  'open', 'high', 'low', 'Value.Traded', 'market_cap_basic',
  'sector', 'dividends_yield', 'earnings_release_next_trading_date_fq',
  'VWAP',
  'RSI|15', 'EMA20|15', 'MACD.macd|15', 'MACD.signal|15', 'ATR|15', 'Recommend.All|15',
  'RSI|60', 'EMA20|60', 'EMA50|60', 'MACD.macd|60', 'MACD.signal|60', 'ATR|60', 'Recommend.All|60',
  'RSI|1W', 'EMA20|1W', 'EMA50|1W', 'MACD.macd|1W', 'MACD.signal|1W', 'ATR|1W', 'Recommend.All|1W'
];

function parseTradingViewRows(rows, market) {
  return (rows || []).map((row) => {
    const d = row.d || [];
    const sym = String(d[0] || '').replace(/USDT$/, market === 'CRYPTO' ? 'USDT' : '');
    const closeP = Number(d[2] || 0);
    const vol = Number(d[4] || 0);
    const valTraded = Number(d[20] || (closeP * vol) || 0);
    const mcap = Number(d[21] || 0);
    const openP = Number(d[17] || closeP);
    const highP = Number(d[18] || closeP);
    const lowP = Number(d[19] || closeP);
    const vwapP = d[25] != null && Number(d[25]) > 0 ? Number(d[25]) : Number(((highP + lowP + closeP) / 3).toFixed(2));
    const numOr = (idx, fb) => (d[idx] != null && !isNaN(Number(d[idx]))) ? Number(d[idx]) : fb;
    const rsiD = d[6] != null ? Number(Number(d[6]).toFixed(1)) : 50;
    const e20D = Number(d[7] || 0), e50D = Number(d[8] || 0);
    const macdD = Number(d[10] || 0), macdSigD = Number(d[11] || 0);
    const atrD = Number(d[12] || 0), ratD = Number(d[13] || 0);
    return {
      tvTicker: row.s, symbol: sym, companyName: d[1] || sym || '',
      close: closeP, changePct: Number(Number(d[3] || 0).toFixed(2)),
      volume: vol, rvol: Number(Number(d[5] || 1).toFixed(2)),
      rsi: rsiD, ema20: e20D, ema50: e50D, ema200: Number(d[9] || 0),
      macd: macdD, macdSig: macdSigD, atr: atrD, tvRating: ratD, vwap: vwapP,
      m15: { rsi: Number(numOr(26, rsiD).toFixed(1)), ema20: numOr(27, e20D), macd: numOr(28, macdD), macdSig: numOr(29, macdSigD), atr: numOr(30, atrD * 0.45), rating: numOr(31, ratD) },
      h1:  { rsi: Number(numOr(32, rsiD).toFixed(1)), ema20: numOr(33, e20D), ema50: numOr(34, e50D), macd: numOr(35, macdD), macdSig: numOr(36, macdSigD), atr: numOr(37, atrD * 0.65), rating: numOr(38, ratD) },
      w1:  { rsi: Number(numOr(39, rsiD).toFixed(1)), ema20: numOr(40, e20D), ema50: numOr(41, e50D), macd: numOr(42, macdD), macdSig: numOr(43, macdSigD), atr: numOr(44, atrD * 1.9), rating: numOr(45, ratD) },
      per: d[14] != null ? Number(Number(d[14]).toFixed(1)) : null,
      pbv: d[15] != null ? Number(Number(d[15]).toFixed(2)) : null,
      roe: d[16] != null ? Number(Number(d[16]).toFixed(1)) : null,
      open: openP, high: highP, low: lowP, valueTraded: valTraded, marketCap: mcap,
      capTier: tierSaham(sym, mcap, market), sector: normalisasiSektor(d[22] || '', sym),
      divYield: d[23] != null ? Number(Number(d[23]).toFixed(2)) : 0,
      nextEarningsTs: d[24] ? Number(d[24]) : 0
    };
  }).filter((x) => x.close > 0 && x.symbol);
}

async function fetchJsonTimeout(url, opts, ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms || 9000);
  try {
    const res = await fetch(url, Object.assign({ headers: { 'User-Agent': 'Mozilla/5.0' } }, opts || {}, { signal: ctrl.signal }));
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function fetchTextTimeout(url, opts, ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms || 8000);
  try {
    const res = await fetch(url, Object.assign({ headers: { 'User-Agent': 'Mozilla/5.0' } }, opts || {}, { signal: ctrl.signal }));
    if (!res.ok) return '';
    return await res.text();
  } catch (e) {
    return '';
  } finally {
    clearTimeout(t);
  }
}

async function fetchTradingViewBatch(market, symbols) {
  const endpointMap = {
    SAHAM_ID:  'https://scanner.tradingview.com/indonesia/scan',
    SAHAM_AS:  'https://scanner.tradingview.com/america/scan',
    FOREX:     'https://scanner.tradingview.com/forex/scan',
    KOMODITAS: 'https://scanner.tradingview.com/cfd/scan',
    CRYPTO:    'https://scanner.tradingview.com/crypto/scan'
  };
  const url = endpointMap[market] || endpointMap.SAHAM_ID;
  const tickers = (symbols || []).map((s) => tvTicker(market, s));
  const json = await fetchJsonTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
    body: JSON.stringify({ symbols: { tickers: tickers, query: { types: [] } }, columns: TV_SCAN_COLS })
  }, 8000);
  return json ? parseTradingViewRows(json.data || [], market) : [];
}

async function fetchTradingViewAllIDX(paksaSegar, limitOpt) {
  const ck = 'tv_all_idx_v3';
  const lim = Number(limitOpt || 1000);
  if (!paksaSegar) {
    const hit = cacheGet(ck);
    if (hit && hit.length) return lim < hit.length ? hit.slice(0, lim) : hit;
  }
  const json = await fetchJsonTimeout('https://scanner.tradingview.com/indonesia/scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
    body: JSON.stringify({
      filter: [{ left: 'type', operation: 'equal', right: 'stock' }],
      options: { lang: 'en' },
      symbols: { query: { types: [] }, tickers: [] },
      columns: TV_SCAN_COLS,
      sort: { sortBy: 'Value.Traded', sortOrder: 'desc' },
      range: [0, lim]
    })
  }, 10000);
  const parsed = json ? parseTradingViewRows(json.data || [], 'SAHAM_ID') : [];
  if (parsed.length > 20) {
    if (lim >= 900) cacheSet(ck, parsed, 180);
    return parsed;
  }
  return fetchTradingViewBatch('SAHAM_ID', DAFTAR_INSTRUMEN.SAHAM_ID);
}

async function ambilUniverseIDX() {
  const ck = 'idx_universe_lite_v1';
  const hit = cacheGet(ck);
  if (hit && hit.items && hit.items.length) return hit;
  const all = await fetchTradingViewAllIDX(false, 1000);
  const counts = { BLUE_CHIP: 0, MID_CAP: 0, SMALL_CAP: 0, MICRO_CAP: 0, NANO_CAP: 0 };
  const items = all.map((x) => {
    counts[x.capTier] = (counts[x.capTier] || 0) + 1;
    return [x.symbol, x.companyName, x.capTier, x.sector];
  });
  const out = { total: items.length, counts: counts, items: items, updatedAt: waktuWIB() };
  cacheSet(ck, out, 1800);
  return out;
}

async function ambilQuoteLive(market, symbol) {
  market = String(market || 'SAHAM_ID').toUpperCase();
  symbol = String(symbol || 'BBCA').toUpperCase().replace('.JK', '').trim();
  const ck = 'q_' + market + '_' + symbol;
  const hit = cacheGet(ck);
  if (hit) return hit;

  let out = null;
  if (market === 'CRYPTO') {
    const pair = symbol.indexOf('USDT') > -1 ? symbol : symbol + 'USDT';
    const d = await fetchJsonTimeout('https://data-api.binance.vision/api/v3/ticker/24hr?symbol=' + encodeURIComponent(pair), null, 5000);
    if (d && Number(d.lastPrice) > 0) {
      out = { symbol: pair, price: bulatkanHarga(market, Number(d.lastPrice)), changePct: Number(Number(d.priceChangePercent || 0).toFixed(2)), source: 'LIVE · Binance Vision', waktu: waktuWIB() };
    }
  }
  if (!out) {
    const rows = await fetchTradingViewBatch(market, [symbol]);
    if (rows && rows.length && rows[0].close > 0) {
      out = { symbol: symbol, price: bulatkanHarga(market, rows[0].close), changePct: rows[0].changePct, source: 'LIVE · TradingView Publik', waktu: waktuWIB() };
    }
  }
  if (!out) out = { symbol: symbol, price: 0, changePct: 0, source: 'Unavailable', waktu: waktuWIB() };
  cacheSet(ck, out, 12);
  return out;
}

async function ambilQuoteBatch(items) {
  const byMarket = {};
  (items || []).forEach((it) => {
    const mk = String(it.market || 'SAHAM_ID').toUpperCase();
    const sym = String(it.symbol || '').toUpperCase().replace('.JK', '').trim();
    if (!sym) return;
    if (!byMarket[mk]) byMarket[mk] = [];
    if (byMarket[mk].indexOf(sym) < 0) byMarket[mk].push(sym);
  });

  const prices = {};
  await Promise.all(Object.keys(byMarket).map(async (mk) => {
    const syms = byMarket[mk];
    if (mk === 'CRYPTO') {
      await Promise.all(syms.map(async (s) => {
        const q = await ambilQuoteLive('CRYPTO', s);
        if (q && q.price > 0) prices[mk + ':' + s] = q.price;
      }));
    } else {
      const rows = await fetchTradingViewBatch(mk, syms);
      rows.forEach((r) => {
        prices[mk + ':' + r.symbol.replace('.JK', '')] = r.close;
      });
    }
  }));
  return prices;
}

async function fetchIndexChart(indexTicker, rangeKey) {
  const cfg = {
    '1D': { range: '1d', interval: '5m' }, '1W': { range: '5d', interval: '30m' },
    '1M': { range: '1mo', interval: '1d' }, '3M': { range: '3mo', interval: '1d' },
    'YTD': { range: 'ytd', interval: '1d' }, '1Y': { range: '1y', interval: '1wk' }
  }[rangeKey] || { range: '1d', interval: '5m' };

  const urls = [
    `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(indexTicker)}?range=${cfg.range}&interval=${cfg.interval}`,
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(indexTicker)}?range=${cfg.range}&interval=${cfg.interval}`
  ];
  for (const u of urls) {
    const json = await fetchJsonTimeout(u, null, 7000);
    const res = json && json.chart && json.chart.result && json.chart.result[0];
    if (!res) continue;
    const meta = res.meta || {};
    const ts = res.timestamp || [];
    const q = (res.indicators && res.indicators.quote && res.indicators.quote[0]) || {};
    const pts = [];
    for (let i = 0; i < ts.length; i++) {
      if (q.close && q.close[i] != null) pts.push({ t: ts[i] * 1000, c: Number(q.close[i]), v: Number((q.volume && q.volume[i]) || 0) });
    }
    const price = Number(meta.regularMarketPrice || (pts.length ? pts[pts.length - 1].c : 0));
    const prev = Number(meta.chartPreviousClose || meta.previousClose || (pts.length ? pts[0].c : price));
    const chg = Number((price - prev).toFixed(2));
    const chgPct = prev > 0 ? Number(((chg / prev) * 100).toFixed(2)) : 0;
    return {
      symbol: indexTicker, price: Number(price.toFixed(2)), prevClose: Number(prev.toFixed(2)),
      change: chg, changePct: chgPct,
      open: Number((meta.regularMarketOpen || (pts.length ? pts[0].c : price)).toFixed(2)),
      high: Number((meta.regularMarketDayHigh || price).toFixed(2)),
      low: Number((meta.regularMarketDayLow || price).toFixed(2)),
      volume: Number(meta.regularMarketVolume || 0),
      points: pts
    };
  }
  return null;
}

function klasifikasiBeritaIDX(title) {
  const s = String(title || '').toLowerCase();
  if (/unsuspen|pembukaan kembali|dibuka kembali|pencabutan suspen/.test(s)) return 'UNSUSPEND';
  if (/suspen|penghentian sementara|dihentikan sementara/.test(s)) return 'SUSPEND';
  if (/unusual market|uma\b|gerak tidak wajar/.test(s)) return 'UMA';
  if (/dividen|rups|stock split|right issue|akuisisi|merger|ipo/.test(s)) return 'KORPORASI';
  return 'BERITA_IDX';
}

function ekstrakKodeEmiten(title) {
  const m = String(title || '').match(/\(([A-Z]{4})\)/);
  return m ? m[1] : '';
}

function parseRssSimple(xmlText, defaultSource) {
  const out = [];
  if (!xmlText) return out;
  const itemMatches = xmlText.match(/<item>[\s\S]*?<\/item>/gi) || [];
  for (let i = 0; i < Math.min(10, itemMatches.length); i++) {
    const blk = itemMatches[i];
    const tag = (name) => {
      const m = blk.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)<\\/${name}>`, 'i'));
      return m ? m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim() : '';
    };
    const title = tag('title');
    if (!title) continue;
    const link = tag('link');
    const pub = tag('pubDate');
    const src = tag('source') || defaultSource;
    let tgl = '';
    try { if (pub) tgl = waktuWIB(new Date(pub)).slice(5, 16) + ' WIB'; } catch (e) {}
    out.push({
      title: title.replace(/\s+-\s+[^-]+$/, '').trim(),
      category: klasifikasiBeritaIDX(title),
      symbol: ekstrakKodeEmiten(title),
      source: src,
      publishedAt: tgl || waktuWIB().slice(5, 16),
      url: link
    });
  }
  return out;
}

async function ambilBeritaIDXRealtime() {
  const ck = 'idx_news_v1';
  const hit = cacheGet(ck);
  if (hit && hit.length) return hit;

  const [rssSus, rssGen] = await Promise.all([
    fetchTextTimeout('https://news.google.com/rss/search?q=(%22BEI%22+OR+%22IDX%22)+(%22suspensi%22+OR+%22unsuspensi%22+OR+%22suspend%22+OR+%22dibuka+kembali%22+OR+%22UMA%22)+saham&hl=id&gl=ID&ceid=ID:id', null, 5000),
    fetchTextTimeout('https://news.google.com/rss/search?q=(%22IHSG%22+OR+%22BEI%22+OR+%22emiten%22)+saham+Indonesia&hl=id&gl=ID&ceid=ID:id', null, 5000)
  ]);

  const items = parseRssSimple(rssSus, 'Pengumuman BEI').concat(parseRssSimple(rssGen, 'Berita IDX'));
  const seen = {};
  const dedup = [];
  items.forEach((it) => {
    const k = it.title.toLowerCase().slice(0, 48);
    if (!seen[k]) { seen[k] = 1; dedup.push(it); }
  });
  const prio = { SUSPEND: 1, UNSUSPEND: 2, UMA: 3, KORPORASI: 4, BERITA_IDX: 5 };
  dedup.sort((a, b) => (prio[a.category] || 9) - (prio[b.category] || 9));
  const finalNews = dedup.slice(0, 18);
  if (finalNews.length) cacheSet(ck, finalNews, 300);
  return finalNews;
}

async function ambilDashboardMarket(region, rangeKey) {
  region = String(region || 'IDX').toUpperCase();
  rangeKey = String(rangeKey || '1D').toUpperCase();
  const ck = 'dash_mkt2_' + region + '_' + rangeKey;
  const hit = cacheGet(ck);
  if (hit) return hit;

  const isUS = region === 'US';
  const indexTicker = isUS ? '^GSPC' : '^JKSE';
  const indexName = isUS ? 'S&P 500 (US)' : 'IHSG (IDX)';
  const marketKey = isUS ? 'SAHAM_AS' : 'SAHAM_ID';

  const [idxRaw, tvRows, news] = await Promise.all([
    fetchIndexChart(indexTicker, rangeKey),
    isUS ? fetchTradingViewBatch('SAHAM_AS', DAFTAR_INSTRUMEN.SAHAM_AS) : fetchTradingViewAllIDX(false, 1000),
    isUS ? Promise.resolve([]) : ambilBeritaIDXRealtime()
  ]);

  const idxData = idxRaw || { symbol: indexTicker, price: 0, prevClose: 0, change: 0, changePct: 0, open: 0, high: 0, low: 0, volume: 0, points: [] };
  const totalTurnover = tvRows.reduce((s, x) => s + (x.valueTraded || 0), 0);
  const totalVol = tvRows.reduce((s, x) => s + (x.volume || 0), 0);
  const tierCounts = { BLUE_CHIP: 0, MID_CAP: 0, SMALL_CAP: 0, MICRO_CAP: 0, NANO_CAP: 0 };
  const secMap = {};
  tvRows.forEach((x) => {
    tierCounts[x.capTier] = (tierCounts[x.capTier] || 0) + 1;
    const sc = x.sector || 'Industri';
    if (!secMap[sc]) secMap[sc] = { sector: sc, count: 0, up: 0, down: 0, sumChg: 0, valueTraded: 0 };
    secMap[sc].count++;
    if (x.changePct > 0) secMap[sc].up++;
    else if (x.changePct < 0) secMap[sc].down++;
    secMap[sc].sumChg += x.changePct;
    secMap[sc].valueTraded += (x.valueTraded || 0);
  });
  const sectors = Object.keys(secMap).map((k) => {
    const s = secMap[k];
    return { sector: s.sector, count: s.count, up: s.up, down: s.down, avgChangePct: Number((s.sumChg / Math.max(1, s.count)).toFixed(2)), valueTraded: s.valueTraded };
  }).sort((a, b) => b.avgChangePct - a.avgChangePct);

  const liquidRows = tvRows.filter((x) => x.volume > 0);
  const srcRank = liquidRows.length >= 12 ? liquidRows : tvRows;
  const byGainer = srcRank.slice().sort((a, b) => b.changePct - a.changePct).slice(0, 15);
  const byLoser  = srcRank.slice().sort((a, b) => a.changePct - b.changePct).slice(0, 15);
  const byValue  = srcRank.slice().sort((a, b) => b.valueTraded - a.valueTraded).slice(0, 15);
  const byVolume = srcRank.slice().sort((a, b) => b.volume - a.volume).slice(0, 15);
  const byFreq   = srcRank.slice().sort((a, b) => (b.volume * b.rvol) - (a.volume * a.rvol)).slice(0, 15);

  const flowRows = srcRank.slice(0, 120).map((x) => {
    const range = Math.max(x.high - x.low, x.close * 0.005);
    const clv = ((x.close - x.low) - (x.high - x.close)) / range;
    const estFlow = Number(((x.valueTraded * clv * 0.28) / (isUS ? 1e6 : 1e9)).toFixed(2));
    const iep = bulatkanHarga(marketKey, x.close * (1 + (x.changePct * 0.08) / 100));
    const iev = Math.round(x.volume * 0.08);
    return Object.assign({}, x, { estForeignFlow: estFlow, iep: iep, iev: iev });
  });

  const byForeignBuy  = flowRows.filter((x) => x.estForeignFlow > 0).sort((a, b) => b.estForeignFlow - a.estForeignFlow).slice(0, 15);
  const byForeignSell = flowRows.filter((x) => x.estForeignFlow < 0).sort((a, b) => a.estForeignFlow - b.estForeignFlow).slice(0, 15);
  const byIEP         = flowRows.slice().sort((a, b) => b.iev - a.iev).slice(0, 15);
  const heatmap = srcRank.slice().sort((a, b) => b.valueTraded - a.valueTraded).slice(0, 24).map((x) => ({
    symbol: x.symbol, companyName: x.companyName, price: x.close, changePct: x.changePct, valueTraded: x.valueTraded, capTier: x.capTier, sector: x.sector
  }));

  const nowSec = Math.floor(Date.now() / 1000);
  const calList = [];
  srcRank.slice(0, 120).forEach((x) => {
    if (x.nextEarningsTs && x.nextEarningsTs >= nowSec - 86400 && x.nextEarningsTs <= nowSec + 45 * 86400) {
      calList.push({ symbol: x.symbol, companyName: x.companyName, type: 'EARNINGS', date: tanggalWIB(new Date(x.nextEarningsTs * 1000)), detail: 'Jadwal rilis laporan keuangan terdekat. Waspadai gap saat pembukaan.', yieldPct: x.divYield || 0 });
    } else if (x.divYield && x.divYield >= 4.0 && calList.length < 12) {
      calList.push({ symbol: x.symbol, companyName: x.companyName, type: 'DIVIDEN', date: 'Yield ' + x.divYield + '%', detail: 'Emiten dividen tinggi (' + x.divYield + '%). Cek jadwal Cum/Ex-Date sebelum BSJP agar bebas dividend trap.', yieldPct: x.divYield });
    }
  });
  calList.sort((a, b) => (a.type === 'EARNINGS' ? 0 : 1) - (b.type === 'EARNINGS' ? 0 : 1) || (b.yieldPct - a.yieldPct));

  const out = {
    region: region, indexName: indexName, currency: isUS ? 'USD' : 'IDR', rangeKey: rangeKey,
    totalListed: tvRows.length, tierCounts: tierCounts,
    index: Object.assign({}, idxData, { turnover: totalTurnover, volume: idxData.volume || totalVol }),
    heatmap: heatmap, sectors: sectors, calendar: calList.slice(0, 10), news: news,
    rankings: {
      top_gainer: byGainer, top_loser: byLoser, top_value: byValue, top_volume: byVolume,
      top_frequency: byFreq, foreign_buy: byForeignBuy, foreign_sell: byForeignSell, iep_iev: byIEP
    },
    source: 'Vercel SG Turbo · TradingView (' + tvRows.length + ' Emiten) + Yahoo + IDX',
    updatedAt: waktuWIB()
  };
  cacheSet(ck, out, 120);
  return out;
}

async function ambilDashboardLive(region, rangeKey, symbolsOpt) {
  region = String(region || 'IDX').toUpperCase();
  rangeKey = String(rangeKey || '1D').toUpperCase();
  const ck = 'dash_live_' + region + '_' + rangeKey;
  const hit = cacheGet(ck);
  if (hit) return hit;

  const isUS = region === 'US';
  const indexTicker = isUS ? '^GSPC' : '^JKSE';
  const marketKey = isUS ? 'SAHAM_AS' : 'SAHAM_ID';
  const syms = (symbolsOpt && symbolsOpt.length) ? symbolsOpt.slice(0, 24) : (DAFTAR_INSTRUMEN[marketKey] || []).slice(0, 24);

  const [idxData, tvRows] = await Promise.all([
    fetchIndexChart(indexTicker, rangeKey),
    fetchTradingViewBatch(marketKey, syms)
  ]);
  const heatmapMap = {};
  tvRows.forEach((x) => {
    heatmapMap[x.symbol] = { price: x.close, changePct: x.changePct, volume: x.volume, valueTraded: x.valueTraded };
  });
  const out = {
    region: region,
    index: idxData ? { price: idxData.price, prevClose: idxData.prevClose, change: idxData.change, changePct: idxData.changePct, open: idxData.open, high: idxData.high, low: idxData.low, volume: idxData.volume } : null,
    heatmapMap: heatmapMap,
    updatedAt: waktuWIB()
  };
  cacheSet(ck, out, 10);
  return out;
}

function yahooTicker(market, sym) {
  sym = String(sym || '').toUpperCase().trim();
  if (market === 'SAHAM_ID') return sym.endsWith('.JK') ? sym : sym + '.JK';
  if (market === 'FOREX') return sym.replace(/[^A-Z]/g, '') + '=X';
  if (market === 'KOMODITAS') {
    const m = { XAUUSD: 'GC=F', GOLD: 'GC=F', XAGUSD: 'SI=F', CL: 'CL=F', OIL: 'CL=F', NG: 'NG=F' };
    return m[sym] || (sym + '=F');
  }
  if (market === 'CRYPTO') return sym.replace(/USDT$/, '') + '-USD';
  return sym;
}

async function fetchOHLCV(market, symbol, timeframe, paksaSegar) {
  market = String(market || 'SAHAM_ID').toUpperCase();
  symbol = String(symbol || 'BBCA').toUpperCase().replace('.JK', '').trim();
  timeframe = String(timeframe || 'D1').toUpperCase();
  const ck = `ohlcv_${market}_${symbol}_${timeframe}`;
  if (!paksaSegar) {
    const hit = cacheGet(ck);
    if (hit && hit.candles && hit.candles.length >= 20) return hit;
  }

  // 1) CRYPTO -> Binance Vision
  if (market === 'CRYPTO') {
    const pair = symbol.indexOf('USDT') > -1 ? symbol : symbol + 'USDT';
    const ivMap = { M15: '15m', H1: '1h', H4: '4h', D1: '1d', W1: '1w', '1M': '1M' };
    const iv = ivMap[timeframe] || '1d';
    const raw = await fetchJsonTimeout(`https://data-api.binance.vision/api/v3/klines?symbol=${encodeURIComponent(pair)}&interval=${iv}&limit=140`, null, 7000);
    if (Array.isArray(raw) && raw.length >= 20) {
      const candles = raw.map((k) => ({ t: Number(k[0]), o: Number(k[1]), h: Number(k[2]), l: Number(k[3]), c: Number(k[4]), v: Number(k[5]) }));
      const out = { candles: candles, source: 'LIVE · Binance Vision (Vercel SG)', companyName: pair, currency: 'USD', delayed: false };
      cacheSet(ck, out, timeframe === 'M15' ? 45 : 120);
      return out;
    }
  }

  // 2) Saham ID / AS / Forex / Komoditas -> Yahoo Finance v8 (+ TradingView Meta paralel)
  const ySym = yahooTicker(market, symbol);
  const yCfg = {
    M15: { range: '5d', interval: '15m' },
    H1:  { range: '1mo', interval: '60m' },
    H4:  { range: '3mo', interval: '60m' },
    D1:  { range: '1y', interval: '1d' },
    W1:  { range: '2y', interval: '1wk' },
    '1M':{ range: '5y', interval: '1mo' }
  }[timeframe] || { range: '1y', interval: '1d' };

  const [yJson, tvRows] = await Promise.all([
    fetchJsonTimeout(`https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ySym)}?range=${yCfg.range}&interval=${yCfg.interval}&events=div,split`, null, 8000)
      .then((r) => r || fetchJsonTimeout(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ySym)}?range=${yCfg.range}&interval=${yCfg.interval}&events=div,split`, null, 8000)),
    fetchTradingViewBatch(market, [symbol])
  ]);

  const tvMeta = tvRows && tvRows.length ? tvRows[0] : null;
  const res = yJson && yJson.chart && yJson.chart.result && yJson.chart.result[0];
  if (res) {
    const meta = res.meta || {};
    const ts = res.timestamp || [];
    const q = (res.indicators && res.indicators.quote && res.indicators.quote[0]) || {};
    const candles = [];
    for (let i = 0; i < ts.length; i++) {
      if (q.close && q.close[i] != null && q.open && q.open[i] != null) {
        candles.push({ t: ts[i] * 1000, o: Number(q.open[i]), h: Number(q.high[i] || q.close[i]), l: Number(q.low[i] || q.close[i]), c: Number(q.close[i]), v: Number((q.volume && q.volume[i]) || 0) });
      }
    }
    if (candles.length >= 15) {
      let corpAlert = null;
      const evs = res.events || {};
      if (evs.dividends) {
        const keys = Object.keys(evs.dividends).sort();
        const lastDiv = keys.length ? evs.dividends[keys[keys.length - 1]] : null;
        if (lastDiv && lastDiv.date) {
          const daysAgo = Math.abs((Date.now() / 1000 - lastDiv.date) / 86400);
          if (daysAgo <= 30) corpAlert = { type: 'DIVIDEN', message: 'Riwayat/jadwal dividen terbaru terdeteksi (Rp/nilai ' + Number(lastDiv.amount || 0).toFixed(2) + '). Waspadai potensi gap ex-date.' };
        }
      }
      const out = {
        candles: candles,
        source: tvMeta ? 'LIVE · TradingView + Yahoo Finance (Vercel SG)' : 'Yahoo Finance Publik (Vercel SG)',
        companyName: (tvMeta && tvMeta.companyName) || meta.longName || meta.shortName || symbol,
        currency: meta.currency || (market === 'SAHAM_ID' ? 'IDR' : 'USD'),
        delayed: !tvMeta,
        tvMeta: tvMeta,
        corporateAlert: corpAlert
      };
      cacheSet(ck, out, (timeframe === 'M15' || timeframe === 'H1') ? 60 : 180);
      return out;
    }
  }
  return null;
}

function ambilFundamentalRingkas(market, symbol, tvMeta) {
  if (market !== 'SAHAM_ID' && market !== 'SAHAM_AS') return null;
  if (!tvMeta) return null;
  const tier = tvMeta.capTier || tierSaham(symbol, tvMeta.marketCap, market);
  const tierMap = { BLUE_CHIP: 'Blue Chip', MID_CAP: 'Mid Cap', SMALL_CAP: 'Small Cap', MICRO_CAP: 'Micro Cap', NANO_CAP: 'Nano Cap' };
  const tierLbl = tierMap[tier] || 'Small Cap';
  const per = tvMeta.per, pbv = tvMeta.pbv, roe = tvMeta.roe;
  let health = 'Netral', healthTone = 'muted';
  if ((roe != null && roe < 0) || (per != null && (per < 0 || per > 60)) || (pbv != null && pbv > 7)) {
    health = 'High Risk / Valuasi Mahal';
    healthTone = 'bear';
  } else if ((roe != null && roe >= 10) && (per != null && per > 0 && per <= 25) && (pbv == null || pbv <= 4)) {
    health = 'Fundamental Sehat';
    healthTone = 'bull';
  } else if (per != null && per > 0 && per <= 15) {
    health = 'Valuasi Murah / Undervalued';
    healthTone = 'bull';
  } else if (roe != null && roe >= 5) {
    health = 'Cukup Sehat';
    healthTone = 'indigo';
  }
  let mcapText = '';
  if (tvMeta.marketCap > 0) {
    if (market === 'SAHAM_ID') {
      mcapText = tvMeta.marketCap >= 1e12
        ? 'Rp' + (tvMeta.marketCap / 1e12).toFixed(1).replace('.', ',') + ' T'
        : 'Rp' + (tvMeta.marketCap / 1e9).toFixed(1).replace('.', ',') + ' M';
    } else {
      mcapText = tvMeta.marketCap >= 1e9
        ? '$' + (tvMeta.marketCap / 1e9).toFixed(1) + 'B'
        : '$' + (tvMeta.marketCap / 1e6).toFixed(1) + 'M';
    }
  }
  const badgeText = tierLbl + ' · ' + health;
  return {
    per: per, pbv: pbv, roe: roe, divYield: tvMeta.divYield || 0,
    marketCap: tvMeta.marketCap || 0, marketCapText: mcapText,
    capTier: tier, healthTone: healthTone, riskBadge: badgeText, label: badgeText
  };
}

module.exports = {
  APP_VERSION, APP_NAME, PAKET_LANGGANAN, SAHAM_SYARIAH_IDX, DAFTAR_INSTRUMEN,
  TIER_SAHAM, DAFTAR_BROKER_IDX, cacheGet, cacheSet, waktuWIB, tanggalWIB,
  bulatkanFraksiIDX, bulatkanHarga, fmtRp, tierSaham, normalisasiSektor,
  fetchTradingViewBatch, fetchTradingViewAllIDX, ambilUniverseIDX,
  ambilQuoteLive, ambilQuoteBatch, ambilDashboardMarket, ambilDashboardLive,
  fetchOHLCV, ambilFundamentalRingkas
};
