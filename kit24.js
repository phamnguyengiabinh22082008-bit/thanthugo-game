// Thần Thú GO – đồ nghề chung cho các chế độ đời 2024: ngày/tuần/mùa, trả thưởng, đánh trận, bảng xếp hạng, đếm nhiệm vụ.
const C = require('./cfg');
const DH = require('./dun_helper');
const TB = require('./battle_tables.json');
const now = () => Math.floor(Date.now() / 1000);
const TZ = 7 * 3600; // giờ Việt Nam
const dayNo = t => Math.floor(((t || now()) + TZ) / 86400);
const dayStart = d => d * 86400 - TZ;
const weekNo = t => Math.floor((dayNo(t) + 3) / 7);          // tuần bắt đầu từ thứ Hai
const weekStart = w => dayStart(w * 7 - 3);
const T = n => C.get(n + '_json') || {};
const rows = o => Object.keys(o || {}).filter(k => k !== '_adapter_').map(k => o[k]);
const items = l => DH.normalizeRewards(l || []);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pick = a => a[Math.floor(Math.random() * a.length)];
const wpick = (list, w) => { let s = 0; list.forEach(x => { s += w(x) || 0; }); if (s <= 0) return pick(list); let r = Math.random() * s; for (const x of list) if ((r -= w(x) || 0) < 0) return x; return list[list.length - 1]; };
const base = l => (l || []).map(h => h).filter(Boolean);

function make(ctx) { // ctx: { role, B, BAG, myTeam, lineup, heroOf, PVP, PVE, hub, SP }
  const { role, B, BAG } = ctx;
  const myId = () => role.role_id || 1;
  const give = (l, send) => { const it = items(l); if (it.length) BAG.giveItems(it, send); return it; };
  const pay = (l, send) => { const it = items(l); return !it.length || BAG.takeItems(it.map(x => [x.id, x.num]), send).ok; };
  const myHeroes = () => base(ctx.lineup().map(l => ctx.heroOf(l.uid)));
  // quái theo bảng gốc (mproductid), sức mạnh tính theo đội người chơi như các phó bản khác của server này
  const mobs = (mid, scale, opt) => DH.buildFormationFromBag(mid, myHeroes(), Object.assign({ scaleFactor: scale }, opt || {}));
  const boss = (card, scale, opt) => DH.buildCustomFormation([{ card_id: card, pos: 2, boss: true, lev: (opt || {}).lev || 100 }], myHeroes(), Object.assign({ scaleFactor: scale }, opt || {}));
  // Đánh một trận rồi đóng gói cho client. hp: { pos: % máu còn } để nối tiếp máu giữa các trận
  function fight(enemy, bg, meta, my) {
    const sim = B.simulate(my || ctx.myTeam(), enemy), sc = B.buildScript(sim, bg || 'bg_102', meta), br = sc.battle_result_1;
    const foes = (sim.units || []).filter(u => u.camp === 2), mine = (sim.units || []).filter(u => u.camp === 1);
    return { sim, br, script: sc, id: br.battle_id, win: !!sim.win, rounds: sim.rounds, dmg: Math.round(foes.reduce((s, u) => s + Math.max(0, u.hpMax - Math.max(0, u.hp)), 0)), foes, mine };
  }
  // đội hình riêng của chế độ (lineup_type), chưa xếp thì dùng đội chính. extra(uid) trả pet mượn của người khác
  function squads(lt, extra) { return ctx.getCampGroups(lt, extra).map(g => { const l = (g.hero_list || []).map(x => Object.assign({}, x)); l.strat = (g.strategy || {}).type; return { group: g.group || 1, list: l, units: ctx.buildTeamFromHeroList(l, extra).map((u, i) => Object.assign(u, { uid: (l.filter(x => ctx.heroOf(x.uid) || (extra && extra(x.uid)))[i] || {}).uid })) }; }).filter(g => g.units.length); }
  const reward = (id, rec) => ctx.PVE && ctx.PVE.registerBattleReward && ctx.PVE.registerBattleReward(id, rec); // trả ở gói 15010 khi client đóng bảng kết quả
  const icon = p => ({ face_id: (p && p.face_id) || 1, frame_id: (p && p.frame_id) || 0 });
  const meIcon = () => role.role_icon || { face_id: 1, frame_id: 0 };
  const meProf = () => (ctx.hub && ctx.hub.getProfile(myId())) || { role_id: myId(), name: role.name || 'HLV', lev: role.lev || 1, power: ctx.PVP ? ctx.PVP.teamPower() : 0, face_id: meIcon().face_id, frame_id: meIcon().frame_id, guild_id: 0, guild_name: '' };
  // Đối thủ: người chơi thật trong máy chủ, thiếu thì thêm máy của Đấu Trường
  function rivals(n, skip) {
    const no = new Set([myId()].concat(skip || [])), out = [];
    if (ctx.hub) ctx.hub.allProfiles().forEach(p => { if (!no.has(p.role_id) && p.teamSnapshot && (p.teamSnapshot.battleUnits || []).length) out.push(Object.assign({ real: 1 }, p)); });
    return out.sort((a, b) => (b.power || 0) - (a.power || 0)).slice(0, n || 50);
  }
  const rankBase = (p, rank, value) => ({ role_id: p.role_id, lev: p.lev || 1, rank, name: p.name || '', face_id: p.face_id || 1, frame_id: p.frame_id || 0, value: Math.round(value || 0) });
  const mail = (title, text, list) => { if (ctx.SP && ctx.SP.addMail) ctx.SP.addMail(title, text, items(list)); };
  return { role, B, BAG, myId, give, pay, myHeroes, mobs, boss, fight, squads, reward, icon, meIcon, meProf, rivals, rankBase, mail };
}
// Kho dữ liệu chung cả máy chủ (bang, đội liên hợp, chiến trường…). Không có hub (chơi một mình) thì giữ trong save của người chơi
function shared(hub, own, name, init) {
  const box = hub ? hub.modeState() : own;
  if (!box[name]) box[name] = init();
  return box[name];
}
module.exports = { make, shared, C, DH, TB, now, dayNo, dayStart, weekNo, weekStart, T, rows, items, clamp, pick, wpick };
