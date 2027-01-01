// Thần Thú GO – VPS4: nhãn (?av=...) gắn vào địa chỉ ảnh, hình xương, âm thanh, bảng dữ liệu. Trình duyệt giữ file 7 ngày theo địa chỉ, nhãn đổi là phải tải lại.
// Trước đây nhãn là số bản fix gõ tay: bản nào lên cũng bắt mọi người tải lại hơn 8 MB dù file không đổi, mà Render free chỉ cho gửi ra 5 GB/tháng.
// Giờ nhãn tự tính lúc bật server: nhóm file nào còn y như mốc (asset_label_base.json) thì giữ nhãn của mốc, nhóm nào có file thêm, thay hay xóa thì có nhãn riêng và chỉ nhóm đó phải tải lại.
// RA BẢN MỚI KHÔNG PHẢI SỬA GÌ Ở ĐÂY. Đổi chữ BASE hay file mốc là cả hội tải lại từ đầu.
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const BASE = 'fix30', SAME = new Set(require('./asset_label_base.json'));
const LIVE = !!process.env.RENDER || process.env.NODE_ENV === 'production'; // máy nhà thì mọi file đều hỏi lại server: sửa hình là thấy ngay
// Nơi server lấy file, và địa chỉ tương ứng mà client xin (xem find, findStudio trong server.js)
const ROOTS = [['web/resource', '/resource/'], ['studio_assets/resource', '/resource/'], ['custom_assets', '/resource/assets/'], ['cn2024', '/resource/assets/']];
const sha = d => crypto.createHash('sha1').update(d).digest('hex');

// Nhóm của một địa chỉ. Mỗi hình xương là một nhóm: .dbbin, _ske.json, _tex.json, _tex.png luôn đổi nhãn cùng nhau, không ghép file mới với file cũ như lỗi ở Fix25. Còn lại thì theo thư mục.
// Hàm này chạy cả trong trình duyệt nên viết kiểu cũ cho máy đời cũ
function groupOf(u) {
  var m = /(?:^|\/)resource\/(?:assets(?:_[a-z]+)?\/(?:test\/)?)?((?:[^\/?#]+\/)*)([^\/?#]*)/.exec(u);
  if (!m) return '';
  var d = m[1].split('/').slice(0, 2).join('/');
  return (m[1].indexOf('bones/') !== 0 ? d : d + '/' + m[2].replace(/\.\w+$/, '').replace(/(_(ske|tex|[0-9a-f]{6,10}))+$/, '')).toLowerCase(); // client và thư mục có khi khác chữ hoa/thường
}

function walk(dir, url, add) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, url + e.name + '/', add); else add(p, url + e.name);
  }
}

// Ảnh và âm thanh chỉ so cỡ file cho nhanh. Bảng chữ và .dbbin phải đọc nội dung, vì sửa một con số thì cỡ vẫn thế; bỏ \r vì git trên Windows tự thêm vào
function sign(p) {
  if (/\.(png|jpe?g|webp|mp3|ico)$|[\\/]i18n[\\/]/i.test(p)) return String(fs.statSync(p).size);
  const d = fs.readFileSync(p);
  return sha(/\.dbbin$/i.test(p) || !d.includes(13) ? d : Buffer.from(d.toString('latin1').replace(/\r\n/g, '\n'), 'latin1'));
}

// Mã của từng nhóm. code: mã nguồn các hàm chọn file, đổi cách chọn thì mọi nhãn cùng đổi. always(địa chỉ): file luôn phải hỏi lại server nên nội dung không cần tính vào nhãn
function compute(base, code, always) {
  const list = {}, out = {};
  for (const [dir, url] of ROOTS) walk(path.join(base, dir), url, (p, u) => { const g = groupOf(u); (list[g] = list[g] || []).push(dir + ' ' + u + ' ' + (always(u) ? '*' : sign(p))); });
  for (const g of Object.keys(list).sort()) out[g] = sha(code.replace(/\r/g, '') + list[g].sort().join('\n')).slice(0, 6);
  return out;
}

let own = null, ask = () => true; // own: nhãn của các nhóm đã khác mốc. Còn null thì mọi file đều phải hỏi lại server, chậm hơn nhưng không ai kẹt file cũ
function init(code, always) {
  if (!LIVE) return;
  try {
    const t = Date.now(), all = Object.entries(compute(__dirname, code, always));
    own = Object.fromEntries(all.filter(([, h]) => !SAME.has(h))); ask = always;
    console.log('Nhãn file:', all.length, 'nhóm,', Object.keys(own).length, 'nhóm khác mốc', BASE + ',', Date.now() - t, 'ms');
  } catch (e) { console.log('Nhãn file: không tính được,', e.message); }
}

// Đoạn chèn vào index.html: __ttgAv(địa chỉ) trả về nhãn, clientpatch.js gắn nó vào mọi file game xin
const script = () => 'window.__ttgAssetVer="' + BASE + '";window.__ttgAv=(function(){var T=' + JSON.stringify(own || {}) + ',B="' + (own ? BASE : 0) + '";' + groupOf + 'return function(u){return T[groupOf(u)]||B}})();';

// Trình duyệt được giữ file này 7 ngày không: địa chỉ phải mang đúng nhãn hiện tại
function fresh(file, url) {
  const m = /[?&]av=([^&#]*)/.exec(url || '');
  return !!(own && m && /^\/resource\//.test(file) && m[1] === (own[groupOf(file)] || BASE) && !ask(file));
}

module.exports = { BASE, init, script, fresh, compute, groupOf };
