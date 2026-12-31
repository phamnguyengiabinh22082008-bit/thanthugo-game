// Thần Thú GO – đời 2024 TRONG TRẬN: 9 bộ Chiến Giáp (armour_upStar_json) và 2 Chiến Thuật đang mở (strategy_skill_up_json, strategy_star_up_json).
// battle.js gọi các mốc bên dưới. Nộ trong bảng gốc thang 1000, trong server thang 100 (500 nộ = 50).
// Chỗ bảng gốc không ghi rõ thì TỰ ĐẶT, đánh dấu [tự đặt].
// Hiệu ứng phụ phát với show_stage 4 để client không vẽ nhầm thành đòn đánh (xem ghi chú trong origin_skills.js).
const HP_CAP = 2.5;        // [tự đặt] đòn tính theo % máu đánh lên boss không quá 250% công (bảng gốc chỉ ghi trần này cho Rayquaza)
const MIN_HPMAX = 0.1;     // [tự đặt] Rayquaza giảm máu tối đa không quá 90%
// Xác suất chiêu phụ theo nghề: 20% gốc, Công +60%, Kỹ +20% (skill_passivity 40004, 40010)
const SMALL = { 1: 0.8, 2: 0.2, 3: 0.4 };
const B = { shuriken: 1200201, iron: 1200401, stun: 1200402, fire: 10309, statik: 1200101, healBan: 15003, mist: 1200503, dmgDown: 1200505, redDown: 1200508, dmgDown5: 1200513, redDown5: 1200512,
  atkDown: 1200701, atkUp: 1200304, spdUp: 1200306, critUp: 1200307, redUp: 1200509, mark: 800000, defStrat: 1020000 };

function make(env) { // { FXE, TG, O4, R, clamp, CFG }
  const { FXE, TG, O4, R, clamp, CFG } = env, MAX = CFG.angerMax;
  let U = [], ST = {}, queue = [], delayed = [], endAnger = [], teams = {}, pvp = false, now = 0;

  // ----- tiện ích -----
  const foesOf = u => U.filter(x => x.camp !== u.camp && x.hp > 0), matesOf = u => U.filter(x => x.camp === u.camp && x.hp > 0);
  const pick1 = l => l[Math.floor(R() * l.length)];
  const power = u => Math.max(u.atk, u.spatk);
  const st = (u, kind) => (u.st || []).find(s => s.kind === kind && s.rounds > 0);
  const stat = (t, key, sub, pct, rounds, max, src, eff, o) => FXE.add(t, Object.assign({ key: 'a24' + key + ':' + src.index, kind: 'stat', sub, rounds, max, pos: pct > 0, src: src.index, stage: 4, data: { pct } }, o || {}), eff);
  const last = t => (t._acted === now ? 2 : 1);   // hiệu ứng "1 hiệp" chờ lượt kế của mục tiêu: đã đánh trong hiệp này thì giữ sang hiệp sau
  // sát thương phụ có tính giáp và tăng/giảm sát thương, không bạo
  function hitVal(u, t, mult, spec) {
    const a = FXE.view(u), d = FXE.view(t), A = spec ? a.spatk : a.atk, D = spec ? d.spdef : d.def;
    return A * mult * (A / (A + D * CFG.defK)) * Math.max(0.01, 1 + (a.boost + (spec ? a.sBoost : a.pBoost)) / 10000) * Math.max(CFG.reduceFloor, 1 - (d.red + (spec ? d.sRed : d.pRed)) / 10000);
  }
  const hpHit = (u, t, val) => (t.boss ? Math.min(val, HP_CAP * power(u)) : val);
  function dmg(u, t, amt, eff, o) {
    amt = Math.round(amt); if (amt < 1 || t.hp <= 0) return 0;
    const n = FXE.hurt(t, amt, eff, 0, Object.assign({ stage: 4, allUnits: U, onLethal: (x, ef) => O4.onLethal(x, U, ef) }, o || {}));
    u.statDmg += n; t.statTank += n; if (u.camp === 1) ST.dmgMine += n; else ST.dmgEnemy += n;
    return n;
  }
  function heal(by, t, amt, eff) { const n = FXE.heal(t, amt, eff, null, 4); by.statHeal += n; return n; }
  function slay(u, t, eff) { // chém gục, bỏ qua Bất Khuất, giam cầm và khiên
    t.st = (t.st || []).filter(s => s.kind !== 'undying' && !(s.kind === 'ctl' && s.sub === 'prison'));
    const n = FXE.hurt(t, t.hp, eff, CFG.flags.crit, { stage: 4, bypassShield: true, noGuard: true }); u.statDmg += n; t.statTank += n; if (u.camp === 1) ST.dmgMine += n; else ST.dmgEnemy += n;
  }

  // ----- vào trận -----
  function init(u, t) {
    const e = t.e24 || {}; u.e24 = e;
    const s = +e.armor || 0;
    if (!s || t.sk || !PETS[u.hid]) return;
    const o = u.ar = { hid: u.hid, s, small: SMALL[u.career] || 0.2, up: [], crits: {}, casts: 0, extraRound: 0, rage: 0, gain: 0, gainUntil: 0, prey: null, bonus: 0 };
    const h = u.hid;
    u.sk = Object.assign({}, u.sk, { small: ((h === 150 || h === 188 || ([146, 155, 157].includes(h) && s >= 3)) ? 343000 : 303000) + h });
    if (h === 150 || (h === 155 && s >= 3)) u.sk.normal = 143000 + h;
    if ([150, 155, 188].includes(h)) u.sk.big = 243000 + h;
    if (h === 188) o.first = true;                       // chiêu phụ đầu tiên chắc chắn tung
  }
  function begin(U0, ST0, opt) {
    U = U0; ST = ST0; queue = []; delayed = []; endAnger = []; now = 0; pvp = !!opt.pvp; teams = { 1: opt.strat1, 2: opt.strat2 };
    FXE.setHook(onRemove);
    U.forEach(u => { u._acted = 0; u.hpMax0 = u.hpMax; });
    [1, 2].forEach(c => {
      const s = teams[c]; if (!s || !s.skill) { teams[c] = null; return; }
      U.filter(u => u.camp === c).forEach(u => {
        const hp = (s.type === 1 && s.star >= 3 ? 0.05 : 0) + (s.type === 2 && s.star >= 5 ? 0.1 : 0);
        if (hp) { u.hpMax = Math.round(u.hpMax * (1 + hp)); u.hp = Math.round(u.hp * (1 + hp)); u.hpMax0 = u.hpMax; }
        if (s.type === 1 && s.star >= 1 && !pvp) u.boost += 500;                                        // PVE: +5% sát thương
        if (s.type === 1 && s.star >= 5) { u.atk = Math.round(u.atk * 1.1); u.spatk = Math.round(u.spatk * 1.1); }
      });
    });
    U.forEach(u => {
      const o = u.ar; if (!o) return;
      if (o.hid === 146 && o.s >= 5) { u.anger = Math.min(MAX, u.anger + 50); FXE.add(u, { key: 'a24spd', kind: 'stat', sub: 'speed', rounds: 1, max: 1, pos: true, src: u.index, data: { value: 10 } }, null); }
      if (o.hid === 155) FXE.add(u, { key: 'a24spd', kind: 'stat', sub: 'speed', rounds: 1, max: 1, pos: true, src: u.index, data: { value: 20 } }, null);
      if (o.hid === 150 && o.s >= 3) { stat(u, 'opD', 'boost', -50, 3, 1, u, null, { noDispel: true }); stat(u, 'opR', 'red', 50, 3, 1, u, null, { noDispel: true }); }
    });
  }

  // ----- 9 bộ Chiến Giáp: chiêu thay đổi (skill_instead_2) và hiệu ứng thêm -----
  const eff1 = (mult, spec, k, effects, n) => ({ mult, spec, target: { k, n: n || 0 }, effects: effects || [] });
  const PETS = {
    146: { // Rayquaza
      small: s => (s >= 3 ? eff1(1.2, true, 'a24_front3', [{ k: 'drain', pct: 15 }], 3) : eff1(1.2, true, 'single', [{ k: 'drain', pct: 30 }], 1)),
      after(u, a, x) {
        if (x.ult) { if (u.ar.s >= 3) u.ar.up.push({ v: 0.8, until: now + 3 }); return; }
        x.landed.forEach(h => {
          const t = h.t; if (t.hp <= 0) return;
          if (x.kind === 'small' && u.ar.s >= 3) dmg(u, t, Math.min(t.hp * 0.05, HP_CAP * a.vu.spatk), x.eff);
          if (t.hp > 0 && !t.boss && (t.st || []).some(s => s.kind === 'dot' && s.src === u.index && s.rounds > 0)) {   // đang mang dấu của Tuyệt Kỹ
            const old = t.hpMax, nm = Math.max(Math.round(t.hpMax0 * MIN_HPMAX), Math.round(old * (t.career === 2 ? 0.88 : 0.94))); if (nm >= old) return;
            const h0 = t.hp; t.hpMax = nm; t.hp = Math.min(t.hp, nm);
            x.eff.push({ index: t.index, show_stage: 4, buff_change: [], attr_change: [{ index: t.index, attr_type: 1, change_flag: 0, value_change: nm - old, value: nm }, { index: t.index, attr_type: 27, change_flag: 0, value_change: t.hp - h0, value: t.hp }] });
          }
        });
      },
    },
    147: { // Groudon
      small: () => eff1(1.45, false, 'lowhp', [], 1),
      before(u, x) { if (x.ult && u.ar.s >= 5) { (u.st || []).filter(s => /^a24gr/.test(s.key)).forEach(s => FXE.remove(u, s, x.eff, 4)); u.ar.gainUntil = 0; } },
      after(u, a, x) {
        const o = u.ar;
        if (x.ult) {
          x.landed.forEach(h => { const t = h.t; if (t.hp <= 0) return;
            stat(t, 'gA', 'atk', -60, 3, 1, u, x.eff, { id: B.atkDown }); stat(t, 'gS', 'spatk', -60, 3, 1, u, null);
            delayed.push({ u, t, at: now + 1, mult: 1.2, spec: false }); });
          if (o.s >= 3 && x.killed) o.bonus += 50;
          if (o.s >= 5) { const k = x.killed ? 0.5 : 1; stat(u, 'grD', 'boost', -60 * k, 3, 1, u, x.eff, { noDispel: true, id: B.dmgDown }); stat(u, 'grR', 'red', 60 * k, 3, 1, u, x.eff, { noDispel: true, id: B.redUp }); o.gain = 30 * k; o.gainUntil = now + 3; o.gainFrom = u._turn; }
        }
        if (o.gainUntil > now && o.gainFrom !== u._turn) o.bonus += o.gain;
        if (o.s >= 3) { const m = x.landed.find(h => h.t.hp > 0 && h.t.camp !== u.camp); o.prey = m ? m.t : null; }
      },
    },
    150: { // Ho-Oh
      normal: () => eff1(1, true, 'single', [], 1), small: () => eff1(1, true, 'line', [], 2), ult: () => eff1(1.45, true, 'a24_row4', [], 4),
      after(u, a, x) {
        if (x.kind === 'normal') return;
        x.landed.forEach(h => {
          const t = h.t; if (t.hp <= 0) return;
          if (x.ult ? (u.ar.row || []).includes(t) : R() < 0.5) FXE.setAnger(t, -25, x.eff, MAX);
          const key = 'a24fire:' + u.index;
          if ((t.st || []).some(s => s.key === key && s.rounds > 0)) { const n = dmg(u, t, firePer(u, t), x.eff); if (n > 0) heal(u, u, n * 0.4, x.eff); }   // trúng kẻ đã dính Lửa Thánh: đốt ngay 1 tầng
          if (t.hp <= 0) return;
          FXE.add(t, { key, kind: 'dot', sub: 'sacred', id: B.fire, rounds: 5, max: 3, stacks: 1, pos: false, src: u.index, stage: 4, data: { per: firePer(u, t), healPct: 40 } }, x.eff);
          stat(t, 'fireH', 'healRecv', -20, 5, 3, u, null);
        });
        if (x.ult && u.ar.s >= 5) u.ar.bonus += 30;
      },
    },
    155: { // Greninja
      normal: s => (s >= 3 ? eff1(1, false, 'a24_back1', [], 1) : null), small: s => eff1(1.35, false, s >= 3 ? 'a24_back1' : 'single', [], 1), ult: () => eff1(1.35, false, 'all'),
      before(u, x) { const o = u.ar; o.rage = 0; if (o.s >= 3 && o.used && !x.ult && !x.depth) { o.rage = u.anger / MAX; if (u.anger > 0) FXE.setAnger(u, -u.anger, x.eff, MAX); } },   // Tuyệt Kỹ dùng rồi mới bắt đầu đốt nộ [tự đặt]
      after(u, a, x) {
        const o = u.ar;
        if (x.ult) {
          x.landed.forEach(h => { if (h.t.hp <= 0) return;
            FXE.add(h.t, { key: 'a24shur:' + u.index, kind: 'shuriken', id: B.shuriken, rounds: 10, max: 1, pos: false, noDispel: true, src: u.index, stage: 4 }, x.eff);
            stat(h.t, 'shurC', 'critRes', -25, 10, 1, u, null, { noDispel: true }); });
          o.used = true; u.ultCd = 99; o.up.push({ v: 0.5, until: now + 9 }); return;
        }
        if (x.kind === 'small') o.up.push({ v: 0.2, until: now + 3 });
        x.landed.forEach(h => {
          const t = h.t, k = t.index, had = o.crits[k] || 0;
          if (h.res.crit) { o.crits[k] = had + 1; if (o.s >= 3 && !x.depth && t.hp > 0) dmg(u, t, hpHit(u, t, t.hpMax * 0.06), x.eff); }
          if (o.s >= 5 && had >= 4 && t.hp > 0 && !t.boss && t.hp / t.hpMax < 0.9) slay(u, t, x.eff);
        });
      },
      extra(u, x) { const o = u.ar; if (o.s >= 3 && !x.ult && o.extraRound !== now && x.landed.some(h => h.res.crit)) { o.extraRound = now; return { sid: u.sk.normal, target: { k: 'line', n: 2 } }; } },
    },
    157: { // Pikachu
      small: s => eff1(1.25, true, s >= 3 ? 'lowhp' : 'single', [], 1),
      after(u, a, x) {
        x.landed.forEach(h => {
          const t = h.t; if (t.hp <= 0) return;
          if (x.ult) return void stat(t, 'pikaB', 'healRecv', -100, 2, 1, u, x.eff, { id: B.healBan });
          if (x.kind === 'small') dmg(u, t, hpHit(u, t, t.hp * 0.06), x.eff);
          if (u.ar.s >= 5 && t.hp > 0) FXE.add(t, { key: 'a24static:' + u.index, kind: 'static', id: B.statik, rounds: last(t), max: 1, pos: false, src: u.index, stage: 4 }, x.eff);
        });
      },
      extra(u, x) { if (x.kind !== 'small') return null; if (u.ar.s >= 3) return { sid: u.sk.small }; return x.killed ? { sid: u.sk.normal } : null; },
    },
    167: { // Giratina
      small: () => eff1(1.35, true, 'single', [], 1), ultMod: b => ({ effects: b.sx.effects.filter(e => e.k !== 'ignore_def').concat([{ k: 'ignore_def', pct: 60 }]) }),
      after(u, a, x) {
        const o = u.ar;
        if (x.kind === 'small' && o.s >= 3) { x.landed.forEach(h => { if (h.t.hp > 0) dmg(u, h.t, hpHit(u, h.t, (h.t.hpMax - h.t.hp) * 0.15), x.eff); }); FXE.setAnger(u, 25, x.eff, MAX); }
        if (!x.ult) return;
        x.landed.forEach(h => { const t = h.t; if (t.hp <= 0) return;
          stat(t, 'girB', 'healRecv', -100, 2, 1, u, x.eff, { id: B.healBan });
          if (o.s >= 5) { if (!t.boss && t.hp / t.hpMax < 0.35) slay(u, t, x.eff); else dmg(u, t, hitVal(u, t, 1, true), x.eff); } });
        const dead = x.hits.filter(h => h.t.hp <= 0).map(h => h.t);
        if (dead.length && o.s >= 3) {
          [...new Set(dead.flatMap(d => TG.crossOf(d, foesOf(u))))].forEach(t => dmg(u, t, hitVal(u, t, 1.5, true), x.eff));
          stat(u, 'girS', 'spatk', 10, 99, 99, u, x.eff, { noDispel: true });
        }
      },
      extra(u, x) { return x.ult ? { sid: u.sk.big, ult: true, mul: x.killed ? (u.ar.s >= 3 ? 1.2 : 1) : 0.5 } : null; },   // không hạ gục cũng tung lại, 50% sát thương; 3 sao hạ gục thì lần sau 300%
    },
    176: { // Flash Charizard
      small: () => eff1(1.2, false, 'single', [], 1), ultMod: () => ({ mult: 1.35 }),
      before(u, x) { u.ar.pc = x.ult && (u.st || []).some(s => s.kind === 'stat' && s.sub === 'ultBoost' && s.rounds > 0); },   // đang có Cái Giá Của Sức Mạnh
      after(u, a, x) {
        if (!x.ult) return;
        x.landed.forEach(h => { if (h.t.hp > 0 && h.t.career === 2) dmg(u, h.t, hpHit(u, h.t, h.t.hpMax * 0.08), x.eff); });
        if (!u.ar.pc) return;
        const top = l => l.slice().sort((p, q) => power(q) - power(p)).slice(0, 2);
        if (u.ar.s >= 3) top(matesOf(u).filter(f => f !== u)).forEach(f => {
          FXE.setAnger(f, 20, x.eff, MAX); stat(f, 'chA', 'atk', 20, 3, 1, u, x.eff, { id: B.atkUp }); stat(f, 'chS', 'spatk', 20, 3, 1, u, null);
          FXE.add(f, { key: 'a24chV', kind: 'stat', sub: 'speed', id: B.spdUp, rounds: 3, max: 1, pos: true, src: u.index, stage: 4, data: { value: 10 } }, x.eff); stat(f, 'chC', 'critInt', 30, 3, 1, u, x.eff, { id: B.critUp }); });
        if (u.ar.s >= 5) top(foesOf(u)).forEach(t => endAnger.push({ t, v: -20 }));
      },
    },
    179: { // Flash Blastoise
      small: () => eff1(1.2, false, 'single', [{ k: 'stat', who: 'self', stat: 'pRed', pct: 20, rounds: 2, max: 1, chance: 1 }], 1),
      after(u, a, x) {
        if (!x.ult) return;
        TG.col(matesOf(u), 'back').forEach(f => {
          if (st(f, 'iron') && u.ar.s >= 3) ironHeal(f, u, x.eff);                                      // chồng thêm Giáp Sắt cũng hồi máu
          FXE.add(f, { key: 'a24iron', kind: 'iron', id: B.iron, rounds: 2, max: 1, pos: true, src: u.index, stage: 4, data: { s: u.ar.s } }, x.eff);
          stat(f, 'ironC', 'critRes', 25, 2, 1, u, null);
        });
      },
    },
    188: { // Psyduck
      small: () => eff1(1, true, 'a24_ffb', [{ k: 'ctl', ctl: 'confuse', chance: 0.5, rounds: 2 }]),
      ult: () => eff1(1.65, true, 'a24_ffb', [{ k: 'dmg_bonus', cond: 'target_ctl', pct: 50 }, { k: 'ctl', ctl: 'confuse', chance: 0.5, rounds: 2 }]),
      after(u, a, x) {
        if (x.kind === 'normal' || x.depth) return;
        const o = u.ar; if (x.kind === 'small') o.first = false;
        if (o.s < 5) return;
        heal(u, u, a.vu.spatk, x.eff);
        if (o.casts >= 3) { const t = foesOf(u).sort((p, q) => power(q) - power(p))[0]; if (t) mist(u, t, x.eff); }
        o.casts++;
      },
    },
  };

  const fireUp = u => (u.ar.s >= 3 ? (now >= 11 ? 0.7 : now >= 4 ? 1 : 0) : 0);
  const firePer = (u, t) => hitVal(u, t, 0.9, true) * (1 + fireUp(u));
  const mist = (by, t, eff) => FXE.add(t, { key: 'a24mist', kind: 'mist', id: B.mist, rounds: last(t), max: 3, stacks: 1, pos: false, src: by.index, stage: 4 }, eff);
  const ironHeal = (t, by, eff) => heal(by, t, by.hpMax * 0.1 * (1 + Math.max(0, 1 - t.hp / t.hpMax)), eff);

  function kindOf(u, sid) { return sid === u.sk.big ? 'ult' : sid === u.sk.small ? 'small' : sid === u.sk.normal ? 'normal' : null; }
  function info(u, sid, base) {
    const o = u.ar; if (!o) return null;
    const kind = kindOf(u, sid), P = PETS[o.hid]; if (!kind) return null;
    const b = base(sid), d = P[kind] && P[kind](o.s);
    if (d) return Object.assign({}, b, { id: sid, mult: d.mult, spec: d.spec, dmg: true, heal: false, sx: { id: sid, target: d.target, effects: d.effects } });
    const m = kind === 'ult' && P.ultMod ? P.ultMod(b) : null; if (!m) return null;
    return Object.assign({}, b, m.mult ? { mult: m.mult } : {}, { sx: Object.assign({}, b.sx, m.effects ? { effects: m.effects } : {}) });
  }
  function pickSmall(u, ult, forced, g) {
    const o = u.ar; if (!o || ult || forced || !g.ult) return null;                                    // câm lặng, chế giễu, hỗn loạn: chỉ đánh thường
    o.up = o.up.filter(x => x.until >= now);
    return o.first || R() < o.small + o.up.reduce((a, x) => a + x.v, 0) ? u.sk.small : null;
  }
  // chọn mục tiêu riêng của Chiến Giáp; trả null thì battle.js chọn như thường
  function targets(u, sx, foes, forced) {
    const o = u.ar; if (!o || (forced && forced.length)) return null;
    const x = u._arx; if (x && x.target) return TG.pick(x.target, foes, { caster: u });
    if (o.hid === 147 && o.s >= 3) return o.prey && o.prey.hp > 0 ? [o.prey] : TG.pick(sx.target, foes, { caster: u, noTaunt: true });
    const shuffle = l => l.map(v => [R(), v]).sort((p, q) => p[0] - q[0]).map(v => v[1]);
    switch (sx.target.k) {
      case 'a24_front3': return shuffle(TG.col(foes, 'front')).concat(shuffle(TG.col(foes, 'back'))).slice(0, 3);
      case 'a24_back1': return TG.pick({ k: 'col', col: 'back', n: 1 }, foes, { caster: u });
      case 'a24_row4': { const row = TG.pick({ k: 'line' }, foes, { caster: u }); o.row = row; return row.concat(shuffle(foes.filter(f => !row.includes(f))).slice(0, 4 - row.length)); }
      case 'a24_ffb': { const f = TG.pick({ k: 'col', col: 'front' }, foes, { caster: u }), b = foes.filter(t => !TG.isFront(t.pos) && TG.lineOf(t.pos) === TG.lineOf(u.pos)); return [...new Set(f.concat(b))]; }
      default: return null;
    }
  }
  const noTaunt = u => !!(u.ar && u.ar.hid === 147 && u.ar.s >= 3);

  // ----- từng đòn -----
  function before(u, sid, ult, depth, eff) { const P = u.ar && PETS[u.ar.hid]; if (P && P.before) P.before(u, { kind: kindOf(u, sid), ult, depth, eff }); }
  // trả { vu, mul, miss } trước khi tính sát thương lên t
  function tune(u, t, vu) {
    const r = { vu, mul: 1, miss: false }, m = st(u, 'mist');
    if (m && R() < clamp(0.25 + 0.2 * (m.stacks - 1), 0, 0.95)) { r.miss = true; return r; }          // Sương Điện Tử: 25%, mỗi tầng thêm +20%
    const o = u.ar; if (!o) return r;
    if (o.rage) r.mul *= 1 + Math.min(1, o.rage);
    if (u._arx && u._arx.mul) r.mul *= u._arx.mul;
    if (o.hid === 155 && o.s >= 3 && st(t, 'shuriken')) r.vu = Object.assign({}, vu, { crit: vu.crit + 2500, critInt: vu.critInt + 2500 });
    return r;
  }
  // Giáp Sắt 5 sao: đồng đội bị đòn liên kích thì tiêu Giáp Sắt để né
  function guard(u, t, depth, eff) {
    const s = depth && u.camp !== t.camp && st(t, 'iron'); if (!s) return false;
    const by = U.find(x => x.index === s.src); if (!by || by.hp <= 0 || s.data.s < 5) return false;
    FXE.remove(t, s, eff, 4); return true;
  }
  const ironOf = t => st(t, 'iron');
  function ironDeath(u, s) { if (u.hp > 0 && s) (u.pendingCtl = u.pendingCtl || []).push({ src: U.find(x => x.index === s.src) || u, def: { kind: 'ctl', sub: 'stun', id: B.stun, rounds: 1, max: 1, pos: false, src: s.src, stage: 4 } }); }
  function struck(t) { // Chiến Thuật Phòng Thủ: mỗi lần bị đánh cứng thêm, giữ hết trận
    const s = teams[t.camp]; if (!s || s.type !== 2 || t.hp <= 0) return;
    if (s.star >= 1 && (t._sc || 0) < 3) { t._sc = (t._sc || 0) + 1; t.critRes += 500; }
    if (s.star >= 3 && (t._sr || 0) < 5) { t._sr = (t._sr || 0) + 1; t.pRed += 300; t.sRed += 300; }
  }
  function after(a, sid, ult, depth) {
    const { u, hits, eff } = a, landed = hits.filter(h => !h.res.dodge);
    // Phi Tiêu của Greninja: ai trong đội đánh bạo lên kẻ mang Phi Tiêu cũng kéo theo 100% công vật lý, mỗi địch 1 lần/hiệp
    landed.forEach(h => { const s = h.res.crit && h.t.hp > 0 && st(h.t, 'shuriken'); if (!s || s.used === now) return; const g = U.find(x => x.index === s.src); if (!g || g.hp <= 0 || g.camp !== u.camp) return; s.used = now; dmg(g, h.t, hitVal(g, h.t, 1, false), eff); });
    const P = u.ar && PETS[u.ar.hid]; if (!P || !P.after || u.hp <= 0) return;
    P.after(u, a, { kind: kindOf(u, sid), ult, depth, eff, hits, landed, killed: hits.filter(h => h.t.hp <= 0).length });
  }
  // đòn thêm; trả { sid, ult, target, mul } hoặc null. Đòn thêm không sinh thêm đòn nữa
  function extra(u, sid, ult, hits) {
    const P = u.ar && PETS[u.ar.hid]; if (!P || !P.extra || u.hp <= 0 || !foesOf(u).length) return null;
    return P.extra(u, { kind: kindOf(u, sid), ult, landed: hits.filter(h => !h.res.dodge), killed: hits.filter(h => h.t.hp <= 0).length }) || null;
  }
  function angerBonus(u) { const o = u.ar; if (!o || !o.bonus) return 0; const v = o.bonus; o.bonus = 0; return v; }

  // ----- khống chế, Giáp Sắt mất đi -----
  function onRemove(t, s) {
    if (t.hp <= 0) return;
    if (s.kind === 'iron') {
      (t.st || []).filter(x => x.key.startsWith('a24ironC')).forEach(x => FXE.remove(t, x, null));
      const by = U.find(x => x.index === s.src); if (by && s.data.s >= 3) queue.push(eff => ironHeal(t, by, eff));
    }
    if (s.kind !== 'ctl' || s.noDispel) return;
    const cleared = s.rounds > 0;                                                                     // còn hiệp mà mất = bị xóa sớm
    U.filter(p => p.ar && p.ar.hid === 188 && p.ar.s >= 3 && p.hp > 0 && p.camp !== t.camp).forEach(p => queue.push(eff => {
      if (t.hp > 0) { stat(t, 'psyD', 'boost', -5, 99, 15, p, eff, { noDispel: true, id: B.dmgDown5 }); stat(t, 'psyR', 'red', -5, 99, 15, p, eff, { noDispel: true, id: B.redDown5 }); }
      if (!cleared) return;
      const foes = foesOf(p), back = TG.col(foes, 'back'), front = TG.col(foes, 'front');
      if (back.length) { mist(p, pick1(back), eff); const b = pick1(back); FXE.setAnger(b, -55, eff, MAX); stat(b, 'psyB', 'boost', -35, 2, 2, p, eff, { id: B.dmgDown }); }
      if (front.length) { const f = pick1(front); stat(f, 'psyH', 'healRecv', -50, 2, 2, p, eff); stat(f, 'psyF', 'red', -35, 2, 2, p, eff, { id: B.redDown }); }
    }));
  }
  const flush = eff => { for (let i = 0; i < 40 && queue.length; i++) queue.shift()(eff); };

  // ----- mốc theo lượt và theo hiệp -----
  const toBuffEv = l => l.map(x => ({ index: x.index, buff_index: 0, buff_id: 1, remain_round: 0, attr_change: x.attr_change || [], buff_change: x.buff_change || [] }));
  // Tĩnh Điện của Pikachu phát trước khi mục tiêu hành động; trả danh sách sự kiện hoặc null
  function turnBegin(u) {
    u._turn = (u._turn || 0) + 1;
    const l = (u.st || []).filter(s => s.kind === 'static' && s.rounds > 0); if (!l.length) return null;
    const eff = [];
    l.forEach(s => { const p = U.find(x => x.index === s.src); if (u.hp > 0) FXE.remove(u, s, eff, 4); if (!p || u.hp <= 0) return; dmg(p, u, hitVal(p, u, 1, true), eff); if (u.hp > 0) FXE.setAnger(u, -10, eff, MAX); });
    return toBuffEv(eff);
  }
  function actionEnd(u, eff, acted) {
    u._acted = now;
    const m = st(u, 'mist'); if (m && u.hp > 0) FXE.remove(u, m, eff, 4);
    (u.st || []).filter(s => s.key.startsWith('a24psyG')).forEach(s => FXE.remove(u, s, eff, 4));       // Psyduck: giảm sát thương chỉ giữ tới khi hành động
    const s = teams[u.camp];
    if (acted && s && s.type === 1 && u.hp > 0) FXE.add(u, { key: 'a24mark', kind: 'mark', id: B.mark, rounds: 99, max: 99, stacks: 1, pos: true, noDispel: true, src: u.index, stage: 4 }, eff);
    flush(eff);
  }
  function roundStart(r, eff) {
    now = r;
    U.forEach(u => {
      if (u.hp <= 0) return;
      if (u.ar && u.ar.hid === 188 && u.ar.s >= 5) stat(u, 'psyG', 'red', 30, 1, 1, u, eff, { id: B.redUp, noDispel: true });
      if (u.ar && u.ar.hid === 150) U.forEach(t => (t.st || []).filter(s => s.key === 'a24fire:' + u.index).forEach(s => { s.data.per = firePer(u, t); }));
    });
  }
  // Chiến Thuật Phòng Thủ: đầu trận toàn đội được giảm sát thương 4 nấc, mỗi hiệp mất 1 nấc
  function sceneStart(r) {
    if (r !== 1) return [];
    return [1, 2].filter(c => teams[c] && teams[c].type === 2).map(c => {
      const lv = teams[c].skill, mem = U.filter(u => u.camp === c && u.hp > 0), eff = [];
      mem.forEach(u => FXE.add(u, { key: 'a24def', kind: 'stat', sub: 'red', id: B.defStrat + lv, rounds: 99, max: 4, stacks: 4, pos: true, noDispel: true, src: u.index, stage: 2, data: { pct: 5 + lv } }, eff));
      return { index: mem.length ? [mem[0].index] : [], skill_id: 1101000 + lv, event: eff, relive: [], flag: 0 };
    });
  }
  function roundEnd(r, endEv) {
    const eff = [];
    delayed.filter(d => d.at === r).forEach(d => { if (d.t.hp > 0) dmg(d.u, d.t, hitVal(d.u, d.t, d.mult, d.spec), eff); }); delayed = delayed.filter(d => d.at > r);
    endAnger.forEach(x => { if (x.t.hp > 0) FXE.setAnger(x.t, x.v, eff, MAX); }); endAnger = [];
    U.forEach(u => { const s = (u.st || []).find(x => x.key === 'a24def'); if (!s || u.hp <= 0) return; s.stacks--; if (s.stacks <= 0) FXE.remove(u, s, eff, 4); });
    flush(eff);
    endEv.push(...toBuffEv(eff));
  }
  // Chiến Thuật Tấn Công: cuối mỗi 3 hiệp nổ toàn bộ dấu
  function sceneEnd(r) {
    if (r % 3) return [];
    const out = [];
    [1, 2].forEach(c => {
      const s = teams[c]; if (!s || s.type !== 1) return;
      const mem = U.filter(u => u.camp === c && u.hp > 0), foes = U.filter(u => u.camp !== c && u.hp > 0); if (!mem.length || !foes.length) return;
      const marks = mem.map(u => (st(u, 'mark') || { stacks: 0 }).stacks), n = marks.reduce((x, y) => x + y, 0); if (!n) return;
      const avg = mem.reduce((x, u) => x + FXE.view(u).spatk, 0) / mem.length, val = n * (5 + s.skill) / 100 * avg * (pvp ? 1 : s.star >= 5 ? 2 : s.star >= 3 ? 1.5 : 1), eff = [];
      foes.forEach(t => { const real = FXE.hurt(t, val, eff, 0, { stage: 2, noGuard: true, onLethal: (x, ef) => O4.onLethal(x, U, ef) }); t.statTank += real; mem.forEach((u, i) => { u.statDmg += real * marks[i] / n; }); if (c === 1) ST.dmgMine += real; else ST.dmgEnemy += real; });
      mem.forEach(u => { const m = st(u, 'mark'); if (m) FXE.remove(u, m, eff, 4); });
      ST.stratDmg = (ST.stratDmg || 0) + val * foes.length;
      out.push({ index: [mem[0].index], skill_id: 1102000 + s.skill, event: eff, relive: [], flag: 0 });
    });
    return out;
  }
  // thông tin cho client: hình Chiến Giáp / da dị giới / thần khí của từng pet, thẻ Chiến Thuật của mỗi bên
  const actor = u => { const e = u.e24 || {}; return { fusion_id: e.fusion || 0, fusion_is_hide: e.hide ? 1 : 0, ancient_god_id: e.god || 0, armor_id: u.ar ? e.armorId || 0 : 0 }; };
  const batch = s => (s && s.skill ? { strategy_type: s.type, strategy_skill_id: (s.type === 2 ? 1101000 : 1102000) + s.skill } : {});
  const stratOf = team => { const x = (team || []).find(t => t && t.e24 && t.e24.strat); return x ? x.e24.strat : null; };
  return { init, begin, info, pickSmall, targets, noTaunt, before, tune, guard, ironOf, ironDeath, struck, after, extra, angerBonus, turnBegin, actionEnd, roundStart, sceneStart, roundEnd, sceneEnd, actor, batch, stratOf, PETS };
}
module.exports = { make };
