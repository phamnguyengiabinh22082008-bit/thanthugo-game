// Thần Thú GO – C5: Thử thách đội đổi mỗi tuần (dùng lại battle.js và heroes.json).
const CFG = { weekOffset: 0, reward: [[2, 1000], [10006, 5], [13001, 2]] };
try { Object.assign(CFG, require('./weekly.json')); } catch (e) { console.log('weekly.json lỗi:', e.message); }
const isoWeek = () => {
  const d = new Date(), s = new Date(d.getFullYear(), 0, 1);
  return Math.ceil((((d - s) / 86400000) + s.getDay() + 1) / 7) + (CFG.weekOffset || 0);
};
function teamForWeek(B, baseHeroes, week) {
  const w = week || isoWeek();
  const team = B.makeEnemyTeam(baseHeroes, 5 + (w % 15));
  return { week: w, team };
}
module.exports = { CFG, isoWeek, teamForWeek };
