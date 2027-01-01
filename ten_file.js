// Tìm file không phân biệt chữ hoa/thường. Client xin "71_islandtravel" mà thư mục tên "71_islandTravel": Windows vẫn mở được, còn Linux (Render) thì báo không có file,
// thành ra hiện hình tiếng Trung hoặc mất hình. Trả về đường dẫn thật, không có thì null. Danh sách thư mục được nhớ lại vì file trên server không đổi lúc đang chạy.
const fs = require('fs'), path = require('path');
const WIN = process.platform === 'win32' && !process.env.TTG_LINUX_NAMES, DIRS = new Map();
function names(dir) {
  let m = DIRS.get(dir);
  if (!m) { m = new Map(); try { for (const x of fs.readdirSync(dir)) m.set(x.toLowerCase(), x); } catch {} DIRS.set(dir, m); }
  return m;
}
function real(p) {
  if (fs.existsSync(p)) return p;
  if (WIN) return null;
  const rel = path.relative(__dirname, p); if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return null;
  let cur = __dirname;
  for (const s of rel.split(path.sep)) { const hit = names(cur).get(s.toLowerCase()); if (!hit) return null; cur = path.join(cur, hit); }
  return cur;
}
module.exports = { real };
