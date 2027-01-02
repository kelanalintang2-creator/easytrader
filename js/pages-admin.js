/**
 * pages-admin.js - Halaman 8: Panel Admin EasyTrader (6 Tab Utama)
 * Ringkasan, Pembayaran QRIS, Member (maks 2 perangkat), Kode Trial,
 * CRM & Blast WA + Pengaturan Rahasia Script Properties Tersamar, Aktivitas & Sinyal.
 */
(function (w) {
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  var stateAdm = { tab: 'ringkasan', memberQuery: '' };

  var PageAdmin = {
    judul: 'Panel Admin',
    muat: function () {
      var list = [
        ['admin.summary', {}],
        ['admin.payments', {}],
        ['admin.members', {}],
        ['admin.trials', {}],
        ['admin.logs', {}],
        ['crm.list', {}],
        ['admin.paymentConfigGet', {}]
      ];
      if (w.Sesi.me && w.Sesi.me.role === 'superadmin') list.push(['admin.secretsGet', {}]);
      return list;
    },
    render: function (ctx) {
      var role = w.Sesi.me && w.Sesi.me.role;
      if (role !== 'admin' && role !== 'superadmin') {
        ctx.el.innerHTML = '<section class="card empty-state"><h1 class="h2">Akses Terbatas</h1><p>Halaman ini khusus untuk Operator dan Superadmin EasyTrader.</p><a href="#/analisa" class="btn btn-primary">Kembali ke Analisa</a></section>';
        return Promise.resolve();
      }

      return Promise.all([
        w.Q('admin.summary', {}),
        w.Q('admin.payments', {}),
        w.Q('admin.members', {}),
        w.Q('admin.trials', {}),
        w.Q('admin.logs', {}),
        w.Q('crm.list', {}),
        w.Q('admin.paymentConfigGet', {}),
        role === 'superadmin' ? w.Q('admin.secretsGet', {}) : Promise.resolve(null)
      ]).then(function (all) {
        if (ctx.basi()) return;
        var sum = all[0] || { kpi: {}, recentLogs: [], recentSignals: [] };
        var pays = all[1] || [];
        var mems = all[2] || [];
        var trials = all[3] || [];
        var logs = all[4] || { logs: [], signals: [] };
        var crm = all[5] || { kontak: [], blasts: [], antrianPending: 0 };
        var payCfgData = all[6] || { packages: [], paymentConfig: {}, vouchers: [] };
        var sec = all[7];
        var pendingCnt = pays.filter(function (p) { return p.status === 'pending'; }).length;
        var cfgPkgs = JSON.parse(JSON.stringify(payCfgData.packages || []));
        var cfgPc = Object.assign({ enableQris: true, enableBank: false, qrisMerchant: 'EASYTRADER ID', qrisStaticPayload: '', useUniqueCode: true, adminWa: '', bankAccounts: [] }, payCfgData.paymentConfig || {});
        cfgPc.bankAccounts = JSON.parse(JSON.stringify(cfgPc.bankAccounts || []));
        var cfgVch = JSON.parse(JSON.stringify(payCfgData.vouchers || []));

        function draw() {
          var t = stateAdm.tab;
          var filtMems = mems.filter(function (m) {
            return !stateAdm.memberQuery || (m.username + ' ' + m.nama + ' ' + m.email).toLowerCase().indexOf(stateAdm.memberQuery.toLowerCase()) > -1;
          });

          ctx.el.innerHTML =
            '<section class="card stack">' +
              '<div class="row-between">' +
                '<div class="stack-sm"><h1 class="h1">Admin EasyTrader</h1><p class="muted">Manajemen member, verifikasi QRIS, kode trial, CRM WhatsApp Fonnte, dan pengaturan Script Properties.</p></div>' +
                '<div class="row">' +
                  '<button type="button" class="btn btn-primary btn-sm" id="btn-adm-scan">' + w.ikon('refresh', 14) + '<span>Scan Screener Live</span></button>' +
                  '<button type="button" class="btn btn-sm" id="btn-adm-cache">Bersihkan Cache</button>' +
                  '<span class="badge badge-indigo">' + esc(role.toUpperCase()) + '</span>' +
                '</div>' +
              '</div>' +
              '<div class="tabs" role="tablist">' +
                '<button type="button" class="tab-btn" data-at="ringkasan" aria-selected="' + (t === 'ringkasan') + '">Ringkasan</button>' +
                '<button type="button" class="tab-btn" data-at="pembayaran" aria-selected="' + (t === 'pembayaran') + '">Pembayaran ' + (pendingCnt ? '(' + pendingCnt + ')' : '') + '</button>' +
                '<button type="button" class="tab-btn" data-at="harga" aria-selected="' + (t === 'harga') + '">Harga, QRIS &amp; Rekening</button>' +
                '<button type="button" class="tab-btn" data-at="member" aria-selected="' + (t === 'member') + '">Member</button>' +
                '<button type="button" class="tab-btn" data-at="trial" aria-selected="' + (t === 'trial') + '">Kode Trial</button>' +
                '<button type="button" class="tab-btn" data-at="crm" aria-selected="' + (t === 'crm') + '">CRM &amp; Rahasia API</button>' +
                '<button type="button" class="tab-btn" data-at="logs" aria-selected="' + (t === 'logs') + '">Aktivitas &amp; Sinyal</button>' +
              '</div>' +
            '</section>' +

            (t === 'ringkasan' ? (
              '<section class="grid-4">' +
                '<div class="card stack-sm"><span class="muted">Member Terdaftar</span><strong class="h1 num">' + (sum.kpi.totalMembers || 0) + '</strong></div>' +
                '<div class="card card-warn stack-sm"><span>Menunggu Verifikasi</span><strong class="h1 num">' + (sum.kpi.pendingPayments || 0) + '</strong></div>' +
                '<div class="card card-bull stack-sm"><span class="text-bull">Langganan Aktif</span><strong class="h1 num text-bull">' + (sum.kpi.activeSubs || 0) + '</strong></div>' +
                '<div class="card card-soft stack-sm"><span class="muted">Kode Trial Aktif</span><strong class="h1 num">' + (sum.kpi.activeTrials || 0) + '</strong></div>' +
              '</section>' +
              '<div class="grid-2">' +
                '<section class="card stack"><h2 class="h2">Aktivitas Terakhir</h2>' +
                  ((sum.recentLogs || []).length ? '<div class="stack-sm">' + sum.recentLogs.slice(0, 8).map(function (l) {
                    return '<div class="row-between" style="border-bottom:1px solid var(--border);padding-bottom:6px;font-size:13px"><div><strong>' + esc(l.action) + '</strong> <span class="muted">' + esc(l.details) + '</span></div><span class="mono muted">' + esc(String(l.created_at || '').slice(5, 16)) + '</span></div>';
                  }).join('') + '</div>' : '<p class="muted">Belum ada log aktivitas.</p>') +
                '</section>' +
                '<section class="card stack"><h2 class="h2">Sinyal Terbaru Sistem</h2>' +
                  ((sum.recentSignals || []).length ? '<div class="stack-sm">' + sum.recentSignals.slice(0, 8).map(function (s) {
                    return '<div class="row-between" style="border-bottom:1px solid var(--border);padding-bottom:6px;font-size:13px"><div><strong>' + esc(s.symbol) + '</strong> <span class="badge ' + (s.direction === 'BUY' ? 'badge-bull' : 'badge-bear') + '">' + esc(s.direction) + '</span></div><span class="num">Grade ' + esc(s.grade) + ' (' + s.score + '%)</span></div>';
                  }).join('') + '</div>' : '<p class="muted">Belum ada riwayat sinyal.</p>') +
                '</section>' +
              '</div>' +
              '<section class="card stack">' +
                '<div class="row-between">' +
                  '<div class="stack-sm"><h2 class="h2">Pengaturan Kunci Menu Member</h2><p class="muted" style="font-size:12.5px">Centang menu yang ingin dikunci. Menu terkunci akan menampilkan ikon gembok di samping namanya dan tidak bisa diakses member biasa.</p></div>' +
                  '<button type="button" class="btn btn-primary btn-sm" id="btn-save-locks">' + w.ikon('lock', 14) + '<span>Simpan Kunci Menu</span></button>' +
                '</div>' +
                '<div class="grid-4">' +
                  [
                    { id: 'dashboard', label: 'Dashboard' },
                    { id: 'analisa', label: 'Analisa Sendiri' },
                    { id: 'compare', label: 'Bandingkan Emiten' },
                    { id: 'rekomendasi', label: 'Rekomendasi Saham' },
                    { id: 'broksum', label: 'Analisa Broksum' },
                    { id: 'chart', label: 'Analisa Chart AI' },
                    { id: 'harian', label: 'Signal Harian' },
                    { id: 'trades', label: 'Active, Alert & Riwayat' }
                  ].map(function (mn) {
                    var curLocked = (w.Sesi.boot && w.Sesi.boot.settings && w.Sesi.boot.settings.lockedMenus) || [];
                    var isChk = curLocked.indexOf(mn.id) > -1;
                    return '<label class="btn btn-sm" style="justify-content:space-between;gap:8px;padding:10px 12px">' +
                      '<span class="row" style="gap:8px"><input type="checkbox" data-lock-menu="' + mn.id + '"' + (isChk ? ' checked' : '') + '><span>' + esc(mn.label) + '</span></span>' +
                      (isChk ? w.ikon('lock', 14) : '') +
                    '</label>';
                  }).join('') +
                '</div>' +
              '</section>'
            ) : '') +

            (t === 'pembayaran' ? (
              '<section class="card stack">' +
                '<h2 class="h2">Antrean Verifikasi Pembayaran QRIS</h2>' +
                (pays.length === 0
                  ? '<div class="empty-state">' + w.ikon('check-circle', 28) + '<p>Tidak ada antrean pembayaran saat ini.</p></div>'
                  : '<div class="table-wrap"><table class="tbl"><thead><tr><th>Tanggal</th><th>Username</th><th>Paket</th><th>Nominal</th><th>Ref / Bukti</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
                      pays.map(function (p) {
                        var bc = p.status === 'approved' ? 'badge-bull' : (p.status === 'rejected' ? 'badge-bear' : 'badge-warn');
                        return '<tr><td class="mono">' + esc(String(p.created_at || '').slice(0, 16)) + '</td><td><strong>' + esc(p.username) + '</strong></td><td>' + esc(p.plan_name) + '</td><td class="num">Rp' + Number(p.amount || 0).toLocaleString('id-ID') + '</td><td><span class="mono">' + esc(p.qris_ref) + '</span>' + (p.proof_url ? ' · <a href="' + esc(p.proof_url) + '" target="_blank" rel="noopener" style="color:var(--primary)">Lihat Bukti</a>' : '') + '</td><td><span class="badge ' + bc + '">' + esc(p.status) + '</span></td><td>' +
                          (p.status === 'pending'
                            ? '<div class="row"><button type="button" class="btn btn-sm btn-bull" data-pay-ok="' + esc(p.id) + '">Setujui</button><button type="button" class="btn btn-sm btn-danger" data-pay-no="' + esc(p.id) + '">Tolak</button></div>'
                            : '<span class="muted">Selesai</span>') +
                        '</td></tr>';
                      }).join('') +
                    '</tbody></table></div>') +
              '</section>'
            ) : '') +

            (t === 'harga' ? (
              '<div class="stack">' +
                '<section class="card stack">' +
                  '<div class="row-between" style="flex-wrap:wrap;gap:8px">' +
                    '<div class="stack-sm"><h2 class="h2">Pengaturan Paket Langganan (Halaman Login)</h2><p class="muted" style="font-size:12.5px">Atur nama paket, durasi, harga jual, harga coret, dan badge promo.</p></div>' +
                    '<div class="row">' +
                      '<button type="button" class="btn btn-sm" id="btn-add-pkg">+ Tambah Paket</button>' +
                      '<button type="button" class="btn btn-primary btn-sm" id="btn-save-paycfg">Simpan Semua Pengaturan</button>' +
                    '</div>' +
                  '</div>' +
                  '<div class="stack-sm">' +
                    cfgPkgs.map(function (pk, idx) {
                      return '<div class="card stack-sm" style="padding:12px;background:var(--bg)">' +
                        '<div class="grid-4">' +
                          '<div class="field"><label>Nama Paket</label><input class="input" data-pk-i="' + idx + '" data-pk-f="nama" value="' + esc(pk.nama) + '"></div>' +
                          '<div class="field"><label>Durasi (Hari)</label><input class="input num" type="number" data-pk-i="' + idx + '" data-pk-f="hari" value="' + Number(pk.hari || 30) + '"></div>' +
                          '<div class="field"><label>Harga Jual (Rp)</label><input class="input num" type="number" data-pk-i="' + idx + '" data-pk-f="harga" value="' + Number(pk.harga || 0) + '"></div>' +
                          '<div class="field"><label>Harga Coret (Rp)</label><input class="input num" type="number" data-pk-i="' + idx + '" data-pk-f="hargaCoret" value="' + Number(pk.hargaCoret || 0) + '"></div>' +
                        '</div>' +
                        '<div class="row-between" style="flex-wrap:wrap;gap:8px">' +
                          '<div class="row" style="gap:8px">' +
                            '<input class="input" style="max-width:150px" placeholder="Badge (mis. Hemat 26%)" data-pk-i="' + idx + '" data-pk-f="badge" value="' + esc(pk.badge || '') + '">' +
                            '<select class="select" style="max-width:120px" data-pk-i="' + idx + '" data-pk-f="badgeTone">' +
                              ['muted', 'bull', 'indigo', 'warn'].map(function (tn) { return '<option value="' + tn + '"' + (pk.badgeTone === tn ? ' selected' : '') + '>' + tn + '</option>'; }).join('') +
                            '</select>' +
                            '<label class="btn btn-sm"><input type="checkbox" data-pk-i="' + idx + '" data-pk-f="aktif"' + (pk.aktif !== false ? ' checked' : '') + '><span>Aktif</span></label>' +
                          '</div>' +
                          '<button type="button" class="btn btn-sm btn-danger-ghost" data-del-pkg="' + idx + '">Hapus Paket</button>' +
                        '</div>' +
                      '</div>';
                    }).join('') +
                  '</div>' +
                '</section>' +

                '<div class="grid-2">' +
                  '<section class="card stack">' +
                    '<div class="row-between"><h2 class="h2">QRIS Dinamis</h2><label class="btn btn-sm"><input type="checkbox" id="pc-en-qris"' + (cfgPc.enableQris !== false ? ' checked' : '') + '><span>Aktifkan QRIS</span></label></div>' +
                    '<div class="field"><label for="pc-merchant">Nama Merchant QRIS</label><input id="pc-merchant" class="input" value="' + esc(cfgPc.qrisMerchant || 'EASYTRADER ID') + '"></div>' +
                    '<div class="field">' +
                      '<label for="pc-qris-str">Payload Teks QRIS Statis</label>' +
                      '<textarea id="pc-qris-str" class="textarea mono" style="min-height:76px;font-size:11.5px" placeholder="000201010211...">' + esc(cfgPc.qrisStaticPayload || '') + '</textarea>' +
                    '</div>' +
                    '<div class="row-between" style="flex-wrap:wrap;gap:8px">' +
                      '<label class="btn btn-sm" for="pc-qris-img">' + w.ikon('upload', 14) + '<span>Scan dari Gambar QRIS Statis</span><input id="pc-qris-img" type="file" accept="image/*" class="sr-only"></label>' +
                      (cfgPc.qrisStaticPayload ? '<span class="badge badge-bull">Payload Terpasang</span>' : '<span class="badge badge-warn">Belum Terpasang</span>') +
                    '</div>' +
                    (cfgPc.qrisStaticPayload ? '<div class="row" style="gap:12px;align-items:center;background:var(--bg);padding:10px;border-radius:var(--radius-md)"><canvas id="adm-qris-prev" style="background:#fff;border:1px solid var(--border);border-radius:6px;max-width:110px;height:auto"></canvas><div class="stack-sm"><strong style="font-size:12.5px">Pratinjau QRIS Dinamis</strong><span class="muted" style="font-size:12px">Simulasi nominal Rp' + Number((cfgPkgs[0] && cfgPkgs[0].harga) || 79000).toLocaleString('id-ID') + '</span></div></div>' : '') +
                  '</section>' +

                  '<section class="card stack">' +
                    '<div class="row-between"><h2 class="h2">Rekening Transfer &amp; Notifikasi</h2><label class="btn btn-sm"><input type="checkbox" id="pc-en-bank"' + (cfgPc.enableBank ? ' checked' : '') + '><span>Aktifkan Transfer</span></label></div>' +
                    '<div class="row" style="flex-wrap:wrap;gap:8px">' +
                      '<label class="btn btn-sm"><input type="checkbox" id="pc-uniq"' + (cfgPc.useUniqueCode !== false ? ' checked' : '') + '><span>Kode Unik 3 Digit Otomatis</span></label>' +
                      '<button type="button" class="btn btn-sm" id="btn-add-bank">+ Tambah Rekening</button>' +
                    '</div>' +
                    '<div class="field"><label for="pc-adm-wa">No. WhatsApp Admin (Notif Pembayaran Masuk)</label><input id="pc-adm-wa" class="input mono" value="' + esc(cfgPc.adminWa || '') + '" placeholder="0812xxxx (opsional)"></div>' +
                    '<div class="stack-sm">' +
                      (cfgPc.bankAccounts.length === 0 ? '<p class="muted" style="font-size:12.5px">Belum ada rekening bank. Klik + Tambah Rekening di atas.</p>' : cfgPc.bankAccounts.map(function (bn, bi) {
                        return '<div class="card stack-sm" style="padding:10px;background:var(--bg)">' +
                          '<div class="grid-3">' +
                            '<input class="input" placeholder="Bank (BCA/BRI/DANA)" data-bn-i="' + bi + '" data-bn-f="bank" value="' + esc(bn.bank) + '">' +
                            '<input class="input mono" placeholder="No. Rekening" data-bn-i="' + bi + '" data-bn-f="noRek" value="' + esc(bn.noRek) + '">' +
                            '<input class="input" placeholder="Atas Nama" data-bn-i="' + bi + '" data-bn-f="atasNama" value="' + esc(bn.atasNama || '') + '">' +
                          '</div>' +
                          '<div class="row-between"><label class="btn btn-sm"><input type="checkbox" data-bn-i="' + bi + '" data-bn-f="aktif"' + (bn.aktif !== false ? ' checked' : '') + '><span>Aktif</span></label><button type="button" class="btn btn-sm btn-danger-ghost" data-del-bank="' + bi + '">Hapus</button></div>' +
                        '</div>';
                      }).join('')) +
                    '</div>' +
                  '</section>' +
                '</div>' +

                '<section class="card stack">' +
                  '<div class="row-between"><h2 class="h2">Kode Voucher / Promo Diskon</h2><button type="button" class="btn btn-sm" id="btn-add-vch">+ Tambah Voucher</button></div>' +
                  (cfgVch.length === 0 ? '<p class="muted" style="font-size:12.5px">Belum ada kode voucher promo.</p>' : (
                    '<div class="stack-sm">' + cfgVch.map(function (vc, vi) {
                      return '<div class="row" style="flex-wrap:wrap;gap:8px;background:var(--bg);padding:10px;border-radius:var(--radius-md)">' +
                        '<input class="input mono" style="max-width:130px" placeholder="KODE" data-vc-i="' + vi + '" data-vc-f="code" value="' + esc(vc.code) + '">' +
                        '<select class="select" style="max-width:120px" data-vc-i="' + vi + '" data-vc-f="type"><option value="percent"' + (vc.type !== 'nominal' ? ' selected' : '') + '>Persen (%)</option><option value="nominal"' + (vc.type === 'nominal' ? ' selected' : '') + '>Nominal (Rp)</option></select>' +
                        '<input class="input num" type="number" style="max-width:120px" placeholder="Nilai" data-vc-i="' + vi + '" data-vc-f="value" value="' + Number(vc.value || 0) + '">' +
                        '<input class="input num" type="number" style="max-width:110px" placeholder="Kuota (0=∞)" data-vc-i="' + vi + '" data-vc-f="maxUses" value="' + Number(vc.maxUses || 0) + '">' +
                        '<span class="muted" style="font-size:12px">Dipakai: ' + Number(vc.usedCount || 0) + '</span>' +
                        '<label class="btn btn-sm"><input type="checkbox" data-vc-i="' + vi + '" data-vc-f="aktif"' + (vc.aktif !== false ? ' checked' : '') + '><span>Aktif</span></label>' +
                        '<button type="button" class="btn btn-sm btn-danger-ghost" data-del-vch="' + vi + '">Hapus</button>' +
                      '</div>';
                    }).join('') + '</div>'
                  )) +
                '</section>' +
              '</div>'
            ) : '') +

            (t === 'member' ? (
              '<section class="card stack">' +
                '<div class="row-between"><h2 class="h2">Daftar Member (' + filtMems.length + ')</h2><input id="adm-mq" class="input" style="max-width:260px" type="search" value="' + esc(stateAdm.memberQuery) + '" placeholder="Cari username / nama..."></div>' +
                '<div class="table-wrap"><table class="tbl"><thead><tr><th>Username</th><th>Status</th><th>Langganan</th><th>Perangkat</th><th>Aksi</th></tr></thead><tbody>' +
                  filtMems.map(function (m) {
                    return '<tr><td><strong>' + esc(m.username) + '</strong><br><span class="muted" style="font-size:12px">' + esc(m.email || m.no_wa || '-') + '</span></td>' +
                      '<td><span class="badge ' + (m.status === 'active' ? 'badge-bull' : 'badge-bear') + '">' + esc(m.status) + '</span></td>' +
                      '<td>' + esc(m.plan_name) + '<br><span class="mono muted">' + esc(m.subscription_until || '-') + '</span></td>' +
                      '<td class="num">' + (m.devicesUsed || 0) + ' / ' + (m.maxDevices || 2) + '</td>' +
                      '<td><div class="row">' +
                        '<button type="button" class="btn btn-sm" data-mop="resetDevices|' + esc(m.id) + '">Reset Perangkat</button>' +
                        '<button type="button" class="btn btn-sm" data-mop="grantPlan|' + esc(m.id) + '">+1 Bulan</button>' +
                        '<button type="button" class="btn btn-sm btn-danger-ghost" data-mop="suspend|' + esc(m.id) + '">' + (m.status === 'suspended' ? 'Aktifkan' : 'Suspend') + '</button>' +
                      '</div></td></tr>';
                  }).join('') +
                '</tbody></table></div>' +
              '</section>'
            ) : '') +

            (t === 'trial' ? (
              '<div class="grid-2">' +
                '<form id="form-new-trial" class="card stack">' +
                  '<h2 class="h2">Buat Kode Trial Gratis</h2>' +
                  '<div class="field"><label for="nt-plan">Paket Trial</label><select id="nt-plan" class="select"><option value="1 Hari">1 Hari</option><option value="7 Hari" selected>7 Hari</option><option value="1 Bulan">1 Bulan</option></select></div>' +
                  '<div class="grid-2"><div class="field"><label for="nt-days">Masa Berlaku (Hari)</label><input id="nt-days" class="input num" type="number" value="30"></div><div class="field"><label for="nt-max">Kuota Pengguna</label><input id="nt-max" class="input num" type="number" value="5"></div></div>' +
                  '<div class="field"><label for="nt-note">Catatan</label><input id="nt-note" class="input" placeholder="Mis. Promo Webinar"></div>' +
                  '<button type="submit" class="btn btn-primary">Buat Kode Trial</button>' +
                '</form>' +
                '<section class="card stack"><h2 class="h2">Daftar Kode Trial</h2>' +
                  '<div class="stack-sm">' + trials.map(function (tr) {
                    return '<div class="row-between" style="border:1px solid var(--border);padding:10px 12px;border-radius:var(--radius-md)">' +
                      '<div><strong class="mono">' + esc(tr.code) + '</strong> <span class="badge ' + (tr.is_revoked ? 'badge-bear' : 'badge-bull') + '">' + (tr.is_revoked ? 'Dicabut' : esc(tr.plan_name)) + '</span><br><span class="muted" style="font-size:12px">Terpakai ' + tr.used_count + '/' + tr.max_uses + ' · Exp ' + esc(tr.expires_at) + '</span></div>' +
                      (!tr.is_revoked ? '<button type="button" class="btn btn-sm btn-danger-ghost" data-rev-tr="' + esc(tr.id) + '">Cabut</button>' : '') +
                    '</div>';
                  }).join('') + '</div>' +
                '</section>' +
              '</div>'
            ) : '') +

            (t === 'crm' ? (
              '<div class="grid-2">' +
                '<section class="card stack">' +
                  '<div class="row-between"><h2 class="h2">CRM Kontak &amp; Blast WA (Fonnte)</h2><button type="button" class="btn btn-sm" id="btn-crm-sync">' + w.ikon('refresh', 14) + '<span>Sinkron Member</span></button></div>' +
                  '<p class="muted" style="font-size:13px">Total kontak CRM: <strong>' + crm.kontak.length + '</strong> · Antrean pending: <strong>' + (crm.antrianPending || 0) + '</strong>. Pengiriman mematuhi opt-out &amp; jeda batch anti-banned.</p>' +
                  '<form id="form-blast" class="stack">' +
                    '<div class="field"><label for="bl-judul">Judul Broadcast</label><input id="bl-judul" class="input" required placeholder="Mis. Update Screener Pagi"></div>' +
                    '<div class="field"><label for="bl-sas">Sasaran Segmen</label><select id="bl-sas" class="select"><option value="Member Aktif">Member Aktif</option><option value="Semua Kontak">Semua Kontak (Non Opt-Out)</option></select></div>' +
                    '<div class="field"><label for="bl-msg">Pesan (gunakan {nama})</label><textarea id="bl-msg" class="textarea" required placeholder="Halo {nama}, Screener saham pagi hari ini sudah siap di EasyTrader."></textarea></div>' +
                    '<button type="submit" class="btn btn-primary">Masukkan ke Antrean Blast WA</button>' +
                  '</form>' +
                '</section>' +

                (sec ? (
                  '<form id="form-secrets" class="card stack" autocomplete="off">' +
                    '<h2 class="h2">Rahasia Server (Script Properties)</h2>' +
                    '<p class="muted" style="font-size:12.5px">Token disimpan di Script Properties GAS (tidak pernah dikirim mentah). Biarkan kosong jika tidak ingin mengubah; isi <code>__HAPUS__</code> untuk menghapus.</p>' +
                    '<div class="row">' +
                      '<label class="btn btn-sm"><input type="checkbox" id="sk-wa"' + (sec.saklar.NOTIF_WA_AKTIF ? ' checked' : '') + '><span>WA Fonnte</span></label>' +
                      '<label class="btn btn-sm"><input type="checkbox" id="sk-em"' + (sec.saklar.NOTIF_EMAIL_AKTIF ? ' checked' : '') + '><span>Email</span></label>' +
                      '<label class="btn btn-sm"><input type="checkbox" id="sk-tg"' + (sec.saklar.NOTIF_TG_AKTIF ? ' checked' : '') + '><span>Telegram</span></label>' +
                    '</div>' +
                    Object.keys(sec.rahasia).map(function (k) {
                      var item = sec.rahasia[k];
                      var isUrl = k === 'SUPABASE_URL';
                      return '<div class="field"><label for="sec-' + k + '">' + esc(item.label) + ' <span class="badge ' + (item.ada ? 'badge-bull' : 'badge-muted') + '">' + (item.ada ? 'Terpasang ' + esc(item.tampil) : 'Kosong') + '</span></label><input id="sec-' + k + '" name="sec_' + k + '" data-seckey="' + k + '" class="input mono" type="' + (isUrl ? 'url' : 'password') + '" autocomplete="' + (isUrl ? 'off' : 'new-password') + '" data-lpignore="true" placeholder="' + (isUrl ? 'https://xxxx.supabase.co (kosongkan jika tidak diubah)' : 'Masukkan nilai baru...') + '"></div>';
                    }).join('') +
                    '<button type="submit" class="btn btn-primary">Simpan ke Script Properties</button>' +
                  '</form>'
                ) : '<section class="card empty-state"><p>Pengaturan Script Properties hanya untuk Superadmin.</p></section>') +
              '</div>'
            ) : '') +

            (t === 'logs' ? (
              '<section class="card stack">' +
                '<h2 class="h2">Log Aktivitas &amp; Heartbeat Anti-Pause Supabase</h2>' +
                '<div class="table-wrap"><table class="tbl"><thead><tr><th>Waktu</th><th>Aktor</th><th>Aksi</th><th>Detail</th></tr></thead><tbody>' +
                  (logs.logs || []).slice(0, 40).map(function (l) {
                    return '<tr><td class="mono">' + esc(l.created_at) + '</td><td>' + esc(l.actor_role) + '</td><td><strong>' + esc(l.action) + '</strong></td><td>' + esc(l.details) + '</td></tr>';
                  }).join('') +
                '</tbody></table></div>' +
              '</section>'
            ) : '');

          bind();
          if (t === 'harga' && cfgPc.qrisStaticPayload && w.QRIS) {
            var pvCvs = ctx.el.querySelector('#adm-qris-prev');
            var simAmt = (cfgPkgs[0] && cfgPkgs[0].harga) || 79000;
            if (pvCvs) w.QRIS.renderCanvas(pvCvs, w.QRIS.buildDynamic(cfgPc.qrisStaticPayload, simAmt), { size: 110 });
          }
        }

        function bind() {
          ctx.el.querySelectorAll('[data-at]').forEach(function (b) {
            b.addEventListener('click', function () { stateAdm.tab = b.getAttribute('data-at'); draw(); });
          });
          var bAdmScan = ctx.el.querySelector('#btn-adm-scan');
          if (bAdmScan) bAdmScan.addEventListener('click', function () {
            bAdmScan.disabled = true; bAdmScan.textContent = 'Memindai...';
            w.T('screener.refresh', {}, { sesudah: [['admin.summary', {}]] }).then(function (r) {
              w.UI.toast('Screener live selesai (' + (r.updated || 0) + ' aset).', 'ok'); w.Router.muatUlang();
            }).catch(function (er) { w.UI.toast(er.message, 'err'); bAdmScan.disabled = false; });
          });
          var bAdmCache = ctx.el.querySelector('#btn-adm-cache');
          if (bAdmCache) bAdmCache.addEventListener('click', function () {
            w.T('admin.clearCache', {}).then(function () {
              w.Data.hapusSemua();
              w.UI.toast('Cache server & browser dibersihkan.', 'ok'); w.Router.muatUlang();
            }).catch(function (er) { w.UI.toast(er.message, 'err'); });
          });
          var bSaveLocks = ctx.el.querySelector('#btn-save-locks');
          if (bSaveLocks) bSaveLocks.addEventListener('click', function () {
            var list = [];
            ctx.el.querySelectorAll('[data-lock-menu]').forEach(function (cb) {
              if (cb.checked) list.push(cb.getAttribute('data-lock-menu'));
            });
            bSaveLocks.disabled = true;
            w.T('admin.lockedMenusSave', { lockedMenus: list }, { sesudah: [['auth.boot', {}]] }).then(function (res) {
              if (w.Sesi.boot && w.Sesi.boot.settings) w.Sesi.boot.settings.lockedMenus = res.lockedMenus || list;
              if (w.Shell && w.Shell.perbaruiKunciMenu) w.Shell.perbaruiKunciMenu();
              w.UI.toast('Pengaturan kunci menu disimpan (' + list.length + ' menu dikunci).', 'ok');
              draw();
            }).catch(function (er) { w.UI.toast(er.message, 'err'); bSaveLocks.disabled = false; });
          });
          var mq = ctx.el.querySelector('#adm-mq');
          if (mq) mq.addEventListener('input', function () { stateAdm.memberQuery = mq.value; draw(); });

          ctx.el.querySelectorAll('[data-pay-ok]').forEach(function (b) {
            b.addEventListener('click', function () {
              w.T('admin.paymentAction', { id: b.getAttribute('data-pay-ok'), decision: 'approve' }, { sesudah: [['admin.payments', {}], ['admin.summary', {}]] })
                .then(function () { w.UI.toast('Pembayaran disetujui & langganan aktif.', 'ok'); w.Router.muatUlang(); });
            });
          });
          ctx.el.querySelectorAll('[data-pay-no]').forEach(function (b) {
            b.addEventListener('click', function () {
              w.T('admin.paymentAction', { id: b.getAttribute('data-pay-no'), decision: 'reject' }, { sesudah: [['admin.payments', {}], ['admin.summary', {}]] })
                .then(function () { w.UI.toast('Pembayaran ditolak.', 'warn'); w.Router.muatUlang(); });
            });
          });
          ctx.el.querySelectorAll('[data-mop]').forEach(function (b) {
            b.addEventListener('click', function () {
              var parts = b.getAttribute('data-mop').split('|');
              w.T('admin.memberAction', { op: parts[0], id: parts[1], planName: '1 Bulan' }, { sesudah: [['admin.members', {}]] })
                .then(function () { w.UI.toast('Aksi member berhasil diterapkan.', 'ok'); w.Router.muatUlang(); });
            });
          });
          var fnt = ctx.el.querySelector('#form-new-trial');
          if (fnt) fnt.addEventListener('submit', function (e) {
            e.preventDefault();
            w.T('admin.createTrial', {
              planName: ctx.el.querySelector('#nt-plan').value,
              validDays: Number(ctx.el.querySelector('#nt-days').value || 30),
              maxUses: Number(ctx.el.querySelector('#nt-max').value || 1),
              note: ctx.el.querySelector('#nt-note').value.trim()
            }, { sesudah: [['admin.trials', {}]] }).then(function (r) {
              w.UI.toast('Kode trial dibuat: ' + r.code, 'ok'); w.Router.muatUlang();
            });
          });
          ctx.el.querySelectorAll('[data-rev-tr]').forEach(function (b) {
            b.addEventListener('click', function () {
              w.T('admin.revokeTrial', { id: b.getAttribute('data-rev-tr') }, { sesudah: [['admin.trials', {}]] })
                .then(function () { w.UI.toast('Kode trial dicabut.', 'warn'); w.Router.muatUlang(); });
            });
          });
          var bSync = ctx.el.querySelector('#btn-crm-sync');
          if (bSync) bSync.addEventListener('click', function () {
            w.T('crm.sync', {}, { sesudah: [['crm.list', {}]] }).then(function (r) {
              w.UI.toast('Sinkronisasi CRM selesai (' + r.totalMember + ' member).', 'ok'); w.Router.muatUlang();
            });
          });
          var fBl = ctx.el.querySelector('#form-blast');
          if (fBl) fBl.addEventListener('submit', function (e) {
            e.preventDefault();
            w.T('crm.blast', {
              judul: ctx.el.querySelector('#bl-judul').value.trim(),
              sasaran: ctx.el.querySelector('#bl-sas').value,
              pesan: ctx.el.querySelector('#bl-msg').value.trim()
            }, { sesudah: [['crm.list', {}]] }).then(function (r) {
              w.UI.toast('Blast dimasukkan ke antrean (' + r.totalAntrian + ' penerima).', 'ok'); w.Router.muatUlang();
            }).catch(function (er) { w.UI.toast(er.message, 'err'); });
          });
          var fSec = ctx.el.querySelector('#form-secrets');
          if (fSec) fSec.addEventListener('submit', function (e) {
            e.preventDefault();
            var rah = {};
            fSec.querySelectorAll('[data-seckey]').forEach(function (inp) {
              if (inp.value.trim()) rah[inp.getAttribute('data-seckey')] = inp.value.trim();
            });
            if (rah.SUPABASE_URL && rah.SUPABASE_URL !== '__HAPUS__' && rah.SUPABASE_URL.indexOf('.') < 0) {
              w.UI.toast('URL Proyek Supabase tidak valid (terdeteksi autofill browser). Kosongkan atau isi https://xxxx.supabase.co.', 'err');
              return;
            }
            w.T('admin.secretsSave', {
              rahasia: rah,
              saklar: {
                NOTIF_WA_AKTIF: ctx.el.querySelector('#sk-wa').checked,
                NOTIF_EMAIL_AKTIF: ctx.el.querySelector('#sk-em').checked,
                NOTIF_TG_AKTIF: ctx.el.querySelector('#sk-tg').checked
              }
            }, { sesudah: [['admin.secretsGet', {}]] }).then(function () {
              w.UI.toast('Rahasia & saklar notifikasi tersimpan di Script Properties.', 'ok'); w.Router.muatUlang();
            }).catch(function (er) { w.UI.toast(er.message, 'err'); });
          });

          // Event Handlers Tab Harga, QRIS & Rekening
          ctx.el.querySelectorAll('[data-pk-i]').forEach(function (el) {
            el.addEventListener('change', function () {
              var i = Number(el.getAttribute('data-pk-i'));
              var f = el.getAttribute('data-pk-f');
              if (!cfgPkgs[i]) return;
              cfgPkgs[i][f] = el.type === 'checkbox' ? el.checked : (el.type === 'number' ? Number(el.value || 0) : el.value);
            });
          });
          var bAddPkg = ctx.el.querySelector('#btn-add-pkg');
          if (bAddPkg) bAddPkg.addEventListener('click', function () {
            cfgPkgs.push({ id: 'PKG-' + Date.now().toString().slice(-4), nama: '3 Bulan', hari: 90, harga: 199000, hargaCoret: 237000, badge: 'Populer', badgeTone: 'indigo', aktif: true });
            draw();
          });
          ctx.el.querySelectorAll('[data-del-pkg]').forEach(function (b) {
            b.addEventListener('click', function () { cfgPkgs.splice(Number(b.getAttribute('data-del-pkg')), 1); draw(); });
          });

          ctx.el.querySelectorAll('[data-bn-i]').forEach(function (el) {
            el.addEventListener('change', function () {
              var i = Number(el.getAttribute('data-bn-i'));
              var f = el.getAttribute('data-bn-f');
              if (cfgPc.bankAccounts[i]) cfgPc.bankAccounts[i][f] = el.type === 'checkbox' ? el.checked : el.value;
            });
          });
          var bAddBank = ctx.el.querySelector('#btn-add-bank');
          if (bAddBank) bAddBank.addEventListener('click', function () {
            cfgPc.bankAccounts.push({ id: 'BNK-' + Date.now().toString().slice(-4), bank: 'BCA', noRek: '', atasNama: '', aktif: true });
            cfgPc.enableBank = true;
            draw();
          });
          ctx.el.querySelectorAll('[data-del-bank]').forEach(function (b) {
            b.addEventListener('click', function () { cfgPc.bankAccounts.splice(Number(b.getAttribute('data-del-bank')), 1); draw(); });
          });

          ctx.el.querySelectorAll('[data-vc-i]').forEach(function (el) {
            el.addEventListener('change', function () {
              var i = Number(el.getAttribute('data-vc-i'));
              var f = el.getAttribute('data-vc-f');
              if (cfgVch[i]) cfgVch[i][f] = el.type === 'checkbox' ? el.checked : (el.type === 'number' ? Number(el.value || 0) : el.value);
            });
          });
          var bAddVch = ctx.el.querySelector('#btn-add-vch');
          if (bAddVch) bAddVch.addEventListener('click', function () {
            cfgVch.push({ id: 'VCH-' + Date.now().toString().slice(-4), code: 'PROMO10', type: 'percent', value: 10, minAmount: 0, maxUses: 50, usedCount: 0, aktif: true });
            draw();
          });
          ctx.el.querySelectorAll('[data-del-vch]').forEach(function (b) {
            b.addEventListener('click', function () { cfgVch.splice(Number(b.getAttribute('data-del-vch')), 1); draw(); });
          });

          var qImg = ctx.el.querySelector('#pc-qris-img');
          if (qImg) qImg.addEventListener('change', function () {
            var f = qImg.files && qImg.files[0];
            if (!f || !w.QRIS) return;
            w.QRIS.decodeFile(f).then(function (payload) {
              cfgPc.qrisStaticPayload = payload;
              var mName = w.QRIS.extractMerchantName(payload);
              if (mName) cfgPc.qrisMerchant = mName;
              w.UI.toast('Payload QRIS berhasil dibaca otomatis!', 'ok');
              draw();
            }).catch(function (er) { w.UI.toast(er.message, 'err'); });
          });

          var bSavePayCfg = ctx.el.querySelector('#btn-save-paycfg');
          if (bSavePayCfg) bSavePayCfg.addEventListener('click', function () {
            var mInp = ctx.el.querySelector('#pc-merchant');
            var sInp = ctx.el.querySelector('#pc-qris-str');
            var waInp = ctx.el.querySelector('#pc-adm-wa');
            var eqCb = ctx.el.querySelector('#pc-en-qris');
            var ebCb = ctx.el.querySelector('#pc-en-bank');
            var uqCb = ctx.el.querySelector('#pc-uniq');
            if (mInp) cfgPc.qrisMerchant = mInp.value.trim();
            if (sInp) cfgPc.qrisStaticPayload = sInp.value.trim();
            if (waInp) cfgPc.adminWa = waInp.value.trim();
            if (eqCb) cfgPc.enableQris = eqCb.checked;
            if (ebCb) cfgPc.enableBank = ebCb.checked;
            if (uqCb) cfgPc.useUniqueCode = uqCb.checked;
            bSavePayCfg.disabled = true;
            w.T('admin.paymentConfigSave', { packages: cfgPkgs, paymentConfig: cfgPc, vouchers: cfgVch }, { sesudah: [['admin.paymentConfigGet', {}], ['auth.boot', {}]] })
              .then(function () {
                w.UI.toast('Pengaturan harga paket, QRIS, rekening & voucher tersimpan!', 'ok');
                w.Router.muatUlang();
              })
              .catch(function (er) { w.UI.toast(er.message, 'err'); bSavePayCfg.disabled = false; });
          });
        }

        draw();
      });
    }
  };

  w.PageAdmin = PageAdmin;
})(window);
