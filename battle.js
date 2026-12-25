// Thần Thú GO – bộ tính trận offline. Kịch bản trận do server tạo, client chỉ phát lại.
// D1b+D1c (2026-12-20): trạng thái/khống chế/DoT/khiên/phản thương (battle_fx.js), hàng+phạm vi skill (battle_target.js), nộ, đòn thêm, đọc mô tả skill (skillfx.js).
// D1a (2026-12-19): xếp lượt theo TỐC ĐỘ THẬT (attr 24), vật lý/đặc biệt dùng đúng P.DEF/S.DEF, bạo/kháng bạo/Crit INT, đỡ (Block) + Block INT,
//   phá giáp (Guard Break, attr 9), hút máu (29), DMG Boost (10) / DMG RDCT (14) / tăng-giảm theo loại đòn (38-41) / BOSS (20,21) / nộ (33), né (buff), trần 15 hiệp.
// Hệ số: battle.json. Công thức server gốc không có trong client -> mọi hệ số là CHƯA XÁC MINH (xem battle.json).
// Luật: hết lượt (maxRound) bên nào còn tướng thì thắng; đánh bot mà hết lượt không diệt hết bot => THUA.
// Hiệu ứng từ module khác (ngọc, quả, tiềm lực...): module đăng ký registerFx(tên, m => [hiệu ứng]); D1a chỉ dùng loại {type:'stat'} (cộng cố định trong trận),
//   các loại còn lại (hp_below, on_death...) để D2 dùng qua u.fx.
const TB = require('./battle_tables.json'), SX = require('./skillfx'), FXM = require('./battle_fx'), TGM = require('./battle_target');
const CFG = Object.assign({ maxRound: 15, angerMax: 100, defK: 0.6, variance: 0.08, baseCrit: 1000, critMulBase: 1.5, critMulMax: 5, critChanceMax: 10000,
  blockChanceMax: 7500, blockBaseReduce: 0.5, blockMaxReduce: 0.9, guardBreakMode: 'cancelBlockChance', boostMode: 'additive', reduceFloor: 0.1,
  lifestealMaxPct: 10000, speedDefault: 100, speedJitter: 0, flags: { crit: 2, block: 4, dodge: 64, back: 1 },
  enemy: { baseStage1: 0.55, perStage: 0.04, maxFactor: 4, secondaryRatio: 0.5, secondaryKeys: [4, 5, 6, 7, 8, 9, 10, 14, 29, 38, 39, 40, 41] } }, (() => { try { return require('./battle.json'); } catch (e) { console.log('battle.json lỗi, dùng mặc định:', e.message); return {}; } })());
CFG.fx = Object.assign({ healRecvMin: -10000, ctlChanceMax: 1, shieldAbsorbDot: false, bossImmuneDot: true, bossImmuneCtl: false, statFloor: 0.3, angerPointScale: 0.1, perAction: 50, onKill: 0, ultCooldown: 0 }, CFG.fx);
CFG.flags = Object.assign({ crit: 2, block: 4, dodge: 64, back: 1 }, CFG.flags); CFG.enemy = Object.assign({ baseStage1: 0.55, perStage: 0.04, maxFactor: 4, secondaryRatio: 0.5, secondaryKeys: [4, 5, 6, 7, 8, 9, 10, 14, 29, 38, 39, 40, 41] }, CFG.enemy);
const MAX_ROUND = CFG.maxRound, ANGER_MAX = CFG.angerMax;
let RNG = Math.random; const setRng = f => { RNG = f || Math.random; };
const rnd = (a, b) => a + Math.floor(RNG() * (b - a + 1));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const FXE = FXM.make({ CFG, R: () => RNG(), clamp }), TG = TGM.make(CFG, () => RNG());
const D2 = require('./battle_d2').make(FXE, CFG);

// ----- kho hiệu ứng theo module (A4 sẽ gom): registerFx('berry', (m, camp) => camp === 1 ? [{type:'stat',stat:1,value:500}, ...] : []) -----
const FX = {};
const registerFx = (name, fn) => { FX[name] = fn; };
const fxOf = (m, camp) => { const o = []; Object.keys(FX).forEach(n => { try { (FX[n](m, camp) || []).forEach(x => o.push(Object.assign({ src: n }, x))); } catch (e) { console.log('registerFx', n, 'lỗi:', e.message); } }); return o; };

function skillInfo(id) {
  const s = TB.skills[id]; if (!s) return { id, mult: 1, spec: false, n: 1, heal: false, dmg: true, name: '', sx: SX.get(id) };
  const d = s[3] || '';
  let n = 1;
  if (/全体/.test(d)) n = 6;
  else { const m = d.match(/随机(\d)个|(\d)个/); if (m) n = +(m[1] || m[2]); }
  const spec = s[1] === 2 ? true : s[1] === 1 ? false : (/特攻/.test(d) && !/物攻/.test(d));   // atk_type: 1 vật lý, 2 đặc biệt (config skill_initiative_json)
  const sx = SX.get(id); n = sx.target.k === 'all' ? 6 : sx.target.n || (sx.target.k === 'line' ? 2 : 1);
  return { id, name: s[0], mult: (s[2] || 0) / 10000, spec, n, dmg: (s[2] || 0) > 0 && /造成|攻击/.test(d), heal: /治疗|恢复.{0,6}生命|回复/.test(d) && !/造成/.test(d), sx };
}
function skillsOfCard(card) {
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
  const E = CFG.enemy, f = Math.min(E.maxFactor, E.baseStage1 + E.perStage * (stage - 1));   // ải 1 ≈ 55% sức đội mình, mỗi ải +4%, tối đa 400%
  const cards = TB.okcards.slice();   // mỗi bot 1 con, không lặp
  const team = [];
  for (let pos = 1; pos <= 6; pos++) {
    const card = +cards.splice(rnd(0, cards.length - 1), 1)[0], jit = 0.9 + RNG() * 0.2;
    const at = { 1: Math.round((avg(base, 1) || 1) * f * jit), 2: Math.round((avg(base, 2) || 1) * f * jit), 3: Math.round((avg(base, 3) || 1) * f),
      35: Math.round((avg(base, 35) || 1) * f * jit), 36: Math.round((avg(base, 36) || 1) * f) };
    (E.secondaryKeys || []).forEach(k => { const v = Math.round(avg(base, k) * (E.secondaryRatio || 0)); if (v) at[k] = v; });   // bạo, đỡ, tăng sát thương... của địch = tỉ lệ % của đội mình
    at[24] = Math.round((avg(base, 24) || CFG.speedDefault) * (0.9 + RNG() * 0.2));
    team.push({ card, pos, hero_id: TB.cards[card][0], attr: at });
  }
  return team;
}

// ----- đơn vị trong trận -----
let LAST_STATS = null;
function mkUnit(t, camp, idx) {
  const a = t.attr, g = k => a[k] || 0;
  const u = { index: idx, camp, pos: t.pos, card: t.card, hp: g(1), hpMax: g(1), atk: g(2), def: g(3), spatk: g(35) || g(2), spdef: g(36) || g(3), anger: 0,
    sk: t.sk || skillsOfCard(t.card), lv: 100, spd: g(24) || CFG.speedDefault,
    crit: g(4), critRes: g(5), critInt: g(6), block: g(7), blockInt: g(8), gb: g(9), boost: g(10), red: g(14), bossBoost: g(20), bossRed: g(21), ctlBoost: g(22), ctlRes: g(23),
    life: g(29), ultBoost: g(33), pBoost: g(38), pRed: g(39), sBoost: g(40), sRed: g(41), heal: g(72), dodge: 0, boss: !!t.boss, fx: [], st: [], pcCd: 0, ultCd: 0, angerOnKill: 0, critExtra: 0, critExtraRound: 0 };
  u.fx = fxOf(t, camp);   // camp 1 = đội mình, 2 = địch
  u.fx.forEach(x => { if (x.type === 'anger_on_kill') u.angerOnKill += x.value || 0;
    if (x.type === 'crit_extra_attack') u.critExtra = Math.max(u.critExtra, x.chance === undefined ? 1 : x.chance);   // đánh thêm khi bạo, tối đa 1 lần/hiệp (D1c)
    if (x.type !== 'stat') return;                                                     // cộng cố định trong trận (quả 70001-70003...)
    if (x.stat === 1) { u.hp += x.value; u.hpMax += x.value; } else if (x.stat === 2) u.atk += x.value; else if (x.stat === 35) u.spatk += x.value;
    else if (x.stat === 3) u.def += x.value; else if (x.stat === 36) u.spdef += x.value; else if (x.stat === 24) u.spd += x.value; });
  u.hpMax = Math.max(1, u.hpMax); u.hp = Math.max(1, u.hp);
  return u;
}

// ----- tính 1 đòn -----
// trả {dmg, flag, crit, block, dodge}. vu/vt = chỉ số hiệu dụng (gốc + trạng thái); không truyền thì tự tính.
function strike(u, t, s, ult, vu, vt) {
  vu = vu || FXE.view(u); vt = vt || FXE.view(t);
  if (t.dodge > 0) { t.dodge--; return { dmg: 0, flag: CFG.flags.dodge, dodge: true }; }            // né: skill "获得1次闪避" hoặc module khác cấp
  const phys = !s.spec;
  const A = phys ? vu.atk : vu.spatk, D = phys ? vt.def : vt.spdef;
  let dmg = A * s.mult * (A / (A + D * CFG.defK)) * (1 - CFG.variance + RNG() * 2 * CFG.variance);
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
  const rm = D2.raceMul(u.card, t.card); if (rm.restrain) { dmg *= rm.mul; flag |= 256; }        // D1d: khắc chế hệ (Restrain = 256)
  return { dmg: Math.max(1, Math.round(dmg)), flag, crit, block: blocked };
}

// ----- mô phỏng 1 trận -----
// mine: [{card,pos,attr:{1,2,3,35,36,24,4,5,...}}]  enemy: như trên. Trả về {actors, bigRounds, win, rounds, stats}
function simulate(mine, enemy) {
  const U = []; let idx = 1; FXE.reset();
  mine.forEach(t => U.push(mkUnit(t, 1, idx++))); enemy.forEach(t => U.push(mkUnit(t, 2, idx++)));
  const F = CFG.fx, st = { hits: 0, crit: 0, block: 0, dodge: 0, lifesteal: 0, heal: 0, order: [], dmgMine: 0, dmgEnemy: 0, kills: 0, ctl: 0, ctlSkip: 0, dotDmg: 0, shieldAbs: 0, thorns: 0, counter: 0, extra: 0, skills: {} };
  const actors = U.map(u => ({ index: u.index, camp: u.camp, pos: u.pos, type: 1, id: u.card, lv: u.lv, scale: 100, buff_list: [],
    attr_list: [{ key: 1, value: u.hpMax }, { key: 27, value: u.hp }, { key: 25, value: ANGER_MAX }, { key: 26, value: 0 }] }));
  const alive = c => U.filter(u => u.camp === c && u.hp > 0);
  U.forEach(u => { FXE.startStatuses(u); [u.sk.normal, u.sk.big].forEach(sid => SX.get(sid).effects.filter(e => e.atStart).forEach(e => FXE.add(u, { kind: 'stat', sub: 'speed', rounds: 1, max: 1, pos: true, src: u.index, skill: sid, data: { value: e.value } }, null))); });
  D2.onStart(U);
  const bigRounds = [];
  const cnt = (k, n) => { st[k] = (st[k] || 0) + (n === undefined ? 1 : n); };
  const note = (u, sid) => { const k = sid + ':' + u.index; st.skills[sid] = (st.skills[sid] || 0) + 1; };
  const ctlOn = t => (t.st || []).some(s => s.kind === 'ctl' && s.rounds > 0);
  const whoList = (who, u, friends, foes, hits) => who === 'self' ? [u] : who === 'allies' ? friends : who === 'allies_back' ? TG.col(friends, 'back') : who === 'enemies' ? foes : hits.map(h => h.t).filter(t => t.hp > 0);
  let r = 0;

  // thực hiện 1 skill của u -> trả {events:[...], killed}
  function perform(u, sid, ult, forced, depth) {
    const s = skillInfo(sid), sx = s.sx, vu = FXE.view(u), eff = [], out = [], counters = [];
    const foes = alive(u.camp === 1 ? 2 : 1), friends = alive(u.camp), hits = []; let dealt = 0, killed = 0;
    note(u, sid);
    if (s.dmg) {
      let targets = forced && forced.length ? forced : TG.pick(sx.target, foes, { noTaunt: !!(forced && forced.length) });
      for (const t of targets) {
        if (t.hp <= 0) continue;
        const vt = FXE.view(t), h = strike(u, t, s, ult, vu, vt); st.hits++;
        hits.push({ t, res: h });
        if (h.dodge) { st.dodge++; eff.push({ index: t.index, show_stage: 2, buff_change: [], attr_change: [{ index: t.index, attr_type: 27, change_flag: h.flag, value_change: 0, value: t.hp }] }); continue; }
        if (h.crit) st.crit++; if (h.block) st.block++;
        const sh0 = FXE.shieldOf(t), real = FXE.hurt(t, h.dmg, eff, h.flag, {}); st.shieldAbs += Math.max(0, sh0 - FXE.shieldOf(t));
        dealt += real; if (u.camp === 1) st.dmgMine += real; else st.dmgEnemy += real; if (t.hp <= 0) { killed++; D2.onDeath(t, eff, alive(t.camp)); } else D2.onAfterHurt(u, t, eff, friends);
        const hb = st.thorns; FXE.onHit(u, t, h, eff, { counter: (d, a, c) => {          // phản kích: d đánh trả a bằng đòn thường
          const ss = skillInfo(d.sk.normal), tmp = [], hh = strike(d, a, Object.assign({}, ss, { mult: ss.mult * c.data.pct / 100 }), false); st.counter++;
          FXE.hurt(a, hh.dmg, tmp, hh.flag | CFG.flags.back, {}); counters.push({ index: [d.index], skill_id: d.sk.normal, event: tmp, relive: [], flag: 1 }); } });
        if (u.hp <= 0 || eff.length > hb) st.thorns += 0;
      }
      if (u.life > 0 && dealt > 0 && u.hp > 0) {                      // hút máu chỉ số (attr 29): % sát thương gây ra
        const amt = dealt * clamp(vu.life, 0, CFG.lifestealMaxPct) / 10000, real = FXE.heal(u, amt, eff, vu); st.lifesteal += real;
      }
    }
    const act = { u, vu, sx, hits, ult, friends, foes, eff, dealt, depth };
    applyEffects(act); killed += hits.filter(h => h.t.hp <= 0 && h.killedByFx).length;
    killed = hits.filter(h => h.t.hp <= 0).length;
    st.kills += killed;
    out.push({ index: [u.index], skill_id: sid, event: eff, relive: [], flag: 0 }); counters.forEach(c => out.push(c));
    // đòn thêm (D1c): extra_attack (xác suất) và recast_on_kill (tối đa 1 lần)
    if (!depth && u.hp > 0) {
      const ea = sx.effects.find(e => e.k === 'extra_attack'), rk = sx.effects.find(e => e.k === 'recast_on_kill');
      if (ea && RNG() < ea.chance && alive(u.camp === 1 ? 2 : 1).length) { st.extra++; out.push(...perform(u, sid, false, null, 1).events); }
      else if (rk && killed > 0 && alive(u.camp === 1 ? 2 : 1).length) { st.extra++; out.push(...perform(u, sid, false, null, 1).events); }
      else if (u.critExtra && u.critExtraRound !== r && hits.some(h => h.res.crit) && alive(u.camp === 1 ? 2 : 1).length && RNG() < u.critExtra) { u.critExtraRound = r; st.extra++; out.push(...perform(u, sid, false, null, 1).events); }
    }
    return { events: out, killed };
  }

  function applyEffects(a) {
    const { u, vu, sx, hits, ult, friends, foes, eff } = a, sid = sx.id, A = u.hp > 0;
    sx.effects.forEach(e => {
      const liveHits = hits.filter(h => h.t.hp > 0 && !h.res.dodge);
      switch (e.k) {
        case 'ctl': liveHits.forEach(h => { if (FXE.tryCtl(u, vu, h.t, FXE.view(h.t), e.ctl === 'taunted' ? e : e, sid, eff, h.res.crit)) st.ctl++; }); break;
        case 'dot': liveHits.forEach(h => { const t = h.t; if (t.hp <= 0) return;
          let n = e.stacks; if (e.extraChance && RNG() < e.extraChance) n += e.extraStacks || 1;
          FXE.add(t, { kind: 'dot', sub: e.dot, id: SX.BUFF_ID[e.dot] || 16, rounds: e.rounds, max: e.maxStack, stacks: n, pos: false, noDispel: e.noDispel, src: u.index, skill: sid,
            data: { flat: e.flat || 0, hpPct: e.maxHpPct || 0, per: e.atkPct ? vu[e.of === 'atk' ? 'atk' : 'spatk'] * e.atkPct / 100 : 0 } }, eff);
          if (e.defCut) ['def', 'spdef'].forEach(k => FXE.add(t, { kind: 'stat', sub: k, rounds: e.rounds, max: e.maxStack, stacks: n, pos: false, src: u.index, skill: sid, data: { pct: -e.defCut } }, null));
          if (e.ctlResCut) FXE.add(t, { kind: 'stat', sub: 'ctlRes', rounds: e.rounds, max: e.maxStack, stacks: n, pos: false, src: u.index, skill: sid, data: { pct: -e.ctlResCut } }, null); }); break;
        case 'heal': { const pool = e.who === 'all' ? friends : friends.slice().sort((x, y) => x.hp / x.hpMax - y.hp / y.hpMax).slice(0, +(e.who.replace('lowest', '')) || 1);
          pool.forEach(t => { let p = e.pct + (e.lowBonus && t.hp / t.hpMax < 0.3 ? e.lowBonus : 0);
            const base = e.of === 'atk' ? vu.atk : vu.spatk; st.heal += FXE.heal(t, base * p / 100, eff); }); break; }
        case 'hot': whoList(e.who, u, friends, foes, hits).forEach(t => FXE.add(t, { kind: 'hot', sub: 'heal', id: SX.BUFF_ID.hot, rounds: e.rounds, max: 1, pos: true, src: u.index, skill: sid, data: { pctMaxHp: e.pctMaxHp || 0, per: e.pct ? (e.pctOf === 'atk' ? vu.atk : vu.spatk) * e.pct / 100 : 0 } }, eff)); break;
        case 'shield': whoList(e.who, u, friends, foes, hits).forEach(t => FXE.add(t, { kind: 'shield', id: SX.BUFF_ID.shield, rounds: e.rounds, max: 1, pos: true, src: u.index, skill: sid, data: { amount: Math.round((e.of === 'atk' ? vu.atk : vu.spatk) * e.pct / 100) } }, eff)); break;
        case 'taunt': if (e.who === 'self') FXE.add(u, { kind: 'taunt', id: SX.BUFF_ID.taunt, rounds: e.rounds, max: 1, pos: true, src: u.index, skill: sid }, eff);
          else liveHits.forEach(h => FXE.add(h.t, { kind: 'ctl', sub: 'taunted', id: SX.BUFF_ID.taunt, rounds: e.rounds, max: 1, pos: false, src: u.index, skill: sid, data: { by: u.index } }, eff)); break;
        case 'thorns': FXE.add(u, { kind: 'thorns', id: SX.BUFF_ID.thorns, rounds: e.rounds, max: 1, pos: true, src: u.index, skill: sid, data: { val: Math.round((e.of === 'atk' ? vu.atk : vu.spatk) * e.pct / 100) } }, eff); break;
        case 'dispel': if (e.side === 'enemy_buff') liveHits.forEach(h => FXE.dispel(h.t, 'enemy_buff', e.n, eff));
          else if (e.side === 'self_debuff') { if (!e.onCrit || hits.some(h => h.res.crit)) FXE.dispel(u, 'debuff', e.n, eff); }
          else friends.forEach(t => FXE.dispel(t, 'debuff', e.n, eff)); break;
        case 'stat': whoList(e.who, u, friends, foes, hits).forEach(t => {
          if (e.onCrit && !hits.some(h => h.res.crit)) return; if (e.chance < 1 && RNG() >= e.chance) return;
          if (t.hp <= 0 || (e.who === 'hit' && e.pct < 0 && FXE.has(t, 'immune_ctl') && false)) return;
          FXE.add(t, { kind: 'stat', sub: e.stat, id: e.stat === 'vuln' ? SX.BUFF_ID.vuln : 0, rounds: e.rounds, max: e.max, pos: !((e.pct || 0) < 0 || (e.value || 0) < 0 || e.stat === 'vuln'), src: u.index, skill: sid, data: { pct: e.pct || 0, value: e.value || 0 } }, eff); }); break;
        case 'anger': { const d = e.mode === 'pts' ? e.value * F.angerPointScale : e.value / 100 * ANGER_MAX;
          if (e.ifControlled && !hits.some(h => ctlOn(h.t))) break;
          whoList(e.who === 'self' ? 'self' : e.who, u, friends, foes, hits).forEach(t => FXE.setAnger(t, d, eff, ANGER_MAX)); break; }
        case 'dodge': u.dodge += e.n; break;
        case 'execute': liveHits.forEach(h => { const t = h.t; if (t.hp > 0 && !t.boss && t.hp / t.hpMax * 100 < e.hpPct) { FXE.hurt(t, t.hp, eff, CFG.flags.crit, { bypassShield: true }); h.killedByFx = true; } }); break;
        case 'extra_true': liveHits.forEach(h => { const t = h.t; if (t.hp <= 0) return;
          const d = (e.flat || 0) + (e.lostSelfPct ? (u.hpMax - u.hp) * e.lostSelfPct / 100 : 0) + (e.lostTargetPct ? (t.hpMax - t.hp) * e.lostTargetPct / 100 : 0) + (e.curTargetPct ? t.hp * e.curTargetPct / 100 : 0);
          if (d > 0) { FXE.hurt(t, d, eff, 0, {}); if (u.camp === 1) st.dmgMine += d; else st.dmgEnemy += d; } }); break;
        case 'drain': if (a.dealt > 0 && u.hp > 0) { const real = FXE.heal(u, a.dealt * e.pct / 100, eff, vu); st.lifesteal += real; } break;
        case 'power_cost': if (ult && !u.pcCd && u.hp > 0) { const loss = Math.floor(u.hp * e.hpPct / 100); if (loss > 0) { u.hp = Math.max(1, u.hp - loss); eff.push({ index: u.index, show_stage: 1, buff_change: [], attr_change: [{ index: u.index, attr_type: 27, change_flag: 0, value_change: -loss, value: u.hp }] }); }
          u.anger = ANGER_MAX; u.pcCd = e.cd || 0; u.powerCost = true;
          FXE.add(u, { kind: 'stat', sub: 'ultBoost', rounds: (e.rounds || 1) + 1, max: 1, pos: true, src: u.index, skill: sid, data: { pct: e.ultBoost } }, null); } break;
        default: break;   // type_bonus (D1d), extra_attack / recast_on_kill (xử lý ở perform)
      }
    });
  }

  while (r < MAX_ROUND && alive(1).length && alive(2).length) {
    r++;
    const events = [];
    const rStartEv = []; D2.onRoundStart(r, U, rStartEv); if (rStartEv.length) events.push({ index: [0], skill_id: 0, event: rStartEv, relive: [], flag: 0 });
    const order = U.filter(u => u.hp > 0).map(u => ({ u, k: FXE.view(u).spd + (CFG.speedJitter ? RNG() * CFG.speedJitter : 0), tie: RNG() })).sort((a, b) => b.k - a.k || a.tie - b.tie).map(x => x.u);   // tốc độ hiệu dụng (có buff/debuff tốc) cao ra đòn trước
    if (r === 1) st.order = order.map(u => u.index);
    for (const u of order) {
      if (u.hp <= 0 || !alive(1).length || !alive(2).length) continue;
      const g = FXE.gate(u), pre = []; pre.plain = true;
      if (!g.act) {                                                                           // bị đóng băng/choáng/...: mất lượt
        FXE.consumeCtl(u, pre); st.ctlSkip++;
        events.push({ index: [u.index], skill_id: 0, event: [{ index: u.index, show_stage: 1, buff_change: pre, attr_change: [] }], relive: [], flag: 0 }); continue; }
      let ult = u.anger >= ANGER_MAX && g.ult && !(u.ultCd > 0);
      if (!g.normal && !ult) {                                                                // tê liệt: chỉ còn đại chiêu, chưa đủ nộ thì mất lượt
        FXE.consumeCtl(u, pre); st.ctlSkip++;
        events.push({ index: [u.index], skill_id: 0, event: [{ index: u.index, show_stage: 1, buff_change: pre, attr_change: [] }], relive: [], flag: 0 }); continue; }
      let forced = null;
      if (g.taunted) { const by = U.find(x => x.index === g.taunted && x.hp > 0); if (by) { forced = [by]; ult = false; } }   // bị chế giễu: chỉ đánh thường vào người chế giễu
      if (g.confuse) { const mates = alive(u.camp).filter(x => x !== u); if (mates.length) { forced = [mates[rnd(0, mates.length - 1)]]; ult = false; } }   // hỗn loạn: đánh thường đồng đội
      const sid = ult ? u.sk.big : u.sk.normal;
      const res = perform(u, sid, ult, forced, 0);
      FXE.consumeCtl(u, pre);
      if (pre.length) res.events[0].event.push({ index: u.index, show_stage: 1, buff_change: pre, attr_change: [] });
      const eff2 = [], oldA = u.anger;
      if (ult) { u.anger = u.powerCost ? ANGER_MAX : 0; if (F.ultCooldown > 0) u.ultCd = F.ultCooldown + 1; } else u.anger = Math.min(ANGER_MAX, u.anger + F.perAction);
      u.powerCost = false;
      if (res.killed && (F.onKill + u.angerOnKill) > 0) u.anger = Math.min(ANGER_MAX, u.anger + (F.onKill + u.angerOnKill) * res.killed);
      eff2.push({ index: u.index, show_stage: 1, buff_change: [], attr_change: [{ index: u.index, attr_type: 26, change_flag: 0, value_change: u.anger - oldA, value: u.anger }] });
      res.events[0].event.push(...eff2);
      res.events.forEach(ev => events.push(ev));
    }
    const endEv = FXE.tickEnd(U);   // dot/hot, giảm hiệp, hết hạn
    D2.onRoundEnd(U, endEv);
    endEv.forEach(ev => ev.attr_change.forEach(c => { if (c.value_change < 0) st.dotDmg -= c.value_change; }));
    bigRounds.push({ big_round: r, replace: [], buff_event1: [], skill_event1: [], skill_event2: [], buff_event2: [],
      rounds: [{ round: 1, buff_event1: [], skill_event: events, buff_event2: endEv }] });
  }
  const win = alive(2).length === 0 && alive(1).length > 0;   // hết lượt mà bot còn => thua
  LAST_STATS = st;
  return { actors, bigRounds, win, rounds: r, stats: st, units: U };
}

function buildScript(sim, bg) {
  const result = sim.win ? 1 : 2;
  return {
    result: 0,
    battle_type: 1,
    battle_result_1: {
      battle_id: Date.now(), max_big_round_num: MAX_ROUND,
      battles: [{ batch: 1, actors: sim.actors, skill_event: [], big_rounds: sim.bigRounds, skill_event2: [], def_hurm: 0,
        atk_trainer_treasure: {}, def_trainer_treasure: {}, atk_batch_info: {}, def_batch_info: {}, result }],
      stat: [], result, bg_map: bg || 'bg_101', atk_icon: { face_id: 1, frame_id: 0 }, def_icon: { face_id: 1, frame_id: 0 },
      guide_group_list: [], show_flag: 0 },
    battle_result_2: { result: 0, actors: [], rounds: [] },
  };
}

module.exports = { makeEnemyTeam, simulate, buildScript, MAX_ROUND, TB, CFG, registerFx, fxOf, setRng, strike, mkUnit, skillInfo, FXE, TG, SX, lastStats: () => LAST_STATS };
