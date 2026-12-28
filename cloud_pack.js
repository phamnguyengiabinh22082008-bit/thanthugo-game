// Thần Thú GO – VPS3: gói dữ liệu gửi lên GitHub Gist cho nhẹ.
// Render free chỉ cho gửi ra 5 GB/tháng, hết là tắt game tới đầu tháng sau. Save đầy đủ nặng gần 500 KB, nén lại còn khoảng 38 KB.
// Bản nén nằm ở tên riêng: z_<mã>.txt và z_world.txt. Bản chữ cũ (u_<mã>.json, world.json) vẫn để nguyên trên Gist, không ghi nữa:
// lỡ phải lùi về bản server cũ thì nó còn dữ liệu để đọc, và không đè được lên bản nén.
const zlib = require('zlib');

const HEAD = 'TTG1:', Q = zlib.constants;
const upName = n => n === 'world.json' ? 'z_world.txt' : n.replace(/^u_(\d+)\.json$/, 'z_$1.txt');
const downName = n => n === 'z_world.txt' ? 'world.json' : n.replace(/^z_(\d+)\.txt$/, 'u_$1.json');

const pack = raw => new Promise((ok, no) => {
  const params = { [Q.BROTLI_PARAM_QUALITY]: 5, [Q.BROTLI_PARAM_MODE]: Q.BROTLI_MODE_TEXT, [Q.BROTLI_PARAM_SIZE_HINT]: raw.length };
  zlib.brotliCompress(raw, { params }, (e, b) => e ? no(e) : ok(HEAD + b.toString('base64')));
});
function unpack(txt) {
  if (!txt.startsWith(HEAD)) throw new Error('không phải bản nén');
  return zlib.brotliDecompressSync(Buffer.from(txt.slice(HEAD.length), 'base64')).toString('utf8');
}

// { tên file: nội dung chữ } -> { tên trên Gist: nội dung gửi đi }. Làm từng file một cho CPU yếu khỏi nghẽn
async function packAll(files) {
  const out = {};
  for (const [name, raw] of Object.entries(files)) out[upName(name)] = upName(name) === name ? raw : await pack(raw);
  return out;
}

// Ngược lại. Có cả hai bản thì lấy bản nén; bản nén hỏng thì mới dùng bản chữ
function unpackAll(files) {
  const out = {}, names = Object.keys(files);
  const take = (name, read) => { try { const raw = read(); JSON.parse(raw); out[name] = raw; } catch (e) { console.log('[WorldStore] File trên Gist bị hỏng, bỏ qua', name + ':', e.message); } };
  for (const n of names) if (downName(n) !== n) take(downName(n), () => unpack(files[n]));
  for (const n of names) if (downName(n) === n && !(n in out)) take(n, () => files[n]);
  return out;
}

module.exports = { upName, downName, pack, unpack, packAll, unpackAll };
