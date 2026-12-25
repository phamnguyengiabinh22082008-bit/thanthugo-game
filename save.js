// Thần Thú GO – E4: lưu/nạp tiến trình (save.json cạnh server.js) + sao lưu xoay vòng 5 bản gần nhất (save.bak.1..5).
const fs = require('fs'), path = require('path');
const FILE = process.env.TTG_SAVE || path.join(__dirname, 'save.json');
const BAK_DIR = path.dirname(FILE), MAX_BAK = 5;
let last = '', timer = null, writes = 0;

function rotateBackup() {
  if (process.env.TTG_SAVE) return; // không tạo bak rác khi chạy test với save tạm
  if (!fs.existsSync(FILE)) return;
  try {
    for (let i = MAX_BAK; i >= 2; i--) {
      const prev = path.join(BAK_DIR, 'save.bak.' + (i - 1));
      const cur = path.join(BAK_DIR, 'save.bak.' + i);
      if (fs.existsSync(prev)) fs.renameSync(prev, cur);
    }
    fs.copyFileSync(FILE, path.join(BAK_DIR, 'save.bak.1'));
  } catch {}
}
function read() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') console.log('save.json bị lỗi, bỏ qua và chơi từ đầu:', e.message); return null; }
}
function write(getState) {
  const s = JSON.stringify(getState());
  if (s === last) return;
  last = s;
  try {
    if (writes++ % 5 === 0) rotateBackup();
    fs.writeFileSync(FILE + '.tmp', s);
    fs.renameSync(FILE + '.tmp', FILE);
  } catch (e) { console.log('Không ghi được save.json:', e.message); }
}
const touch = getState => { clearTimeout(timer); timer = setTimeout(() => write(getState), 400); };
const flush = getState => { clearTimeout(timer); write(getState); };
const remember = state => { last = JSON.stringify(state); };
module.exports = { FILE, read, touch, flush, remember, rotateBackup };
