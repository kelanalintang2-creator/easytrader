/**
 * data.js - Lapisan Data Turbo2: SWR 30 detik, dedupe in-flight, epoch tulis,
 * tick batcher (<=10 aksi baca dalam 1 POST), prefetch idle/niat, dan pemulihan sessionStorage F5.
 */
(function (w) {
  function hashData(d) {
    var s = JSON.stringify(d || ''), h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return h;
  }

  var Data = {
    c: {},
    inflight: {},
    epoch: 0,
    dipakai: {},
    antre: null,
    SEGAR: 180000,

    kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },

    ambil: function (a, p, opsi) {
      opsi = opsi || {};
      var k = this.kunci(a, p);
      var e = this.c[k];
      var segar = opsi.ttl == null ? this.SEGAR : opsi.ttl;
      this.dipakai[k] = 1;

      if (e && !opsi.paksa && !e.tulis) {
        if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true);
        return Promise.resolve(e.d);
      }
      return this._jaringan(a, p, k, false);
    },

    _jaringan: function (a, p, k, latar) {
      var self = this;
      var ep = this.epoch;
      if (this.inflight[k]) return this.inflight[k];
      var pr = this._antre(a, p, latar).then(function (d) {
        delete self.inflight[k];
        if (ep !== self.epoch && latar) return d;
        var lama = self.c[k];
        var h = hashData(d);
        self.c[k] = { d: d, t: Date.now(), h: h };
        self.simpanSesi();
        if (latar && lama && lama.h !== h && self.dipakai[k] && w.Router) {
          w.Router.segarkanDiam();
        }
        return d;
      }, function (er) {
        delete self.inflight[k];
        if (latar) return null;
        throw er;
      });
      this.inflight[k] = pr;
      return pr;
    },

    _antre: function (a, p, diam) {
      var self = this;
      return new Promise(function (ok, gagal) {
        if (!self.antre) {
          self.antre = [];
          setTimeout(function () { self._kirimAntre(); }, 0);
        }
        self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
      });
    },

    _kirimAntre: function () {
      var q = this.antre;
      this.antre = null;
      while (q && q.length) {
        var paket = q.splice(0, 10);
        if (paket.length === 1) {
          var j = paket[0];
          w.API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal);
          continue;
        }
        (function (pk) {
          var semuaDiam = pk.every(function (x) { return x.diam; });
          w.API.panggil('batch', { calls: pk.map(function (x) { return { action: x.a, payload: x.p }; }) }, { diam: semuaDiam })
            .then(function (hasil) {
              pk.forEach(function (x, i) {
                var r = (hasil && hasil[i]) || {};
                if (r.tokenBaru) { w.API.token = r.tokenBaru; if (w.Sesi) w.Sesi.simpanToken(r.tokenBaru); }
                if (r.ok) x.ok(r.data);
                else {
                  if (r.error && r.error.code === 'AUTH_REQUIRED' && w.Sesi) w.Sesi.berakhir(r.error.message);
                  x.gagal(new w.ApiError((r.error || {}).code, (r.error || {}).message));
                }
              });
            }, function (er) { pk.forEach(function (x) { x.gagal(er); }); });
        })(paket);
      }
    },

    tandaiBasi: function (aksiPrefix) {
      var c = this.c;
      Object.keys(c).forEach(function (k) {
        if (k.indexOf(aksiPrefix + '|') === 0) c[k].basi = true;
      });
    },

    setelahTulis: function (minta, hasil) {
      this.epoch++;
      var c = this.c, self = this;
      Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
      (hasil || []).forEach(function (r, i) {
        var q = minta && minta[i];
        if (r && r.ok && q) {
          self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) };
        }
      });
      this.simpanSesi();
    },

    hapusSemua: function () {
      this.c = {};
      this.inflight = {};
      this.dipakai = {};
      this.epoch++;
      try {
        if (w.Sesi && w.Sesi.uid) sessionStorage.removeItem('et_swr_' + w.Sesi.uid);
      } catch (e) {}
    },

    prefetch: function (daftar, segera) {
      var self = this;
      var run = function () {
        (daftar || []).forEach(function (x) {
          var k = self.kunci(x[0], x[1]);
          if (!self.c[k] && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true);
        });
      };
      if (segera) run();
      else if (w.requestIdleCallback) w.requestIdleCallback(run, { timeout: 2200 });
      else setTimeout(run, 800);
    },

    simpanSesi: w.debounce(function () {
      try {
        if (!w.Sesi || !w.Sesi.uid) return;
        var o = {};
        Object.keys(Data.c)
          .sort(function (a, b) { return Data.c[b].t - Data.c[a].t; })
          .slice(0, 30)
          .forEach(function (k) { o[k] = Data.c[k]; });
        sessionStorage.setItem('et_swr_' + w.Sesi.uid, JSON.stringify(o));
        // Simpan cache persisten Dashboard, Screener, & Universe agar buka ulang instan 0ms
        var persist = {};
        ['market.universe|{}', 'dashboard.market|{"region":"IDX","rangeKey":"1D"}', 'screener.list|{"market":"ALL","capTier":"ALL","sector":"ALL"}'].forEach(function (pk) {
          if (Data.c[pk]) persist[pk] = Data.c[pk];
        });
        localStorage.setItem('et_fast_cache_v1', JSON.stringify(persist));
      } catch (e) {}
    }, 800),

    pulihkanSesi: function () {
      try {
        if (!w.Sesi || !w.Sesi.uid) return;
        var o = JSON.parse(sessionStorage.getItem('et_swr_' + w.Sesi.uid) || '{}');
        Object.keys(o).forEach(function (k) { Data.c[k] = o[k]; });
        var pRaw = localStorage.getItem('et_fast_cache_v1');
        if (pRaw) {
          var pObj = JSON.parse(pRaw);
          Object.keys(pObj).forEach(function (pk) {
            if (!Data.c[pk] && pObj[pk] && Date.now() - (pObj[pk].t || 0) < 3600000) {
              pObj[pk].basi = true;
              Data.c[pk] = pObj[pk];
            }
          });
        }
      } catch (e) {}
    }
  };

  w.hashData = hashData;
  w.Data = Data;
  w.Q = function (a, p, o) { return Data.ambil(a, p, o); };
  w.T = function (a, p, o) { return w.API.panggil(a, p, o); };
})(window);
