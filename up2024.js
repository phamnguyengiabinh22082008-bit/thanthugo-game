// Thần Thú GO – chuyển dữ liệu của server sang đúng dạng gói tin client đời 2024.
// Đời 2022: đồ đang trang bị trên pet chỉ gửi mã số (uid). Đời 2024: phải gửi kèm cả thông tin món đồ (item_info).
// Các module (berry, orb, soul_heart, adv_god...) vẫn lưu và chạy như cũ, chỉ đổi dạng ngay trước khi mã hóa gói trong server.js.
let look = null, extra = null; // look(loại, uid) -> item_info; extra(pet) -> phần 2024 của pet (era24.js). Đều thuộc phiên đang gửi
const use = api => { look = api && api.itemByUid || null; extra = api && api.heroExtra || null; };
const find = (kind, uid, id, lk) => (uid && (lk || look) && (lk || look)(kind, uid)) || { uid: uid || 0, id: id || 0, num: uid ? 1 : 0 };

function hero(h, lk) {
  if (!h || h.v24) return h;
  const o = Object.assign({}, h, { v24: 1 });
  if (!lk && extra) Object.assign(o, extra(h));
  // Chưa đeo gì thì phải gửi danh sách rỗng: màn Sinh Thái chỉ cho quyên tặng pet có các danh sách này rỗng
  o.berry_eqm = Array.isArray(h.berry_eqm) ? h.berry_eqm : h.berry_eqm ? [find('berry', h.berry_eqm, 0, lk)] : [];
  o.hero_orb_list = (h.hero_orb_list || []).filter(s => s.item_list || (s.uid_list || []).some(Boolean)).map(s => s.item_list ? s : { pos: s.pos, item_list: (s.uid_list || []).map(u => find('orb', u, 0, lk)) });
  o.hero_god_item = (h.hero_god_item || []).some(Boolean) ? h.hero_god_item : [];
  o.heart_soul_list = (h.heart_soul_list || []).map(x => x.item ? x : { item: find('soul', x.uid, x.item_id, lk) });
  o.hero_adv_god_list = (h.hero_adv_god_list || []).map(x => x.item ? x : { item: find('adv', x.uid, x.item_id, lk) });
  return o;
}
const MAP = { hero_info: h => hero(h) };
const up = (type, v) => (MAP[type] ? MAP[type](v) : v);
module.exports = { use, up, hero };
