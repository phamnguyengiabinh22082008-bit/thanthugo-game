// Thần Thú GO – B0/B2a: Bảng chi phí cấp pet 1->500 (hero_upgrade_json) + mốc đột phá + trần 500. Chỉnh tại level.json.
const C = require('./cfg');
const CFG = { levCapMax: 500, useConfigCost: false, growthMode: 'config' };
try { Object.assign(CFG, require('./level.json')); } catch (e) { console.log('level.json lỗi:', e.message); }

function install(G, EVO) {
  if (CFG.levCapMax > 0 && EVO && EVO.CFG) {
    // Mở trần 500 cho pet đủ sao (evo_tables max_lev theo từng thẻ: sao 5=100 ... sao 15=500)
    if (!EVO.CFG.levCapMax || EVO.CFG.levCapMax < CFG.levCapMax) EVO.CFG.levCapMax = CFG.levCapMax;
  }
}
function costOf(lev, potential) {
  const row = C.get('hero_upgrade_json')[lev];
  if (!row) return [[1, 1000 * lev]];
  const entry = row[potential || 11] || Object.values(row)[0];
  return (entry && Array.isArray(entry[2])) ? entry[2] : [[1, 1000 * lev]];
}
function canLevel(h, BAG) {
  const cap = require('./growth').capOf(h);
  if (h.lev >= cap) return { ok: false, code: 1, cap };
  const cost = CFG.useConfigCost ? costOf(h.lev) : [[1, 1000 * h.lev]];
  if (!BAG.hasItems(cost)) return { ok: false, code: 2, cost };
  return { ok: true, code: 0, cost, cap };
}
module.exports = { CFG, install, costOf, canLevel };
