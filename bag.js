// Thần Thú GO – A3: Kho đồ & tiền tệ trung tâm (bag.js). Mọi module thêm/trừ đồ hoặc tiền đi qua đây.
// Hỗ trợ: tiền tệ trong role.attr_list (1 xu, 2 kim cương, 4 cấp, 5 exp, 6 vipExp, 27 kẹo EXP, 29 điểm phiêu lưu),
// quả (berry), ngọc (orb), vật phẩm thường trong bag.
const CFG = { giftVersion: 1, startItems: [[10006, 50], [10007, 100], [27, 500000], [29, 5000]], defaultSellPrice: 100 };
try { Object.assign(CFG, require('./bag.json')); } catch (e) { console.log('bag.json lỗi:', e.message); }
const CURR_KEYS = new Set([1, 2, 4, 5, 6, 27, 29]);

function make(ctx) { // ctx: { bag, role, getBR(), getOB(), getSH(), getAG(), isBerry(id), isOrb(id), isSoul(id), isAdv(id) }
  const { bag, role } = ctx;
  const ensureAttr = key => {
    let a = role.attr_list.find(x => x.key === key);
    if (!a && CURR_KEYS.has(key)) { a = { key, value: 0 }; role.attr_list.push(a); }
    return a;
  };
  const attrOf = id => role.attr_list.find(x => x.key === +id);
  const count = id => {
    id = +id;
    const a = attrOf(id);
    if (a) return a.value;
    if (ctx.isBerry && ctx.isBerry(id) && ctx.getBR()) return Object.values(ctx.getBR().berries).filter(b => b.id === id).length;
    if (ctx.isOrb && ctx.isOrb(id) && ctx.getOB()) return Object.values(ctx.getOB().orbs).filter(o => o.id === id).length;
    if (ctx.isSoul && ctx.isSoul(id) && ctx.getSH()) return Object.values(ctx.getSH().souls).filter(s => s.id === id).length;
    if (ctx.isAdv && ctx.isAdv(id) && ctx.getAG()) return Object.values(ctx.getAG().items).filter(g => g.id === id).length;
    return bag[id] || 0;
  };
  // list: [{id, num}] hoặc [[id, num]]
  const norm = list => (list || []).map(x => Array.isArray(x) ? { id: +x[0], num: +x[1] || 0 } : { id: +x.id, num: +x.num || 0 }).filter(x => x.id > 0 && x.num > 0);
  const hasItems = list => {
    const need = {};
    norm(list).forEach(({ id, num }) => { need[id] = (need[id] || 0) + num; });
    return Object.keys(need).every(id => count(+id) >= need[id]);
  };
  function giveItems(list, send) {
    const attrs = [], items = [], seenA = new Set();
    const BR = ctx.getBR && ctx.getBR(), OB = ctx.getOB && ctx.getOB();
    const SH = ctx.getSH && ctx.getSH(), AG = ctx.getAG && ctx.getAG();
    norm(list).forEach(({ id, num }) => {
      const a = ensureAttr(id);
      if (a) { a.value += num; seenA.add(id); }
      else if (ctx.isBerry && ctx.isBerry(id) && BR) { for (let i = 0; i < num; i++) items.push(BR.info(BR.add(id))); }
      else if (ctx.isOrb && ctx.isOrb(id) && OB) { for (let i = 0; i < num; i++) items.push(OB.info(OB.add(id))); }
      else if (ctx.isSoul && ctx.isSoul(id) && SH) { for (let i = 0; i < num; i++) { const s = SH.create(id, 0); if (s) items.push(SH.info(s)); } }
      else if (ctx.isAdv && ctx.isAdv(id) && AG) { for (let i = 0; i < num; i++) { const g = AG.create(id, 0); if (g) items.push(AG.info(g)); } }
      else { bag[id] = (bag[id] || 0) + num; items.push({ uid: id, id, num: bag[id] }); }
    });
    seenA.forEach(id => { const a = attrOf(id); if (a) attrs.push({ key: a.key, value: a.value }); });
    if (send && (attrs.length || items.length)) send(4001, { attr_list: attrs, item_list: items });
    return { attrs, items };
  }
  function takeItems(list, send) {
    const nlist = norm(list);
    if (!hasItems(nlist)) {
      const miss = nlist.find(({ id, num }) => count(id) < num) || {};
      return { ok: false, code: 1, miss: miss.id || 0, have: count(miss.id || 0), need: miss.num || 0 };
    }
    const attrs = [], items = [], dels = [], seenA = new Set();
    nlist.forEach(({ id, num }) => {
      const a = attrOf(id);
      if (a) { a.value -= num; seenA.add(id); }
      else {
        bag[id] = (bag[id] || 0) - num;
        if (bag[id] <= 0) { delete bag[id]; dels.push(id); }
        else items.push({ uid: id, id, num: bag[id] });
      }
    });
    seenA.forEach(id => { const a = attrOf(id); if (a) attrs.push({ key: a.key, value: a.value }); });
    if (send && (attrs.length || items.length || dels.length)) send(4001, { attr_list: attrs, item_list: items, del_item_list: dels });
    return { ok: true, code: 0, attrs, items, dels };
  }
  let giftV = 0;
  function gift() {
    if (giftV >= CFG.giftVersion) return;
    giftV = CFG.giftVersion;
    giveItems(CFG.startItems || []);
  }
  const start = () => gift();
  const load = d => { giftV = (d && d.gift) || 0; gift(); };
  const dump = () => ({ v: 1, gift: giftV });
  return { count, attrOf, ensureAttr, hasItems, giveItems, takeItems, norm, start, load, dump, CFG, CURR_KEYS };
}
module.exports = { make, CFG, CURR_KEYS };
