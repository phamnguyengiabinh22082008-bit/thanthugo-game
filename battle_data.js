// Thần Thú GO – A4: GOM battleData của mọi nguồn (quả, ngọc, tiềm lực, và các module sau: thần khí, vòng tay, trang bị, skill pet...) thành MỘT kho hiệu ứng cho trận.
// Module chỉ cần có hàm battleData(h) trả mảng hiệu ứng; đăng ký 1 dòng: A4.add('tên', h => module.battleData(h)). battle.js đọc kho này qua registerFx('a4').
// Mỗi hiệu ứng ra khỏi kho đều có: src (tên nguồn), type (stat | berry_passive | orb_suit | potential | ... tự gán nếu nguồn không ghi), hero_uid.
// Loại 'stat' (cộng cố định trong trận) D1a dùng ngay. Các loại còn lại (theo lượt, theo HP, khi chết...) để D2 xử lý; D1b đã có sẵn trạng thái trong battle_fx.js: {type:'status'|'immune_ctl'|'undying'|'thorns'|'counter'|'shield'|'anger_on_kill'}.
const SRC = {};                                     // tên -> hàm (h) => [hiệu ứng]
const TYPE_OF = { orb: 'orb_suit', potential: 'potential', berry: 'berry_passive' };   // loại mặc định theo nguồn khi mục không tự ghi type
function add(name, fn) { SRC[name] = fn; }
const warned = {};
const off = (process.env.TTG_BOFF || '').split(',').map(x => x.trim()).filter(Boolean);   // tắt nguồn khi thử: TTG_BOFF=orb,potential
function collect(h) {                                // mọi hiệu ứng của 1 pet
  const out = []; if (!h) return out;
  Object.keys(SRC).forEach(n => { if (off.includes(n)) return;
    let l = []; try { l = SRC[n](h) || []; } catch (e) { if (!warned[n]) { warned[n] = 1; console.log('A4: nguồn', n, 'lỗi:', e.message); } }
    l.forEach(x => out.push(Object.assign({ type: TYPE_OF[n] || n }, x, { src: n, hero_uid: h.uid }))); });
  return out;
}
// cho trận: nhận (m = {pos,...}, camp) -> hiệu ứng của pet đứng ở pos (chỉ đội mình có dữ liệu)
function install(B, ctx) {                           // ctx: {lineup:()=>[{uid,pos}], heroOf}
  B.registerFx('a4', (m, camp) => { if (camp !== 1) return []; const l = ctx.lineup().find(x => x.pos === m.pos), h = l && ctx.heroOf(l.uid); return h ? collect(h) : []; });
}
// in thử toàn đội để kiểm tra (test/debug): [{uid, pos, fx:[...]}]
const dump = (lineup, heroOf) => lineup.map(l => ({ uid: l.uid, pos: l.pos, fx: collect(heroOf(l.uid)) }));
const names = () => Object.keys(SRC);
module.exports = { add, collect, install, dump, names };
