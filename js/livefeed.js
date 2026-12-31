/**
 * livefeed.js - Mesin Real-Time Browser (0 API Key):
 * 1. Ticker Live di Analisa Sendiri (WebSocket Binance Vision untuk Crypto; 15s polling untuk Saham/Forex/Komoditas)
 * 2. Dashboard Live Auto-Ticker (update angka IHSG/S&P 500 & tile Heatmap setiap 15 detik tanpa reload)
 * 3. Price Alert Real-Time Watcher (cek setiap 12 detik -> langsung bunyikan alarm Web Audio,
 *    Browser Push Notification, Toast, dan pemicu WA/Telegram instan tanpa tunggu 5 menit!)
 */
(function (w) {
  var ws = null;
  var timer = null;
  var activeKey = '';

  var dashTimer = null;
  var dashKey = '';

  var alertTimer = null;
  var alertRunning = false;

  var tradeTimer = null;
  var tradeRunning = false;

  function isJamBursaIDX() {
    try {
      var nowWIB = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
      var day = nowWIB.getDay();
      if (day === 0 || day === 6) return false;
      var mins = nowWIB.getHours() * 60 + nowWIB.getMinutes();
      return mins >= 535 && mins <= 975; // 08:55 - 16:15 WIB
    } catch (e) {
      return true;
    }
  }

  function playAlarmSound() {
    try {
      var AC = w.AudioContext || w.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC();
      [880, 1175, 1397].forEach(function (freq, i) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.18, ctx.currentTime + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.16 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.16);
        osc.stop(ctx.currentTime + i * 0.16 + 0.28);
      });
    } catch (e) {}
  }

  function showBrowserNotif(title, body) {
    try {
      if ('Notification' in w && Notification.permission === 'granted') {
        new Notification(title, { body: body, icon: './icon-192.png' });
      }
    } catch (e) {}
  }

  function requestNotifPermission() {
    if (!('Notification' in w)) return Promise.resolve('unsupported');
    if (Notification.permission === 'granted') return Promise.resolve('granted');
    return Notification.requestPermission();
  }

  // 1) Analisa Sendiri Live Ticker
  function stop() {
    activeKey = '';
    if (ws) {
      try { ws.onclose = null; ws.onerror = null; ws.onmessage = null; ws.close(); } catch (e) {}
      ws = null;
    }
    if (timer) { clearInterval(timer); timer = null; }
  }

  function start(market, symbol, onTick) {
    stop();
    market = String(market || 'SAHAM_ID').toUpperCase();
    symbol = String(symbol || 'BBCA').toUpperCase().replace('.JK', '').trim();
    var myKey = market + ':' + symbol;
    activeKey = myKey;

    if (market === 'CRYPTO' && w.WebSocket) {
      var streamSym = symbol.replace(/[^A-Z0-9]/g, '').toLowerCase();
      if (streamSym.indexOf('usdt') < 0) streamSym += 'usdt';
      try {
        ws = new WebSocket('wss://data-stream.binance.vision/ws/' + streamSym + '@miniTicker');
        ws.onmessage = function (ev) {
          if (activeKey !== myKey) return;
          try {
            var d = JSON.parse(ev.data);
            var px = Number(d.c);
            var open24 = Number(d.o);
            if (!px) return;
            var chg = open24 > 0 ? Number((((px - open24) / open24) * 100).toFixed(2)) : 0;
            onTick({
              price: px,
              changePct: chg,
              source: 'LIVE Stream · Binance Vision',
              waktu: new Date().toLocaleTimeString('id-ID', { hour12: false })
            });
          } catch (e) {}
        };
      } catch (e) {}
      return;
    }

    timer = setInterval(function () {
      if (activeKey !== myKey || document.hidden) return;
      if (market === 'SAHAM_ID' && !isJamBursaIDX()) return;
      w.API.panggil('market.quote', { market: market, symbol: symbol }, { diam: true })
        .then(function (q) {
          if (activeKey !== myKey || !q || !q.price) return;
          onTick({
            price: Number(q.price),
            changePct: Number(q.changePct || 0),
            source: q.source || 'LIVE · TradingView Publik',
            waktu: new Date().toLocaleTimeString('id-ID', { hour12: false })
          });
        })
        .catch(function () {});
    }, 15000);
  }

  // 2) Dashboard Live Ticker (update angka IHSG/S&P 500 & Heatmap tiap 15 detik tanpa reload!)
  function stopDashboard() {
    dashKey = '';
    if (dashTimer) { clearInterval(dashTimer); dashTimer = null; }
  }

  function startDashboard(region, rangeKey, symbols, onUpdate) {
    stopDashboard();
    var myKey = region + ':' + rangeKey;
    dashKey = myKey;

    dashTimer = setInterval(function () {
      if (dashKey !== myKey || document.hidden || !w.Sesi || !w.Sesi.me) return;
      if (region === 'IDX' && !isJamBursaIDX()) return;
      if (w.API && w.API.sibuk > 0) return; // Jangan berebut slot GAS saat user klik menu!
      w.API.panggil('dashboard.live', { region: region, rangeKey: rangeKey, symbols: symbols || [] }, { diam: true })
        .then(function (tick) {
          if (dashKey !== myKey || !tick) return;
          onUpdate(tick);
        })
        .catch(function () {});
    }, 25000);
  }

  // 3) Smart Real-Time Price Alert Watcher (HANYA aktif jika user punya >=1 alert ACTIVE! 0 beban jika kosong!)
  function hasActiveAlerts() {
    var k = w.Data ? w.Data.kunci('alerts.list', {}) : '';
    var c = w.Data && w.Data.c && w.Data.c[k];
    if (c && Array.isArray(c.d)) {
      return c.d.some(function (a) { return a.status === 'ACTIVE'; });
    }
    return Number((w.Sesi && w.Sesi.boot && w.Sesi.boot.badges && w.Sesi.boot.badges.activeAlerts) || 0) > 0;
  }

  function stopAlertWatcher() {
    alertRunning = false;
    if (alertTimer) { clearInterval(alertTimer); alertTimer = null; }
  }

  function checkAlertsNow(manual) {
    if (!w.Sesi || !w.Sesi.me || (!manual && document.hidden)) return Promise.resolve(null);
    if (!manual && !hasActiveAlerts()) return Promise.resolve(null);
    if (!manual && w.API && w.API.sibuk > 0) return Promise.resolve(null);
    if (!manual && !isJamBursaIDX()) {
      var k = w.Data ? w.Data.kunci('alerts.list', {}) : '';
      var c = w.Data && w.Data.c && w.Data.c[k];
      if (c && Array.isArray(c.d) && c.d.length && c.d.every(function (a) { return a.status !== 'ACTIVE' || a.market === 'SAHAM_ID'; })) {
        return Promise.resolve(null);
      }
    }
    return w.API.panggil('alerts.checkLive', {}, { diam: !manual })
      .then(function (res) {
        if (res && res.triggered && res.triggered.length) {
          playAlarmSound();
          res.triggered.forEach(function (al) {
            var lbl = al.symbol + ' menyentuh ' + al.last_price + ' (' + (al.condition === 'ABOVE' ? '>=' : '<=') + ' ' + al.target_price + ')';
            showBrowserNotif('ALARM HARGA EASYTRADER: ' + al.symbol, lbl + ' · ' + (al.note || ''));
            if (w.UI) w.UI.toast('ALARM HARGA: ' + lbl, 'warn');
          });
          if (w.Data) w.Data.tandaiBasi('alerts.list');
          if (w.Router && w.Router.aktif === 'trades') w.Router.segarkanDiam();
        }
        return res;
      })
      .catch(function () { return null; });
  }

  function startAlertWatcher() {
    if (alertRunning) return;
    alertRunning = true;
    alertTimer = setInterval(function () {
      if (!alertRunning || !w.Sesi || !w.Sesi.me || document.hidden) return;
      checkAlertsNow(false);
    }, 15000);
  }

  // 4) Smart Real-Time Auto-Buy Limit & Auto-SL/TP Paper Trade Watcher (HANYA aktif bila ada posisi RUNNING!)
  function getRunningTradesCached() {
    var k = w.Data ? w.Data.kunci('trades.list', {}) : '';
    var c = w.Data && w.Data.c && w.Data.c[k];
    if (!c || !c.d) return [];
    var all = (c.d.paperTrades || []).concat(c.d.realTrades || []);
    return all.filter(function (t) { return t && t.status === 'RUNNING'; });
  }

  function stopTradeWatcher() {
    tradeRunning = false;
    if (tradeTimer) { clearInterval(tradeTimer); tradeTimer = null; }
  }

  function checkTradesNow(manual) {
    if (!w.Sesi || !w.Sesi.me || (!manual && document.hidden)) return Promise.resolve(null);
    var running = getRunningTradesCached();
    if (!manual && !running.length) return Promise.resolve(null);
    if (!manual && w.API && w.API.sibuk > 0) return Promise.resolve(null);
    if (!manual && !isJamBursaIDX() && running.every(function (t) { return t.market === 'SAHAM_ID'; })) {
      return Promise.resolve(null);
    }
    return w.API.panggil('trades.refreshPrices', {}, { diam: !manual, sesudah: [['trades.list', {}]] })
      .then(function (res) {
        var evs = (res && res.events) || [];
        if (evs.length) {
          playAlarmSound();
          evs.forEach(function (ev) {
            var cur = ev.market === 'SAHAM_ID' ? 'IDR' : 'USD';
            var pxTxt = w.ChartUI ? w.ChartUI.fmtPx(ev.price, cur) : ev.price;
            var msg = '';
            if (ev.event === 'LIMIT_FILLED') {
              msg = 'AUTO-BUY LIMIT ' + ev.symbol + ' (' + ev.lot + ' lot) terbeli di ' + pxTxt + '!';
              showBrowserNotif('Auto-Buy Paper Trade: ' + ev.symbol, msg);
              if (w.UI) w.UI.toast(msg, 'ok');
            } else if (ev.event === 'TP_HIT') {
              var rpP = Math.round(Math.abs(ev.pnl || 0)).toLocaleString('id-ID');
              msg = 'TP HIT! ' + ev.symbol + ' terjual otomatis di ' + pxTxt + ' (+Rp' + rpP + ' / +' + Number(ev.pnlPct || 0).toFixed(2) + '%)';
              showBrowserNotif('Take Profit Tercapai: ' + ev.symbol, msg);
              if (w.UI) w.UI.toast(msg, 'ok');
            } else if (ev.event === 'SL_HIT') {
              var rpL = Math.round(Math.abs(ev.pnl || 0)).toLocaleString('id-ID');
              msg = 'SL HIT! ' + ev.symbol + ' terjual otomatis di ' + pxTxt + ' (-Rp' + rpL + ' / ' + Number(ev.pnlPct || 0).toFixed(2) + '%)';
              showBrowserNotif('Stop Loss Tercapai: ' + ev.symbol, msg);
              if (w.UI) w.UI.toast(msg, 'warn');
            }
          });
        }
        if ((evs.length || (res && res.updated > 0)) && w.Router && w.Router.aktif === 'trades') {
          w.Router.segarkanDiam();
        }
        return res;
      })
      .catch(function () { return null; });
  }

  function startTradeWatcher() {
    if (tradeRunning) return;
    tradeRunning = true;
    tradeTimer = setInterval(function () {
      if (!tradeRunning || !w.Sesi || !w.Sesi.me || document.hidden) return;
      checkTradesNow(false);
    }, 22000);
  }

  w.LiveFeed = {
    start: start,
    stop: stop,
    startDashboard: startDashboard,
    stopDashboard: stopDashboard,
    startAlertWatcher: startAlertWatcher,
    stopAlertWatcher: stopAlertWatcher,
    checkAlertsNow: checkAlertsNow,
    startTradeWatcher: startTradeWatcher,
    stopTradeWatcher: stopTradeWatcher,
    checkTradesNow: checkTradesNow,
    playAlarmSound: playAlarmSound,
    requestNotifPermission: requestNotifPermission,
    isJamBursaIDX: isJamBursaIDX
  };
})(window);
