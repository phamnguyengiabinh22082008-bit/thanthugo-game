// Thần Thú GO – VPS1: gửi file client nhẹ hơn cho server đông người.
// File chữ (js/json/fnt) được vá và nén gzip MỘT lần rồi giữ trong RAM. Mọi file có ETag, trình duyệt hỏi lại
// thì chỉ nhận 304 (rỗng) nếu file chưa đổi. Trước đây mỗi lượt vào game server vá lại main.min và gửi lại ~19 MB.
const fs = require('fs'), zlib = require('zlib'), crypto = require('crypto');

const MAX_BYTES = 64 * 1024 * 1024; // trần RAM cho phần đã nén
const MEM = new Map(); // đường dẫn file -> { sig, gz, tag, wait }
const TAGS = new Map(); // ảnh, âm thanh, .dbbin: đường dẫn -> { sig, tag }
let used = 0;

const isText = file => /\.(js|json|fnt)$/i.test(file);
const unchanged = (q, tag) => String(q.headers['if-none-match'] || '').split(',').some(x => x.trim().replace(/^W\//, '') === tag);

function drop(file) {
  const c = MEM.get(file);
  if (c && c.gz) used -= c.gz.length;
  MEM.delete(file);
}

// Nhiều người xin cùng một file lúc chưa nén xong thì cùng chờ một lần nén
function pack(file, st, patch, cb) {
  const sig = st.mtimeMs + '-' + st.size, hit = MEM.get(file);
  if (hit && hit.sig === sig) return hit.gz ? cb(null, hit) : hit.wait.push(cb);
  drop(file);
  const job = { sig, wait: [cb] };
  MEM.set(file, job);
  const done = err => {
    if (err) { if (MEM.get(file) === job) MEM.delete(file); }
    else if (MEM.get(file) === job) {
      used += job.gz.length;
      for (const [k, c] of MEM) { if (used <= MAX_BYTES) break; if (c !== job && c.gz) drop(k); }
    }
    const list = job.wait;
    job.wait = [];
    list.forEach(fn => fn(err, job));
  };
  fs.readFile(file, (e, raw) => {
    if (e) return done(e);
    let text;
    try { text = Buffer.from(patch(raw)); } catch (e2) { return done(e2); }
    zlib.gzip(text, (e3, gz) => {
      if (e3) return done(e3);
      job.gz = gz;
      job.tag = '"' + crypto.createHash('sha1').update(gz).digest('hex').slice(0, 20) + '"';
      done(null);
    });
  });
}

// patch(raw): hàm vá nội dung file chữ; missing(): gọi khi không có file
function send(q, r, file, hdr, patch, missing) {
  const reply = (code, extra, body) => { r.writeHead(code, Object.assign({}, hdr, extra)); r.end(body); };
  fs.stat(file, (e, st) => {
    if (e || !st.isFile()) return missing();
    if (!isText(file)) {
      // ETag lấy từ nội dung: mỗi lần đẩy bản mới là ngày giờ của mọi file đều đổi, tính theo ngày giờ thì ai cũng phải tải lại
      const sig = st.mtimeMs + '-' + st.size, old = TAGS.get(file), known = old && old.sig === sig ? old.tag : null;
      if (known && unchanged(q, known)) return reply(304, { etag: known });
      return fs.readFile(file, (e2, d) => {
        if (e2) return missing();
        const tag = known || '"' + crypto.createHash('sha1').update(d).digest('hex').slice(0, 20) + '"';
        if (!known) TAGS.set(file, { sig, tag });
        if (unchanged(q, tag)) return reply(304, { etag: tag });
        reply(200, { etag: tag, 'content-length': d.length }, d);
      });
    }
    pack(file, st, patch, (e2, c) => {
      if (e2) { console.log('Lỗi nén/vá', file, e2.message); r.writeHead(500); return r.end(); }
      const h = { etag: c.tag, vary: 'accept-encoding' };
      if (unchanged(q, c.tag)) return reply(304, h);
      if (/\bgzip\b/i.test(q.headers['accept-encoding'] || '')) return reply(200, Object.assign(h, { 'content-encoding': 'gzip', 'content-length': c.gz.length }), c.gz);
      zlib.gunzip(c.gz, (e3, d) => reply(200, Object.assign(h, { 'content-length': d.length }), d));
    });
  });
}

// Chuẩn bị sẵn từng file một trước khi mở cửa; file nào lỗi thì bỏ qua, có người xin sẽ làm lại
function warm(list, done) {
  const t = Date.now(), next = i => {
    if (i >= list.length) { console.log('Đã nén sẵn', MEM.size, 'file client trong', Date.now() - t, 'ms'); return done(); }
    const [file, patch] = list[i];
    fs.stat(file, (e, st) => e ? next(i + 1) : pack(file, st, patch, () => next(i + 1)));
  };
  next(0);
}

module.exports = { send, warm, stats: () => ({ files: MEM.size, bytes: used }) };
