// Thần Thú GO – đời 2024 TRONG TRẬN: kỹ năng 42 Thần Khí Cổ Đại (hero_ancient_god_star_json, skill_passivity_json) và 5 liên kết (hero_ancient_god_together_json).
// 1xx Truyền Thuyết: chỉ số theo ngưỡng máu. 2xx Chí Tôn: phần bị động của 3xx. 3xx Thần Thoại: bị động + chủ động.
// Số liệu theo mốc sao 1, 3, 6, 8, 10, 12, 15. "Hồi chiêu N" = tung lại sau N hiệp nghỉ (bảng gốc: Chiến Thuật Tấn Công hồi 2 = mỗi 3 hiệp).
const LV = [1, 3, 6, 8, 10, 12, 15];
const X = {
  half: [6, 8, 10, 12, 12, 12, 12], up: [4, 6, 8, 10, 12, 15, 18], cr: [8, 10, 12, 14, 16, 18, 20], stat3: [3, 4.5, 6, 7.5, 9, 12, 15],
  301: { mark: [14, 18, 22, 26, 30, 34, 40], dur: [1, 1, 2, 2, 2, 2, 2], cd: [3, 3, 2, 2, 2, 2, 2] },
  302: { atk: [80, 90, 100, 110, 120, 135, 150], lost: [10, 12, 15, 20, 25, 35, 45], dur: [1, 1, 2, 2, 2, 2, 2], cd: [3, 3, 3, 3, 3, 2, 2] },
  303: { cap: [10, 12, 15, 18, 20, 25, 30], steal: [10, 12, 15, 17, 20, 22, 25], cd: [4, 4, 4, 4, 4, 3, 3] },
  304: { per: [3, 3.5, 4, 4.5, 5, 5.5, 6], dur: [1, 1, 2, 2, 2, 3, 3], start: [1, 2, 2, 2, 2, 2, 2], cd: 3 },
  305: { ig: [3, 4, 5, 6, 7, 8.5, 10], anger: [12, 17, 22, 27, 32, 40, 50], back: [15, 17.5, 20, 22.5, 25, 27.5, 30], cd: 3 },
  306: { all: [2, 2.5, 3, 3.5, 4, 4.5, 5], hp: [3, 3.5, 4, 4.5, 5, 6.5, 8], atk: [2, 2.5, 3, 3.5, 4, 5, 6] },
  307: { block: [4, 5, 6, 7, 8, 9, 10], ctl: [6, 7, 8, 9, 10, 12, 15], cut: [3, 3.5, 4, 4.5, 5, 6.5, 8], max: [3, 3, 3, 3, 3, 4, 4], stun: [20, 22, 25, 28, 32, 38, 45] },
  308: { hp: [4, 4.5, 5, 5.5, 6, 7, 8], res: [6, 7, 8, 9, 10, 12, 15], dmg: [8, 10, 12, 14, 16, 18, 20], res2: [10, 11, 12, 13, 14, 16, 18], dur: [1, 1, 1, 1, 1, 2, 2], cd: 3 },
  309: { atk: [3, 4, 5, 6, 8, 10, 12], gb: [8, 10, 12, 14, 16, 18, 20], cut: [40, 42, 45, 48, 50, 55, 60], dur: [2, 2, 2, 2, 2, 3, 3], cd: [3, 3, 2, 2, 2, 2, 2] },
  310: { red: [8, 10, 12, 14, 16, 18, 20], up: [50, 55, 60, 65, 70, 75, 80], cd: [4, 4, 4, 4, 4, 3, 3] },
  311: { gb: [8, 10, 12, 14, 16, 18, 20], dmg: [26, 28, 30, 35, 40, 50, 60], dur: [2, 2, 3, 3, 3, 3, 3], cd: 3 },
  312: { less: [6, 9, 12, 15, 18, 22, 25], burn: [7, 9, 11, 13, 15, 17, 20], burnDur: [1, 1, 1, 1, 1, 2, 2], dur: [1, 1, 2, 2, 2, 2, 2], cd: [3, 3, 2, 2, 2, 2, 2] },
  313: { heal: [5, 6, 7, 8, 9, 12, 15], cross: [45, 50, 55, 60, 65, 70, 80], self: [25, 27.5, 30, 32.5, 35, 37.5, 40], cd: 3 },
  314: { block: [4, 5, 6, 7, 8, 9, 10], red: [2, 3, 4, 5, 6, 7.5, 9], share: [28, 32, 36, 40, 48, 56, 65], heal: [6, 8, 10, 12, 15, 18, 25], dur: [1, 1, 2, 2, 2, 2, 2], cd: [4, 4, 4, 4, 4, 3, 3] },
  315: { base: [5, 6, 7, 8, 9, 12, 15], per: [2, 2.5, 3, 3.5, 4, 4.5, 5], cap: [8, 10, 12, 17.5, 20, 27, 30], cd: [3, 3, 2, 2, 2, 2, 2] },
  316: { up: [2, 3, 4, 5, 6, 7.5, 9], keep: [40, 41, 42, 44, 46, 48, 50], dur: [1, 1, 1, 1, 1, 2, 2], ig: [3, 4, 5, 6, 7, 8, 10] },
  317: { heal: [30, 32, 35, 38, 40, 45, 50], down: [50, 48, 45, 42, 40, 35, 30], dur: [2, 2, 2, 2, 2, 3, 3] },
  318: { crit: [4, 5, 6, 7, 8, 9, 10], s: [3, 3.5, 4, 4.5, 5, 6.5, 8], ig: [3, 4, 5, 6, 7, 8.5, 10], pen: [20, 22, 25, 30, 35, 40, 50], dur: [1, 1, 2, 2, 2, 2, 2], cd: [3, 3, 2, 2, 2, 2, 2] },
};
const PASSIVE_OF = { 201: 303, 202: 302, 203: 301, 204: 304, 205: 305, 206: 306, 207: 307, 208: 308, 209: 309, 210: 310, 211: 311, 212: 312, 213: 313, 214: 314, 215: 315, 216: 316, 217: 317, 218: 318 };
const GROUP = { 301: 1, 312: 1, 315: 1, 304: 2, 308: 2, 318: 2, 302: 3, 305: 3, 316: 3, 303: 4, 309: 4, 311: 4, 310: 5, 313: 5, 314: 5, 306: 9 };   // 9: Đá Sáng Khai Thế tính cho mọi liên kết
// mã chiêu để client hiện thẻ tên thần khí (skill_type 9) và buff phát hình thần khí
const SHOW = { 301: l => (l >= 2 ? 1000109 : 1000108), 302: l => 1000201 + l, 303: l => 1000401 + l, 304: l => 1000601 + l, 305: l => 1000801 + l, 307: () => 1002022, 308: l => 1001701 + l, 309: l => (l >= 2 ? 1004023 : 1004022),
  310: l => 1001201 + l, 311: l => 1001801 + l, 312: l => (l >= 2 ? 1001516 : 1001515), 313: l => 1001001 + l, 314: l => 1005001 + l, 315: l => 1001401 + l, 316: l => 1001901 + l, 317: l => 1001601 + l, 318: l => 1003001 + l };
const MODEL = { 301: 900001, 302: 900002, 303: 900003, 304: 900004, 305: 900005, 313: 900006, 310: 900007, 315: 900008, 312: 900009, 317: 900010, 308: 900011, 311: 900012, 316: 900013, 307: 900014, 318: 900015, 309: 900016, 314: 900017 };
const B = { sun: 901708, sunUp: 901701, hold: 901829, burn: 902501, last: 902624, lock: 902922, moon: 903018, stun: 903015, pen: 904015, cut: 905001, gate: 905029, share: 906001, quiet: 902415 };

function make(env) { // { FXE, TG, O4, R, clamp, CFG, C }
  const { FXE, TG, O4, R, clamp, CFG, C } = env, MAX = CFG.angerMax;
  let U = [], ST = {}, now = 0, post = [];
  const v = (a, l) => (Array.isArray(a) ? a[l] : a);
  const power = u => Math.max(u.atk, u.spatk), alive = c => U.filter(u => u.camp === c && u.hp > 0), foesOf = u => alive(u.camp === 1 ? 2 : 1), matesOf = u => alive(u.camp);
  const pick1 = l => l[Math.floor(R() * l.length)];
  const is = (u, id) => u.gd && u.gd.id === id && u.hp > 0;
  const add = (t, src, key, kind, o, eff) => FXE.add(t, Object.assign({ key: 'g' + key + ':' + src.index, kind, rounds: 1, max: 1, pos: true, src: src.index, stage: 4 }, o), eff);
  const stat = (t, src, key, sub, pct, rounds, eff, o) => add(t, src, key, 'stat', Object.assign({ sub, rounds, pos: pct > 0, data: { pct } }, o || {}), eff);
  const dots = t => (t.st || []).filter(s => s.kind === 'dot' && s.rounds > 0).reduce((a, s) => a + s.stacks, 0);
  const has = (u, key) => (u.st || []).find(s => s.key.startsWith('g' + key + ':') && s.rounds > 0);
  const ready = (u, r) => (r - 1) % (v(X[u.gd.id].cd, u.gd.l) + 1) === 0;
  function dmg(u, t, amt, eff, o) {
    amt = Math.round(amt); if (amt < 1 || t.hp <= 0) return 0;
    const n = FXE.hurt(t, amt, eff, 0, Object.assign({ stage: 4, allUnits: U, onLethal: (x, ef) => O4.onLethal(x, U, ef) }, o || {}));
    u.statDmg += n; t.statTank += n; if (u.camp === 1) ST.dmgMine += n; else ST.dmgEnemy += n; return n;
  }
  function heal(by, t, amt, eff) { const n = FXE.heal(t, amt * (by.healOut || 1), eff, null, 4); by.statHeal += n; return n; }
  // sự kiện "tung thần khí": hiện thẻ tên và hình thần khí, kèm hiệu ứng
  function cast(u, eff) {
    const id = SHOW[u.gd.id] ? SHOW[u.gd.id](u.gd.l) : 0; let ok = false; try { const p = C.get('skill_passivity_json')[id]; ok = !!p && p[4] === 9; } catch {}
    const e = [{ index: u.index, show_stage: 1, attr_change: [], buff_change: [{ buff_index: 60000 + u.index, buff_id: MODEL[u.gd.id] || 900001, remain_round: 0, status: 1 }] }, ...eff];
    return { index: [u.index], skill_id: ok ? id : 1000101, event: e, relive: [], flag: 0 };
  }

  // ----- vào trận -----
  function init(u, t) {
    const e = t.e24 || {}; if (!(+e.god > 0) || t.sk) return;
    const star = Math.max(1, +e.godStar || 1); let l = 0; LV.forEach((s, i) => { if (star >= s) l = i; });
    const id = +e.god, pas = PASSIVE_OF[id] || id; u.gd = { id, pas, l: id < 300 ? Math.min(l, id < 200 ? 3 : 4) : l, sun: 0, held: 0, igCrit: 0, stored: 0 };
    const k = u.gd.l, pc = (key, p) => { u[key] = Math.round(u[key] * (1 + p / 100)); }, hp = p => { u.hpMax = Math.round(u.hpMax * (1 + p / 100)); u.hp = Math.round(u.hp * (1 + p / 100)); }, pt = (key, p) => { u[key] = (u[key] || 0) + Math.round(p * 100); };
    if (id < 200) {
      const val = X.half[k] * 100, old = u.viewHook, key = { 101: ['crit', 1], 102: ['boost', 1], 103: ['critRes', 0], 104: ['block', 0], 105: ['gb', 1], 106: ['red', 1] }[id];
      if (key) u.viewHook = w => { if (old) old(w); const hi = u.hp >= u.hpMax * 0.5; if (key[1] ? hi : !hi) w[key[0]] += val; };
      return;
    }
    switch (pas) {
      case 301: pt('boost', X.up[k]); break;
      case 302: pt('red', X.up[k]); break;
      case 303: { const old = u.viewHook, cap = X[303].cap[k]; u.viewHook = w => { if (old) old(w); w.boost += Math.min(cap, Math.floor(Math.max(0, 1 - u.hp / u.hpMax) * 100 / 2)) * 100; }; break; }
      case 305: hp(X.stat3[k]); break;
      case 306: if (id === 306) { ['crit', 'critRes', 'gb', 'block', 'boost', 'red', 'pBoost', 'sBoost', 'pRed', 'sRed'].forEach(x => pt(x, X[306].all[k])); } hp(X[306].hp[k]); pc('atk', X[306].atk[k]); pc('spatk', X[306].atk[k]); break;
      case 307: pt('block', X[307].block[k]); pt('ctlBoost', X[307].ctl[k]); break;
      case 308: hp(X[308].hp[k]); pt('ctlRes', X[308].res[k]); break;
      case 309: pc('atk', X[309].atk[k]); pc('spatk', X[309].atk[k]); break;
      case 310: pt('critRes', X.cr[k]); break;
      case 311: pt('gb', X[311].gb[k]); break;
      case 313: u.healOut = 1 + X[313].heal[k] / 100; break;
      case 314: pt('block', X[314].block[k]); pt('red', X[314].red[k]); break;
      case 315: pc('spatk', X.stat3[k]); break;
      case 316: pt('boost', X[316].up[k]); pt('red', X[316].up[k]); break;
      case 317: pc('atk', X.stat3[k]); break;
      case 318: pt('crit', X[318].crit[k]); pt('sBoost', X[318].s[k]); break;
      default: break;
    }
  }
  function begin(U0, ST0) {
    U = U0; ST = ST0; now = 0; post = [];
    [1, 2].forEach(c => {
      const mem = U.filter(u => u.camp === c && u.gd && GROUP[u.gd.id]);
      [1, 2, 3, 4, 5].forEach(g => { const l = mem.filter(u => GROUP[u.gd.id] === g || GROUP[u.gd.id] === 9); if (l.length < 3 || !l.some(u => GROUP[u.gd.id] === g)) return;
        l.forEach(u => { (u.gd.link = u.gd.link || {})[g] = 1;
          if (g === 3) { u.heal = (u.heal || 0) + 1000; u.healOut = (u.healOut || 1) + 0.1; }
          if (g === 4) u.spd += 3;
          if (g === 5) FXE.add(u, { kind: 'counter', rounds: 99, max: 1, pos: true, noDispel: true, src: u.index, data: { pct: 100, chance: 1, healPct: 50, maxPerRound: 1 } }, null); }); });
      U.filter(u => u.camp === c && u.gd && u.gd.id === 309).forEach(u => U.filter(x => x.camp === c).forEach(x => { x.gb += X[309].gb[u.gd.l] * 100; }));
    });
    U.forEach(u => { if (is(u, 304)) { u.gd.sun = X[304].start[u.gd.l]; add(u, u, 'sun', 'sun', { id: B.sun, rounds: 99, max: 5, stacks: u.gd.sun, noDispel: true }, null); } });
  }

  // ----- đầu hiệp: trả danh sách sự kiện chiêu -----
  function roundStart(r) {
    now = r; const out = [];
    U.forEach(u => { u.roundHealed = 0; });
    U.forEach(u => {
      const g = u.gd; if (!g || u.hp <= 0 || g.id < 300) return;
      const l = g.l, x = X[g.id], eff = [];
      switch (g.id) {
        case 301: if (ready(u, r)) { stat(u, u, 'mark301', 'none', 0, x.dur[l], eff, { id: 0, pos: true }); g.until = r + x.dur[l] - 1; out.push(cast(u, eff)); } break;
        case 305: if (ready(u, r)) { g.holdAt = r; g.stored = 0; if (g.igCrit < x.ig[l] * 2) g.igCrit += x.ig[l]; add(u, u, 'hold', 'hold', { id: B.hold, rounds: 1, noDispel: true }, eff); out.push(cast(u, eff)); } break;
        case 307: { // Nguyệt Hoa đủ 3 tầng: có thể choáng
          const hit = foesOf(u).filter(t => { const m = has(t, 'moon'); return m && m.src === u.index && m.stacks >= 3; }).filter(t => FXE.tryCtl(u, FXE.view(u), t, FXE.view(t), { ctl: 'stun', chance: x.stun[l] / 100, rounds: 1 }, 1002022, eff, false));
          if (hit.length) { hit.forEach(t => { ST.ctl++; u.statCtl++; const m = has(t, 'moon'); m.stacks--; }); out.push(cast(u, eff)); } break; }
        case 309: if (ready(u, r)) { add(u, u, 'gate', 'gate', { id: B.gate, rounds: 2 }, eff); out.push(cast(u, eff)); } break;
        case 310: if (ready(u, r)) { g.quiet = r; stat(u, u, 'quietR', 'red', x.red[l], 1, eff, { id: B.quiet, noDispel: true }); out.push(cast(u, eff)); } else if (g.quiet === r - 1) stat(u, u, 'quietB', 'boost', x.up[l], 1, eff, { noDispel: true }); break;
        case 311: if (ready(u, r)) { g.until = r + x.dur[l] - 1; out.push(cast(u, eff)); } break;
        case 312: if (ready(u, r)) { g.until = r + x.dur[l] - 1; out.push(cast(u, eff)); } break;
        case 314: if (ready(u, r)) { const t = matesOf(u).filter(m => m !== u).sort((a, b) => power(b) - power(a))[0]; if (t) { g.ward = t.index; g.until = r + x.dur[l] - 1; add(t, u, 'share', 'guard', { id: B.share, rounds: x.dur[l], data: { by: u.index, pct: x.share[l] } }, eff); out.push(cast(u, eff)); } } break;
        case 316: if (r === 1) { const h = Math.max(1, Math.round(u.hp * x.keep[l] / 100)), d = h - u.hp; u.hp = h; eff.push({ index: u.index, show_stage: 4, buff_change: [], attr_change: [{ index: u.index, attr_type: 27, change_flag: 0, value_change: d, value: h }] });
          add(u, u, 'lock', 'hp_lock', { id: B.lock, rounds: x.dur[l], noDispel: true }, eff); g.unlockAt = x.dur[l]; out.push(cast(u, eff)); } break;
        case 318: if (ready(u, r)) { add(u, u, 'pen', 'pen', { id: B.pen + l, rounds: x.dur[l] }, eff); out.push(cast(u, eff)); } break;
        default: break;
      }
    });
    return out;
  }
  // ----- đầu lượt của chính pet: trả sự kiện chiêu -----
  function turnStart(u) {
    const g = u.gd; if (!g || u.hp <= 0 || ![302, 303, 304, 308, 313].includes(g.id) || g.turnR === now) return null;
    g.turnR = now; const l = g.l, x = X[g.id], eff = []; if (!ready(u, now)) return null;
    if (g.id === 302) add(u, u, 'sh', 'shield', { id: 8102, rounds: x.dur[l], data: { amount: Math.round(FXE.view(u).atk * x.atk[l] / 100 + (u.hpMax - u.hp) * x.lost[l] / 100) } }, eff);
    if (g.id === 303) {
      const fs = foesOf(u), t = fs.find(f => TG.isFront(f.pos) && TG.lineOf(f.pos) === TG.lineOf(u.pos)) || fs.find(f => TG.lineOf(f.pos) === TG.lineOf(u.pos)) || fs[0]; if (!t) return null;
      const n = Math.min(t.anger, x.steal[l]); if (n <= 0) return null; FXE.setAnger(t, -n, eff, MAX); FXE.setAnger(u, n, eff, MAX);
    }
    if (g.id === 304) {
      const s = has(u, 'sun'); if (!s || !g.sun) return null;
      stat(u, u, 'sunUp', 'critInt', x.per[l] * g.sun, x.dur[l], eff, { id: B.sunUp + l }); if (g.sun >= 3) g.again = 1; g.sun = 0; FXE.remove(u, s, eff, 4);
    }
    if (g.id === 308) {
      (u.st || []).filter(s => s.kind === 'ctl' && !s.noDispel).forEach(s => FXE.remove(u, s, eff, 4));
      const lost = Math.max(0, 1 - u.hp / u.hpMax);
      stat(u, u, 'zU', 'ultBoost', x.dmg[l], x.dur[l], eff); g.smallUp = { v: x.dmg[l], until: now + x.dur[l] - 1 }; stat(u, u, 'zR', 'ctlRes', Math.min(30, x.res2[l] + lost * (30 - x.res2[l])), x.dur[l], eff);
    }
    if (g.id === 313) { const sp = FXE.view(u).spatk; [u, ...TG.crossOf(u, matesOf(u))].forEach(t => heal(u, t, sp * x.cross[l] / 100, eff)); g.selfHeal = now; }
    return cast(u, eff);
  }
  const onlyNormal = u => is(u, 310) && u.gd.quiet === now;
  function again(u) { if (u.gd && u.gd.again && u.hp > 0) { u.gd.again = 0; return true; } return false; }

  // ----- từng đòn -----
  // trả { vu, mul, pen }: chỉ số người đánh sau khi tính phần bỏ qua của hai bên
  function tune(u, t, vu, nTarget, kind) {
    const a = u.gd, d = t.gd; let w = vu, mul = 1, pen = 0; const set = (k, x) => { if (w === vu) w = Object.assign({}, vu); w[k] = x; };
    if (a) {
      if (a.pas === 304 && nTarget > 1) set('crit', w.crit + X.cr[a.l] * 100);
      if (a.smallUp && a.smallUp.until >= now && kind === 'small') mul *= 1 + a.smallUp.v / 100;
      if (a.link && a.link[1] && dots(t)) mul *= 1.12;
      if (has(u, 'last')) mul *= 1 - X[317].down[a.l] / 100;
      if (has(u, 'pen')) { pen = X[318].pen[a.l] / 100; set('crit', w.crit + t.critRes * X[318].ig[a.l] / 100); if (FXE.shieldOf(t) > 0) mul *= 1 + X[318].ig[a.l] / 100; }
    }
    if (u.igGb) { /* bỏ qua phá giáp chỉ có tác dụng khi bị đánh */ }
    if (d) {
      if (d.igCrit) set('crit', w.crit * (1 - d.igCrit / 100));
      if (d.pas === 312 && dots(u)) mul *= 1 - X[312].less[d.l] / 100;
    }
    if (t.igGb) set('gb', w.gb * (1 - t.igGb / 100));
    return { vu: w, mul, pen };
  }
  function struck(u, t, real, eff) { // t vừa trúng đòn trực tiếp của u
    const g = t.gd; if (!g || u.camp === t.camp) return;
    if (g.id === 305 && g.holdAt === now) g.stored += real;
    if (t.hp <= 0 || u.hp <= 0) return;
    if (g.id === 307) { const x = X[307]; add(u, t, 'moon', 'moon', { id: B.moon, rounds: 99, max: x.max[g.l], pos: false }, eff); stat(u, t, 'moonC', 'crit', -x.cut[g.l], 99, null, { max: x.max[g.l] }); stat(u, t, 'moonR', 'ctlRes', -x.cut[g.l], 99, null, { max: x.max[g.l] }); }
    if (g.id === 312 && g.until >= now) add(u, t, 'burn', 'dot', { sub: 'burn', id: B.burn + g.l, rounds: X[312].burnDur[g.l], pos: false, data: { per: FXE.view(t).atk * X[312].burn[g.l] / 100 } }, eff);
  }
  function after(a, kind, depth) {
    const { u, hits, eff } = a, g = u.gd; if (!g || u.hp <= 0) return;
    const landed = hits.filter(h => !h.res.dodge), crit = landed.some(h => h.res.crit), x = X[g.id];
    if (g.link && g.link[2] && crit) FXE.setAnger(u, 10, eff, MAX);
    if (g.id === 301 && g.until >= now) { const sp = FXE.view(u).spatk; landed.forEach(h => { if (h.t.hp > 0) dmg(u, h.t, sp * x.mark[g.l] / 100, eff); }); }
    if (g.id === 304 && crit && !depth && g.sun < 5) { g.sun++; add(u, u, 'sun', 'sun', { id: B.sun, rounds: 99, max: 5, noDispel: true }, eff); }
    if (g.id === 305 && g.boom > 0) { const n = g.boom; g.boom = 0; landed.forEach(h => { if (h.t.hp > 0) dmg(u, h.t, n / Math.max(1, landed.length), eff); }); }
    if (g.id === 309 && has(u, 'gate')) landed.forEach(h => { if (h.t.hp > 0) stat(h.t, u, 'cut', 'healRecv', -x.cut[g.l], x.dur[g.l], eff, { id: B.cut + g.l }); });
    if (g.id === 311 && g.until >= now && kind !== 'ult') { const fs = foesOf(u), back = TG.col(fs, 'back'), t = fs.length && pick1(back.length ? back : fs); if (t) dmg(u, t, FXE.view(u).atk * x.dmg[g.l] / 100, eff); }
  }
  // Lông Vũ Cầu Vồng: lần chí tử đầu tiên không gục, hồi máu, mấy hiệp sau mới gục
  function onLethal(t) {
    const g = t.gd; if (!g || g.id !== 317 || g.used) return false;
    g.used = 1; const l = g.l, d = X[317].dur[l]; g.dieAt = now + d;
    post.push(eff => { if (t.hp <= 0) return; add(t, t, 'last', 'last', { id: B.last, rounds: d + 1, noDispel: true }, eff); add(t, t, 'und', 'undying', { rounds: d + 1, noDispel: true }, null); heal(t, t, t.hpMax * X[317].heal[l] / 100, eff); });
    return true;
  }
  const flush = eff => { while (post.length) post.shift()(eff); };

  // ----- cuối hiệp: các hiệu ứng nối vào danh sách buff -----
  function roundEnd(r, eff) {
    flush(eff);
    U.forEach(u => {
      const g = u.gd; if (!g || u.hp <= 0) return; const l = g.l, x = X[g.id];
      if (g.id === 305 && g.holdAt === r) { FXE.setAnger(u, x.anger[l], eff, MAX); g.boom = g.stored * x.back[l] / 100; g.stored = 0; }
      if (g.id === 313 && g.selfHeal === r && u.hp < u.hpMax * 0.5) heal(u, u, FXE.view(u).spatk * x.self[l] / 100, eff);
      if (g.id === 314 && g.until >= r) { const t = U.find(m => m.index === g.ward); if (t && t.hp > 0 && u.roundHealed > 0) heal(u, t, u.roundHealed * x.heal[l] / 100, eff); }
      if (g.id === 315 && ready(u, r)) { const sp = FXE.view(u).spatk; foesOf(u).forEach(t => { const n = dots(t); if (n) dmg(u, t, sp * (x.base[l] + Math.min(x.cap[l], n * x.per[l])) / 100, eff, { bypassShield: true }); }); }
      if (g.id === 316 && g.unlockAt === r) matesOf(u).filter(m => m.gd && (GROUP[m.gd.id] === 3 || GROUP[m.gd.id] === 9)).forEach(m => { m.igGb = (m.igGb || 0) + x.ig[l]; });
      if (g.dieAt === r) { u.st = (u.st || []).filter(s => s.kind !== 'undying'); const n = FXE.hurt(u, u.hp, eff, 0, { stage: 4, bypassShield: true, noGuard: true }); u.statTank += n; }
    });
  }
  return { init, begin, roundStart, turnStart, onlyNormal, again, tune, struck, after, onLethal, flush, roundEnd };
}
module.exports = { make, X, GROUP };
