/**
 * pages-auth.js - Halaman 1: Autentikasi Member, Daftar, Redeem Kode Trial,
 * Login Token Admin, serta Widget Pembayaran Paket Dinamis (QRIS Dinamis, Transfer Bank, Voucher & Cek Status).
 */
(function (w) {
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function compressProofImage(file, cb) {
    var rd = new FileReader();
    rd.onload = function () {
      var img = new Image();
      img.onload = function () {
        var maxW = 960;
        var scale = img.width > maxW ? (maxW / img.width) : 1;
        var c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        cb(c.toDataURL('image/jpeg', 0.72), 'image/jpeg');
      };
      img.onerror = function () { cb(rd.result, file.type || 'image/jpeg'); };
      img.src = rd.result;
    };
    rd.readAsDataURL(file);
  }

  function copyText(txt, label) {
    if (!txt) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(String(txt)).then(function () {
        w.UI.toast((label || 'Teks') + ' disalin.', 'ok');
      }).catch(function () { w.UI.toast('Gagal menyalin.', 'warn'); });
    } else {
      w.UI.toast((label || 'Nilai') + ': ' + txt, 'ok');
    }
  }

  /**
   * Widget Pembayaran Reusable (dipakai di Halaman Login & Modal Perpanjang Paket Member).
   */
  function renderPaymentWidget(container, opts) {
    var opt = opts || {};
    var defaultPkgs = [
      { id: 'PKG-1B', nama: '1 Bulan', hari: 30, harga: 79000, hargaCoret: 99000, badge: 'Fleksibel', badgeTone: 'muted', aktif: true },
      { id: 'PKG-6B', nama: '6 Bulan', hari: 180, harga: 349000, hargaCoret: 474000, badge: 'Hemat 26%', badgeTone: 'bull', aktif: true }
    ];
    var state = {
      packages: (opt.packages && opt.packages.length) ? opt.packages : defaultPkgs,
      pc: opt.paymentConfig || { enableQris: true, enableBank: false, qrisMerchant: 'EASYTRADER ID', qrisStaticPayload: '', useUniqueCode: true, bankAccounts: [] },
      selectedIdx: 0,
      method: 'QRIS',
      selectedBankId: '',
      uniqueCode: 100 + Math.floor(Math.random() * 880),
      voucherInput: '',
      voucherApplied: null,
      username: opt.username || '',
      proofBase64: '',
      proofMime: '',
      proofName: '',
      statusList: null,
      loadingCfg: !opt.skipFetch
    };

    function syncDefaults() {
      if (state.selectedIdx >= state.packages.length) state.selectedIdx = 0;
      if (!state.pc.enableQris && state.pc.enableBank && state.pc.bankAccounts.length) state.method = 'BANK';
      else if (state.method === 'BANK' && (!state.pc.enableBank || !state.pc.bankAccounts.length)) state.method = 'QRIS';
      if (!state.selectedBankId && state.pc.bankAccounts && state.pc.bankAccounts.length) {
        state.selectedBankId = state.pc.bankAccounts[0].id;
      }
    }

    function getPricing() {
      var pkg = state.packages[state.selectedIdx] || state.packages[0] || defaultPkgs[0];
      var base = Number(pkg.harga || 0);
      var disc = 0;
      if (state.voucherApplied && state.voucherApplied.valid) {
        disc = state.voucherApplied.type === 'percent'
          ? Math.round(base * (Math.min(100, Number(state.voucherApplied.value || 0)) / 100))
          : Math.round(Number(state.voucherApplied.value || 0));
        disc = Math.min(base, disc);
      }
      var afterDisc = Math.max(0, base - disc);
      var uniq = (state.method === 'BANK' && state.pc.useUniqueCode) ? state.uniqueCode : 0;
      return { pkg: pkg, base: base, disc: disc, afterDisc: afterDisc, uniq: uniq, total: afterDisc + uniq };
    }

    function drawWidget() {
      syncDefaults();
      var pr = getPricing();
      var pkg = pr.pkg;
      var dynPayload = (state.method === 'QRIS' && state.pc.qrisStaticPayload && w.QRIS)
        ? w.QRIS.buildDynamic(state.pc.qrisStaticPayload, pr.total)
        : '';
      var activeBank = (state.pc.bankAccounts || []).find(function (b) { return b.id === state.selectedBankId; }) || (state.pc.bankAccounts || [])[0];

      container.innerHTML =
        '<div class="stack">' +
          '<div class="row-between">' +
            '<div class="stack-sm"><span class="badge badge-indigo">Langganan Pro</span><h2 class="h2">Pilih Paket Langganan</h2></div>' +
            '<span class="muted">' + w.ikon('qr', 22) + '</span>' +
          '</div>' +
          '<p class="muted" style="font-size:13px">Akses penuh sinyal 5 market, AI Broksum, Paper Trading, dan alert WhatsApp Grade A.</p>' +

          '<div class="grid-2">' +
            state.packages.map(function (pk, idx) {
              var sel = idx === state.selectedIdx;
              var tone = pk.badgeTone || 'muted';
              var perBl = pk.hari >= 60 ? ('Setara Rp' + Math.round(Number(pk.harga || 0) / (pk.hari / 30)).toLocaleString('id-ID') + ' / bln') : ('Akses penuh ' + (pk.hari || 30) + ' hari');
              return '<button type="button" class="card stack-sm" data-pkg-idx="' + idx + '" style="text-align:left;padding:14px;' + (sel ? 'border:2px solid var(--primary);background:var(--primary-soft)' : '') + '">' +
                '<div class="row-between" style="gap:6px"><strong>' + esc(pk.nama) + '</strong>' + (pk.badge ? '<span class="badge badge-' + esc(tone) + '">' + esc(pk.badge) + '</span>' : '') + '</div>' +
                (Number(pk.hargaCoret || 0) > Number(pk.harga || 0) ? '<span class="muted num" style="font-size:12px;text-decoration:line-through">Rp' + Number(pk.hargaCoret).toLocaleString('id-ID') + '</span>' : '') +
                '<div class="h2 num">Rp' + Number(pk.harga || 0).toLocaleString('id-ID') + '</div>' +
                '<span class="muted" style="font-size:12px">' + esc(perBl) + '</span>' +
              '</button>';
            }).join('') +
          '</div>' +

          '<div class="row" style="gap:8px;align-items:flex-end">' +
            '<div class="field" style="flex:1"><label for="pw-voucher">Kode Voucher / Promo (Opsional)</label><input id="pw-voucher" class="input mono" type="text" value="' + esc(state.voucherInput) + '" placeholder="Mis. HEMAT20"></div>' +
            '<button type="button" class="btn btn-sm" id="pw-apply-vch" style="height:40px">Terapkan</button>' +
          '</div>' +
          (state.voucherApplied ? '<div class="badge badge-bull" style="align-self:flex-start">Voucher ' + esc(state.voucherApplied.code) + ' aktif (-Rp' + pr.disc.toLocaleString('id-ID') + ')</div>' : '') +

          ((state.pc.enableQris && state.pc.enableBank && state.pc.bankAccounts.length) ? (
            '<div class="tabs" role="tablist" aria-label="Metode Pembayaran">' +
              '<button type="button" role="tab" class="tab-btn" style="flex:1" data-pay-method="QRIS" aria-selected="' + (state.method === 'QRIS') + '">QRIS Dinamis</button>' +
              '<button type="button" role="tab" class="tab-btn" style="flex:1" data-pay-method="BANK" aria-selected="' + (state.method === 'BANK') + '">Transfer Bank</button>' +
            '</div>'
          ) : '') +

          (state.method === 'QRIS' && state.pc.enableQris ? (
            '<div class="card stack-sm" style="padding:14px;background:var(--bg);align-items:center;text-align:center">' +
              '<div class="row-between" style="width:100%"><strong style="font-size:13px">' + esc(state.pc.qrisMerchant || 'EASYTRADER ID') + '</strong><span class="badge badge-bull">QRIS Dinamis</span></div>' +
              (dynPayload ? (
                '<canvas id="pw-qris-canvas" style="border-radius:8px;border:1px solid var(--border);background:#fff;max-width:220px;height:auto"></canvas>' +
                '<div class="muted" style="font-size:12px">Nominal <strong>Rp' + pr.total.toLocaleString('id-ID') + '</strong> otomatis terisi saat dipindai.</div>' +
                '<button type="button" class="btn btn-sm" id="pw-dl-qris">' + w.ikon('download', 14) + '<span>Simpan Gambar QRIS (Untuk HP)</span></button>'
              ) : (
                '<p class="muted" style="font-size:12.5px;margin:8px 0">QRIS Dinamis belum dikonfigurasi Admin. Silakan hubungi Admin atau pilih Transfer Bank jika tersedia.</p>'
              )) +
            '</div>'
          ) : '') +

          (state.method === 'BANK' && state.pc.enableBank && state.pc.bankAccounts.length ? (
            '<div class="card stack-sm" style="padding:14px;background:var(--bg)">' +
              '<strong style="font-size:13px">Pilih Rekening Tujuan Transfer</strong>' +
              '<div class="stack-sm">' +
                state.pc.bankAccounts.map(function (b) {
                  var isSel = activeBank && b.id === activeBank.id;
                  return '<div class="row-between" data-bank-pick="' + esc(b.id) + '" style="cursor:pointer;padding:10px;border-radius:var(--radius-md);border:' + (isSel ? '2px solid var(--primary)' : '1px solid var(--border)') + ';background:var(--surface)">' +
                    '<div><strong>' + esc(b.bank) + '</strong> · <span class="mono">' + esc(b.noRek) + '</span><br><span class="muted" style="font-size:12px">a.n. ' + esc(b.atasNama || '-') + '</span></div>' +
                    '<button type="button" class="btn btn-sm" data-copy-rek="' + esc(b.noRek) + '">Salin</button>' +
                  '</div>';
                }).join('') +
              '</div>' +
              (pr.uniq > 0 ? '<div class="muted" style="font-size:12px">Termasuk kode unik <strong>+' + pr.uniq + '</strong> agar verifikasi lebih cepat.</div>' : '') +
            '</div>'
          ) : '') +

          '<form id="pw-form-pay" class="stack">' +
            '<div class="field"><label for="pw-user">Username Akun Anda</label><input id="pw-user" class="input" type="text" value="' + esc(state.username) + '" placeholder="Contoh: member_demo" required autocomplete="username"></div>' +
            '<div class="row-between" style="background:var(--bg);padding:12px;border-radius:var(--radius-md);border:1px solid var(--border)">' +
              '<div><span class="muted" style="font-size:12px">Total Pembayaran (' + esc(pkg.nama) + ')</span><div class="h2 num">Rp' + pr.total.toLocaleString('id-ID') + '</div></div>' +
              '<button type="button" class="btn btn-sm" id="pw-copy-amt">Salin Nominal</button>' +
            '</div>' +
            '<label class="dropzone" for="pw-file">' +
              w.ikon('upload', 22) +
              '<strong id="pw-file-lbl">' + (state.proofBase64 ? ('Siap dikirim: ' + esc(state.proofName || 'Bukti transfer')) : 'Unggah Bukti Transfer / QRIS') + '</strong>' +
              '<span class="muted" style="font-size:12px">PNG / JPG / WEBP, otomatis dikompresi</span>' +
              '<input id="pw-file" type="file" accept="image/*" class="sr-only">' +
            '</label>' +
            '<div class="row" style="gap:8px">' +
              '<button type="submit" class="btn btn-primary" style="flex:1">' + w.ikon('send', 16) + '<span>Kirim Bukti Pembayaran</span></button>' +
              '<button type="button" class="btn" id="pw-cek-status">Cek Status</button>' +
            '</div>' +
          '</form>' +

          (state.statusList ? (
            '<div class="card stack-sm" style="padding:12px;background:var(--bg)">' +
              '<div class="row-between"><strong style="font-size:12.5px">Riwayat Pembayaran Terakhir</strong><button type="button" class="btn btn-sm" id="pw-hide-status">Tutup</button></div>' +
              (state.statusList.length === 0 ? '<span class="muted" style="font-size:12px">Belum ada riwayat pembayaran untuk username ini.</span>' : state.statusList.map(function (st) {
                var bc = st.status === 'approved' ? 'badge-bull' : (st.status === 'rejected' ? 'badge-bear' : 'badge-warn');
                var lbl = st.status === 'approved' ? 'Disetujui' : (st.status === 'rejected' ? 'Ditolak' : 'Menunggu');
                return '<div class="row-between" style="font-size:12px;border-top:1px solid var(--border);padding-top:6px"><div><strong class="mono">' + esc(st.qris_ref) + '</strong> · ' + esc(st.plan_name) + ' (Rp' + Number(st.amount || 0).toLocaleString('id-ID') + ')<br><span class="muted">' + esc(st.note || '') + '</span></div><span class="badge ' + bc + '">' + lbl + '</span></div>';
              }).join('')) +
            '</div>'
          ) : '') +
        '</div>';

      if (dynPayload && w.QRIS) {
        var cvs = container.querySelector('#pw-qris-canvas');
        if (cvs) w.QRIS.renderCanvas(cvs, dynPayload, { size: 220 });
      }
      bindWidgetEvents(dynPayload, pr);
    }

    function bindWidgetEvents(dynPayload, pr) {
      container.querySelectorAll('[data-pkg-idx]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.selectedIdx = Number(btn.getAttribute('data-pkg-idx')) || 0;
          state.voucherApplied = null;
          drawWidget();
        });
      });
      container.querySelectorAll('[data-pay-method]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.method = btn.getAttribute('data-pay-method');
          drawWidget();
        });
      });
      container.querySelectorAll('[data-bank-pick]').forEach(function (el) {
        el.addEventListener('click', function (e) {
          if (e.target.closest('[data-copy-rek]')) return;
          state.selectedBankId = el.getAttribute('data-bank-pick');
          drawWidget();
        });
      });
      container.querySelectorAll('[data-copy-rek]').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          copyText(btn.getAttribute('data-copy-rek'), 'Nomor rekening');
        });
      });
      var bDl = container.querySelector('#pw-dl-qris');
      if (bDl && dynPayload && w.QRIS) {
        bDl.addEventListener('click', function () {
          w.QRIS.downloadPng(dynPayload, { merchant: state.pc.qrisMerchant, amount: pr.total, label: pr.pkg.nama });
          w.UI.toast('Gambar QRIS Dinamis berhasil diunduh.', 'ok');
        });
      }
      var bCopyAmt = container.querySelector('#pw-copy-amt');
      if (bCopyAmt) bCopyAmt.addEventListener('click', function () { copyText(String(pr.total), 'Nominal transfer'); });

      var bVch = container.querySelector('#pw-apply-vch');
      if (bVch) bVch.addEventListener('click', function () {
        var inp = container.querySelector('#pw-voucher');
        state.voucherInput = inp ? inp.value.trim().toUpperCase() : '';
        if (!state.voucherInput) { state.voucherApplied = null; drawWidget(); return; }
        bVch.disabled = true;
        w.API.panggil('payment.checkVoucher', { code: state.voucherInput, amount: pr.base }).then(function (r) {
          state.voucherApplied = r;
          w.UI.toast('Voucher ' + r.code + ' diterapkan!', 'ok');
          drawWidget();
        }).catch(function (er) {
          state.voucherApplied = null;
          w.UI.toast(er.message, 'err');
          bVch.disabled = false;
        });
      });

      var pf = container.querySelector('#pw-file');
      if (pf) pf.addEventListener('change', function () {
        var f = pf.files && pf.files[0];
        if (!f) return;
        if (f.size > 6 * 1024 * 1024) { w.UI.toast('Ukuran file maksimal 6 MB.', 'err'); return; }
        compressProofImage(f, function (b64, mime) {
          state.proofBase64 = b64;
          state.proofMime = mime;
          state.proofName = f.name;
          var lbl = container.querySelector('#pw-file-lbl');
          if (lbl) lbl.textContent = 'Siap dikirim: ' + f.name;
        });
      });

      var uInp = container.querySelector('#pw-user');
      if (uInp) uInp.addEventListener('input', function () { state.username = uInp.value; });

      var bCek = container.querySelector('#pw-cek-status');
      if (bCek) bCek.addEventListener('click', function () {
        var usr = (container.querySelector('#pw-user').value || '').trim();
        if (!usr) { w.UI.toast('Masukkan username terlebih dahulu untuk cek status.', 'warn'); return; }
        state.username = usr;
        w.API.panggil('payment.status', { username: usr }).then(function (rows) {
          state.statusList = Array.isArray(rows) ? rows : [];
          drawWidget();
        }).catch(function (er) { w.UI.toast(er.message, 'err'); });
      });
      var bHide = container.querySelector('#pw-hide-status');
      if (bHide) bHide.addEventListener('click', function () { state.statusList = null; drawWidget(); });

      var fq = container.querySelector('#pw-form-pay');
      if (fq) fq.addEventListener('submit', function (e) {
        e.preventDefault();
        var usr = (container.querySelector('#pw-user').value || '').trim();
        if (!usr) { w.UI.toast('Masukkan username akun Anda terlebih dahulu.', 'warn'); return; }
        state.username = usr;
        w.T('payment.submit', {
          username: usr,
          planId: pr.pkg.id,
          planName: pr.pkg.nama,
          method: state.method,
          bankId: state.selectedBankId,
          voucherCode: state.voucherApplied ? state.voucherApplied.code : '',
          uniqueCode: pr.uniq,
          amount: pr.total,
          proofBase64: state.proofBase64,
          mimeType: state.proofMime
        }).then(function (r) {
          w.UI.toast('Bukti pembayaran terkirim (Ref: ' + r.qrisRef + '). Menunggu verifikasi admin.', 'ok');
          state.proofBase64 = ''; state.proofMime = ''; state.proofName = '';
          if (opt.onSubmitted) opt.onSubmitted(r);
          return w.API.panggil('payment.status', { username: usr }).then(function (rows) {
            state.statusList = Array.isArray(rows) ? rows : [];
            drawWidget();
          }).catch(function () { drawWidget(); });
        }).catch(function (er) { w.UI.toast(er.message, 'err'); });
      });
    }

    drawWidget();
    if (!opt.skipFetch) {
      w.API.panggil('payment.config', {}).then(function (cfg) {
        if (cfg && Array.isArray(cfg.packages) && cfg.packages.length) state.packages = cfg.packages;
        if (cfg && cfg.paymentConfig) state.pc = cfg.paymentConfig;
        state.loadingCfg = false;
        drawWidget();
      }).catch(function () {});
    }
  }

  function renderAuth(root) {
    var tab = 'member';
    var modeRegister = false;

    function draw() {
      var isDemo = w.API.pakaiDemo();
      root.innerHTML =
        '<div class="auth-shell">' +
          '<div class="row-between" style="width:100%;max-width:1020px">' +
            '<div class="brand"><span class="brand-icon">' + w.ikon('trend-up', 18) + '</span><span class="brand-name">EasyTrader</span></div>' +
            '<div class="row">' +
              '<button type="button" class="btn btn-sm" id="btn-theme-auth" aria-label="Ganti tema">' + w.ikon(w.UI.isDark() ? 'sun' : 'moon', 15) + '<span>' + (w.UI.isDark() ? 'Terang' : 'Gelap') + '</span></button>' +
              '<button type="button" class="btn btn-sm" id="btn-lang-auth">' + (w.UI.lang === 'ID' ? 'Bahasa: ID' : 'Lang: EN') + '</button>' +
            '</div>' +
          '</div>' +

          (isDemo
            ? '<div class="demo-ribbon" style="width:100%;max-width:1020px"><span><strong>Mode Pratinjau Lokal (Demo):</strong> Backend GAS belum dihubungkan di <code>js/config.js</code>. Anda dapat langsung mencoba login Member (<code>member_demo</code> / sandi bebas) atau Admin (<code>ETADM-DEMO-2026</code>).</span></div>'
            : '') +

          '<main id="main-content" class="auth-grid">' +
            '<section class="card stack" style="border-radius:var(--radius-modal);padding:24px">' +
              '<div class="stack-sm">' +
                '<h1 class="h1">' + (modeRegister ? 'Daftar Akun EasyTrader' : 'Masuk ke EasyTrader') + '</h1>' +
                '<p class="muted">Analisa teknikal deterministik 5 market, rekomendasi saham 4 gaya trading, dan analisis Broker Summary IDX.</p>' +
              '</div>' +

              '<div class="tabs" role="tablist" aria-label="Tipe Akses">' +
                '<button type="button" role="tab" class="tab-btn" style="flex:1" data-atab="member" aria-selected="' + (tab === 'member') + '">Member</button>' +
                '<button type="button" role="tab" class="tab-btn" style="flex:1" data-atab="trial" aria-selected="' + (tab === 'trial') + '">Redeem Trial</button>' +
                '<button type="button" role="tab" class="tab-btn" style="flex:1" data-atab="admin" aria-selected="' + (tab === 'admin') + '">Admin</button>' +
              '</div>' +

              (tab === 'member' ? renderMemberForm(modeRegister, isDemo) : '') +
              (tab === 'trial' ? renderTrialForm(isDemo) : '') +
              (tab === 'admin' ? renderAdminForm(isDemo) : '') +
            '</section>' +

            '<aside id="auth-pay-aside" class="card stack" style="border-radius:var(--radius-modal);padding:24px"></aside>' +
            '<div class="disclaimer-box" style="width:100%;max-width:1020px">' +
              '<strong>Disclaimer Riset &amp; Edukasi (Non-OJK):</strong> EasyTrader adalah alat bantu riset teknikal &amp; pencatatan data pasar otomatis, bukan lembaga penasihat investasi berizin OJK. Seluruh sinyal, skor, dan target harga bersifat probabilistik; keputusan beli/jual dan risiko sepenuhnya menjadi tanggung jawab pengguna.' +
            '</div>' +
          '</main>' +
        '</div>';

      bindEvents();
      var aside = root.querySelector('#auth-pay-aside');
      if (aside) renderPaymentWidget(aside, {});
    }

    function renderMemberForm(isReg, isDemo) {
      return '<form id="form-member" class="stack" novalidate>' +
        '<div class="field"><label for="in-user">Username</label><input id="in-user" class="input" type="text" value="' + (isDemo && !isReg ? 'member_demo' : '') + '" placeholder="Masukkan username Anda" required autocomplete="username"></div>' +
        (isReg ? '<div class="grid-2"><div class="field"><label for="in-email">Email</label><input id="in-email" class="input" type="email" placeholder="email@contoh.com" autocomplete="email"></div><div class="field"><label for="in-wa">Nomor WhatsApp</label><input id="in-wa" class="input" type="tel" inputmode="numeric" placeholder="0812xxxx" autocomplete="tel"></div></div>' : '') +
        '<div class="field"><label for="in-pass">Password</label><input id="in-pass" class="input" type="password" value="' + (isDemo && !isReg ? 'demo12345' : '') + '" placeholder="Minimal 8 karakter" required autocomplete="' + (isReg ? 'new-password' : 'current-password') + '"><span id="err-member" class="field-err" role="alert"></span></div>' +
        '<div class="row" style="background:var(--bg);padding:10px 12px;border-radius:var(--radius-md);border:1px solid var(--border);font-size:12.5px">' +
          w.ikon('phone', 16) + '<span class="muted">Keamanan perangkat: maksimal 2 perangkat aktif per member.</span>' +
        '</div>' +
        '<button type="submit" class="btn btn-primary btn-block" id="btn-submit-member">' + (isReg ? 'Buat Akun Baru' : 'Login Member') + '</button>' +
        '<button type="button" class="btn btn-block" id="btn-toggle-reg">' + (isReg ? 'Sudah punya akun? Kembali Login' : 'Daftar Akun Baru (Trial 3 Hari)') + '</button>' +
      '</form>';
    }

    function renderTrialForm(isDemo) {
      return '<form id="form-trial" class="stack" novalidate>' +
        '<div class="card card-bull" style="padding:12px;font-size:13px">Punya kode trial dari admin? Masukkan kode untuk mengaktifkan akses 5 market dan saldo Paper Trading virtual.</div>' +
        '<div class="field"><label for="tr-code">Kode Trial</label><input id="tr-code" class="input mono" type="text" value="' + (isDemo ? 'ET-DEMO-2026' : '') + '" placeholder="ET-XXXX-XXXX" required></div>' +
        '<div class="field"><label for="tr-user">Username</label><input id="tr-user" class="input" type="text" value="' + (isDemo ? 'member_demo' : '') + '" placeholder="Username lama atau baru" required></div>' +
        '<div class="field"><label for="tr-pass">Password (jika akun baru)</label><input id="tr-pass" class="input" type="password" placeholder="Minimal 8 karakter"><span id="err-trial" class="field-err" role="alert"></span></div>' +
        '<button type="submit" class="btn btn-primary btn-block">Aktifkan Kode Trial</button>' +
      '</form>';
    }

    function renderAdminForm(isDemo) {
      return '<form id="form-admin" class="stack" novalidate>' +
        '<div class="alert-box">' + w.ikon('shield', 18) + '<span>Akses khusus Operator &amp; Superadmin. Token diverifikasi secara ter-hash di server Apps Script.</span></div>' +
        '<div class="field"><label for="ad-token">Token Khusus Admin</label><input id="ad-token" class="input mono" type="password" value="' + (isDemo ? 'ETADM-DEMO-2026' : '') + '" placeholder="ETADM-XXXX-XXXX" required><span id="err-admin" class="field-err" role="alert"></span></div>' +
        '<button type="submit" class="btn btn-primary btn-block">' + w.ikon('lock', 16) + '<span>Masuk Panel Admin</span></button>' +
      '</form>';
    }

    function bindEvents() {
      root.querySelectorAll('[data-atab]').forEach(function (btn) {
        btn.addEventListener('click', function () { tab = btn.getAttribute('data-atab'); draw(); });
      });
      var bt = root.querySelector('#btn-theme-auth');
      if (bt) bt.addEventListener('click', function () { w.UI.toggleTheme(); draw(); });
      var bl = root.querySelector('#btn-lang-auth');
      if (bl) bl.addEventListener('click', function () { w.UI.toggleLang(); draw(); });
      var br = root.querySelector('#btn-toggle-reg');
      if (br) br.addEventListener('click', function () { modeRegister = !modeRegister; draw(); });

      var fm = root.querySelector('#form-member');
      if (fm) fm.addEventListener('submit', function (e) {
        e.preventDefault();
        var errEl = root.querySelector('#err-member');
        var u = root.querySelector('#in-user').value.trim();
        var pw = root.querySelector('#in-pass').value;
        if (!u || !pw) { errEl.textContent = 'Username dan password wajib diisi.'; return; }
        errEl.textContent = '';
        var act = modeRegister ? 'auth.register' : 'auth.login';
        var pl = { username: u, password: pw, deviceHash: w.Sesi.deviceId(), deviceLabel: navigator.userAgent.slice(0, 48) };
        if (modeRegister) {
          pl.email = root.querySelector('#in-email').value.trim();
          pl.noWa = root.querySelector('#in-wa').value.trim();
        }
        w.Sesi.masukDenganAksi(act, pl, 'analisa').catch(function (er) { errEl.textContent = er.message; });
      });

      var ft = root.querySelector('#form-trial');
      if (ft) ft.addEventListener('submit', function (e) {
        e.preventDefault();
        var errEl = root.querySelector('#err-trial');
        var pl = {
          code: root.querySelector('#tr-code').value.trim(),
          username: root.querySelector('#tr-user').value.trim(),
          password: root.querySelector('#tr-pass').value,
          deviceHash: w.Sesi.deviceId(),
          deviceLabel: navigator.userAgent.slice(0, 48)
        };
        w.Sesi.masukDenganAksi('auth.redeemTrial', pl, 'analisa').catch(function (er) { errEl.textContent = er.message; });
      });

      var fa = root.querySelector('#form-admin');
      if (fa) fa.addEventListener('submit', function (e) {
        e.preventDefault();
        var errEl = root.querySelector('#err-admin');
        var tok = root.querySelector('#ad-token').value.trim();
        if (!tok) { errEl.textContent = 'Token Admin wajib diisi.'; return; }
        w.Sesi.masukDenganAksi('auth.loginAdmin', { adminToken: tok, deviceHash: w.Sesi.deviceId() }, 'admin')
          .catch(function (er) { errEl.textContent = er.message; });
      });
    }

    draw();
  }

  w.PageAuth = { render: renderAuth, renderPaymentWidget: renderPaymentWidget };
})(window);
