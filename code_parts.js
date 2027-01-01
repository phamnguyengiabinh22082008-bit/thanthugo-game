// Thần Thú GO – VPS5: gửi main.min.js thành khoảng 60 phần. Địa chỉ mỗi phần tính từ nội dung nên trình duyệt giữ được mãi; lên bản fix mới thì chỉ phải tải lại phần có chỗ vá vừa đổi:
// tính trên 8 bản fix gần nhất là 0-145 KB mỗi người, trước đây lần nào cũng gần 1 MB (Render free chỉ cho gửi ra 5 GB/tháng).
// Vá client vẫn viết trong clientpatch.js như cũ, KHÔNG PHẢI LÀM GÌ THÊM Ở ĐÂY. Địa chỉ /js/main.min_....js vẫn trả về cả file đã vá.
// Đã thử cách chỉ gửi chỗ đổi (6 KB) rồi ghép vào file gốc ngay trong trang: máy yếu mở game chậm thêm 5 giây, vì mã dán vào trang thì lần nào trình duyệt cũng phải dịch lại từ đầu.
const zlib = require('zlib'), crypto = require('crypto'), BR = require('./br_cache');

// main.min là 1.720 khối rời nhau nối bằng đúng đoạn này: cắt ngay trước "var kdyg;" thì mỗi phần là một file chạy được
const JOINT = '}(kdyg||(kdyg={}));var kdyg;', KEEP = JOINT.length - 'var kdyg;'.length, SIZE = 95000;
const MAIN = /^js\/main\.min_\w+\.js$/, URL = /^\/js\/main\/([0-9a-f]{12})\.js$/;

function blocks(s) {
  const out = []; let from = 0, i;
  while ((i = s.indexOf(JOINT, from)) >= 0) { out.push(s.slice(from, i + KEEP)); from = i + KEEP; }
  return out.concat(s.slice(from));
}

// Chỗ cắt tính theo file gốc, file này không bao giờ đổi, nên thêm bớt một chỗ vá không làm xê dịch các phần khác. Trả về null nếu vá xong mà lệch số khối
function split(orig, patched) {
  const a = blocks(orig), b = blocks(patched), out = [];
  if (a.length !== b.length || a.length < 2) return null;
  let text = '', size = 0;
  a.forEach((x, i) => { text += b[i]; size += x.length; if (size >= SIZE || i === a.length - 1) { out.push(text); text = ''; size = 0; } });
  return out;
}

let parts = null; // Map: mã -> { gz, tag }
function build(orig, patched) {
  const t = Date.now(), list = split(orig, patched);
  if (!list) return console.log('Chia main.min: vá xong lệch số khối, gửi cả file như cũ');
  const m = new Map(list.map(x => { const h = crypto.createHash('sha1').update(x).digest('hex').slice(0, 12); const br = BR.get(x); return [h, { br, gz: br ? null : zlib.gzipSync(x), tag: '"' + h + '"' }]; }));
  if (m.size === list.length) parts = m; // hai phần giống hệt nhau thì mã trùng, không dùng được
  console.log('Chia main.min thành', m.size, 'phần trong', Date.now() - t, 'ms');
}

// Danh sách file code gửi cho trình duyệt: thay main.min bằng các phần của nó. read(đường dẫn) trả về [chữ gốc, chữ đã vá]
function manifest(raw, read) {
  const m = JSON.parse(raw), i = (m.game || []).findIndex(x => MAIN.test(x));
  if (i < 0 || i !== m.game.length - 1) return raw; // phải là file chạy cuối cùng
  if (!parts) build(...read(m.game[i]));
  if (parts) m.game.splice(i, 1, ...[...parts.keys()].map(h => 'js/main/' + h + '.js'));
  return JSON.stringify(m);
}

// Phần của địa chỉ này; undefined nếu không phải địa chỉ của một phần, null nếu là phần của bản khác (trang sẽ tự tải lại để lấy danh sách mới)
const find = f => { const m = URL.exec(f); return m ? parts && parts.get(m[1]) || null : undefined; };
// Cả file đã vá, ghép lại từ các phần (chỉ gọi khi ready). Khỏi phải vá lại lần nữa: trên Render mỗi lần vá làm cả server đứng vài giây
const whole = () => Buffer.concat([...parts.values()].map(p => (p.gz ? zlib.gunzipSync(p.gz) : zlib.brotliDecompressSync(p.br))));

// Chạy trong trình duyệt, thay cho loadScriptList của index.html khi trong danh sách có các phần. Tải cùng lúc nhưng chạy lần lượt: phần nào rớt mạng thì tải lại phần đó rồi mới chạy tiếp,
// còn cách cũ thì các file sau vẫn chạy trước và game hỏng. Cùng một phần hỏng 3 lần (server vừa lên bản mới) thì tải lại trang, nhiều nhất mỗi phút một lần
function loader(old) {
  return function (list, done) {
    var parts = [], rest = [];
    list.forEach(function (u) { (u.indexOf('js/main/') === 0 ? parts : rest).push(u); });
    if (!parts.length) return old(list, done);
    parts.forEach(function (u) { var l = document.createElement('link'); l.rel = 'preload'; l.setAttribute('as', 'script'); l.href = u; document.head.appendChild(l); });
    function run(i, bad) {
      if (i >= parts.length) return done();
      var s = document.createElement('script');
      s.src = parts[i] + (bad ? '?lai=' + bad : '');
      s.onload = function () { document.body.removeChild(s); run(i + 1, 0); };
      s.onerror = function () {
        document.body.removeChild(s);
        if (++bad % 3 === 0) {
          var at = 0;
          try { at = +sessionStorage.ttgTaiLai || 0; if (Date.now() - at > 60000) sessionStorage.ttgTaiLai = Date.now(); } catch (e) {}
          if (Date.now() - at > 60000) return location.reload();
        }
        setTimeout(function () { run(i, bad); }, 2000);
      };
      document.body.appendChild(s);
    }
    if (rest.length) old(rest, function () { run(0, 0); }); else run(0, 0);
  };
}
const injectIntoIndexHtml = html => String(html).replace('</body>', () => '<script>window.loadScriptList=(' + loader + ')(window.loadScriptList);</script>\n</body>');

const ready = () => !!parts;

module.exports = { MAIN, manifest, find, ready, whole, split, loader, injectIntoIndexHtml };
