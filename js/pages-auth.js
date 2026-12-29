/**
 * pages-auth.js - Halaman 1: Autentikasi Member, Daftar, Redeem Kode Trial,
 * Login Token Admin, dan Panel Aktivasi QRIS + Unggah Bukti Pembayaran.
 */
(function (w) {
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function renderAuth(root) {
    var tab = 'member';
    var selectedPkg = { nama: '6 Bulan', harga: 349000 };
    var proofData = { base64: '', mime: '' };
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

            '<aside class="card stack" style="border-radius:var(--radius-modal);padding:24px">' +
              '<div class="row-between">' +
                '<div class="stack-sm"><span class="badge badge-indigo">Aktivasi QRIS</span><h2 class="h2">Pilih Paket Langganan</h2></div>' +
                '<span class="muted">' + w.ikon('qr', 22) + '</span>' +
              '</div>' +
              '<p class="muted">Akses penuh sinyal 5 market, AI Broksum, Paper Trading, dan alert WhatsApp Grade A.</p>' +

              '<div class="grid-2">' +
                '<button type="button" class="card stack-sm" data-pkg="1 Bulan" style="text-align:left;padding:14px;' + (selectedPkg.nama === '1 Bulan' ? 'border:2px solid var(--primary);background:var(--primary-soft)' : '') + '">' +
                  '<div class="row-between"><strong>1 Bulan</strong><span class="badge badge-muted">Fleksibel</span></div>' +
                  '<div class="h2 num">Rp79.000</div>' +
                  '<span class="muted" style="font-size:12px">Akses penuh 30 hari</span>' +
                '</button>' +
                '<button type="button" class="card stack-sm" data-pkg="6 Bulan" style="text-align:left;padding:14px;' + (selectedPkg.nama === '6 Bulan' ? 'border:2px solid var(--primary);background:var(--primary-soft)' : '') + '">' +
                  '<div class="row-between"><strong>6 Bulan</strong><span class="badge badge-bull">Hemat 26%</span></div>' +
                  '<div class="h2 num">Rp349.000</div>' +
                  '<span class="muted" style="font-size:12px">Setara Rp58.166 / bulan</span>' +
                '</button>' +
              '</div>' +

              '<form id="form-qris" class="stack">' +
                '<div class="field"><label for="qris-user">Username Akun Anda</label><input id="qris-user" class="input" type="text" placeholder="Contoh: member_demo" required autocomplete="username"></div>' +
                '<div class="row-between" style="background:var(--bg);padding:12px;border-radius:var(--radius-md);border:1px solid var(--border)">' +
                  '<span class="muted">Total Pembayaran (' + esc(selectedPkg.nama) + ')</span>' +
                  '<strong class="h2 num">Rp' + selectedPkg.harga.toLocaleString('id-ID') + '</strong>' +
                '</div>' +
                '<label class="dropzone" for="qris-file">' +
                  w.ikon('upload', 22) +
                  '<strong id="qris-file-lbl">' + (proofData.base64 ? 'Bukti transfer siap dikirim' : 'Unggah Bukti Transfer QRIS') + '</strong>' +
                  '<span class="muted" style="font-size:12px">PNG / JPG / WEBP, maks 4 MB</span>' +
                  '<input id="qris-file" type="file" accept="image/*" class="sr-only">' +
                '</label>' +
                '<button type="submit" class="btn btn-primary btn-block">' + w.ikon('send', 16) + '<span>Kirim Bukti Pembayaran</span></button>' +
              '</form>' +
            '</aside>' +
            '<div class="disclaimer-box" style="width:100%;max-width:1020px">' +
              '<strong>Disclaimer Riset &amp; Edukasi (Non-OJK):</strong> EasyTrader adalah alat bantu riset teknikal &amp; pencatatan data pasar otomatis, bukan lembaga penasihat investasi berizin OJK. Seluruh sinyal, skor, dan target harga bersifat probabilistik; keputusan beli/jual dan risiko sepenuhnya menjadi tanggung jawab pengguna.' +
            '</div>' +
          '</main>' +
        '</div>';

      bindEvents();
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
      root.querySelectorAll('[data-pkg]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var nm = btn.getAttribute('data-pkg');
          selectedPkg = nm === '1 Bulan' ? { nama: '1 Bulan', harga: 79000 } : { nama: '6 Bulan', harga: 349000 };
          draw();
        });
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

      var qf = root.querySelector('#qris-file');
      if (qf) qf.addEventListener('change', function () {
        var f = qf.files && qf.files[0];
        if (!f) return;
        if (f.size > 4 * 1024 * 1024) { w.UI.toast('Ukuran file maksimal 4 MB.', 'err'); return; }
        var r = new FileReader();
        r.onload = function () {
          proofData = { base64: r.result, mime: f.type };
          var lbl = root.querySelector('#qris-file-lbl');
          if (lbl) lbl.textContent = 'Terpilih: ' + f.name;
        };
        r.readAsDataURL(f);
      });

      var fq = root.querySelector('#form-qris');
      if (fq) fq.addEventListener('submit', function (e) {
        e.preventDefault();
        var usr = root.querySelector('#qris-user').value.trim();
        if (!usr) { w.UI.toast('Masukkan username akun Anda terlebih dahulu.', 'warn'); return; }
        w.T('payment.submit', { username: usr, planName: selectedPkg.nama, proofBase64: proofData.base64, mimeType: proofData.mime })
          .then(function (r) {
            w.UI.toast('Bukti pembayaran terkirim (Ref: ' + r.qrisRef + '). Menunggu verifikasi admin.', 'ok');
            fq.reset(); proofData = { base64: '', mime: '' };
          })
          .catch(function (er) { w.UI.toast(er.message, 'err'); });
      });
    }

    draw();
  }

  w.PageAuth = { render: renderAuth };
})(window);
