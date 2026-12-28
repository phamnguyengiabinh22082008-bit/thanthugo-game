// Thần Thú GO – VPS5: nén gói tin gửi cho người chơi. Acc đầy đồ mở game phải nhận 440 KB, nén còn 76 KB; mỗi lần rớt mạng vào lại cũng nhận từng ấy, mà Render free chỉ cho gửi ra 5 GB/tháng.
// VPS3 nhờ trình duyệt nén (permessage-deflate) nhưng proxy của Render bỏ mất lời xin, chưa kết nối nào được nén. Giờ tự nén rồi gửi như một tin bình thường: proxy nào cũng cho qua, iPhone cũng dùng được.
// Trang nào biết giải nén thì mở kết nối với ?nen=1. Trang cũ không ghi thì vẫn nhận gói như trước.
const zlib = require('zlib');

const MIN = 256; // gói nhỏ hơn thì nén không lợi
const MARK = 1; // tin nén: số 1, 3 byte độ dài thật, rồi tới phần nén. Gói thường mở đầu bằng 4 byte độ dài nên byte đầu luôn là 0
const count = { open: 0, zip: 0, raw: 0, sent: 0 }; // cho /health

function pack(d) {
  if (d.length < MIN || d.length > 0xffffff) return d;
  const z = zlib.deflateRawSync(d, { level: 4 });
  return z.length + 4 < d.length ? Buffer.concat([Buffer.from([MARK, d.length >> 16, d.length >> 8 & 255, d.length & 255]), z]) : d;
}

// Hàm chuẩn bị gói trước khi gửi, riêng cho mỗi kết nối
function open(url) {
  const zip = /[?&]nen=1(&|$)/.test(url || '');
  count.open++; if (zip) count.zip++;
  return d => { const o = zip ? pack(d) : d; count.raw += d.length; count.sent += o.length; return o; };
}

const mb = n => Math.round(n / 104857.6) / 10;
const info = () => ({ wsOpen: count.open, wsZip: count.zip, wsMB: mb(count.sent), wsRawMB: mb(count.raw) });

// ---- Hai hàm dưới đây chạy trong trình duyệt, viết kiểu cũ cho máy đời cũ ----

// Giải nén chuẩn deflate (RFC 1951). s: dữ liệu, p: chỗ bắt đầu, n: độ dài sau khi giải. Hỏng hay thiếu thì báo lỗi, không bao giờ trả về dữ liệu sai độ dài
function inflate(s, p, n) {
  var o = new Uint8Array(n), at = 0, b = 0, c = 0, last, type, i, k, len, x, lit, dis, L;
  var LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  var DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  function bad() { throw new Error('goi nen hong'); }
  function need(k) { while (c < k) { if (p > s.length + 3) bad(); b |= (s[p++] || 0) << c; c += 8; } }
  function bits(k) { need(k); var v = b & (1 << k) - 1; b >>>= k; c -= k; return v; }
  // Bảng tra: chỉ số là các bit sắp đọc, giá trị là (ký hiệu << 4 | số bit của mã)
  function table(L) {
    var cnt = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], next = [0], max = 1, code = 0, i, j, q, r, t;
    for (i = 0; i < L.length; i++) { cnt[L[i]]++; if (L[i] > max) max = L[i]; }
    cnt[0] = 0;
    for (i = 1; i < 16; i++) next[i] = code = code + cnt[i - 1] << 1;
    t = new Uint16Array(1 << max);
    for (i = 0; i < L.length; i++) if (L[i]) {
      for (q = next[L[i]]++, r = 0, j = 0; j < L[i]; j++) { r = r << 1 | q & 1; q >>= 1; }
      for (; r < t.length; r += 1 << L[i]) t[r] = i << 4 | L[i];
    }
    return t;
  }
  function read(t) { need(15); var e = t[b & t.length - 1], k = e & 15; if (!k) bad(); b >>>= k; c -= k; return e >> 4; }
  do {
    last = bits(1); type = bits(2);
    if (type === 0) {
      p -= c >> 3; b = c = 0; len = s[p] | s[p + 1] << 8; p += 4;
      if (p + len > s.length || at + len > n) bad();
      o.set(s.subarray(p, p + len), at); p += len; at += len;
      continue;
    }
    if (type === 1) {
      for (L = [], i = 0; i < 288; i++) L[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8;
      lit = table(L); for (L = [], i = 0; i < 30; i++) L[i] = 5; dis = table(L);
    } else if (type === 2) {
      var nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, O = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
      for (L = [], i = 0; i < 19; i++) L[O[i]] = i < nc ? bits(3) : 0;
      for (x = table(L), L = []; L.length < nl + nd;) {
        k = read(x);
        if (k < 16) { L.push(k); continue; }
        i = k === 16 ? L[L.length - 1] : 0;
        for (len = k === 16 ? 3 + bits(2) : k === 17 ? 3 + bits(3) : 11 + bits(7); len--;) L.push(i);
      }
      lit = table(L.slice(0, nl)); dis = table(L.slice(nl, nl + nd));
    } else bad();
    while ((k = read(lit)) !== 256) {
      if (k < 256) { if (at >= n) bad(); o[at++] = k; continue; }
      len = LB[k -= 257] + bits(LX[k]); k = read(dis); x = DB[k] + bits(DX[k]);
      if (!(x <= at) || at + len > n) bad();
      for (; len--; at++) o[at] = o[at - x];
    }
  } while (!last);
  if (at !== n) bad();
  return o;
}

// Đứng giữa game và kết nối thật
function client(inflate, MARK) {
  var ws = null, plain = false; // plain: trang này từng giải nén hỏng, từ đó xin gói thường
  return {
    // Game gốc bỏ quên kết nối cũ nếu nó chưa nối xong, mỗi lần thử lại là thêm một cái treo trên server (đã thấy 38 kết nối cho 5 người chơi). Game chỉ dùng một kết nối nên mở cái mới thì đóng hẳn cái cũ
    open: function (url) {
      if (ws && ws.readyState < 2) { ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null; ws.close(); }
      if (!plain) url += (url.indexOf('?') < 0 ? '?' : '&') + 'nen=1';
      return ws = new window.WebSocket(url);
    },
    read: function (d, give) {
      var u = d instanceof ArrayBuffer && d.byteLength > 4 ? new Uint8Array(d) : null;
      if (u && u[0] === MARK) {
        try { d = inflate(u, 4, u[1] << 16 | u[2] << 8 | u[3]).buffer; } catch (e) { plain = true; ws.close(); return; } // đóng thì game tự nối lại
      }
      give(d);
    }
  };
}

// Gắn vào file nối mạng của client (js/socket.min). Không khớp đủ hai chỗ thì để nguyên: game vẫn chạy, chỉ là không được nén
function patchClient(raw) {
  const s = String(raw), A = 'this.socket=new window.WebSocket(t),', B = 'e.data?t.onSocketData.call(t.thisObject,e.data)';
  if (s.split(A).length !== 2 || s.split(B).length !== 2) { console.log('Nén gói tin: không gắn được vào client, gửi như cũ'); return raw; }
  return 'var __ttgWs=(' + client + ')(' + inflate + ',' + MARK + ');' + s.replace(A, () => 'this.socket=__ttgWs.open(t),').replace(B, () => 'e.data?__ttgWs.read(e.data,function(d){t.onSocketData.call(t.thisObject,d)})');
}

module.exports = { open, pack, info, patchClient, inflate, client, MARK };
