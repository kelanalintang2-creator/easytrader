/**
 * qris.js - Generator & Parser QRIS Dinamis EMVCo + QR Code Canvas Renderer (Zero Dependency)
 * Mendukung konversi QRIS statis -> QRIS dinamis dengan nominal otomatis + CRC16-CCITT-FALSE,
 * serta render gambar QR Code ke <canvas> dan unduh PNG untuk HP.
 */
(function (w) {
  'use strict';

  function crc16Ccitt(str) {
    var crc = 0xFFFF;
    for (var i = 0; i < str.length; i++) {
      crc ^= (str.charCodeAt(i) & 0xFF) << 8;
      for (var j = 0; j < 8; j++) {
        crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
        crc &= 0xFFFF;
      }
    }
    return ('0000' + crc.toString(16).toUpperCase()).slice(-4);
  }

  function parseEmvTags(payload) {
    var tags = [];
    var i = 0;
    var s = String(payload || '').trim();
    while (i + 4 <= s.length) {
      var id = s.slice(i, i + 2);
      var len = parseInt(s.slice(i + 2, i + 4), 10);
      if (isNaN(len) || len < 0 || i + 4 + len > s.length) break;
      tags.push({ id: id, val: s.slice(i + 4, i + 4 + len) });
      i += 4 + len;
    }
    return tags;
  }

  function extractMerchantName(payload) {
    var tags = parseEmvTags(payload);
    for (var i = 0; i < tags.length; i++) {
      if (tags[i].id === '59' && tags[i].val) return tags[i].val;
    }
    return '';
  }

  function isValidQrisPayload(payload) {
    var s = String(payload || '').trim();
    if (s.length < 24 || s.indexOf('000201') !== 0) return false;
    var tags = parseEmvTags(s);
    return tags.length >= 4;
  }

  /**
   * Ubah payload QRIS statis menjadi QRIS dinamis dengan nominal tertentu (Rupiah bulat).
   */
  function buildDynamicQris(staticPayload, amount) {
    var raw = String(staticPayload || '').trim();
    if (!raw) return '';
    var nom = Math.max(0, Math.round(Number(amount) || 0));
    var tags = parseEmvTags(raw);
    if (!tags.length) {
      // Fallback jika format tidak ter-parse rapi
      var base = raw.replace(/6304[0-9A-Fa-f]{4}$/, '');
      if (nom > 0) {
        var amtStr = String(nom);
        base += '54' + ('00' + amtStr.length).slice(-2) + amtStr;
      }
      return base + '6304' + crc16Ccitt(base + '6304');
    }

    var out = [];
    var insertedAmt = false;
    var amtTag = nom > 0 ? { id: '54', val: String(nom) } : null;

    for (var i = 0; i < tags.length; i++) {
      var t = tags[i];
      if (t.id === '63' || t.id === '54') continue;
      if (t.id === '01') {
        out.push({ id: '01', val: nom > 0 ? '12' : '11' });
        continue;
      }
      if (!insertedAmt && amtTag && (t.id === '58' || t.id === '59' || t.id === '60' || t.id === '62')) {
        out.push(amtTag);
        insertedAmt = true;
      }
      out.push(t);
    }
    if (!insertedAmt && amtTag) out.push(amtTag);

    var body = out.map(function (t) {
      return t.id + ('00' + t.val.length).slice(-2) + t.val;
    }).join('') + '6304';
    return body + crc16Ccitt(body);
  }

  // ============================================================================
  // PURE-JS QR CODE GENERATOR (Byte Mode, ECC Level M, Versions 1..15)
  // ============================================================================
  var QR_EXP = new Array(256);
  var QR_LOG = new Array(256);
  (function initGF() {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      QR_EXP[i] = x;
      QR_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    QR_EXP[255] = QR_EXP[0];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return QR_EXP[(QR_LOG[a] + QR_LOG[b]) % 255];
  }

  function rsGeneratorPoly(deg) {
    var poly = [1];
    for (var i = 0; i < deg; i++) {
      var next = new Array(poly.length + 1).fill(0);
      var factor = QR_EXP[i];
      for (var j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, ecLen) {
    var gen = rsGeneratorPoly(ecLen);
    var res = data.slice().concat(new Array(ecLen).fill(0));
    for (var i = 0; i < data.length; i++) {
      var coef = res[i];
      if (coef !== 0) {
        for (var j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // Table ECC Level M: [version]: [totalDataCodewords, ecPerBlock, [[numBlocks, dataPerBlock], ...]]
  var ECC_M = {
    1:  [16,  10, [[1, 16]]],
    2:  [28,  16, [[1, 28]]],
    3:  [44,  26, [[1, 44]]],
    4:  [64,  18, [[2, 32]]],
    5:  [86,  24, [[2, 43]]],
    6:  [108, 16, [[4, 27]]],
    7:  [124, 18, [[4, 31]]],
    8:  [154, 22, [[2, 38], [2, 39]]],
    9:  [182, 22, [[3, 36], [2, 37]]],
    10: [216, 26, [[4, 43], [1, 44]]],
    11: [254, 30, [[1, 50], [4, 51]]],
    12: [290, 22, [[6, 36], [2, 37]]],
    13: [334, 22, [[8, 37], [1, 38]]],
    14: [365, 24, [[4, 40], [5, 41]]],
    15: [415, 24, [[5, 41], [5, 42]]],
    16: [453, 28, [[7, 45], [3, 46]]],
    17: [507, 28, [[10, 46], [1, 47]]],
    18: [563, 26, [[9, 43], [4, 44]]]
  };

  var ALIGN_POS = {
    1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34],
    7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50],
    11: [6, 30, 54], 12: [6, 32, 58], 13: [6, 34, 62], 14: [6, 26, 46, 66],
    15: [6, 26, 48, 70], 16: [6, 26, 50, 74], 17: [6, 30, 54, 78], 18: [6, 30, 56, 82]
  };

  function toUtf8Bytes(str) {
    var bytes = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) bytes.push(0xC0 | (c >> 6), 0x80 | (c & 0x3F));
      else bytes.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
    }
    return bytes;
  }

  function buildQrMatrix(text) {
    var bytes = toUtf8Bytes(String(text || ''));
    var ver = 1;
    for (ver = 1; ver <= 18; ver++) {
      var cap = ECC_M[ver][0];
      var headerBits = 4 + (ver <= 9 ? 8 : 16);
      if (headerBits + bytes.length * 8 <= cap * 8) break;
    }
    if (ver > 18) ver = 18;

    var spec = ECC_M[ver];
    var totalData = spec[0];
    var ecLen = spec[1];
    var groups = spec[2];

    var bits = [];
    function pushBits(val, len) {
      for (var i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    }
    pushBits(4, 4); // Byte mode
    pushBits(bytes.length, ver <= 9 ? 8 : 16);
    for (var i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
    var maxBits = totalData * 8;
    for (var t = 0; t < 4 && bits.length < maxBits; t++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    var dataCw = [];
    for (var b = 0; b < bits.length; b += 8) {
      var v = 0;
      for (var k = 0; k < 8; k++) v = (v << 1) | bits[b + k];
      dataCw.push(v);
    }
    var padIdx = 0;
    while (dataCw.length < totalData) {
      dataCw.push(padIdx % 2 === 0 ? 0xEC : 0x11);
      padIdx++;
    }

    var blocks = [];
    var ecBlocks = [];
    var pos = 0;
    for (var g = 0; g < groups.length; g++) {
      var cnt = groups[g][0], len = groups[g][1];
      for (var bi = 0; bi < cnt; bi++) {
        var blk = dataCw.slice(pos, pos + len);
        pos += len;
        blocks.push(blk);
        ecBlocks.push(rsRemainder(blk, ecLen));
      }
    }

    var finalCw = [];
    var maxBlkLen = Math.max.apply(null, blocks.map(function (bl) { return bl.length; }));
    for (var c = 0; c < maxBlkLen; c++) {
      for (var bi2 = 0; bi2 < blocks.length; bi2++) {
        if (c < blocks[bi2].length) finalCw.push(blocks[bi2][c]);
      }
    }
    for (var e = 0; e < ecLen; e++) {
      for (var bi3 = 0; bi3 < ecBlocks.length; bi3++) {
        finalCw.push(ecBlocks[bi3][e]);
      }
    }

    var size = ver * 4 + 17;
    var mat = [];
    var resv = [];
    for (var r = 0; r < size; r++) {
      mat.push(new Array(size).fill(0));
      resv.push(new Array(size).fill(false));
    }

    function setMod(r, c, val, isFunc) {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      mat[r][c] = val ? 1 : 0;
      if (isFunc) resv[r][c] = true;
    }

    function drawFinder(r0, c0) {
      for (var dr = -1; dr <= 7; dr++) {
        for (var dc = -1; dc <= 7; dc++) {
          var r = r0 + dr, c = c0 + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          var on = (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) &&
            (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setMod(r, c, on, true);
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    var ap = ALIGN_POS[ver] || [];
    for (var ai = 0; ai < ap.length; ai++) {
      for (var aj = 0; aj < ap.length; aj++) {
        var ar = ap[ai], ac = ap[aj];
        if (resv[ar][ac]) continue;
        for (var dr = -2; dr <= 2; dr++) {
          for (var dc = -2; dc <= 2; dc++) {
            setMod(ar + dr, ac + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1, true);
          }
        }
      }
    }

    for (var ti = 8; ti < size - 8; ti++) {
      setMod(6, ti, ti % 2 === 0, true);
      setMod(ti, 6, ti % 2 === 0, true);
    }
    setMod(size - 8, 8, 1, true);

    // Reserve format & version info
    for (var fi = 0; fi < 9; fi++) {
      if (fi !== 6) { resv[8][fi] = true; resv[fi][8] = true; }
    }
    for (var fi2 = 0; fi2 < 8; fi2++) {
      resv[8][size - 1 - fi2] = true;
      resv[size - 1 - fi2][8] = true;
    }
    if (ver >= 7) {
      for (var vi = 0; vi < 6; vi++) {
        for (var vj = 0; vj < 3; vj++) {
          resv[vi][size - 11 + vj] = true;
          resv[size - 11 + vj][vi] = true;
        }
      }
    }

    // Place data bits (mask 0: (r + c) % 2 === 0)
    var bitIdx = 0;
    var totalBits = finalCw.length * 8;
    var up = true;
    for (var col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (var rowStep = 0; rowStep < size; rowStep++) {
        var rr = up ? (size - 1 - rowStep) : rowStep;
        for (var dx = 0; dx < 2; dx++) {
          var cc = col - dx;
          if (!resv[rr][cc]) {
            var bit = 0;
            if (bitIdx < totalBits) {
              bit = (finalCw[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
              bitIdx++;
            }
            if ((rr + cc) % 2 === 0) bit ^= 1;
            mat[rr][cc] = bit;
          }
        }
      }
      up = !up;
    }

    // Format info for ECC M (00) + mask 0 (000) -> data=00000 -> BCH+mask = 0x5412 -> 101010000010010
    var fmt = 0x5412;
    for (var k2 = 0; k2 < 15; k2++) {
      var mbit = (fmt >> k2) & 1;
      if (k2 < 6) mat[8][k2] = mbit;
      else if (k2 < 8) mat[8][k2 + 1] = mbit;
      else mat[8][size - 15 + k2] = mbit;

      if (k2 < 8) mat[size - 1 - k2][8] = mbit;
      else if (k2 < 9) mat[15 - k2][8] = mbit;
      else mat[14 - k2][8] = mbit;
    }

    if (ver >= 7) {
      var rem = ver;
      for (var b2 = 0; b2 < 12; b2++) rem = (rem << 1) ^ (((rem >> 11) & 1) * 0x1F25);
      var vbits = (ver << 12) | rem;
      for (var vb = 0; vb < 18; vb++) {
        var vbit = (vbits >> vb) & 1;
        var vr = Math.floor(vb / 3), vc = size - 11 + (vb % 3);
        mat[vr][vc] = vbit;
        mat[vc][vr] = vbit;
      }
    }

    return mat;
  }

  function renderQrToCanvas(canvas, payload, opt) {
    if (!canvas || !payload) return false;
    var opts = opt || {};
    var mat = buildQrMatrix(payload);
    var n = mat.length;
    var px = opts.size || 240;
    var pad = 12;
    var cell = Math.max(2, Math.floor((px - pad * 2) / n));
    var actual = cell * n + pad * 2;
    canvas.width = actual;
    canvas.height = actual;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, actual, actual);
    ctx.fillStyle = '#0F172A';
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (mat[r][c]) {
          ctx.fillRect(pad + c * cell, pad + r * cell, cell, cell);
        }
      }
    }
    return true;
  }

  function downloadQrisPng(payload, meta) {
    var m = meta || {};
    var qrCanvas = document.createElement('canvas');
    renderQrToCanvas(qrCanvas, payload, { size: 300 });
    var wCard = Math.max(340, qrCanvas.width + 48);
    var hCard = qrCanvas.height + 128;
    var out = document.createElement('canvas');
    out.width = wCard;
    out.height = hCard;
    var ctx = out.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, wCard, hCard);

    ctx.fillStyle = '#5B5CE6';
    ctx.fillRect(0, 0, wCard, 56);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(m.merchant || 'EASYTRADER QRIS').slice(0, 28), wCard / 2, 26);
    ctx.font = '12px sans-serif';
    ctx.fillText('QRIS Dinamis · Nominal Otomatis', wCard / 2, 44);

    ctx.drawImage(qrCanvas, (wCard - qrCanvas.width) / 2, 66);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Rp' + Number(m.amount || 0).toLocaleString('id-ID'), wCard / 2, qrCanvas.height + 92);
    ctx.fillStyle = '#475569';
    ctx.font = '12px sans-serif';
    ctx.fillText(String(m.label || 'Paket EasyTrader'), wCard / 2, qrCanvas.height + 112);

    var a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = 'QRIS-EasyTrader-' + (Number(m.amount) || 0) + '.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  /**
   * Scan gambar QRIS statis di browser menggunakan BarcodeDetector API (Chrome/Edge/Android).
   */
  function decodeQrFromFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('Pilih file gambar QRIS terlebih dahulu.'));
      if (typeof w.BarcodeDetector !== 'function') {
        return reject(new Error('Browser ini belum mendukung pemindaian QR otomatis. Silakan gunakan Chrome/Edge atau tempel teks payload QRIS secara manual.'));
      }
      var detector = new w.BarcodeDetector({ formats: ['qr_code'] });
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        detector.detect(img).then(function (codes) {
          URL.revokeObjectURL(url);
          if (!codes || !codes.length || !codes[0].rawValue) {
            return reject(new Error('QR Code tidak terbaca pada gambar tersebut. Pastikan gambar jelas & tidak terpotong.'));
          }
          resolve(String(codes[0].rawValue).trim());
        }).catch(function (err) {
          URL.revokeObjectURL(url);
          reject(err);
        });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('Gagal membaca file gambar.'));
      };
      img.src = url;
    });
  }

  w.QRIS = {
    crc16: crc16Ccitt,
    parseTags: parseEmvTags,
    extractMerchantName: extractMerchantName,
    isValidPayload: isValidQrisPayload,
    buildDynamic: buildDynamicQris,
    renderCanvas: renderQrToCanvas,
    downloadPng: downloadQrisPng,
    decodeFile: decodeQrFromFile
  };
})(window);
