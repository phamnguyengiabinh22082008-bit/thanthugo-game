// Thần Thú GO – B0/B2a: Bảng chi phí cấp pet 1->500 (hero_upgrade_json) + mốc đột phá (20/40/60/80/100...) + tăng cấp nhanh 1 chạm. Chỉnh tại level.json.
const C = require('./cfg');
const CFG = {
  levCapMax: 500,
  useConfigCost: true,
  growthMode: 'config',
  quickMilestones: [20, 40, 60, 80, 100, 140, 180, 220, 260, 300, 340, 380, 420, 460],
};
try { Object.assign(CFG, require('./level.json')); } catch (e) { console.log('level.json lỗi:', e.message); }

function install(G, EVO) {
  if (CFG.levCapMax > 0 && EVO && EVO.CFG) {
    // Mở trần 500 cho pet đủ sao (evo_tables max_lev theo từng thẻ: sao 5=100 ... sao 15=500)
    if (!EVO.CFG.levCapMax || EVO.CFG.levCapMax < CFG.levCapMax) EVO.CFG.levCapMax = CFG.levCapMax;
  }
}

function potentialOf(h) {
  try {
    const hb = C.get('hero_basic_json')[h.hero_id];
    if (hb && hb.potential) return hb.potential;
  } catch {}
  return 11;
}

function costOf(lev, potential) {
  const row = C.get('hero_upgrade_json')[lev];
  if (!row) return [[1, 1000 * lev]];
  const entry = row[potential || 11] || Object.values(row)[0];
  return (entry && Array.isArray(entry[2])) ? entry[2] : [[1, 1000 * lev]];
}

let _breakCache = null;
function breakLevs() {
  if (_breakCache) return _breakCache;
  const hug = C.get('hero_upgrade_json'), out = [];
  for (let lv = 1; lv <= 500; lv++) {
    const row = hug[lv]; if (!row) continue;
    const ent = row[11] || Object.values(row)[0];
    if (ent && Array.isArray(ent[2]) && ent[2].some(x => x[0] !== 1 && x[0] !== 27)) out.push(lv);
  }
  return _breakCache = out;
}

function isBreakLev(lev, potential) {
  const cost = costOf(lev, potential);
  return cost.some(x => x[0] !== 1 && x[0] !== 27);
}

// Mục tiêu của nút Tăng nhanh: mốc đột phá chẵn tiếp theo (20, 40, 60, 80, 100, 140...) giới hạn bởi trần sao hiện tại
function nextMilestone(lev, cap) {
  if (lev >= cap) return cap;
  const ms = (CFG.quickMilestones && CFG.quickMilestones.length ? CFG.quickMilestones : breakLevs()).filter(m => m > lev);
  const target = ms.length ? Math.min(ms[0], cap) : cap;
  return target;
}

function canLevel(h, BAG) {
  const cap = require('./growth').capOf(h);
  if (h.lev >= cap) return { ok: false, code: 1, cap };
  const cost = CFG.useConfigCost ? costOf(h.lev, potentialOf(h)) : [[1, 1000 * h.lev]];
  if (!BAG.hasItems(cost)) return { ok: false, code: 2, cost, cap };
  return { ok: true, code: 0, cost, cap };
}

// Lên 1 cấp (hoặc đột phá 1 bậc nếu đang ở mốc 10/20/40/60/80/100...), trừ đúng nguyên liệu qua BAG
function levelUpOne(h, BAG, G) {
  const cap = G.capOf(h);
  if (h.lev >= cap) return { ok: false, code: 1, cap };
  const pot = potentialOf(h);
  const cost = CFG.useConfigCost ? costOf(h.lev, pot) : [[1, 1000 * h.lev]];
  const tk = BAG.takeItems(cost);
  if (!tk.ok) return { ok: false, code: 2, cap, miss: tk.miss };
  h.lev++; h.real_lev = h.lev;
  G.recalc(h);
  return { ok: true, code: 0, cap, cost, attrs: tk.attrs, items: tk.items, dels: tk.dels };
}

// Tăng nhanh 1 chạm tới mốc đột phá tiếp theo (20/40/60/80/100/140...) hoặc dừng ngay khi hết tài nguyên / chạm trần sao
function quickLevelUp(h, BAG, G) {
  const cap = G.capOf(h);
  const fromLev = h.lev;
  if (fromLev >= cap) return { ok: false, code: 1, fromLev, toLev: fromLev, gained: 0, cap };
  const pot = potentialOf(h);
  const target = nextMilestone(fromLev, cap);
  let gained = 0, stopCode = 0, miss = 0;
  const totalTake = {};
  while (h.lev < target) {
    const cost = CFG.useConfigCost ? costOf(h.lev, pot) : [[1, 1000 * h.lev]];
    // Kiểm tra đủ tài nguyên cho bước tiếp theo
    if (!BAG.hasItems(cost)) { stopCode = 2; miss = (cost.find(([id, n]) => BAG.count(id) < n) || [0])[0]; break; }
    const tk = BAG.takeItems(cost);
    if (!tk.ok) { stopCode = 2; miss = tk.miss || 0; break; }
    cost.forEach(([id, n]) => { totalTake[id] = (totalTake[id] || 0) + n; });
    h.lev++; h.real_lev = h.lev;
    gained++;
  }
  if (gained > 0) G.recalc(h);
  const attrs = [], items = [], dels = [];
  Object.keys(totalTake).forEach(k => {
    const id = +k, a = BAG.attrOf(id);
    if (a) attrs.push({ key: a.key, value: a.value });
    else {
      const cnt = BAG.count(id);
      if (cnt > 0) items.push({ uid: id, id, num: cnt });
      else dels.push(id);
    }
  });
  return {
    ok: gained > 0,
    code: gained > 0 ? 0 : (stopCode || 1),
    stopCode,
    miss,
    fromLev,
    toLev: h.lev,
    gained,
    target,
    cap,
    atBreak: isBreakLev(h.lev, pot),
    attrs,
    items,
    dels,
  };
}

module.exports = { CFG, install, costOf, potentialOf, breakLevs, isBreakLev, nextMilestone, canLevel, levelUpOne, quickLevelUp };
