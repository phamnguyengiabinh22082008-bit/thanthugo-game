// Thần Thú GO – VPS3: nén gói tin gửi qua WebSocket (permessage-deflate, RFC 7692). Acc đầy đồ mở game phải nhận 436 KB, nén còn khoảng 70 KB.
// Trình duyệt tự giải nén nên client không phải sửa gì. Chỉ bật khi khách xin, và chỉ với Chrome/Firefox (Cốc Cốc, Edge, WebView Android cũng là Chrome):
// Safari trên iPhone từng có lỗi rớt kết nối khi bật nén, nên để nguyên như cũ.
const zlib = require('zlib');

const MIN = 1024; // gói nhỏ hơn thì nén không lợi
const TAIL = Buffer.from([0, 0, 0xff, 0xff]), FLUSH = zlib.constants.Z_SYNC_FLUSH;
const HEADER = 'Sec-WebSocket-Extensions: permessage-deflate; server_no_context_takeover; client_no_context_takeover\r\n';

const accept = q => /(^|,)\s*permessage-deflate\s*(;|,|$)/i.test(q.headers['sec-websocket-extensions'] || '') && /(Chrome|Firefox)\/\d/.test(q.headers['user-agent'] || '');

// Trả về nội dung đã nén, hoặc null nếu nén không nhẹ hơn
function deflate(d) {
  if (d.length < MIN) return null;
  const z = zlib.deflateRawSync(d, { level: 4, finishFlush: FLUSH });
  return z.length - 4 < d.length ? z.subarray(0, z.length - 4) : null;
}

// Đọc tin của khách: ghép đủ các mảnh của một tin nén rồi mới giải nén. Trả về null khi còn thiếu mảnh, báo lỗi nếu quá dài hoặc hỏng
function reader(max) {
  let parts = null, size = 0;
  return (b0, pl) => {
    if (b0 & 0x40) { parts = []; size = 0; }
    if (!parts) return pl;
    if ((size += pl.length) > max) throw new Error('tin nén quá dài');
    parts.push(pl);
    if (!(b0 & 0x80)) return null;
    const all = Buffer.concat([...parts, TAIL]);
    parts = null;
    return zlib.inflateRawSync(all, { finishFlush: FLUSH, maxOutputLength: max });
  };
}

// Mở kết nối có nén cho khách này, hoặc null nếu phải gửi như cũ. Proxy hay máy nào không chịu được nén thì kết nối rớt ngay sau gói nén đầu tiên:
// khi đó ghi nhớ người ấy, lần vào lại gửi như cũ, khỏi kẹt ở vòng rớt rồi vào lại
const rot = new Set();
let ws = 0, xin = 0; // cho /health: bao nhiêu kết nối, bao nhiêu trong đó có xin nén (0 nghĩa là proxy của host đã bỏ mất lời xin)
let mo = 0, on = 0; // cho /health: bao nhiêu kết nối đã mở có nén, bao nhiêu trong đó vẫn chạy tốt sau gói nén đầu tiên
function open(q, who, max) {
  ws++; if (/permessage-deflate/i.test(q.headers['sec-websocket-extensions'] || '')) xin++;
  if (!accept(q) || rot.has(who)) return null;
  const read = reader(max);
  let first = 0, fine = false;
  mo++;
  return {
    deflate: d => { const z = deflate(d); if (z && !first) first = Date.now(); return z; },
    read: (b0, pl) => { if (!fine && first && Date.now() - first > 3000) { fine = true; on++; } return read(b0, pl); },
    closed: () => { if (first && !fine) rot.add(who); },
  };
}

const info = () => ({ wsOpen: ws, wsAsk: xin, zipOpen: mo, zipOk: on, zipBad: rot.size });

module.exports = { HEADER, open, info };
