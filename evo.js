// Thần Thú GO – B2: Tiến hóa E1→E3 (đối chiếu config gốc). Bảng số: evo_tables.json (rút từ hero_evolution_json). Chỉnh: evo.json
// Quy ước thẻ: card_id = hero×10000 + E×100 + sao. E1 = sao 5 (hoặc thấp hơn), E2 = sao 6–9, E3 = sao 10–15 (theo bảng gốc). Tiến hóa = gói 5005/5006 (star.js) đổi thẻ sang nấc kế.
// Mỗi thẻ có: kỹ năng riêng (101/102/103…), hình riêng (mã bones), chỉ số riêng (growth), cấp tối đa riêng (max_lev) – tất cả lấy theo thẻ.
// evo.json:
//   statMode   "config" = hệ số chỉ số theo bậc lấy đúng growth của từng thẻ (gốc) | "legacy" = công thức tuyến tính cũ của A2
//   levCap     "card" = cấp tối đa của pet theo thẻ (max_lev gốc: 100 ở sao 5 … 500 ở sao 15) | "fixed" = chỉ dùng levCapMax
//   levCapMax  trần tuyệt đối cấp pet (0 = lấy TTG_MAXLEV, mặc định 200). Muốn đúng gốc: 500
//   roleLev    cấp nhân vật hiển thị (client chặn nâng sao nếu cấp nhân vật < need_role_lev; sao 14–15 cần 112). 0 = giữ 100
//   fixBrokenChains  20 pet có next_card_id=-1 giữa chuỗi (hero 101–116, 123–126): tự nối theo thứ tự thẻ
//   free       true = tiến hóa KHÔNG tốn nguyên liệu (để thử nhanh E1→E3)
//   fallbackSame / fallbackMega   nguyên liệu mặc định cho nấc config không ghi (CHƯA XÁC MINH): sao<5 = N bản cùng pet cùng sao; sao≥5 = [số pet cùng hệ sao 5, số pet cùng hệ sao 6]
//   cost       ghi đè nguyên liệu 1 thẻ: {"1120105": [[hero_id|0, sao, hệ, số lượng], ...]}
const TB = require('./evo_tables.json').cards, ST = require('./star_tables.json');
const CFG = { statMode: 'config', levCap: 'card', levCapMax: 0, roleLev: 0, fixBrokenChains: true, free: false, fallbackSame: 1, fallbackMega: [3, 1], cost: {} };
try { Object.assign(CFG, require('./evo.json')); } catch (e) { console.log('evo.json lỗi, dùng mặc định:', e.message); }
if (process.env.TTG_EVO_FREE) CFG.free = process.env.TTG_EVO_FREE === '1';

const heroOfCard = c => Math.floor(c / 10000);
const eOf = c => (TB[c] || [0])[0], starOf = c => (TB[c] || [0, 0])[1], maxLevOf = c => (TB[c] || [0, 0, 0])[2], imgOf = c => (TB[c] || [])[9];
const CHAINS = {};   // hero_id -> [card tăng dần]
Object.keys(TB).forEach(c => { (CHAINS[heroOfCard(+c)] = CHAINS[heroOfCard(+c)] || []).push(+c); });
Object.values(CHAINS).forEach(a => a.sort((x, y) => x - y));

// nguyên liệu mặc định cho nấc mà config không ghi (CHƯA XÁC MINH)
function fallbackCost(hid, c) {
  const s = starOf(c), race = (ST.heroes[hid] || {}).race || 0;
  if (s < 5) return [[hid, s, 0, Math.max(1, CFG.fallbackSame | 0)]];
  const m = CFG.fallbackMega || [3, 1], it = [[0, 5, race, m[0]]];
  if (s >= 6) it.push([0, 6, race, m[1]]);
  return it;
}
// Vá bảng nâng sao của star.js (cùng object trong bộ nhớ): nối chuỗi bị đứt, điền nguyên liệu thiếu, ghi đè theo evo.json
const patched = [];
function patchChains() {
  Object.keys(CHAINS).forEach(h => {
    const ch = CHAINS[h];
    ch.forEach((c, i) => {
      const row = ST.cards[c]; if (!row) return;
      const nxt = ch[i + 1];
      if (nxt && !row[4] && CFG.fixBrokenChains) { row[4] = nxt; if (!(row[5] && row[5].length)) row[5] = fallbackCost(+h, c); patched.push(c); }
      if (CFG.cost && CFG.cost[c]) row[5] = CFG.cost[c];
      if (CFG.free) row[5] = [];
    });
  });
}

// Hệ số chỉ số theo bậc (thẻ): growth(thẻ hiện tại)/growth(thẻ gốc ghi trong heroes.json), từng chỉ số
function quaRatio(G, h, i) {
  const cur = TB[h.card_id], refCard = G.chainOf(h)[h.refPos], ref = TB[refCard];
  if (cur && ref && ref[4 + i] && cur[4 + i]) return cur[4 + i] / ref[4 + i];
  return G.fQuaH(h);
}
const capOfCard = (G, c) => { const mx = CFG.levCapMax > 0 ? CFG.levCapMax : G.MAX_LEV; return CFG.levCap === 'card' && maxLevOf(c) ? Math.min(maxLevOf(c), mx) : mx; };

function install(G, role, opts) {
  patchChains();
  if (CFG.statMode === 'config')
    G.registerSource('evo', h => { const o = {}, f = G.fLevH(h); G.SCALE.forEach((k, i) => { if (h.ref[k] !== undefined) o[k] = h.ref[k] * f * (quaRatio(G, h, i) - 1); }); return o; });
  G.setCapFn(h => capOfCard(G, h.card_id));
  if (!(opts && opts.keepRoleLev) && CFG.roleLev > role.lev) { role.lev = CFG.roleLev; const a4 = (role.attr_list || []).find(a => a.key === 4); if (a4 && a4.value < CFG.roleLev) a4.value = CFG.roleLev; }
}

function make(ctx) {   // ctx: {heroOf, G}
  const { heroOf, G } = ctx;
  const handlers = {
    // Xem trước lực chiến khi tiến hóa (client panel Tiến hóa/Tăng cấp gửi 5200): result 0 ok, 3 không có pet
    5200: (r, send) => {
      const h = heroOf(r.hero_uid); if (!h) return send(5200, { result: 3, hero_uid: r.hero_uid, card_id: r.target_card_id, target_level: r.target_level, power_before: 0, power_after: 0 });
      const tc = TB[r.target_card_id] ? r.target_card_id : h.card_id;
      const lv = Math.max(h.lev, Math.min(r.target_level || h.lev, capOfCard(G, tc)));
      const before = (h.attr.find(a => a.key === 34) || {}).value || 0, after = G.calcHero(Object.assign({}, h, { card_id: tc, lev: lv })).power;
      send(5200, { result: 0, hero_uid: h.uid, card_id: tc, target_level: lv, power_before: before, power_after: after });
    },
  };
  return { handlers };
}
module.exports = { CFG, TB, CHAINS, patched, install, make, eOf, starOf, maxLevOf, imgOf, capOfCard, fallbackCost };
