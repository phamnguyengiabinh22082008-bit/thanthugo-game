// Thần Thú GO – lưu/nạp tiến trình (save.json cạnh server.js). Xóa save.json = chơi lại từ đầu.
const fs = require('fs'), path = require('path');
const FILE = process.env.TTG_SAVE || path.join(__dirname, 'save.json');
let last = '', timer = null;
function read() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') console.log('save.json bị lỗi, bỏ qua và chơi từ đầu:', e.message); return null; }
}
function write(getState) {
  const s = JSON.stringify(getState());
  if (s === last) return;                        // không đổi thì không ghi
  last = s;
  try { fs.writeFileSync(FILE + '.tmp', s); fs.renameSync(FILE + '.tmp', FILE); }   // ghi tạm rồi đổi tên, tránh hỏng file khi tắt giữa chừng
  catch (e) { console.log('Không ghi được save.json:', e.message); }
}
const touch = getState => { clearTimeout(timer); timer = setTimeout(() => write(getState), 400); };
const flush = getState => { clearTimeout(timer); write(getState); };
const remember = state => { last = JSON.stringify(state); };
module.exports = { FILE, read, touch, flush, remember };
