// Thần Thú GO – bản nén brotli làm sẵn cho file chữ của client (main.min, giao diện, bảng, chữ Việt). Nhẹ hơn gzip hơn một nửa: mỗi máy mới đỡ tải khoảng 4 MB,
// Render free chỉ cho gửi ra 5 GB/tháng. Nén mức cao nhất mất vài phút nên làm sẵn trên máy mình rồi để trong thư mục br/, tên file = mã sha1 của nội dung ĐÃ VÁ.
// Sửa bất cứ bản vá, bảng hay chữ nào thì nội dung đổi, mã không khớp nữa và server tự quay về gzip như cũ: không hỏng gì, chỉ tốn đường truyền hơn.
// Muốn có lại bản nhẹ thì chạy:  node nen_br.js
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const DIR = path.join(__dirname, 'br'), C = zlib.constants;
const key = d => crypto.createHash('sha1').update(d).digest('hex').slice(0, 20);
const want = process.env.TTG_BR_BUILD ? new Map() : null; // lúc làm sẵn: ghi lại mọi nội dung được hỏi
function get(text) {
  const k = key(text); if (want) { want.set(k, Buffer.from(text)); return null; }
  try { return fs.readFileSync(path.join(DIR, k + '.br')); } catch { return null; }
}
// nén mọi nội dung đã ghi, xóa bản cũ không còn dùng
async function build() {
  fs.mkdirSync(DIR, { recursive: true }); const have = new Set(fs.readdirSync(DIR)), list = [...want].filter(([k, d]) => d.length > 2000).sort((a, b) => b[1].length - a[1].length); let i = 0, a = 0, b = 0, n = 0;
  const one = async () => { while (i < list.length) { const [k, d] = list[i++], f = path.join(DIR, k + '.br'); a += d.length; if (!have.has(k + '.br')) { const z = await new Promise((ok, no) => zlib.brotliCompress(d, { params: { [C.BROTLI_PARAM_QUALITY]: 11, [C.BROTLI_PARAM_LGWIN]: 24, [C.BROTLI_PARAM_SIZE_HINT]: d.length } }, (e, x) => (e ? no(e) : ok(x)))); fs.writeFileSync(f, z); n++; } b += fs.statSync(f).size; } };
  await Promise.all([one(), one(), one(), one()]);
  const live = new Set(list.map(x => x[0] + '.br')); have.forEach(f => { if (!live.has(f)) fs.unlinkSync(path.join(DIR, f)); });
  console.log('Brotli:', list.length, 'nội dung,', (a / 1048576).toFixed(1), 'MB còn', (b / 1048576).toFixed(2), 'MB; nén mới', n);
}
module.exports = { get, key, build, want };
