// Thần Thú GO – bộ tính trận offline. Kịch bản trận do server tạo, client chỉ phát lại.
// D1b+D1c (2026-12-20): trạng thái/khống chế/DoT/khiên/phản thương (battle_fx.js), hàng+phạm vi skill (battle_target.js), nộ, đòn thêm, đọc mô tả skill (skillfx.js).
// D1a (2026-12-19): xếp lượt theo TỐC ĐỘ THẬT (attr 24), vật lý/đặc biệt dùng đúng P.DEF/S.DEF, bạo/kháng bạo/Crit INT, đỡ (Block) + Block INT,
//   phá giáp (Guard Break, attr 9), hút máu (29), DMG Boost (10) / DMG RDCT (14) / tăng-giảm theo loại đòn (38-41) / BOSS (20,21) / nộ (33), né (buff), trần 15 hiệp.
// Hệ số: battle.json. Công thức server gốc không có trong client -> mọi hệ số là CHƯA XÁC MINH (xem battle.json).
// Luật: hết lượt (maxRound) bên nào còn tướng thì thắng; đánh bot mà hết lượt không diệt hết bot => THUA.
// Hiệu ứng từ module khác (ngọc, quả, tiềm lực...): module đăng ký registerFx(tên, m => [hiệu ứng]); D1a chỉ dùng loại {type:'stat'} (cộng cố định trong trận),
//   các loại còn lại (hp_below, on_death...) để D2 dùng qua u.fx.
const TB = require('./battle_tables.json'), SX = require('./skillfx'), FXM = require('./battle_fx'), TGM = require('./battle_target'), CFG_TBL = require('./cfg');
const CFG = Object.assign({ maxRound: 15, angerMax: 100, defK: 0.6, variance: 0.08, baseCrit: 1000, critMulBase: 1.5, critMulMax: 5, critChanceMax: 10000,
  blockChanceMax: 7500, blockBaseReduce: 0.5, blockMaxReduce: 0.9, guardBreakMode: 'cancelBlockChance', boostMode: 'additive', reduceFloor: 0.1,
  lifestealMaxPct: 10000, speedDefault: 100, speedJitter: 0, originDmgMul: 0.72, originTrueMul: 0.65, flags: { crit: 2, block: 4, dodge: 64, back: 1 },
  enemy: { baseStage1: 0.55, perStage: 0.04, maxFactor: 4, secondaryRatio: 0.5, secondaryKeys: [4, 5, 6, 7, 8, 9, 10, 14, 29, 38, 39, 40, 41] } }, (() => { try { return require('./battle.json'); } catch (e) { console.log('battle.json lỗi, dùng mặc định:', e.message); return {}; } })());
CFG.fx = Object.assign({ healRecvMin: -10000, ctlChanceMax: 1, shieldAbsorbDot: false, bossImmuneDot: true, bossImmuneCtl: false, statFloor: 0.3, angerPointScale: 0.1, initAnger: 50, perAction: 50, onHitAnger: 15, onKill: 0, ultCooldown: 0 }, CFG.fx);
CFG.flags = Object.assign({ crit: 2, block: 4, dodge: 64, back: 1 }, CFG.flags); CFG.enemy = Object.assign({ baseStage1: 0.55, perStage: 0.04, maxFactor: 4, secondaryRatio: 0.5, secondaryKeys: [4, 5, 6, 7, 8, 9, 10, 14, 29, 38, 39, 40, 41] }, CFG.enemy);
const MAX_ROUND = CFG.maxRound, ANGER_MAX = CFG.angerMax;
let RNG = Math.random; const setRng = f => { RNG = f || Math.random; };
const rnd = (a, b) => a + Math.floor(RNG() * (b - a + 1));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const FXE = FXM.make({ CFG, R: () => RNG(), clamp }), TG = TGM.make(CFG, () => RNG());
const D2 = require('./battle_d2').make(FXE, CFG);
const O4 = require('./origin_skills').make({ FXE, TG, R: () => RNG(), clamp, CFG });   // tiểu kỹ + nội tại 4 Origin 303-306 theo cấp chiêu

const A24 = require('./era24_battle').make({ FXE, TG, O4, R: () => RNG(), clamp, CFG });   // Chiến Giáp và Chiến Thuật đời 2024
const A25 = require('./god_battle').make({ FXE, TG, O4, R: () => RNG(), clamp, CFG, C: CFG_TBL });   // Thần Khí Cổ Đại
{ const f = O4.onLethal; O4.onLethal = (t, U, eff) => f(t, U, eff) || A25.onLethal(t, eff); }

// ----- kho hiệu ứng theo module (A4 sẽ gom): registerFx('berry', (m, camp) => camp === 1 ? [{type:'stat',stat:1,value:500}, ...] : []) -----
const FX = {};
const registerFx = (name, fn) => { FX[name] = fn; };
const fxOf = (m, camp) => { const o = []; Object.keys(FX).forEach(n => { try { (FX[n](m, camp) || []).forEach(x => o.push(Object.assign({ src: n }, x))); } catch (e) { console.log('registerFx', n, 'lỗi:', e.message); } }); return o; };

function skillInfo(id) {
  let s = TB.skills[id];
  if (!s) {
    const si = CFG_TBL.get('skill_initiative_json')[id];
    if (Array.isArray(si)) s = [si[0] || '', si[3] || 1, si[6] || 10000, si[13] || ''];
  }
  if (!s) return { id, mult: 1, spec: false, n: 1, heal: false, dmg: true, name: '', sx: SX.get(id) };
  const d = s[3] || '';
  let n = 1;
  if (/全体/.test(d)) n = 6;
  else { const m = d.match(/随机(\d)个|(\d)个/); if (m) n = +(m[1] || m[2]); }
  const spec = s[1] === 2 ? true : s[1] === 1 ? false : (/特攻/.test(d) && !/物攻/.test(d));   // atk_type: 1 vật lý, 2 đặc biệt (config skill_initiative_json)
  const sx = SX.get(id); n = sx.target.k === 'all' ? 6 : sx.target.n || (sx.target.k === 'line' ? 2 : 1);
  return { id, name: s[0], mult: (s[2] || 0) / 10000, spec, n, dmg: (s[2] || 0) > 0 && /造成|攻击/.test(d), heal: /治疗|恢复.{0,6}生命|回复/.test(d) && !/造成/.test(d), sx };
}
function skillsOfCard(card) {
  const hid = Math.floor(card / 10000);
  if (hid >= 301 && hid <= 306) return { normal: 101000 + hid, big: 201000 + hid };
  const c = TB.cards[card]; const sk = c ? c[1] : [101101, 201101];
  return { normal: sk[0] || 101101, big: sk[1] || sk[0] || 101101 };
}

// ----- tạo đội địch ngẫu nhiên theo số ải -----
const attrOf = (h, key) => (h.attr.find ? (h.attr.find(a => a.key === key) || {}).value : h.attr[key]) || 0;
function avg(heroes, key) {
  const v = heroes.map(h => attrOf(h, key)).filter(x => x > 0);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
}
function makeEnemyTeam(playerHeroes, stage) {
  const base = playerHeroes.length ? playerHeroes : [{ attr: [{ key: 1, value: 200000 }, { key: 2, value: 30000 }, { key: 3, value: 12000 }, { key: 35, value: 30000 }, { key: 36, value: 12000 }] }];
  const E = CFG.enemy, f = Math.min(E.maxFactor, E.baseStage1 + E.perStage * (stage - 1));
  const hpMul = E.hpScale || 1, atkMul = E.atkScale || 1, defMul = E.defScale || 1;
  const cards = TB.okcards.slice();   // mỗi bot 1 con, không lặp
  const team = [];
  for (let pos = 1; pos <= 6; pos++) {
    const card = +cards.splice(rnd(0, cards.length - 1), 1)[0], jit = 0.9 + RNG() * 0.2;
    const at = { 1: Math.round((avg(base, 1) || 1) * f * hpMul * jit), 2: Math.round((avg(base, 2) || 1) * f * atkMul * jit), 3: Math.round((avg(base, 3) || 1) * f * defMul),
      35: Math.round((avg(base, 35) || 1) * f * atkMul * jit), 36: Math.round((avg(base, 36) || 1) * f * defMul) };
    (E.secondaryKeys || []).forEach(k => { const v = Math.round(avg(base, k) * (E.secondaryRatio || 0)); if (v) at[k] = v; });   // bạo, đỡ, tăng sát thương... của địch = tỉ lệ % của đội mình
    at[24] = Math.round((avg(base, 24) || CFG.speedDefault) * (0.9 + RNG() * 0.2));
    team.push({ card, pos, hero_id: TB.cards[card][0], lev: Math.min(500, Math.max(1, stage * 3)), attr: at });
  }
  return team;
}

// ----- đơn vị trong trận -----
let LAST_STATS = null;
function mkUnit(t, camp, idx) {
  const a = t.attr, g = k => a[k] || 0;
  const hid = Math.floor((t.card || 0) / 10000);
  let career = 1;
  try { career = (CFG_TBL.get('hero_basic_json')[hid] || {}).career || 1; } catch {}
  const u = { index: idx, camp, pos: t.pos, card: t.card, hid, career, stoneStage: t.stoneStage !== undefined ? t.stoneStage : ((t.card % 100) >= 15 ? 6 : 0),
    hp: g(1), hpMax: g(1), atk: g(2), def: g(3), spatk: g(35) || g(2), spdef: g(36) || g(3), anger: clamp(CFG.fx.initAnger || 0, 0, ANGER_MAX),
    sk: t.sk || skillsOfCard(t.card), lv: Math.max(1, +(t.lev || t.lv || 1)), spd: g(24) || CFG.speedDefault,
    crit: g(4), critRes: g(5), critInt: g(6), block: g(7), blockInt: g(8), gb: g(9), boost: g(10), red: g(14), bossBoost: g(20), bossRed: g(21), ctlBoost: g(22), ctlRes: g(23),
    life: g(29), ultBoost: g(33), pBoost: g(38), pRed: g(39), sBoost: g(40), sRed: g(41), heal: g(72), dodge: 0, boss: !!t.boss, fx: [], st: [], pcCd: 0, ultCd: 0, angerOnKill: 0, critExtra: 0, critExtraRound: 0,
    cumLostHp: 0, curRoundHurt: 0, prevRoundHurt: 0, nightmare: 0, lightStacks: 0,
    statDmg: 0, statTank: 0, statHeal: 0, statCtl: 0, _customSk: !!t.sk };
  u.fx = fxOf(t, camp);   // camp 1 = đội mình, 2 = địch
  u.fx.forEach(x => { if (x.type === 'anger_on_kill') u.angerOnKill += x.value || 0;
    if (x.type === 'crit_extra_attack') u.critExtra = Math.max(u.critExtra, x.chance === undefined ? 1 : x.chance);   // đánh thêm khi bạo, tối đa 1 lần/hiệp (D1c)
    if (x.type !== 'stat') return;                                                     // cộng cố định trong trận (quả 70001-70003...)
    if (x.stat === 1) { u.hp += x.value; u.hpMax += x.value; } else if (x.stat === 2) u.atk += x.value; else if (x.stat === 35) u.spatk += x.value;
    else if (x.stat === 3) u.def += x.value; else if (x.stat === 36) u.spdef += x.value; else if (x.stat === 24) u.spd += x.value; });
  u.hpMax = Math.max(1, u.hpMax); u.hp = Math.max(1, u.hp);
  A25.init(u, t);  // Thần Khí Cổ Đại
  A24.init(u, t);  // Chiến Giáp: đổi chiêu theo sao
  O4.init(u, t);   // 303-306: mã chiêu theo cấp (t.ol), thiên phú theo thẻ
  if (t.hpPct !== undefined) u.hp = Math.max(1, Math.min(u.hpMax, Math.round(u.hpMax * t.hpPct)));   // nối tiếp máu từ trận trước (boss bang, công viên, di tích)
  return u;
}

// ----- tính 1 đòn -----
// trả {dmg, flag, crit, block, dodge}. vu/vt = chỉ số hiệu dụng (gốc + trạng thái); không truyền thì tự tính.
const CAREER_MAP = { '攻': 1, '防': 2, '技': 3 };
function strike(u, t, s, ult, vu, vt, ctx) {
  vu = vu || FXE.view(u); vt = vt || FXE.view(t);
  const sxEff = (s.sx && s.sx.effects) || [];
  if (t.dodge > 0 && !sxEff.some(e => e.k === 'no_dodge')) { t.dodge--; return { dmg: 0, flag: CFG.flags.dodge, dodge: true }; }   // né: skill "获得1次闪避" hoặc module khác cấp
  const phys = !s.spec;
  let ignDefPct = 0;
  sxEff.forEach(e => { if (e.k === 'ignore_def') ignDefPct += e.pct || 0; });
  if (ult && u.nightmare > 0) ignDefPct += u.nightmare * 12;
  const A = phys ? vu.atk : vu.spatk, D = (phys ? vt.def : vt.spdef) * Math.max(0, 1 - Math.min(100, ignDefPct) / 100);
  let dmg = A * s.mult * (A / (A + D * CFG.defK)) * (1 - CFG.variance + RNG() * 2 * CFG.variance);
  if (u.hid >= 301 && u.hid <= 306 && CFG.originDmgMul && CFG.originDmgMul !== 1) dmg *= CFG.originDmgMul;
  let flag = 0;
  const pcrit = clamp(CFG.baseCrit + vu.crit - vt.critRes, 0, CFG.critChanceMax) / 10000, crit = RNG() < pcrit;
  if (crit) { dmg *= clamp(CFG.critMulBase + vu.critInt / 10000, 1, CFG.critMulMax); flag |= CFG.flags.crit; }
  let pb = clamp(vt.block - (CFG.guardBreakMode === 'cancelBlockChance' ? vu.gb : 0), 0, CFG.blockChanceMax) / 10000, blocked = false;
  if (pb > 0 && RNG() < pb) {
    let r = CFG.blockBaseReduce + vt.blockInt / 10000; if (CFG.guardBreakMode === 'reduceBlockPower') r -= vu.gb / 10000;
    dmg *= 1 - clamp(r, 0, CFG.blockMaxReduce); flag |= CFG.flags.block; blocked = true;
  }
  const bo = vu.boost + (phys ? vu.pBoost : vu.sBoost) + (ult ? vu.ultBoost : 0) + (t.boss ? vu.bossBoost : 0);
  const re = vt.red + (phys ? vt.pRed : vt.sRed) + (u.boss ? vt.bossRed : 0);
  if (CFG.boostMode === 'additive') dmg *= Math.max(0.01, 1 + bo / 10000) * Math.max(CFG.reduceFloor, 1 - re / 10000);
  else dmg *= Math.max(0.01, (1 + vu.boost / 10000) * (1 + (phys ? vu.pBoost : vu.sBoost) / 10000)) * Math.max(CFG.reduceFloor, (1 - vt.red / 10000) * (1 - (phys ? vt.pRed : vt.sRed) / 10000));
  if (vt.vuln) dmg *= 1 + vt.vuln / 100;                                                          //易伤: nhận thêm % sát thương
  // Hệ số tăng sát thương đặc trưng theo mô tả chiêu thức
  let extraPct = 0;
  if (ult && u.nightmare > 0) extraPct += u.nightmare * 15;
  const tgtCount = (ctx && ctx.targetCount) || 1;
  sxEff.forEach(e => {
    if (e.k === 'missing_target_bonus') {
      const miss = Math.max(0, (e.base || 3) - tgtCount);
      if (miss > 0) extraPct += miss * (e.pct || 25);
    } else if (e.k === 'type_bonus') {
      if (t.career && CAREER_MAP[e.vs] === t.career) extraPct += e.pct || 0;
    } else if (e.k === 'dmg_bonus') {
      if (e.cond === 'has_dot' && (t.st || []).some(st => st.kind === 'dot' && st.rounds > 0)) extraPct += e.pct;
      else if (e.cond === 'burn_ge') {
        const stacks = (t.st || []).filter(st => st.kind === 'dot' && st.sub === 'burn' && st.rounds > 0).reduce((a, x) => a + x.stacks, 0);
        if (stacks >= (e.n || 2)) extraPct += e.pct;
      } else if (e.cond === 'target_ctl' && (t.st || []).some(st => st.kind === 'ctl' && st.rounds > 0)) extraPct += e.pct;
      else if (e.cond === 'target_shield' && FXE.shieldOf(t) > 0) extraPct += e.pct;
      else if (e.cond === 'target_anger') extraPct += Math.round((t.anger || 0) / ANGER_MAX * e.pct);
      else if (e.cond === 'caster_lost_hp') extraPct += Math.round(Math.max(0, 1 - u.hp / Math.max(1, u.hpMax)) * e.pct);
      else if (e.cond === 'light_stacks' && u.lightStacks > 0) extraPct += u.lightStacks * e.pct;
    }
  });
  if (extraPct > 0) dmg *= 1 + extraPct / 100;
  const rm = D2.raceMul(u.card, t.card); if (rm.restrain) { dmg *= rm.mul; flag |= 256; }        // D1d: khắc chế hệ (Restrain = 256)
  return { dmg: Math.max(1, Math.round(dmg)), flag, crit, block: blocked };
}

// ----- mô phỏng 1 trận -----
// mine: [{card,pos,attr:{1,2,3,35,36,24,4,5,...}}]  enemy: như trên. Trả về {actors, bigRounds, win, rounds, stats}
function simulate(mine, enemy) {
  const U = []; let idx = 1; FXE.reset();
  mine.forEach(t => U.push(mkUnit(t, 1, idx++))); enemy.forEach(t => U.push(mkUnit(t, 2, idx++)));
  const F = CFG.fx, st = { hits: 0, crit: 0, block: 0, dodge: 0, lifesteal: 0, heal: 0, order: [], dmgMine: 0, dmgEnemy: 0, kills: 0, ctl: 0, ctlSkip: 0, dotDmg: 0, shieldAbs: 0, thorns: 0, counter: 0, extra: 0, skills: {} };
  const alive = c => U.filter(u => u.camp === c && u.hp > 0);
  U.forEach(u => { FXE.startStatuses(u); [u.sk.normal, u.sk.big].forEach(sid => SX.get(sid).effects.filter(e => e.atStart).forEach(e => FXE.add(u, { kind: 'stat', sub: 'speed', rounds: 1, max: 1, pos: true, src: u.index, skill: sid, data: { value: e.value } }, null))); });
  D2.onStart(U); O4.onStart(U);
  const strat1 = A24.stratOf(mine), strat2 = A24.stratOf(enemy);
  A25.begin(U, st);
  A24.begin(U, st, { strat1, strat2, pvp: enemy.some(t => t && t.pvp) });
  const actors = U.map(u => ({ ...A24.actor(u),
    index: u.index, camp: u.camp, pos: u.pos, type: 1, id: u.card, lv: u.lv, scale: 100,
    buff_list: (u.st || []).filter(s => s.id > 0).map(s => ({ buff_index: s.bid, buff_id: s.id, remain_round: s.rounds, status: 1 })),
    attr_list: [{ key: 1, value: u.hpMax }, { key: 27, value: u.hp }, { key: 25, value: ANGER_MAX }, { key: 26, value: u.anger }]
  }));
  const bigRounds = [];
  const cnt = (k, n) => { st[k] = (st[k] || 0) + (n === undefined ? 1 : n); };
  const note = (u, sid) => { const k = sid + ':' + u.index; st.skills[sid] = (st.skills[sid] || 0) + 1; };
  const ctlOn = t => (t.st || []).some(s => s.kind === 'ctl' && s.rounds > 0);
  const dotOn = t => (t.st || []).some(s => s.kind === 'dot' && s.rounds > 0);
  const whoList = (who, u, friends, foes, hits) => {
    if (who === 'self') return [u];
    if (who === 'allies') return friends;
    if (who === 'allies_back') return TG.col(friends, 'back');
    if (who === 'linked_ally') {
      const others = friends.filter(f => f !== u);
      const below = others.find(f => TG.isFront(f.pos) === TG.isFront(u.pos) && TG.lineOf(f.pos) === TG.lineOf(u.pos) + 1);
      return below ? [below] : (others.length ? [others[0]] : []);
    }
    if (who === 'lowest1_ally') {
      const s = friends.slice().sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax);
      return s.length ? [s[0]] : [];
    }
    if (who === 'foes_front') { const fc = TG.col(foes, 'front'); return fc.length ? fc : foes; }
    if (who === 'enemies') return foes;
    return hits.map(h => h.t).filter(t => t.hp > 0);
  };
  let r = 0;

  // thực hiện 1 skill của u -> trả {events:[...], killed}
  function perform(u, sid, ult, forced, depth) {
    const s = O4.info(u, sid, skillInfo) || A24.info(u, sid, skillInfo) || skillInfo(sid), sx = s.sx, vu = FXE.view(u), eff = [], out = [], counters = [], counterQ = [];
    const foes = alive(u.camp === 1 ? 2 : 1), friends = alive(u.camp), hits = []; let dealt = 0, killed = 0;
    note(u, sid);
    A24.before(u, sid, ult, depth, eff);
    if (s.dmg) {
      let targets = forced && forced.length ? forced : A24.targets(u, sx, foes, forced) || TG.pick(sx.target, foes, { noTaunt: !!(forced && forced.length), caster: u });
      const strikeCtx = { targetCount: targets.length, foes };
      for (const t of targets) {
        if (t.hp <= 0) continue;
        const vt = FXE.view(t), tn = A24.tune(u, t, vu), gn = A25.tune(u, t, tn.vu, targets.length, ult ? 'ult' : sid === u.sk.normal ? 'normal' : 'small'), h = tn.miss || A24.guard(u, t, depth, eff) ? { dmg: 0, flag: CFG.flags.dodge, dodge: true } : strike(u, t, s, ult, gn.vu, vt, strikeCtx); st.hits++;
        if (tn.mul * gn.mul !== 1 && !h.dodge) h.dmg = Math.max(1, Math.round(h.dmg * tn.mul * gn.mul));
        const iron = A24.ironOf(t);
        hits.push({ t, res: h });
        const warded = !h.dodge && O4.ward(t, eff, u);
        if (warded) { h.dodge = true; h.flag = CFG.flags.block; }   // khiên đỡ Calyrex / Hắc Ám Cấm Cố Lugia: chặn trọn đòn lẫn hiệu ứng kèm
        if (h.dodge) { if (!warded) st.dodge++; eff.push({ index: t.index, show_stage: 2, buff_change: [], attr_change: [{ index: t.index, attr_type: 27, change_flag: h.flag, value_change: 0, value: t.hp }] }); continue; }
        const dmMul = O4.directDmgMul(t, eff);
        if (dmMul !== 1) h.dmg = Math.max(1, Math.round(h.dmg * dmMul));
        if (h.crit) st.crit++; if (h.block) st.block++;
        const sh0 = FXE.shieldOf(t), real = FXE.hurt(t, h.dmg, eff, h.flag, { allUnits: U, pen: gn.pen, onLethal: (tgt, ef) => O4.onLethal(tgt, U, ef) }), shAbs = Math.max(0, sh0 - FXE.shieldOf(t)); st.shieldAbs += shAbs;
        hits[hits.length - 1].real = real + shAbs;
        dealt += real; u.statDmg += real + shAbs; t.statTank += real + shAbs;
        if (u.camp === 1) st.dmgMine += real; else st.dmgEnemy += real;
        if (t.hp > 0 && real > 0 && F.onHitAnger > 0) FXE.setAnger(t, F.onHitAnger, eff, ANGER_MAX);
        if (t.hp <= 0) { killed++; A24.ironDeath(u, iron); D2.onDeath(t, eff, alive(t.camp)); } else D2.onAfterHurt(u, t, eff, friends);
        O4.attacked(u, t, eff); A24.struck(t); A25.struck(u, t, real, eff);
        const hb = st.thorns; FXE.onHit(u, t, h, eff, { counter: (d, a, c) => counterQ.push(() => {          // chạy sau khi đòn chính tính xong để máu trong kịch bản đúng thứ tự; phản kích: d đánh trả a bằng đòn thường
          if (d.hp <= 0 || a.hp <= 0) return;
          const ss = skillInfo(d.sk.normal), tmp = [], hh = strike(d, a, Object.assign({}, ss, { mult: ss.mult * c.data.pct / 100 }), false); st.counter++;
          const cs0 = FXE.shieldOf(a), cr = FXE.hurt(a, hh.dmg, tmp, hh.flag | CFG.flags.back, { allUnits: U, onLethal: (tgt, ef) => O4.onLethal(tgt, U, ef) }), csa = Math.max(0, cs0 - FXE.shieldOf(a));
          d.statDmg += cr + csa; a.statTank += cr + csa;
          if (c.data.healPct && d.hp > 0 && cr > 0) d.statHeal += FXE.heal(d, cr * c.data.healPct / 100, tmp, null, 4);
          counters.push({ index: [d.index], skill_id: d.sk.normal, event: tmp, relive: [], flag: 1 }); }) });
        if (u.hp <= 0 || eff.length > hb) st.thorns += 0;
      }
      if (u.life > 0 && dealt > 0 && u.hp > 0) {                      // hút máu chỉ số (attr 29): % sát thương gây ra (stage 4=stop để không biến caster thành mục tiêu bị đánh)
        const amt = dealt * clamp(vu.life, 0, CFG.lifestealMaxPct) / 10000, real = FXE.heal(u, amt, eff, vu, 4); st.lifesteal += real; u.statHeal += real;
      }
    }
    if (ult && !u.o4 && u.lightStacks > 0 && sx.effects.some(e => e.k === 'dmg_bonus' && e.cond === 'light_stacks')) u.lightStacks = 0;
    const act = { u, vu, sx, hits, ult, friends, foes, eff, dealt, depth, isDmg: s.dmg };
    applyEffects(act); O4.after(act, st, U, r); A24.after(act, sid, ult, depth); A25.after(act, ult ? 'ult' : sid === u.sk.normal ? 'normal' : 'small', depth); killed += hits.filter(h => h.t.hp <= 0 && h.killedByFx).length;
    killed = hits.filter(h => h.t.hp <= 0).length;
    st.kills += killed;
    // 【渐冻】Calyrex 201306: dính 渐冻 mà tung Nộ -> tự đóng băng 1 hiệp
    if (ult && u.hp > 0 && FXE.has(u, 'frostbite')) {
      const fb = (u.st || []).find(x => x.kind === 'frostbite');
      if (fb) FXE.remove(u, fb, eff, 4);
      O4.pend(u, u, sid, 4);   // áp sau khi hết lượt, nếu không consumeCtl xoá ngay
    }
    // 【识破】Swampert 203128: dùng Nộ kích nổ sát thương chuẩn
    if (ult && u.hp > 0 && FXE.has(u, 'see_through')) {
      (u.st || []).filter(x => x.kind === 'see_through' && x.rounds > 0).slice().forEach(st0 => {
        const dmg = Math.round(st0.data.val || 0);
        if (dmg > 0 && u.hp > 0) {
          const sr = FXE.hurt(u, dmg, eff, 0, { stage: 4 });
          u.statTank += sr;
          const src = U.find(x => x.index === st0.src); if (src) src.statDmg += sr;
        }
        FXE.remove(u, st0, eff, 4);
      });
    }
    counterQ.forEach(f => f());
    out.push({ index: [u.index], skill_id: sid, event: eff, relive: [], flag: 0 }); counters.forEach(c => out.push(c));
    // đòn thêm (D1c): extra_attack (xác suất) và recast_on_kill (tối đa 1 lần)
    if (!depth && u.hp > 0) {
      const ea = sx.effects.find(e => e.k === 'extra_attack'), rk = sx.effects.find(e => e.k === 'recast_on_kill');
      const ax = A24.extra(u, sid, ult, hits);
      if (ax) { st.extra++; u._arx = ax; out.push(...perform(u, ax.sid, !!ax.ult, null, 1).events); u._arx = null; }   // đòn thêm của Chiến Giáp, không cộng dồn với đòn thêm khác
      else if (ea && RNG() < ea.chance && alive(u.camp === 1 ? 2 : 1).length) { st.extra++; out.push(...perform(u, sid, false, null, 1).events); }
      else if (rk && killed > 0 && alive(u.camp === 1 ? 2 : 1).length) { st.extra++; out.push(...perform(u, sid, false, null, 1).events); }
      else if (u.critExtra && u.critExtraRound !== r && hits.some(h => h.res.crit) && alive(u.camp === 1 ? 2 : 1).length && RNG() < u.critExtra) { u.critExtraRound = r; st.extra++; out.push(...perform(u, sid, false, null, 1).events); }
    }
    return { events: out, killed };
  }

  function applyEffects(a) {
    const { u, vu, sx, hits, ult, friends, foes, eff, isDmg } = a, sid = sx.id;
    const allyStg = isDmg ? 4 : 2;
    const anyHitDot = hits.some(h => dotOn(h.t));
    sx.effects.forEach(e => {
      const liveHits = hits.filter(h => h.t.hp > 0 && !h.res.dodge);
      switch (e.k) {
        case 'ctl': liveHits.forEach(h => { if (FXE.tryCtl(u, vu, h.t, FXE.view(h.t), e, sid, eff, h.res.crit)) { st.ctl++; u.statCtl += (e.rounds || 1); } }); break;
        case 'cresselia_cc': {
          const affected = [];
          liveHits.forEach(h => {
            if (FXE.tryCtl(u, vu, h.t, FXE.view(h.t), { ctl: 'sleep', chance: 1, rounds: e.rounds || 1 }, sid, eff, h.res.crit)) { st.ctl++; u.statCtl += 1; }
            affected.push(h.t);
          });
          const others = alive(u.camp === 1 ? 2 : 1).filter(x => !affected.includes(x));
          if (others.length) {
            const p1 = others.splice(rnd(0, others.length - 1), 1)[0];
            if (FXE.tryCtl(u, vu, p1, FXE.view(p1), { ctl: 'silence', chance: 1, rounds: e.rounds || 1 }, sid, eff, false)) { st.ctl++; u.statCtl += 1; }
            affected.push(p1);
          }
          if (others.length) {
            const p2 = others.splice(rnd(0, others.length - 1), 1)[0];
            if (FXE.tryCtl(u, vu, p2, FXE.view(p2), { ctl: 'flinch', chance: 1, rounds: e.rounds || 1 }, sid, eff, false)) { st.ctl++; u.statCtl += 1; }
            affected.push(p2);
          }
          affected.forEach(t => { if (t.hp > 0) FXE.add(t, { kind: 'stat', sub: 'vuln', id: SX.BUFF_ID.vuln, rounds: e.vulnRounds || 2, max: 1, pos: false, src: u.index, skill: sid, data: { pct: e.vulnPct || 30 } }, eff); });
          break;
        }
        case 'prison_back1': {
          const curFoes = alive(u.camp === 1 ? 2 : 1);
          if (curFoes.length > 1) {
            const back = TG.col(curFoes, 'back');
            const pool = back.length ? back : curFoes;
            const pick = pool[rnd(0, pool.length - 1)];
            if (FXE.tryCtl(u, vu, pick, FXE.view(pick), { ctl: 'prison', chance: 1, rounds: e.rounds || 1 }, sid, eff, false)) { st.ctl++; u.statCtl += 1; }
          }
          break;
        }
        case 'frostbite': liveHits.forEach(h => FXE.add(h.t, { kind: 'frostbite', id: SX.BUFF_ID.freeze, rounds: e.rounds || 1, max: 1, pos: false, src: u.index, skill: sid }, eff)); break;
        case 'no_anger': liveHits.forEach(h => FXE.add(h.t, { kind: 'no_anger', rounds: e.rounds || 1, max: 1, pos: false, src: u.index, skill: sid }, eff)); break;
        case 'nightmare': u.nightmare = Math.min(e.max || 2, (u.nightmare || 0) + 1); break;
        case 'sanction': {
          FXE.add(u, { kind: 'stat', sub: 'spatk', rounds: 99, max: e.max || 20, pos: true, noDispel: true, src: u.index, skill: sid, stage: allyStg, data: { pct: e.spatkPct || 5 } }, eff);
          FXE.add(u, { kind: 'stat', sub: 'critInt', rounds: 99, max: e.max || 20, pos: true, noDispel: true, src: u.index, skill: sid, stage: allyStg, data: { pct: e.critIntPct || 2 } }, eff);
          break;
        }
        case 'sac_hp_aoe': {
          if (u.hp > 0 && (u.hp / Math.max(1, u.hpMax)) * 100 > (e.minHpPct || 50)) {
            const cost = Math.max(1, Math.floor(u.hp * (e.costPct || 8) / 100));
            u.hp = Math.max(1, u.hp - cost);
            eff.push({ index: u.index, show_stage: 4, buff_change: [], attr_change: [{ index: u.index, attr_type: 27, change_flag: 0, value_change: -cost, value: u.hp }] });
            liveHits.forEach(h => { if (h.t.hp > 0) { const sr = FXE.hurt(h.t, cost, eff, 0, {}); u.statDmg += sr; h.t.statTank += sr; if (u.camp === 1) st.dmgMine += sr; else st.dmgEnemy += sr; } });
          }
          break;
        }
        case 'doom_wish': liveHits.forEach(h => FXE.add(h.t, { kind: 'dot', sub: 'bleed', id: SX.BUFF_ID.bleed, rounds: e.rounds || 1, max: 1, stacks: 1, pos: false, noDispel: true, src: u.index, skill: sid, data: { lostHpPct: e.pctLostHp || 25 } }, eff)); break;
        case 'see_through': liveHits.forEach(h => FXE.add(h.t, { kind: 'see_through', rounds: e.rounds || 2, max: 1, pos: false, src: u.index, skill: sid, data: { val: vu[e.of === 'atk' ? 'atk' : 'spatk'] * (e.pct || 80) / 100 } }, eff)); break;
        case 'guard_above': {
          const ab = TG.aboveOf(u, friends);
          if (ab) FXE.add(ab, { kind: 'guard', rounds: e.rounds || 2, max: 1, pos: true, src: u.index, skill: sid, stage: allyStg, data: { by: u.index, pct: e.pct || 25 } }, eff);
          break;
        }
        case 'dot': liveHits.forEach(h => { const t = h.t; if (t.hp <= 0) return;
          let n = e.stacks; if (e.extraChance && RNG() < e.extraChance) n += e.extraStacks || 1;
          FXE.add(t, { kind: 'dot', sub: e.dot, id: SX.BUFF_ID[e.dot] || 16, rounds: e.rounds, max: e.maxStack, stacks: n, pos: false, noDispel: e.noDispel, src: u.index, skill: sid,
            data: { flat: e.flat || 0, hpPct: e.maxHpPct || 0, per: e.atkPct ? vu[e.of === 'atk' ? 'atk' : 'spatk'] * e.atkPct / 100 : 0, backBonusPct: e.backBonusPct || 0, healPct: e.healPct || 0 } }, eff);
          if (e.defCut) ['def', 'spdef'].forEach(k => FXE.add(t, { kind: 'stat', sub: k, rounds: e.rounds, max: e.maxStack, stacks: n, pos: false, src: u.index, skill: sid, data: { pct: -e.defCut } }, null));
          if (e.ctlResCut) FXE.add(t, { kind: 'stat', sub: 'ctlRes', rounds: e.rounds, max: e.maxStack, stacks: n, pos: false, src: u.index, skill: sid, data: { pct: -e.ctlResCut } }, null); }); break;
        case 'heal': { const pool = e.who === 'all' ? friends : friends.slice().sort((x, y) => x.hp / x.hpMax - y.hp / y.hpMax).slice(0, +(e.who.replace('lowest', '')) || 1);
          pool.forEach(t => { let p = e.pct + (e.lowBonus && t.hp / t.hpMax < 0.3 ? e.lowBonus : 0) + (e.bonusIfDot && anyHitDot ? e.bonusIfDot : 0);
            const base = e.of === 'atk' ? vu.atk : vu.spatk, hr = FXE.heal(t, base * p / 100, eff, null, allyStg); st.heal += hr; u.statHeal += hr; }); break; }
        case 'hot': if (e.ifTargetDot && !anyHitDot) break;
          whoList(e.who, u, friends, foes, hits).forEach(t => FXE.add(t, { kind: 'hot', sub: 'heal', id: SX.BUFF_ID.hot, rounds: e.rounds, max: e.max || 1, pos: true, src: u.index, skill: sid, stage: allyStg, data: { pctMaxHp: e.pctMaxHp || 0, per: e.pct ? (e.pctOf === 'atk' ? vu.atk : vu.spatk) * e.pct / 100 : 0 } }, eff)); break;
        case 'shield': whoList(e.who, u, friends, foes, hits).forEach(t => FXE.add(t, { kind: 'shield', id: SX.BUFF_ID.shield, rounds: e.rounds, max: 1, pos: true, src: u.index, skill: sid, stage: allyStg, data: { amount: Math.round((e.of === 'atk' ? vu.atk : vu.spatk) * e.pct / 100) } }, eff)); break;
        case 'taunt': if (e.who === 'self') FXE.add(u, { kind: 'taunt', id: SX.BUFF_ID.taunt, rounds: e.rounds, max: 1, pos: true, src: u.index, skill: sid, stage: allyStg }, eff);
          else liveHits.forEach(h => FXE.add(h.t, { kind: 'ctl', sub: 'taunted', id: SX.BUFF_ID.taunt, rounds: e.rounds, max: 1, pos: false, src: u.index, skill: sid, data: { by: u.index } }, eff)); break;
        case 'thorns': FXE.add(u, { kind: 'thorns', id: SX.BUFF_ID.thorns, rounds: e.rounds, max: 1, pos: true, src: u.index, skill: sid, stage: allyStg, data: { val: Math.round((e.of === 'atk' ? vu.atk : vu.spatk) * e.pct / 100) } }, eff); break;
        case 'dispel': if (e.side === 'enemy_buff') liveHits.forEach(h => FXE.dispel(h.t, 'enemy_buff', e.n, eff));
          else if (e.side === 'self_debuff') { if (!e.onCrit || hits.some(h => h.res.crit)) FXE.dispel(u, 'debuff', e.n, eff, allyStg); }
          else friends.forEach(t => FXE.dispel(t, 'debuff', e.n, eff, allyStg)); break;
        case 'stat': if (e.stoneMin && (u.stoneStage || 0) < e.stoneMin) break;
          whoList(e.who, u, friends, foes, hits).forEach(t => {
          if (e.onCrit && !hits.some(h => h.res.crit)) return; if (e.chance < 1 && RNG() >= e.chance) return;
          if (t.hp <= 0) return;
          const stg = (e.who === 'self' || e.who === 'allies' || e.who === 'allies_back' || e.who === 'linked_ally') ? allyStg : 2;
          FXE.add(t, { kind: 'stat', sub: e.stat, id: e.stat === 'vuln' ? SX.BUFF_ID.vuln : 0, rounds: e.rounds, max: e.max, pos: !((e.pct || 0) < 0 || (e.value || 0) < 0 || e.stat === 'vuln' || e.stat === 'dotVuln' || e.stat === 'burnVuln'), src: u.index, skill: sid, stage: stg, data: { pct: e.pct || 0, value: e.value || 0 } }, eff); }); break;
        case 'anger': { const d = e.mode === 'pts' ? e.value * F.angerPointScale : e.value / 100 * ANGER_MAX;
          if (e.ifControlled && !hits.some(h => ctlOn(h.t))) break;
          whoList(e.who === 'self' ? 'self' : e.who, u, friends, foes, hits).forEach(t => FXE.setAnger(t, d, eff, ANGER_MAX)); break; }
        case 'dodge': u.dodge += e.n; break;
        case 'execute': liveHits.forEach(h => { const t = h.t; if (t.hp > 0 && !t.boss && t.hp / t.hpMax * 100 < e.hpPct) { const exr = FXE.hurt(t, t.hp, eff, CFG.flags.crit, { bypassShield: true }); u.statDmg += exr; t.statTank += exr; h.killedByFx = true; } }); break;
        case 'kill_splash': {
          if (hits.some(h => h.t.hp <= 0)) {
            const others = alive(u.camp === 1 ? 2 : 1);
            const baseDmg = vu[e.of === 'atk' ? 'atk' : 'spatk'] * (e.pct || 150) / 100;
            others.forEach(t => {
              const vt = FXE.view(t), D = e.of === 'atk' ? vt.def : vt.spdef, A = e.of === 'atk' ? vu.atk : vu.spatk;
              const dmg = Math.max(1, Math.round(baseDmg * (A / (A + D * CFG.defK))));
              const sr = FXE.hurt(t, dmg, eff, 0, { allUnits: U, stage: 4 }); u.statDmg += sr; t.statTank += sr;
              if (u.camp === 1) st.dmgMine += sr; else st.dmgEnemy += sr;
            });
          }
          break;
        }
        case 'extra_true': {
          if (e.onCrit && !hits.some(h => h.res.crit)) break;
          let pool = liveHits.map(h => h.t);
          if (e.who === 'highhp') {
            const cur = alive(u.camp === 1 ? 2 : 1).sort((x, y) => y.hp - x.hp);
            pool = cur.length ? [cur[0]] : [];
          } else if (e.who === 'random1') {
            const cur = alive(u.camp === 1 ? 2 : 1);
            pool = cur.length ? [cur[rnd(0, cur.length - 1)]] : [];
          }
          pool.forEach(t => {
            if (t.hp <= 0) return;
            if (e.career && t.career !== e.career) return;
            let d = (e.flat || 0)
              + (e.lostSelfPct ? (u.hpMax - u.hp) * e.lostSelfPct / 100 : 0)
              + (e.cumLostSelfPct ? (u.cumLostHp || 0) * e.cumLostSelfPct / 100 : 0)
              + (e.prevRoundHurtPct ? (u.prevRoundHurt || 0) * e.prevRoundHurtPct / 100 : 0)
              + (e.lostTargetPct ? (t.hpMax - t.hp) * e.lostTargetPct / 100 : 0)
              + (e.curTargetPct ? t.hp * e.curTargetPct / 100 : 0)
              + (e.maxTargetPct ? t.hpMax * e.maxTargetPct / 100 : 0);
            if (u.hid >= 301 && u.hid <= 306 && CFG.originTrueMul && CFG.originTrueMul !== 1) d *= CFG.originTrueMul;
            if (d > 0) { const etr = FXE.hurt(t, d, eff, 0, { stage: (e.who === 'highhp' || e.who === 'random1') ? 4 : 2 }); u.statDmg += etr; t.statTank += etr; if (u.camp === 1) st.dmgMine += etr; else st.dmgEnemy += etr; }
          });
          break;
        }
        case 'drain': if (a.dealt > 0 && u.hp > 0) { const real = FXE.heal(u, a.dealt * e.pct / 100, eff, vu, 4); st.lifesteal += real; u.statHeal += real; } break;
        case 'power_cost': if (ult && !u.pcCd && u.hp > 0) { const loss = Math.floor(u.hp * e.hpPct / 100); if (loss > 0) { u.hp = Math.max(1, u.hp - loss); eff.push({ index: u.index, show_stage: 1, buff_change: [], attr_change: [{ index: u.index, attr_type: 27, change_flag: 0, value_change: -loss, value: u.hp }] }); }
          u.anger = ANGER_MAX; u.pcCd = e.cd || 0; u.powerCost = true;
          FXE.add(u, { kind: 'stat', sub: 'ultBoost', rounds: (e.rounds || 1) + 1, max: 1, pos: true, src: u.index, skill: sid, data: { pct: e.ultBoost } }, null); } break;
        default: break;
      }
    });
  }

  while (r < MAX_ROUND && alive(1).length && alive(2).length) {
    r++;
    const events = [];
    // Đẩy hiệu ứng đầu hiệp (D2.onRoundStart) vào buff_event1 thay vì skill_event với skill_id=0 (tránh tạo frame "skip"/hiệu ứng thừa đầu hiệp)
    const rStartEv = []; D2.onRoundStart(r, U, rStartEv); O4.roundStart(r, U, rStartEv); A24.roundStart(r, rStartEv);
    const scene1 = A24.sceneStart(r).concat(A25.roundStart(r)), segs = [{ round: 1, buff_event1: [], skill_event: events, buff_event2: [] }]; let cur = events;
    const startBuffEv = rStartEv.map(x => ({ index: x.index, buff_index: 0, buff_id: 1, remain_round: 0, attr_change: x.attr_change || [], buff_change: x.buff_change || [] }));
    const order = U.filter(u => u.hp > 0).map(u => ({ u, k: FXE.view(u).spd + (CFG.speedJitter ? RNG() * CFG.speedJitter : 0), tie: RNG() })).sort((a, b) => b.k - a.k || a.tie - b.tie).map(x => x.u);   // tốc độ hiệu dụng (có buff/debuff tốc) cao ra đòn trước
    if (r === 1) st.order = order.map(u => u.index);
    for (const u of order) {
      if (u.hp <= 0 || !alive(1).length || !alive(2).length) continue;
      const stv = A24.turnBegin(u);                                                             // Tĩnh Điện của Pikachu nổ trước lượt của mục tiêu
      if (stv) { cur = []; segs.push({ round: segs.length + 1, buff_event1: stv, skill_event: cur, buff_event2: [] }); if (u.hp <= 0) continue; }
      const gods = A25.turnStart(u); if (gods) cur.push(gods);                                  // thần khí tung đầu lượt
      const pre = []; pre.plain = true;
      O4.turnStart(u, r, pre);                                                                 // Necrozma tự giải khống chế
      const g = FXE.gate(u);
      if (!g.act) {                                                                           // bị đóng băng/choáng/...: mất lượt
        const skipEv = [];
        O4.skipped(u, g, r, pre, skipEv); FXE.consumeCtl(u, pre); A24.actionEnd(u, skipEv, false); st.ctlSkip++;
        cur.push({ index: [u.index], skill_id: 0, event: [{ index: u.index, show_stage: 1, buff_change: pre, attr_change: [] }, ...skipEv], relive: [], flag: 0 }); continue; }
      const quiet = A25.onlyNormal(u);                                                          // Nghiệp Hỏa Đốt Trời: hiệp ẩn nhẫn chỉ đánh thường
      let ult = u.anger >= ANGER_MAX && g.ult && !(u.ultCd > 0) && !quiet;
      if (!g.normal && !ult) {                                                                // tê liệt: chỉ còn đại chiêu, chưa đủ nộ thì mất lượt
        const skipEv = []; FXE.consumeCtl(u, pre); A24.actionEnd(u, skipEv, false); st.ctlSkip++;
        cur.push({ index: [u.index], skill_id: 0, event: [{ index: u.index, show_stage: 1, buff_change: pre, attr_change: [] }, ...skipEv], relive: [], flag: 0 }); continue; }
      let forced = null;
      if (g.taunted && !A24.noTaunt(u)) { const by = U.find(x => x.index === g.taunted && x.hp > 0); if (by) { forced = [by]; ult = false; } }   // bị chế giễu: chỉ đánh thường vào người chế giễu
      if (g.confuse) { const mates = alive(u.camp).filter(x => x !== u); if (mates.length) { forced = [mates[rnd(0, mates.length - 1)]]; ult = false; } }   // hỗn loạn: đánh thường đồng đội
      const sid = ult ? u.sk.big : quiet ? u.sk.normal : O4.pickSmall(u, ult, forced, g, r) || A24.pickSmall(u, ult, forced, g) || u.sk.normal;
      const before = U.filter(x => x.hp > 0);
      const res = perform(u, sid, ult, forced, 0);
      FXE.consumeCtl(u, pre);
      if (pre.length) res.events[0].event.push({ index: u.index, show_stage: 1, buff_change: pre, attr_change: [] });
      O4.actionEnd(u, before, res.events[0].event, st, U);
      const eff2 = [], oldA = u.anger, armA = A24.angerBonus(u);
      if (ult) { u.anger = u.powerCost ? ANGER_MAX : Math.min(ANGER_MAX, O4.angerBonus(u, true) + armA); if (F.ultCooldown > 0) u.ultCd = F.ultCooldown + 1; } else u.anger = Math.min(ANGER_MAX, u.anger + F.perAction + O4.angerBonus(u, false) + armA);
      u.powerCost = false;
      if (res.killed && (F.onKill + u.angerOnKill) > 0) u.anger = Math.min(ANGER_MAX, u.anger + (F.onKill + u.angerOnKill) * res.killed);
      eff2.push({ index: u.index, show_stage: 1, buff_change: [], attr_change: [{ index: u.index, attr_type: 26, change_flag: 0, value_change: u.anger - oldA, value: u.anger }] });
      res.events[0].event.push(...eff2);
      A25.flush(res.events[res.events.length - 1].event);
      if (A25.again(u)) order.splice(order.lastIndexOf(u) + 1, 0, u);                           // Ánh Dương: đủ 3 tầng thì được thêm một lượt
      A24.actionEnd(u, res.events[res.events.length - 1].event, true);
      res.events.forEach(ev => cur.push(ev));
    }
    const endEv = FXE.tickEnd(U);   // dot/hot, giảm hiệp, hết hạn
    D2.onRoundEnd(U, endEv); O4.roundEnd(r, U, endEv); A24.roundEnd(r, endEv);
    const godEnd = []; A25.roundEnd(r, godEnd); godEnd.forEach(x => endEv.push({ index: x.index, buff_index: 0, buff_id: 1, remain_round: 0, attr_change: x.attr_change, buff_change: x.buff_change }));
    segs[segs.length - 1].buff_event2 = endEv;
    const scene2 = A24.sceneEnd(r);
    endEv.forEach(ev => ev.attr_change.forEach(c => { if (c.value_change < 0) st.dotDmg -= c.value_change; }));
    bigRounds.push({ big_round: r, replace: [], buff_event1: startBuffEv, skill_event1: scene1, skill_event2: scene2, buff_event2: [], rounds: segs });
  }
  const win = alive(2).length === 0 && alive(1).length > 0;   // hết lượt mà bot còn => thua
  LAST_STATS = st;
  return { actors, bigRounds, win, rounds: r, stats: st, units: U, atk_batch_info: A24.batch(strat1), def_batch_info: A24.batch(strat2) };
}

const STAT_CACHE = new Map();
const LOG_CACHE = new Map(); // battleId -> { meta, data }
let LAST_LOG_ID = 0;

function buildStat(sim) {
  const U = sim.units || [], maxR = Math.max(1, sim.rounds || 1), out = [];
  // Client FightReportDataPanel: type 1=Thiệt hại gây ra, 5=Mức trị liệu, 2=Chịu DMG, 3=Thời gian khống chế
  const fields = [[1, 'statDmg'], [5, 'statHeal'], [2, 'statTank'], [3, 'statCtl']];
  for (const [type, key] of fields) {
    for (const camp of [1, 2]) {
      const rank_list = U.filter(u => u.camp === camp)
        .map(u => ({ index: u.index, card_id: u.card, value: Math.max(0, Math.round(u[key] || 0)) }))
        .sort((a, b) => b.value - a.value);
      out.push({ camp, type, rank_list, batch: 1, max_round: maxR });
    }
  }
  return out;
}
function getStat(battleId) {
  if (STAT_CACHE.has(battleId)) return STAT_CACHE.get(battleId);
  const vals = [...STAT_CACHE.values()];
  return vals.length ? vals[vals.length - 1] : [];
}
function getBattleLog(battleId) {
  if (LOG_CACHE.has(battleId)) return LOG_CACHE.get(battleId);
  const vals = [...LOG_CACHE.values()];
  return vals.length ? vals[vals.length - 1] : null;
}
function listBattleLogs(reportType) {
  const arr = [...LOG_CACHE.values()].reverse();
  const filtered = reportType ? arr.filter(x => x.meta.report_type === reportType || !x.meta.report_type) : arr;
  return filtered.slice(0, 20).map(x => x.meta);
}
function tagLastBattle(extra) {
  const rec = LOG_CACHE.get(LAST_LOG_ID);
  if (rec && extra) Object.assign(rec.meta, extra);
}

function buildScript(sim, bg, meta) {
  const result = sim.win ? 1 : 2;
  const battleId = Date.now() * 10 + Math.floor(Math.random() * 10);
  const stat = buildStat(sim);
  STAT_CACHE.set(battleId, stat);
  if (STAT_CACHE.size > 30) STAT_CACHE.delete(STAT_CACHE.keys().next().value);
  const br1 = {
    battle_id: battleId, max_big_round_num: MAX_ROUND,
    battles: [{ batch: 1, actors: sim.actors, skill_event: [], big_rounds: sim.bigRounds, skill_event2: [], def_hurm: 0,
      atk_trainer_treasure: {}, def_trainer_treasure: {}, atk_batch_info: sim.atk_batch_info || {}, def_batch_info: sim.def_batch_info || {}, result }],
    stat, result, bg_map: bg || 'bg_101', atk_icon: { face_id: 1, frame_id: 0 }, def_icon: { face_id: 1, frame_id: 0 },
    guide_group_list: [], show_flag: 0 };
  const logMeta = Object.assign({
    report_type: 1, battle_id: battleId, dun_type: 1, result, battle_time: Math.floor(Date.now() / 1000),
    atk_icon: { power: 0, type: 1, id: 1, role_icon: { face_id: 1, frame_id: 0 }, name: 'Binh' },
    def_icon: { power: 0, type: 2, id: 2, role_icon: { face_id: 2, frame_id: 0 }, name: 'Đối thủ' },
  }, meta || {});
  LOG_CACHE.set(battleId, { meta: logMeta, data: br1 });
  LAST_LOG_ID = battleId;
  if (LOG_CACHE.size > 30) LOG_CACHE.delete(LOG_CACHE.keys().next().value);
  return {
    result: 0,
    battle_type: 1,
    battle_result_1: br1,
    battle_result_2: { result: 0, actors: [], rounds: [] },
  };
}

module.exports = { makeEnemyTeam, simulate, buildScript, buildStat, getStat, getBattleLog, listBattleLogs, tagLastBattle, MAX_ROUND, TB, CFG, registerFx, fxOf, setRng, strike, mkUnit, skillInfo, FXE, TG, SX, lastStats: () => LAST_STATS };
