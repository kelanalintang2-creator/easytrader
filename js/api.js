/**
 * api.js - Klien REST API pola gas-scale-turbo2 & gas-pro-api.
 * POST selalu memakai text/plain;charset=utf-8 (tanpa CORS preflight OPTIONS),
 * mendukung batch, _sesudah (1-call login/write), retry otomatis untuk baca & SERVER_BUSY,
 * sliding token, dan fallback ke Demo Engine lokal bila GAS_API_URL belum diisi.
 */
(function (w) {
  var BACA = {};
  function daftarBaca(list) {
    list.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; });
  }
  daftarBaca('auth.boot market.quote market.universe dashboard.market dashboard.live analyze.compare screener.list stocks.recommend history.list broksum.list broksum.tracker broksum.byBroker trades.list watchlist.list alerts.list alerts.checkLive admin.summary admin.payments admin.members admin.trials admin.logs admin.secretsGet crm.list payment.config payment.status admin.paymentConfigGet');
  var BACA_RINGAN_TULIS = { 'analyze.run': 1, 'analyze.chart': 1 };

  // Daftar aksi super cepat yang diproses langsung di Vercel Singapore (/api/rpc -> Supabase ~80-150ms)
  var VERCEL_FAST = {};
  'auth.login auth.boot market.quote market.universe dashboard.market dashboard.live analyze.run analyze.compare analyze.chart stocks.recommend screener.list trades.list trades.create trades.update trades.close trades.delete trades.refreshPrices paper.reset alerts.list alerts.create alerts.remove alerts.checkLive history.list history.delete watchlist.list watchlist.save watchlist.remove broksum.list broksum.delete payment.config payment.checkVoucher payment.submit payment.status admin.summary admin.payments admin.members admin.trials admin.createTrial admin.revokeTrial admin.logs admin.lockedMenusSave admin.paymentConfigGet admin.paymentConfigSave crm.list'
    .split(/\s+/).forEach(function (a) { if (a) VERCEL_FAST[a] = 1; });
  var vercelDisabled = false;

  function urlVercel_() {
    if (vercelDisabled) return '';
    var cfgU = (w.CONFIG && w.CONFIG.VERCEL_RPC_URL) || 'auto';
    if (cfgU === 'off' || cfgU === false) return '';
    if (/^https?:\/\/.+/.test(cfgU)) return cfgU;
    if (cfgU === 'auto' && w.location && /^https?:$/.test(w.location.protocol)) {
      var h = String(w.location.hostname || '').toLowerCase();
      // Otomatis aktif pada deployment Vercel atau domain kustom (non-GitHub Pages)
      if (h.indexOf('github.io') < 0 && h !== 'localhost' && h !== '127.0.0.1' && !/^192\.168\./.test(h)) {
        return '/api/rpc';
      }
    }
    return '';
  }

  function bisaLewatVercel_(req) {
    if (!urlVercel_()) return false;
    if (req.action === 'batch') {
      var calls = (req.payload && req.payload.calls) || [];
      return calls.length > 0 && calls.every(function (c) { return !!VERCEL_FAST[c.action]; });
    }
    if (!VERCEL_FAST[req.action]) return false;
    if (req.action === 'auth.login' && String((req.payload && req.payload.username) || '').trim().toLowerCase() === 'darurat') return false;
    var ses = req.payload && req.payload._sesudah;
    if (Array.isArray(ses) && ses.some(function (s) { return !VERCEL_FAST[s[0]]; })) return false;
    return true;
  }

  function ApiError(code, message, fields) {
    this.code = code || 'SERVER';
    this.message = message || 'Terjadi kesalahan saat menghubungi server.';
    this.fields = fields || null;
  }
  ApiError.prototype = Object.create(Error.prototype);

  function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }

  function debounce(fn, ms) {
    var t;
    return function () {
      var a = arguments, s = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(s, a); }, ms);
    };
  }

  function urlValid_() {
    var u = (w.CONFIG && w.CONFIG.GAS_API_URL) || '';
    return /^https?:\/\/.+/.test(u) && u.indexOf('TEMPEL_URL') < 0;
  }

  var progCount = 0;
  function setProg(on) {
    progCount = Math.max(0, progCount + (on ? 1 : -1));
    API.sibuk = progCount;
    var el = document.getElementById('top-progress');
    if (el) el.classList.toggle('active', progCount > 0);
  }

  var API = {
    token: '',
    modeDemo: false,
    modeVercel: false,
    sibuk: 0,
    lastMs: 0,
    versiServer: '',
    BACA: BACA,

    pakaiDemo: function () {
      if (w.CONFIG && w.CONFIG.FORCE_DEMO) return true;
      return !urlValid_() && !urlVercel_() && !!(w.CONFIG && w.CONFIG.USE_DEMO_FALLBACK);
    },

    panggil: function (action, payload, opsi) {
      opsi = opsi || {};
      var self = this;
      var req = { action: action, token: this.token, payload: Object.assign({}, payload || {}) };
      if (opsi.sesudah) req.payload._sesudah = opsi.sesudah;
      if (!opsi.diam) setProg(true);

      var promise = this.pakaiDemo()
        ? (this.modeDemo = true, w.DemoEngine.handle(req))
        : (this.modeDemo = false, this._kirim(req, opsi, 0));

      return promise.then(function (res) {
        if (!opsi.diam) setProg(false);
        if (res.tokenBaru) { self.token = res.tokenBaru; if (w.Sesi) w.Sesi.simpanToken(res.tokenBaru); }
        if (res.ms != null) self.lastMs = res.ms;
        if (res.v) self.versiServer = res.v;
        if (res.nq > 0 && !self.modeDemo) kurasNotif();

        if (!res.ok) {
          var er = res.error || { code: 'SERVER', message: res.message };
          if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login' && action !== 'auth.loginAdmin') {
            if (w.Sesi) w.Sesi.berakhir(er.message);
          }
          throw new ApiError(er.code, er.message, er.fields);
        }
        if (!BACA[action] && action !== 'batch' && w.Data) {
          if (BACA_RINGAN_TULIS[action]) w.Data.tandaiBasi('history.list');
          else w.Data.setelahTulis(opsi.sesudah, res.sesudah);
        }
        return opsi.lengkap ? res : res.data;
      }, function (err) {
        if (!opsi.diam) setProg(false);
        throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi ke server gagal.');
      });
    },

    _kirim: function (req, opsi, coba) {
      var self = this;
      var vUrl = bisaLewatVercel_(req) ? urlVercel_() : '';
      if (vUrl && !opsi.paksaGas) {
        return self._kirimKe(vUrl, req, opsi, coba, true).then(function (res) {
          if (res && res.fallbackGas) {
            if (res.error && res.error.code === 'RPC_UNCONFIGURED') vercelDisabled = true;
            if (urlValid_()) return self._kirimKe(w.CONFIG.GAS_API_URL, req, opsi, 0, false);
          }
          if (res && res.engine === 'vercel-sin1') {
            self.modeVercel = true;
            var badgeEl = document.getElementById('et-conn-badge');
            if (badgeEl) badgeEl.textContent = 'Mode Turbo · Vercel SG (' + (res.ms || 0) + ' ms)';
          }
          return res;
        }, function (err) {
          // Bila /api/rpc tidak tersedia (mis. hosting statis tanpa Serverless), otomatis pindah ke GAS tanpa error
          if (err && err.httpStatus === 404) vercelDisabled = true;
          if (urlValid_()) return self._kirimKe(w.CONFIG.GAS_API_URL, req, opsi, 0, false);
          throw err;
        });
      }
      return self._kirimKe(w.CONFIG.GAS_API_URL, req, opsi, coba, false);
    },

    _kirimKe: function (targetUrl, req, opsi, coba, isVercel) {
      var self = this;
      var ctrl = w.AbortController ? new AbortController() : null;
      var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, opsi.batasMs || (isVercel ? 25000 : 45000));
      var bolehUlang = BACA[req.action] || req.action === 'batch';

      return fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // WAJIB text/plain anti-CORS preflight
        body: JSON.stringify(req),
        redirect: 'follow',
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (r) {
        clearTimeout(batas);
        if (!r.ok) {
          var he = new Error('HTTP ' + r.status);
          he.httpStatus = r.status;
          throw he;
        }
        return r.text();
      }).then(function (txt) {
        try { return JSON.parse(txt); }
        catch (e) { throw new Error('Respons server bukan JSON. Pastikan URL /exec & akses "Siapa saja".'); }
      }).then(function (res) {
        if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) {
          return jeda(700 * (coba + 1)).then(function () { return self._kirimKe(targetUrl, req, opsi, coba + 1, isVercel); });
        }
        return res;
      }, function (err) {
        clearTimeout(batas);
        if (isVercel) throw err;
        if (bolehUlang && coba < 2) {
          return jeda(600 * (coba + 1)).then(function () { return self._kirimKe(targetUrl, req, opsi, coba + 1, false); });
        }
        throw new ApiError('JARINGAN', err && err.name === 'AbortError'
          ? 'Server tidak merespons (batas waktu). Coba lagi.'
          : 'Tidak dapat terhubung ke server GAS.');
      });
    },

    hangatkan: function (lingkup) {
      if (this.pakaiDemo()) return;
      try {
        var k = 'et_warm_' + lingkup;
        var t = Number(sessionStorage.getItem(k) || 0);
        if (Date.now() - t < 240000) return;
        sessionStorage.setItem(k, String(Date.now()));
        fetch(w.CONFIG.GAS_API_URL + '?w=' + encodeURIComponent(lingkup), { mode: 'no-cors' }).catch(function () {});
      } catch (e) {}
    }
  };

  var kurasNotif = debounce(function () {
    API.panggil('notif.kuras', {}, { diam: true }).catch(function () {});
  }, 600);

  w.ApiError = ApiError;
  w.debounce = debounce;
  w.API = API;
})(window);
