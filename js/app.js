/**
 * app.js - Router Instan Turbo2 (seq guard, 90ms delayed skeleton, segarkanDiam,
 * intent prefetch, F5 zero-wait restore), Shell responsif, Theme toggle, & PWA Installer.
 */
(function (w) {
  var PAGES = {
    dashboard:   w.PageDashboard,
    analisa:     w.PageAnalisa,
    compare:     w.PageCompare,
    rekomendasi: w.PageRekomendasi,
    broksum:     w.PageBroksum,
    chart:       w.PageChartAI,
    harian:      w.PageSignalHarian,
    trades:      w.PagePortfolio,
    admin:       w.PageAdmin
  };

  var NAV_ITEMS = [
    { id: 'dashboard',   label: 'Dashboard',          shortLabel: 'Dashboard', icon: 'dashboard', bottom: true },
    { id: 'analisa',     label: 'Analisa Sendiri',    shortLabel: 'Analisa',   icon: 'candles',   bottom: true },
    { id: 'compare',     label: 'Bandingkan Emiten',  shortLabel: 'Compare',   icon: 'compare',   bottom: false },
    { id: 'rekomendasi', label: 'Rekomendasi Saham',  shortLabel: 'Rekomen',   icon: 'award',     bottom: true },
    { id: 'broksum',     label: 'Analisa Broksum',    shortLabel: 'Broksum',   icon: 'users',     bottom: true },
    { id: 'chart',       label: 'Analisa Chart AI',   shortLabel: 'Chart AI',  icon: 'scan',      bottom: false },
    { id: 'harian',      label: 'Signal Harian',      shortLabel: 'Signal',    icon: 'radar',     bottom: true },
    { id: 'trades',      label: 'Active, Alert & Riwayat', shortLabel: 'Alert', icon: 'briefcase', bottom: false },
    { id: 'admin',       label: 'Admin Panel',        shortLabel: 'Admin',     icon: 'shield',    bottom: false, adminOnly: true }
  ];

  // ==========================================================================
  // 1. UI UTILITIES (Toast, Theme Light/Dark, Copy, PWA Install Prompt)
  // ==========================================================================
  var deferredInstall = null;
  var UI = {
    lang: localStorage.getItem('et_lang') || 'ID',
    isDark: function () { return document.documentElement.getAttribute('data-theme') === 'dark'; },
    initTheme: function () {
      var saved = localStorage.getItem('et_theme') || 'light';
      document.documentElement.setAttribute('data-theme', saved);
    },
    toggleTheme: function () {
      var next = this.isDark() ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('et_theme', next);
    },
    toggleLang: function () {
      this.lang = this.lang === 'ID' ? 'EN' : 'ID';
      localStorage.setItem('et_lang', this.lang);
      this.toast('Bahasa diatur ke ' + this.lang, 'info');
    },
    toast: function (msg, type) {
      var reg = document.getElementById('toast-region');
      if (!reg) return;
      var el = document.createElement('div');
      el.className = 'toast toast-' + (type || 'info');
      el.setAttribute('role', 'status');
      el.textContent = msg;
      reg.appendChild(el);
      setTimeout(function () { el.remove(); }, 3200);
    },
    copy: function (text, label) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { UI.toast((label || 'Teks') + ' tersalin.', 'ok'); });
      } else {
        UI.toast('Browser tidak mendukung salin otomatis.', 'warn');
      }
    }
  };
  UI.initTheme();

  // ==========================================================================
  // 2. MANAJEMEN SESI (1-Call Login _sesudah + F5 Zero-Wait sessionStorage)
  // ==========================================================================
  var Sesi = {
    uid: '',
    me: null,
    boot: null,
    deviceId: function () {
      var d = localStorage.getItem('et_dev_id');
      if (!d) { d = 'dev-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); localStorage.setItem('et_dev_id', d); }
      return d;
    },
    simpanToken: function (tok) {
      w.API.token = tok;
      try { sessionStorage.setItem('et_tok', tok); } catch (e) {}
    },
    simpan: function (tok, me) {
      this.simpanToken(tok);
      this.me = me;
      this.uid = me ? me.id : '';
      try { sessionStorage.setItem('et_me', JSON.stringify(me)); } catch (e) {}
    },
    terapkanBoot: function (b) {
      this.boot = b;
      if (b && b.me) { this.me = b.me; this.uid = b.me.id; }
      try { if (this.uid) sessionStorage.setItem('et_boot_' + this.uid, JSON.stringify(b)); } catch (e) {}
    },
    bootTersimpan: function () {
      try {
        var tok = sessionStorage.getItem('et_tok');
        var me = JSON.parse(sessionStorage.getItem('et_me') || 'null');
        if (!tok || !me) return null;
        w.API.token = tok; this.me = me; this.uid = me.id;
        return JSON.parse(sessionStorage.getItem('et_boot_' + me.id) || 'null');
      } catch (e) { return null; }
    },
    masukDenganAksi: function (action, payload, halamanTujuan) {
      w.Data.hapusSemua();
      var target = halamanTujuan || 'dashboard';
      var pg = PAGES[target];
      var muatAwal = (pg && pg.muat) ? pg.muat() : [];
      return w.T(action, payload, { lengkap: true, sesudah: [['auth.boot', {}]].concat(muatAwal) }).then(function (res) {
        Sesi.simpan(res.data.token, res.data.me);
        var bRes = res.sesudah && res.sesudah[0];
        if (bRes && bRes.ok) {
          Sesi.terapkanBoot(bRes.data);
          Shell.pasang();
          location.hash = '#/' + target;
          Router.tampilkan(true);
          Sesi.prefetchPeran();
          return bRes.data;
        }
        return w.API.panggil('auth.boot', {}).then(function (b) {
          Sesi.terapkanBoot(b);
          Shell.pasang();
          location.hash = '#/' + target;
          Router.tampilkan(true);
          Sesi.prefetchPeran();
          return b;
        });
      });
    },
    prefetchPeran: function () {
      // Prefetch ringan saja (universe IDX untuk autocomplete + rekomendasi/harian yang sudah L2 cached) agar tidak membebani GAS
      w.Data.prefetch([
        ['market.universe', {}],
        ['stocks.recommend', { market: 'SAHAM_ID', style: 'SWING', capTier: 'ALL', sector: 'ALL', syariahOnly: false }],
        ['screener.list', { market: 'ALL', capTier: 'ALL', sector: 'ALL' }]
      ], false);
    },
    keluar: function () {
      w.Data.hapusSemua();
      try {
        if (this.uid) sessionStorage.removeItem('et_boot_' + this.uid);
        sessionStorage.removeItem('et_tok');
        sessionStorage.removeItem('et_me');
      } catch (e) {}
      w.API.token = ''; this.me = null; this.uid = ''; this.boot = null;
      if (w.LiveFeed) { w.LiveFeed.stop(); w.LiveFeed.stopDashboard(); w.LiveFeed.stopAlertWatcher(); if (w.LiveFeed.stopTradeWatcher) w.LiveFeed.stopTradeWatcher(); }
      Shell.terpasang = false;
      w.PageAuth.render(document.getElementById('app'));
    },
    berakhir: function (msg) {
      UI.toast(msg || 'Sesi berakhir. Silakan login kembali.', 'warn');
      this.keluar();
    }
  };

  // ==========================================================================
  // 3. SHELL APLIKASI (Desktop Sidebar + Mobile Header + Drawer + Bottom Nav)
  // ==========================================================================
  var Shell = {
    terpasang: false,
    drawerOpen: false,
    pasang: function () {
      var app = document.getElementById('app');
      var me = Sesi.me || { username: 'Member', role: 'member', plan_name: 'Pro' };
      var isAdmin = me.role === 'admin' || me.role === 'superadmin';
      var pendingPay = (Sesi.boot && Sesi.boot.badges && Sesi.boot.badges.pendingPayments) || 0;
      var navVis = NAV_ITEMS.filter(function (n) { return !n.adminOnly || isAdmin; });
      var bNav = NAV_ITEMS.filter(function (n) { return n.bottom; });

      app.innerHTML =
        '<div class="shell">' +
          '<header class="mobile-topbar">' +
            '<div class="row">' +
              '<button type="button" class="btn btn-icon" id="btn-drawer" aria-label="Buka menu navigasi" aria-expanded="false">' + w.ikon('menu', 18) + '</button>' +
              '<div class="brand"><span class="brand-icon">' + w.ikon('trend-up', 16) + '</span><span class="brand-name">EasyTrader</span></div>' +
            '</div>' +
            '<div class="row">' +
              '<button type="button" class="btn btn-sm" id="btn-pwa-m" style="display:none">Instal</button>' +
              '<button type="button" class="btn btn-icon" id="btn-theme-m" aria-label="Ganti tema">' + w.ikon(UI.isDark() ? 'sun' : 'moon', 16) + '</button>' +
            '</div>' +
          '</header>' +

          '<div class="drawer-backdrop" id="drawer-bg" hidden></div>' +
          '<aside class="sidebar" id="et-sidebar" aria-label="Navigasi Utama">' +
            '<div class="stack">' +
              '<div class="row-between" style="padding:4px 8px">' +
                '<div class="brand"><span class="brand-icon">' + w.ikon('trend-up', 18) + '</span><span class="brand-name">EasyTrader</span></div>' +
                '<button type="button" class="btn btn-icon" id="btn-theme-d" aria-label="Ganti tema">' + w.ikon(UI.isDark() ? 'sun' : 'moon', 16) + '</button>' +
              '</div>' +
              '<div class="nav-group-label">Analisa &amp; Market</div>' +
              '<nav class="nav-list" id="side-nav">' +
                navVis.map(function (n) {
                  var locked = ((Sesi.boot && Sesi.boot.settings && Sesi.boot.settings.lockedMenus) || []).indexOf(n.id) > -1;
                  return '<a href="#/' + n.id + '" class="nav-item" data-nav="' + n.id + '">' +
                    w.ikon(n.icon, 17) + '<span>' + n.label + '</span>' +
                    (locked ? '<span class="nav-lock" title="Menu dikunci Admin">' + w.ikon('lock', 13) + '</span>' : '') +
                    (n.id === 'admin' && pendingPay > 0 ? '<span class="nav-badge">' + pendingPay + '</span>' : '') +
                  '</a>';
                }).join('') +
              '</nav>' +
            '</div>' +

            '<div class="stack-sm">' +
              '<button type="button" class="btn btn-primary btn-sm btn-block" id="btn-pwa-d" style="display:none">' + w.ikon('download', 15) + '<span>Pasang Aplikasi (PWA)</span></button>' +
              '<div class="card stack-sm" style="padding:12px">' +
                '<div class="row-between"><strong style="font-size:13px">' + (me.username || 'Member') + '</strong><span class="badge badge-bull">' + (me.plan_name || 'Aktif') + '</span></div>' +
                (me.subscription_until ? '<span class="muted" style="font-size:11px">Aktif s.d. ' + String(me.subscription_until).slice(0, 10) + '</span>' : '') +
                '<span class="muted" id="et-conn-badge" style="font-size:11.5px">' + (w.API.modeDemo ? 'Mode Pratinjau Lokal' : (w.API.modeVercel ? 'Mode Turbo · Vercel SG' : 'Terhubung Server GAS')) + '</span>' +
                (me.role === 'member' ? '<button type="button" class="btn btn-sm btn-block" id="btn-renew-plan" style="margin-top:4px">' + w.ikon('qr', 14) + '<span>Perpanjang / Upgrade</span></button>' : '') +
              '</div>' +
              '<button type="button" class="btn btn-danger-ghost btn-block" id="btn-logout">' + w.ikon('logout', 16) + '<span>Keluar</span></button>' +
            '</div>' +
          '</aside>' +

          '<main id="main-content" class="main-wrap">' +
            (w.API.modeDemo ? '<div class="demo-ribbon" style="max-width:1280px;margin:0 auto 14px"><span><strong>Mode Pratinjau Lokal:</strong> Data analisa menggunakan simulator deterministik lokal. Isi <code>GAS_API_URL</code> di <code>js/config.js</code> untuk data pasar &amp; Supabase asli.</span></div>' : '') +
            '<div id="page-slot" class="page-view"></div>' +
          '</main>' +

          '<nav class="bottom-nav" aria-label="Navigasi Cepat Ponsel">' +
            bNav.map(function (n) {
              var locked = ((Sesi.boot && Sesi.boot.settings && Sesi.boot.settings.lockedMenus) || []).indexOf(n.id) > -1;
              return '<a href="#/' + n.id + '" class="bnav-item" data-nav="' + n.id + '">' + w.ikon(locked ? 'lock' : n.icon, 18) + '<span>' + (n.shortLabel || n.label.split(' ')[0]) + '</span></a>';
            }).join('') +
          '</nav>' +
        '</div>';

      this.terpasang = true;
      this.bindShell();
      updateInstallButtons();
      if (w.LiveFeed && w.LiveFeed.startAlertWatcher) w.LiveFeed.startAlertWatcher();
      if (w.LiveFeed && w.LiveFeed.startTradeWatcher) w.LiveFeed.startTradeWatcher();
    },

    setDrawer: function (open) {
      this.drawerOpen = open;
      var sb = document.getElementById('et-sidebar');
      var bg = document.getElementById('drawer-bg');
      var bd = document.getElementById('btn-drawer');
      if (sb) sb.classList.toggle('open-drawer', open);
      if (bg) bg.hidden = !open;
      if (bd) bd.setAttribute('aria-expanded', String(open));
    },

    perbaruiKunciMenu: function () {
      var lockedList = (Sesi.boot && Sesi.boot.settings && Sesi.boot.settings.lockedMenus) || [];
      document.querySelectorAll('#side-nav .nav-item').forEach(function (a) {
        var id = a.getAttribute('data-nav');
        var oldLock = a.querySelector('.nav-lock');
        if (oldLock) oldLock.remove();
        if (lockedList.indexOf(id) > -1) {
          var sp = document.createElement('span');
          sp.className = 'nav-lock';
          sp.title = 'Menu dikunci Admin';
          sp.innerHTML = w.ikon('lock', 13);
          a.appendChild(sp);
        }
      });
    },

    tandaiAktif: function (id) {
      document.querySelectorAll('[data-nav]').forEach(function (a) {
        if (a.getAttribute('data-nav') === id) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      });
    },

    bindShell: function () {
      var bd = document.getElementById('btn-drawer');
      var bg = document.getElementById('drawer-bg');
      if (bd) bd.addEventListener('click', function () { Shell.setDrawer(!Shell.drawerOpen); });
      if (bg) bg.addEventListener('click', function () { Shell.setDrawer(false); });
      var bRenew = document.getElementById('btn-renew-plan');
      if (bRenew) bRenew.addEventListener('click', function () {
        Shell.setDrawer(false);
        var host = document.createElement('div');
        host.className = 'modal-backdrop';
        host.innerHTML =
          '<div class="modal-card stack" style="max-width:520px;max-height:90vh;overflow-y:auto">' +
            '<div class="row-between"><strong class="h2">Perpanjang / Upgrade Paket</strong><button type="button" class="btn btn-sm" id="mdl-renew-close">Tutup</button></div>' +
            '<div id="mdl-renew-body"></div>' +
          '</div>';
        document.body.appendChild(host);
        host.querySelector('#mdl-renew-close').addEventListener('click', function () { host.remove(); });
        host.addEventListener('click', function (e) { if (e.target === host) host.remove(); });
        if (w.PageAuth && w.PageAuth.renderPaymentWidget) {
          w.PageAuth.renderPaymentWidget(host.querySelector('#mdl-renew-body'), {
            username: (Sesi.me && Sesi.me.username) || '',
            packages: (Sesi.boot && Sesi.boot.packages) || null,
            paymentConfig: (Sesi.boot && Sesi.boot.paymentConfig) || null
          });
        }
      });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && Shell.drawerOpen) Shell.setDrawer(false); });
      document.querySelectorAll('[data-nav]').forEach(function (a) {
        a.addEventListener('click', function () { Shell.setDrawer(false); });
      });

      var toggleT = function () {
        UI.toggleTheme();
        var ic = w.ikon(UI.isDark() ? 'sun' : 'moon', 16);
        ['btn-theme-d', 'btn-theme-m'].forEach(function (id) { var e = document.getElementById(id); if (e) e.innerHTML = ic; });
      };
      ['btn-theme-d', 'btn-theme-m'].forEach(function (id) {
        var e = document.getElementById(id); if (e) e.addEventListener('click', toggleT);
      });
      var lo = document.getElementById('btn-logout');
      if (lo) lo.addEventListener('click', function () { Sesi.keluar(); });

      ['btn-pwa-d', 'btn-pwa-m'].forEach(function (id) {
        var b = document.getElementById(id);
        if (b) b.addEventListener('click', function () {
          if (!deferredInstall) return;
          deferredInstall.prompt();
          deferredInstall.userChoice.then(function () { deferredInstall = null; updateInstallButtons(); });
        });
      });
    }
  };

  // ==========================================================================
  // 4. ROUTER INSTAN TURBO2 (seq guard, 90ms skeleton, segarkanDiam, intent prefetch)
  // ==========================================================================
  var Router = {
    seq: 0,
    aktif: 'dashboard',
    idSekarang: function () {
      var h = (location.hash || '#/dashboard').replace(/^#\/?/, '').split(/[?\/]/)[0];
      return PAGES[h] ? h : 'dashboard';
    },
    tampilkan: function (paksa) {
      if (!Shell.terpasang) return;
      var id = this.idSekarang();
      this.aktif = id;
      if (w.LiveFeed) { w.LiveFeed.stop(); w.LiveFeed.stopDashboard(); }
      Shell.tandaiAktif(id);
      var page = PAGES[id];
      var slot = document.getElementById('page-slot');
      if (!slot || !page) return;

      var lockedList = (Sesi.boot && Sesi.boot.settings && Sesi.boot.settings.lockedMenus) || [];
      var isAdm = Sesi.me && (Sesi.me.role === 'admin' || Sesi.me.role === 'superadmin');
      if (lockedList.indexOf(id) > -1 && !isAdm) {
        document.title = 'Menu Terkunci | EasyTrader';
        slot.innerHTML =
          '<section class="card empty-state" style="padding:36px 20px">' +
            '<span class="badge badge-warn" style="padding:6px 12px">' + w.ikon('lock', 14) + '<span>Menu Dikunci Admin</span></span>' +
            '<h1 class="h2">Akses Menu Ini Sedang Dibatasi</h1>' +
            '<p class="muted" style="max-width:460px">Menu <strong>' + id + '</strong> sedang dikunci sementara oleh Admin EasyTrader. Hubungi admin atau pilih menu lain yang tersedia.</p>' +
          '</section>';
        return;
      }

      var mySeq = ++this.seq;
      var temp = document.createElement('div');
      temp.className = 'page-view';
      var selesai = false;

      // Skeleton tertunda 90ms (data dari cache tampil tanpa kedip!)
      var skelTimer = setTimeout(function () {
        if (!selesai && mySeq === Router.seq) {
          slot.innerHTML = '<div class="card stack"><div class="skel" style="width:45%;height:24px"></div><div class="skel" style="width:100%;height:140px"></div><div class="grid-3"><div class="skel" style="height:80px"></div><div class="skel" style="height:80px"></div><div class="skel" style="height:80px"></div></div></div>';
        }
      }, 90);

      var ctx = { el: temp, basi: function () { return mySeq !== Router.seq; } };
      Promise.resolve(page.render(ctx)).then(function () {
        selesai = true;
        clearTimeout(skelTimer);
        if (mySeq !== Router.seq) return;
        slot.replaceWith(temp);
        temp.id = 'page-slot';
        document.title = (page.judul || 'EasyTrader') + ' | EasyTrader';
        tandaiTabelSortable(temp);
      }, function (er) {
        selesai = true;
        clearTimeout(skelTimer);
        if (mySeq !== Router.seq) return;
        slot.innerHTML = '<section class="card empty-state"><h2 class="h2">Gagal memuat halaman</h2><p>' + (er && er.message ? er.message : 'Terjadi kesalahan jaringan.') + '</p><button type="button" class="btn btn-primary" onclick="Router.muatUlang()">Coba Lagi</button></section>';
      });
    },
    muatUlang: function () {
      var slot = document.getElementById('page-slot');
      if (slot) slot.classList.add('reloading');
      this.tampilkan(true);
    },
    segarkanDiam: w.debounce(function () {
      var y = window.scrollY;
      Router.tampilkan(false);
      setTimeout(function () { window.scrollTo(0, y); }, 20);
    }, 120)
  };

  // Prefetch berbasis niat (mouseover / touchstart / focusin)
  var niatTerakhir = {};
  ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      var a = e.target && e.target.closest && e.target.closest('a[href^="#/"]');
      if (!a || !Sesi.me) return;
      var id = a.getAttribute('href').slice(2).split(/[?\/]/)[0];
      var pg = PAGES[id];
      if (!pg || !pg.muat || Date.now() - (niatTerakhir[id] || 0) < 30000) return;
      niatTerakhir[id] = Date.now();
      w.Data.prefetch(pg.muat(), true);
    }, { passive: true });
  });

  // ==========================================================================
  // 4B. SORTIR TABEL UNIVERSAL (KLIK HEADER KOLOM -> ASCENDING / DESCENDING)
  // ==========================================================================
  function parseSortValue(td) {
    if (!td) return { num: NaN, str: '' };
    var raw = (td.getAttribute('data-sort') || td.textContent || '').trim();
    var firstLine = raw.split('\n')[0].trim();
    // Deteksi angka dengan prefix Rp/$ atau suffix %/T/B/M/K/lot
    var m = firstLine.match(/^([+-]?\s*(?:Rp|\$)?\s*[0-9][0-9.,]*)\s*(T|B|M|K|%)?/i);
    if (m && !/^\d{4}-\d{2}-\d{2}/.test(firstLine)) {
      var numStr = m[1].replace(/Rp|\$|\s/gi, '');
      // Format Indonesia (Rp9.350) vs desimal (+18.4M, -4.2%)
      if (numStr.indexOf('.') > -1 && numStr.indexOf(',') > -1) {
        numStr = numStr.replace(/\./g, '').replace(',', '.');
      } else if (/^\-?\d{1,3}(\.\d{3})+$/.test(numStr)) {
        numStr = numStr.replace(/\./g, '');
      } else {
        numStr = numStr.replace(/,/g, '');
      }
      var v = parseFloat(numStr);
      if (!isNaN(v)) {
        var unit = (m[2] || '').toUpperCase();
        if (unit === 'T') v *= 1e12;
        else if (unit === 'B') v *= 1e9;
        else if (unit === 'M') v *= 1e6;
        else if (unit === 'K') v *= 1e3;
        return { num: v, str: firstLine.toLowerCase() };
      }
    }
    return { num: NaN, str: raw.toLowerCase() };
  }

  function tandaiTabelSortable(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('table.tbl thead th').forEach(function (th) {
      var lbl = (th.textContent || '').trim().toLowerCase();
      if (lbl === 'aksi' || lbl === 'action' || !lbl) return;
      th.classList.add('sortable');
      if (!th.getAttribute('title')) th.setAttribute('title', 'Klik untuk urutkan Ascending / Descending');
    });
  }

  document.addEventListener('click', function (e) {
    var th = e.target && e.target.closest && e.target.closest('table.tbl thead th.sortable');
    if (!th) return;
    var table = th.closest('table');
    var tbody = table && table.querySelector('tbody');
    if (!tbody) return;
    var trs = Array.prototype.slice.call(tbody.querySelectorAll('tr'));
    if (trs.length < 2) return;

    var colIdx = Array.prototype.indexOf.call(th.parentNode.children, th);
    var curDir = th.getAttribute('data-dir') || '';
    var nextDir = curDir === 'asc' ? 'desc' : 'asc';

    Array.prototype.forEach.call(th.parentNode.children, function (h) {
      h.removeAttribute('data-dir');
      h.removeAttribute('aria-sort');
    });
    th.setAttribute('data-dir', nextDir);
    th.setAttribute('aria-sort', nextDir === 'asc' ? 'ascending' : 'descending');

    trs.sort(function (a, b) {
      var va = parseSortValue(a.children[colIdx]);
      var vb = parseSortValue(b.children[colIdx]);
      var cmp;
      if (!isNaN(va.num) && !isNaN(vb.num)) cmp = va.num - vb.num;
      else cmp = va.str.localeCompare(vb.str, 'id');
      return nextDir === 'asc' ? cmp : -cmp;
    });
    var frag = document.createDocumentFragment();
    trs.forEach(function (r) { frag.appendChild(r); });
    tbody.appendChild(frag);
  });

  // Observer ringan agar tabel yang di-render ulang oleh draw() lokal juga otomatis sortable
  var tblObs = new MutationObserver(function (muts) {
    muts.forEach(function (m) {
      if (m.addedNodes && m.addedNodes.length) {
        m.addedNodes.forEach(function (nd) { if (nd.nodeType === 1) tandaiTabelSortable(nd); });
      }
    });
  });
  if (document.body) tblObs.observe(document.body, { childList: true, subtree: true });

  // ==========================================================================
  // 5. PWA SERVICE WORKER & BOOT APLIKASI (F5 Zero-Wait)
  // ==========================================================================
  function updateInstallButtons() {
    ['btn-pwa-d', 'btn-pwa-m'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.style.display = deferredInstall ? 'inline-flex' : 'none';
    });
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredInstall = e;
    updateInstallButtons();
  });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }

  window.addEventListener('hashchange', function () {
    if (Sesi.me) Router.tampilkan();
  });

  function startApp() {
    w.API.hangatkan('boot');
    var bootLama = Sesi.bootTersimpan();
    if (bootLama && Sesi.me) {
      // F5 zero-wait restore dari sessionStorage
      Sesi.terapkanBoot(bootLama);
      w.Data.pulihkanSesi();
      Shell.pasang();
      Router.tampilkan();
      w.API.panggil('auth.boot', {}, { diam: true }).then(function (b) {
        if (w.hashData(b) !== w.hashData(bootLama)) {
          Sesi.terapkanBoot(b);
          Shell.pasang();
          Router.tampilkan();
        }
      }).catch(function (er) { if (er && er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message); });
    } else {
      w.PageAuth.render(document.getElementById('app'));
    }
  }

  w.UI = UI;
  w.Sesi = Sesi;
  w.Shell = Shell;
  w.Router = Router;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startApp);
  else startApp();
})(window);
