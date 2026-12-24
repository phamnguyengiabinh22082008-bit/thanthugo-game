// Thần Thú GO – E7b ĐÓNG GÓI 1 FILE ZIP ĐỂ GỬI CHAT AI.
// Chạy trong thư mục game (cạnh server.js): node donggoi.js   (hoặc bấm DONGGOI.bat)
// Ra 1 file GUI_CHAT_ddmmyyyy_hhmm.zip chứa: toàn bộ code + .json hệ số + main.min.js + config.zip + file tài liệu (.md) + _DANH_SACH_FILE.txt.
// Không cài gì thêm, không cần mạng, không tài khoản. Chỉ cần Node (đang chạy server rồi).
// Tùy chọn: --nhe (bỏ main.min.js và config.zip cho nhẹ, khi chat không cần tra bảng/client)
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const HERE = __dirname, NHE = process.argv.includes('--nhe');
const DEF = {
  gameDir: '.',
  ext: ['.js', '.json', '.md', '.txt', '.bat', '.sh', '.py', '.html', '.css', '.cmd'],
  loaiTruThuMuc: ['node_modules', '.git', 'backup', 'backups', 'logs', 'log', 'tmp', 'temp', '_gui_chat'],
  loaiTruFile: ['save*.json', 'save_*.json', '*.bak', '*.log', 'dongbo.token', 'GUI_CHAT_*.zip'],
  maxFileMB: 12, maxFilePerDir: 200,
  timTen: ['main.min*.js', 'config.zip'],        // file cần có; tự tìm trong thư mục game, thư mục cha, và các thư mục ở timThem
  timThem: [],                                    // thêm thư mục để tìm, ví dụ ["C:\\\\Users\\\\Binh\\\\Downloads"]
  them: [],                                       // file/thư mục cụ thể luôn thêm, hỗ trợ dấu * ở tên cuối, ví dụ ["C:\\\\Users\\\\Binh\\\\Drive\\\\THANTHUGO_*.md", "C:\\\\Users\\\\Binh\\\\Drive\\\\COCHEGAME.md"]
  thuMucXuat: '.',                                // nơi để file zip
  canhBaoMB: 25                                   // zip to hơn mức này thì cảnh báo (chat thường nhận file dưới ~30MB)
};
let CFG = Object.assign({}, DEF);
try { CFG = Object.assign(CFG, JSON.parse(fs.readFileSync(path.join(HERE, 'donggoi.config.json'), 'utf8'))); } catch (e) { console.log('Không đọc được donggoi.config.json (' + e.message + '), dùng mặc định.'); }
const globRe = g => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$', 'i');
const exFile = CFG.loaiTruFile.map(globRe);
const root = path.resolve(HERE, CFG.gameDir), items = new Map(), skipped = [], notes = [];   // items: tên trong zip -> {abs,size}
const put = (name, abs, size) => { name = name.replace(/\\/g, '/'); if (!items.has(name)) items.set(name, { abs, size }); };

(function walk(dir, rel) {
  let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
  const mine = [], subs = [];
  for (const e of ents) {
    const r = rel ? rel + '/' + e.name : e.name, abs = path.join(dir, e.name);
    if (e.isDirectory()) { if (!CFG.loaiTruThuMuc.includes(e.name.toLowerCase())) subs.push([abs, r]); continue; }
    if (!e.isFile() || exFile.some(re => re.test(e.name)) || !CFG.ext.includes(path.extname(e.name).toLowerCase())) continue;
    const st = fs.statSync(abs);
    if (st.size > CFG.maxFileMB * 1048576) { skipped.push(r + ' (to ' + (st.size / 1048576).toFixed(1) + 'MB)'); continue; }
    mine.push([r, abs, st.size]);
  }
  if (mine.length > CFG.maxFilePerDir) skipped.push((rel || '.') + '/ (' + mine.length + ' file, quá nhiều: nghi là hình/xương)');
  else mine.forEach(m => put(m[0], m[1], m[2]));
  subs.forEach(([a, r]) => walk(a, r));
})(root, '');

// file cần có: main.min.js, config.zip ... (đặt ở gốc zip trong thư mục _tai_nguyen/ nếu tìm thấy ngoài thư mục game)
function findNamed(pattern) {
  const re = globRe(pattern), dirs = [root, path.dirname(root), ...CFG.timThem.map(d => path.resolve(HERE, d))];
  for (const d0 of dirs) {
    const stack = [[d0, 0]];
    while (stack.length) {
      const [d, dep] = stack.pop(); let ents; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { continue; }
      for (const e of ents) { const a = path.join(d, e.name); if (e.isFile() && re.test(e.name)) return a; if (e.isDirectory() && dep < 2 && !/^(node_modules|\.git)$/i.test(e.name)) stack.push([a, dep + 1]); }
    }
  }
  return null;
}
if (!NHE) CFG.timTen.forEach(p => {
  const inGame = [...items.keys()].find(n => globRe(p).test(path.basename(n)));
  if (inGame) { notes.push('có sẵn: ' + inGame); return; }
  const f = findNamed(p);
  if (f) { const st = fs.statSync(f); put('_tai_nguyen/' + path.basename(f), f, st.size); notes.push('tìm thấy ' + p + ' ở ' + f); }
  else notes.push('KHÔNG tìm thấy ' + p + ' (thêm thư mục chứa nó vào "timThem" trong donggoi.config.json, hoặc đường dẫn file vào "them")');
});
CFG.them.forEach(t => {
  const dir = path.dirname(t), re = globRe(path.basename(t));
  let ents = []; try { ents = fs.readdirSync(dir); } catch (e) { notes.push('KHÔNG đọc được thư mục trong "them": ' + dir); return; }
  const hit = ents.filter(n => re.test(n) && fs.statSync(path.join(dir, n)).isFile());
  if (!hit.length) notes.push('KHÔNG thấy file khớp "them": ' + t);
  hit.forEach(n => { const a = path.join(dir, n); put('_tai_lieu/' + n, a, fs.statSync(a).size); });
});

// ---------- ghi zip (tự viết, chỉ dùng zlib) ----------
const T = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
const crc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function dosTime(d) { return [((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF]; }
function buildZip(entries) {      // entries: [{name, buf}]
  const parts = [], cen = []; let off = 0; const [tm, dt] = dosTime(new Date());
  for (const e of entries) {
    const nm = Buffer.from(e.name, 'utf8'), raw = e.buf, def = zlib.deflateRawSync(raw, { level: 9 }), useDef = def.length < raw.length, data = useDef ? def : raw, c = crc(raw);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(useDef ? 8 : 0, 8); lh.writeUInt16LE(tm, 10); lh.writeUInt16LE(dt, 12);
    lh.writeUInt32LE(c, 14); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nm.length, 26); lh.writeUInt16LE(0, 28);
    parts.push(lh, nm, data);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(useDef ? 8 : 0, 10); ch.writeUInt16LE(tm, 12); ch.writeUInt16LE(dt, 14);
    ch.writeUInt32LE(c, 16); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(off, 42);
    cen.push(ch, nm); off += 30 + nm.length + data.length;
  }
  const cd = Buffer.concat(cen), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, end]);
}

const names = [...items.keys()].sort();
const list = '# Danh sách file trong GUI_CHAT zip (tự sinh bởi donggoi.js)\n# Giải nén toàn bộ vào /home/claude/game. File ở _tai_nguyen/ (main.min.js, config.zip) và _tai_lieu/ (.md) nằm ngoài thư mục game.\nSố file: ' + names.length + (NHE ? '\nCHẾ ĐỘ NHẸ: không có main.min.js và config.zip.' : '') + '\n\n' + names.map(n => n + '\t' + items.get(n).size).join('\n') + '\n';
const entries = names.map(n => ({ name: n, buf: fs.readFileSync(items.get(n).abs) })); entries.push({ name: '_DANH_SACH_FILE.txt', buf: Buffer.from(list, 'utf8') });
const d = new Date(), p2 = n => String(n).padStart(2, '0');
const outName = 'GUI_CHAT_' + p2(d.getDate()) + p2(d.getMonth() + 1) + d.getFullYear() + '_' + p2(d.getHours()) + p2(d.getMinutes()) + '.zip';
const outDir = path.resolve(HERE, CFG.thuMucXuat); const outPath = path.join(outDir, outName);
const zip = buildZip(entries); fs.writeFileSync(outPath, zip);
console.log('Thư mục game: ' + root); notes.forEach(n => console.log('  ' + n));
if (skipped.length) { console.log('Bỏ qua:'); skipped.slice(0, 12).forEach(s => console.log('  - ' + s)); }
if (!names.some(n => /^server\.js$/i.test(n))) console.log('CẢNH BÁO: không thấy server.js. donggoi.js có nằm cạnh server.js không?');
const mb = zip.length / 1048576;
console.log('\nXONG: ' + names.length + ' file -> ' + outPath + ' (' + mb.toFixed(1) + ' MB)');
if (mb > CFG.canhBaoMB) console.log('CẢNH BÁO: file to ' + mb.toFixed(1) + 'MB, có thể chat không nhận. Chạy lại với --nhe hoặc báo chat.');
console.log('Đính kèm file này vào chat cùng prompt. Chat sẽ tự giải nén và đọc _DANH_SACH_FILE.txt.');
process.stdout.write('\n__OUT__' + outPath + '\n');
