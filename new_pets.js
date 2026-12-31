// Thần Thú GO – pet mới của bản Trung 2024 (không có trong heroes.json).
// KHÔNG thêm vào heroes.json: save cũ đánh số pet theo thứ tự trong file đó, thêm vào là lệch hết pet của người chơi.
// Bảng gốc không có chỉ số gốc cho server, nên lấy theo pet cùng nghề và cùng tiềm lực đã có (like), nhân hệ số (k).
const NEW = {
  191: { like: 182, k: 1.05 },   // Shiny Kyurem -> Shiny Black Kyurem
  192: { like: 183, k: 1.05 },   // Wind God Pidgeotto -> Wind God Pidgeot
  401: { like: 176, k: 1.25 },   // Charizard phá giải (tiềm lực 19)
};
const cache = new WeakMap();
// heroes: danh sách pet của phiên; trả về mẫu để G.spawn, hoặc undefined nếu không phải pet mới
function tpl(heroes, G, hid) {
  const n = NEW[hid]; if (!n) return undefined;
  let m = cache.get(heroes); if (!m) cache.set(heroes, m = {});
  if (m[hid]) return m[hid];
  const b = heroes.find(h => h.hero_id === n.like && h.ref); if (!b) return undefined;
  const ref = {}; Object.keys(b.ref).forEach(k => { ref[k] = Math.round(b.ref[k] * n.k); });
  const t = { hero_id: +hid, ref, lev: 100, attr: Object.keys(ref).map(k => ({ key: +k, value: ref[k] })) };
  const ch = G.chainOf(t); if (!ch.length) return undefined;
  t.refPos = ch.filter(c => c % 100 <= 15).length - 1; t.card_id = ch[t.refPos];
  return (m[hid] = t);
}
module.exports = { NEW, IDS: Object.keys(NEW).map(Number), tpl };
