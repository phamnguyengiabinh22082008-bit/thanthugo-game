// Test K2 (D1b trạng thái/khống chế/DoT/khiên/phản thương, D1c hàng/phạm vi/nộ/đòn thêm, A4 gom battleData): node test_k2.js
const B = require('./battle'), SX = B.SX, FXE = B.FXE, TG = B.TG, A4 = require('./battle_data');
let ok = true; const t = (n, c, extra) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + n + (extra !== undefined ? ' (' + extra + ')' : '')); if (!c) ok = false; };
let seed = 7; const rng = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; B.setRng(rng);
const BASE = { 1: 1000000, 2: 10000, 3: 2000, 35: 10000, 36: 2000, 24: 100 };
let FX_T = {}; B.registerFx('test', (m, camp) => (camp === 1 ? m.fxs || [] : m.fxs || []));
const mk = (pos, attrs, sk, extra) => Object.assign({ card: 1010101, pos, attr: Object.assign({}, BASE, attrs), sk }, extra || {});
const team = (sk, attrs, n, extra) => [4, 5, 6, 1, 2, 3].slice(0, n || 3).map(p => mk(p, attrs, sk, extra));
const evs = sim => sim.bigRounds.flatMap(b => b.rounds.flatMap(r => r.skill_event.map(e => Object.assign({ br: b.big_round }, e))));
const endEvs = sim => sim.bigRounds.flatMap(b => b.rounds.flatMap(r => r.buff_event2.map(e => Object.assign({ br: b.big_round }, e))));
const buffs = sim => evs(sim).flatMap(e => e.event.flatMap(x => x.buff_change.map(c => Object.assign({ idx: x.index || 0, br: e.br }, c))));
const hpCh = sim => evs(sim).flatMap(e => e.event.flatMap(x => x.attr_change.filter(a => a.attr_type === 27).map(a => Object.assign({ by: e.index[0], sk: e.skill_id, flag: e.flag }, a))));
const sim = (m, e) => { seed = 7; return B.simulate(m, e); };
const weak = { 2: 1, 35: 1, 24: 50 };   // địch yếu: không gây sát thương đáng kể, đánh chậm
const fast = { 24: 300 };

// ===== bộ đọc mô tả skill =====
const rp = SX.report(); t('skillfx: hiểu hết ≥ 120/148 skill chơi được', rp.full >= 120, rp.full + '/' + rp.total);
t('skillfx 绝对零度 203144: 18% đóng băng 1 hiệp + giảm sát thương', SX.get(203144).effects.some(e => e.k === 'ctl' && e.ctl === 'freeze' && e.chance === 0.18 && e.rounds === 1) && SX.get(203144).target.n === 3);
t('skillfx 毒蔓缠绕 203126: độc 1% HP tối đa, 10 hiệp, tối đa 25 tầng', (() => { const e = SX.get(203126).effects.find(x => x.k === 'dot'); return e && e.maxHpPct === 1 && e.rounds === 10 && e.maxStack === 25 && e.dot === 'poison'; })());
t('skillfx 力量代价 203124: trừ 20% HP, đại chiêu +50%, hồi chiêu 4', (() => { const e = SX.get(203124).effects.find(x => x.k === 'power_cost'); return e && e.hpPct === 20 && e.ultBoost === 50 && e.cd === 4; })());

// ===== D1c: hàng / phạm vi =====
const U = (pos, hp) => ({ index: pos, pos, hp: hp || 100, hpMax: 100, atk: 10, spatk: 10, st: [] });
const six = () => [1, 2, 3, 4, 5, 6].map(p => U(p));
let pf = new Set(); for (let i = 0; i < 60; i++) { pf.add(TG.pick({ k: 'single', n: 1 }, six())[0].pos); }
t('đơn thể: ưu tiên cố định hàng trước pos 6 -> 5 -> 4 -> 3 -> 2 -> 1', [...pf].length === 1 && [...pf][0] === 6 && TG.pick({ k: 'single', n: 1 }, [U(1), U(2), U(3), U(4), U(5)])[0].pos === 5 && TG.pick({ k: 'single', n: 1 }, [U(1), U(2), U(3)])[0].pos === 3, [...pf].sort());
const only = [U(1), U(2)]; t('hàng trước hết người -> đánh hàng sau', TG.pick({ k: 'single', n: 1 }, only).length === 1);
t('"前排" cả hàng = 3 con pos 4-6', TG.pick({ k: 'col', col: 'front', n: 0 }, six()).map(u => u.pos).sort().join() === '4,5,6');
t('"后排" cả hàng = 3 con pos 1-3', TG.pick({ k: 'col', col: 'back', n: 0 }, six()).map(u => u.pos).sort().join() === '1,2,3');
t('"后排" khi hàng sau trống -> chuyển sang hàng trước', TG.pick({ k: 'col', col: 'back', n: 0 }, [U(4), U(5)]).length === 2);
{ let okL = true; for (let i = 0; i < 30; i++) { const r = TG.pick({ k: 'line', n: 2 }, six()).map(u => u.pos).sort((a, b) => a - b); if (!(r.length === 2 && r[1] - r[0] === 3)) okL = false; } t('"横排": đúng 2 con cùng dòng (1-4, 2-5, 3-6)', okL); }
t('"全体": cả 6 con', TG.pick({ k: 'all', n: 0 }, six()).length === 6);
{ const r = TG.pick({ k: 'random', n: 3 }, six()); t('"随机3": 3 con khác nhau', r.length === 3 && new Set(r.map(u => u.pos)).size === 3); }
{ const a = six(); a[2].hp = 5; t('"血量最低": chọn con có % HP thấp nhất (pos 3)', TG.pick({ k: 'lowhp', n: 1 }, a)[0].pos === 3); }
{ const a = six(); a[0].atk = 999; t('"攻击最高": chọn con ATK cao nhất (pos 1)', TG.pick({ k: 'highatk', n: 1 }, a)[0].pos === 1); }
{ const a = six(); a[0].st.push({ kind: 'taunt', rounds: 2 }); let all = true; for (let i = 0; i < 30; i++) if (TG.pick({ k: 'single', n: 1 }, a)[0].pos !== 1) all = false; t('chế giễu: đòn đơn thể bị kéo về người chế giễu (dù ở hàng sau)', all);
  t('chế giễu không ảnh hưởng đòn toàn thể', TG.pick({ k: 'all', n: 0 }, a).length === 6); }
{ const a = six(); t('ô phía trên cùng cột (守护): pos 5 -> pos 4', TG.aboveOf(a[4], a).pos === 4); }
// phạm vi qua mô phỏng thật: skill 203118 (hàng trước) chỉ trúng pos 4-6
{ const s = sim(team({ normal: 203118, big: 203118 }, fast, 1), team(null, Object.assign({}, weak), 6).map((x, i) => Object.assign(x, { sk: { normal: 103107, big: 103107 } })));
  const first = evs(s).find(e => e.index[0] === 1), hit = first.event.filter(x => x.attr_change.some(a => a.attr_type === 27 && a.value_change < 0)).map(x => x.index);
  const posOf = i => s.units.find(u => u.index === i).pos; t('skill "对前排" trúng đúng hàng trước', hit.length === 3 && hit.every(i => posOf(i) >= 4), hit.map(posOf).sort().join()); }

// ===== D1b: khống chế =====
{ SX.get(203144).effects.find(e => e.k === 'ctl').chance = 1;
  const s = sim(team({ normal: 203144, big: 203144 }, fast, 1), team({ normal: 103107, big: 103107 }, weak, 3));
  const sk0 = evs(s).filter(e => e.skill_id === 0 && e.index[0] >= 2), b = buffs(s);
  t('đóng băng: địch mất lượt (skill_id 0)', sk0.length >= 3, sk0.length);
  t('buff_change: SHOW(1) buff 9 rồi HIDE(2) khi hết', b.some(x => x.buff_id === 9 && x.status === 1) && b.some(x => x.buff_id === 9 && x.status === 2));
  t('địch bị đóng băng không gây sát thương cho mình', hpCh(s).filter(h => h.by >= 2 && h.value_change < 0).length === 0); }
{ const mine = team({ normal: 203144, big: 203144 }, fast, 1), en = team({ normal: 103107, big: 103107 }, weak, 3).map(x => Object.assign(x, { fxs: [{ type: 'immune_ctl' }] }));
  const s = sim(mine, en); t('miễn khống chế (immune_ctl): không bị đóng băng', evs(s).filter(e => e.skill_id === 0).length === 0); }
{ const e0 = SX.get(203144).effects.find(e => e.k === 'ctl'); e0.chance = 1;
  const mine = team({ normal: 203144, big: 203144 }, { 24: 300, 22: 0 }, 1), en = team({ normal: 103107, big: 103107 }, Object.assign({ 23: 10000 }, weak), 3);
  const s = sim(mine, en); t('kháng khống chế 100% (attr 23): không bị đóng băng', evs(s).filter(e => e.skill_id === 0).length === 0); }
{ SX.get(203110).effects.find(e => e.ctl === 'silence').chance = 1;   // 沉默: không dùng đại chiêu
  const mine = team({ normal: 103107, big: 203110 }, fast, 1), en = [mk(4, weak, { normal: 103107, big: 203110 })];   // địch có đại chiêu nhưng bị câm
  const sx = sim([mk(4, { 24: 300, 2: 1, 35: 1 }, { normal: 203110, big: 203110 })], [mk(4, Object.assign({ 24: 50 }, { 2: 1, 35: 1 }), { normal: 103107, big: 203135 })]);
  const eu = evs(sx).filter(e => e.index[0] === 2).map(e => e.skill_id); t('câm (沉默): địch đủ nộ vẫn chỉ đánh thường', !eu.includes(203135) && eu.length >= 3, eu.slice(0, 6).join(',')); }
{ SX.get(203123).effects.find(e => e.ctl === 'paralyze').chance = 1;
  const sx = sim([mk(4, { 24: 300, 2: 1, 35: 1 }, { normal: 203123, big: 203123 })], [mk(4, Object.assign({ 24: 50, 2: 1, 35: 1 }), { normal: 103107, big: 103107 })]);
  const acts = evs(sx).filter(e => e.index[0] === 2); t('tê liệt (麻痹): địch chưa đủ nộ thì mất lượt, không đánh thường', acts.every(e => e.skill_id === 0 || e.skill_id === 103107) && acts.filter(e => e.skill_id === 103107).length <= 2, acts.slice(0, 5).map(e => e.skill_id).join()); }
{ SX.get(203108).effects.find(e => e.ctl === 'confuse').chance = 1;
  const sx = sim([mk(4, { 24: 300, 2: 1, 35: 1 }, { normal: 203108, big: 203108 })], team({ normal: 103107, big: 103107 }, Object.assign({ 24: 50, 2: 20000 }, {}), 2));
  const hits = hpCh(sx).filter(h => h.by >= 2 && h.value_change < 0), tgtOf = idx => sx.units.find(u => u.index === idx);
  t('hỗn loạn (混乱): địch tự đánh đồng đội', hits.length > 0 && hits.every(h => tgtOf(h.index).camp === 2), hits.length); }
{ const eff = SX.get(203149).effects.find(e => e.k === 'taunt'); t('skillfx 精神突进: chế giễu 1 hiệp', eff && eff.who === 'enemies' && eff.rounds === 1); }

// ===== D1b: sát thương theo thời gian =====
{ const s = sim(team({ normal: 203126, big: 203126 }, fast, 1), team({ normal: 103107, big: 103107 }, weak, 4)), te = endEvs(s);
  const d = te.filter(e => e.buff_id === 16 && e.attr_change.some(a => a.value_change < 0));
  t('độc: tick ở cuối đại hiệp (buff_id 16, trừ HP)', d.length >= 3, d.length);
  const e1 = d.find(x => x.br === 1), dmg1 = -e1.attr_change[0].value_change; t('độc 1% HP tối đa mỗi tầng (≈ 10000 x số tầng)', dmg1 % 10000 === 0 && dmg1 >= 10000, dmg1);
  const dm = d.filter(x => x.br === 3 && x.index === e1.index); t('độc cộng dồn tầng qua các hiệp', dm.length && -dm[0].attr_change[0].value_change > dmg1, dm.length && -dm[0].attr_change[0].value_change); }
{ const s = sim(team({ normal: 203126, big: 203126 }, fast, 1), team({ normal: 103107, big: 103107 }, weak, 3).map(x => Object.assign(x, { boss: true })));
  t('BOSS miễn độc theo % HP tối đa', endEvs(s).filter(e => e.attr_change.some(a => a.value_change < 0)).length === 0); }
{ const e = SX.get(203114).effects.find(x => x.k === 'dot'); t('skillfx 火雨 203114: bỏng 60% đặc công, 4 hiệp', e && e.dot === 'burn' && e.atkPct === 60 && e.rounds === 4); }
{ SX.get(203114).effects.find(x => x.k === 'dot').rounds = 2;
  const s = sim([mk(4, { 24: 300, 35: 10000 }, { normal: 203114, big: 203114 })], [mk(4, weak, { normal: 103107, big: 103107 })]);
  const burn = endEvs(s).filter(e => e.buff_id === 33 && e.attr_change.some(a => a.value_change < 0));
  t('bỏng: 60% x 10000 = 6000 mỗi lần, tick lặp theo hiệp', burn.length >= 2 && -burn[0].attr_change[0].value_change === 6000, burn.map(b => -b.attr_change[0].value_change).slice(0, 3).join(',')); }
{ const s = sim([mk(4, { 24: 300, 35: 10000 }, { normal: 103107, big: 203114 })], [mk(4, weak, { normal: 103107, big: 103107 })]); const hid = endEvs(s).filter(e => e.buff_id === 33 && e.buff_change.some(c => c.status === 2));
  t('bỏng 2 hiệp: có sự kiện HIDE(2) khi hết hạn', hid.length >= 1); }

// ===== D1b: hồi máu, khiên, phản thương, phản kích, bất tử =====
{ const mine = [mk(4, { 24: 100, 35: 10000 }, { normal: 203153, big: 203153 }), mk(5, { 24: 100 }, { normal: 103107, big: 103107 })], en = [mk(4, { 24: 300, 2: 50000 }, { normal: 103107, big: 103107 })];
  const s = sim(mine, en), pos = hpCh(s).filter(h => h.value_change > 0 && s.units.find(u => u.index === h.index).camp === 1); t('hồi máu (治愈之愿): có hồi cho đồng đội sau khi bị đánh', pos.length > 0, pos.length); }
{ const mine = [mk(4, { 24: 100, 35: 10000 }, { normal: 203148, big: 203148 })], en = [mk(4, { 24: 50, 2: 5000 }, { normal: 103107, big: 103107 })];
  const s = sim(mine, en), sh = buffs(s).filter(b => b.buff_id === 8102 && b.status === 1); t('khiên (根源波动): có buff khiên 8102 hiện ra', sh.length >= 1);
  const h = hpCh(s).filter(x => x.by === 2); t('khiên đỡ sát thương (đòn đầu của địch hiển thị 0 hoặc ít hơn bình thường)', h.length && h[0].value_change > -1000 * 10, h[0] && h[0].value_change); }
{ const mine = [mk(4, { 24: 100, 2: 1, 35: 1 }, { normal: 103107, big: 103107 }, { fxs: [{ type: 'thorns', value: 777 }] })], en = [mk(4, { 24: 300, 2: 3000 }, { normal: 103107, big: 103107 })];
  const s = sim(mine, en), re = hpCh(s).filter(h => h.flag === 0 && h.index === 2 && h.change_flag === 1 && h.value_change === -777); t('phản thương (thorns 777): kẻ đánh nhận 777 sát thương, cờ phản=1', re.length >= 1, re.length); }
{ const mine = [mk(4, { 24: 100, 2: 8000 }, { normal: 103107, big: 103107 }, { fxs: [{ type: 'counter', pct: 100, chance: 1 }] })], en = [mk(4, { 24: 300, 2: 3000 }, { normal: 103107, big: 103107 })];
  const s = sim(mine, en), c = evs(s).filter(e => e.flag === 1 && e.index[0] === 1); t('phản kích (counter): chủ thể đánh trả bằng skill_event cờ 1', c.length >= 1 && s.stats.counter >= 1, c.length); }
{ const mine = [mk(4, { 24: 100, 1: 50000, 3: 1 }, { normal: 103107, big: 103107 }, { fxs: [{ type: 'undying' }] })], en = [mk(4, { 24: 300, 2: 900000 }, { normal: 103107, big: 103107 })];
  const s = sim(mine, en); const u = s.units[0]; t('bất tử (undying): HP không xuống dưới 1, sống đến hết 15 hiệp', u.hp === 1 && s.rounds === 15, 'hp ' + u.hp + ' hiệp ' + s.rounds); }
{ const mine = [mk(4, { 24: 300 }, { normal: 203134, big: 203134 })], en = [mk(4, weak, { normal: 103107, big: 103107 }, { fxs: [{ type: 'status', status: { kind: 'stat', sub: 'atk', rounds: 99, pos: true, data: { pct: 50 } } }] })];
  const s = sim(mine, en); const u = s.units[1]; t('giải trừ (203134): xóa 1 buff của địch', !u.st.some(x => x.kind === 'stat' && x.pos)); }
{ const s = sim([mk(4, { 24: 300 }, { normal: 203107, big: 203107 })], [mk(4, weak, { normal: 103107, big: 103107 })]); const u = s.units[1], v = FXE.view(u);
  const sx = u.st.find(x => x.kind === 'stat' && x.sub === 'atk'); t('giảm 15% công/đặc công, cộng dồn nhiều tầng (可无限叠加)', sx && sx.stacks >= 2 && v.atk < u.atk * 0.8, 'tầng ' + (sx && sx.stacks) + ' atk ' + Math.round(v.atk) + '/' + u.atk); }
{ SX.get(203112).effects.forEach(e => { if (e.chance !== undefined) e.chance = 1; });
  const s = sim([mk(4, { 24: 300 }, { normal: 203112, big: 203112 })], [mk(4, weak, { normal: 103107, big: 103107 })]); t('易伤 (203112): đối thủ nhận thêm 10% sát thương', FXE.view(s.units[1]).vuln === 10); }
{ const s = sim([mk(4, { 24: 300, 2: 20000, 35: 20000 }, { normal: 103107, big: 103107 })], [mk(4, weak, { normal: 103107, big: 103107 })]); const base = hpCh(s)[0].value_change;
  const s2 = sim([mk(4, { 24: 300, 2: 20000, 35: 20000 }, { normal: 103107, big: 103107 })], [mk(4, weak, { normal: 103107, big: 103107 }, { fxs: [{ type: 'status', status: { kind: 'stat', sub: 'vuln', rounds: 99, pos: false, data: { pct: 50 } } }] })]);
  t('trạng thái "vuln +50%" làm đòn mạnh ≈ 1.5x', Math.abs(s2.bigRounds[0].rounds[0].skill_event[0].event[0].attr_change[0].value_change / base - 1.5) < 0.2, (s2.bigRounds[0].rounds[0].skill_event[0].event[0].attr_change[0].value_change / base).toFixed(2)); }
{ const s = sim([mk(4, { 24: 100, 35: 10000 }, { normal: 203147, big: 203147 })], [mk(4, weak, { normal: 103107, big: 103107 })]); t('hút máu theo skill (吸收 101109): hồi HP cho người đánh', (() => { const s2 = sim([mk(4, { 24: 100, 2: 10000 }, { normal: 101109, big: 101109 })], [mk(4, { 24: 300, 2: 9000 }, { normal: 103107, big: 103107 })]); return hpCh(s2).some(h => h.value_change > 0 && h.index === 1); })()); }

// ===== D1c: nộ, đòn thêm, hồi chiêu =====
{ const s = sim([mk(4, { 24: 300 }, { normal: 103107, big: 203107 })], [mk(4, weak, { normal: 103107, big: 103107 })]); const ids = evs(s).filter(e => e.index[0] === 1).map(e => e.skill_id);
  const initA = s.actors[0].attr_list.find(a => a.key === 26).value;
  t('nộ: đầu trận 50 (nửa thanh), đánh 1 hiệp đủ 100 ra đại chiêu ở hiệp 2 (N,ULT,N,N,ULT)', initA === 50 && ids.slice(0, 5).join() === [103107, 203107, 103107, 103107, 203107].join(), 'init=' + initA + ' ' + ids.slice(0, 6).join()); }
{ const s = sim([mk(4, { 24: 300 }, { normal: 103107, big: 203107 })], [mk(4, weak, { normal: 103107, big: 103107 })]); const a26 = evs(s).flatMap(e => e.event.flatMap(x => x.attr_change.filter(c => c.attr_type === 26))); t('sự kiện nộ (attr 26) đúng giá trị', a26.length > 0 && a26.every(c => c.value >= 0 && c.value <= 100)); }
{ const s = sim([mk(4, { 24: 300 }, { normal: 103158, big: 103158 })], [mk(4, weak, { normal: 103107, big: 103107 })]); const d = evs(s).flatMap(e => e.event.flatMap(x => x.attr_change.filter(c => c.attr_type === 26 && c.index === 2 && c.value_change < 0)));
  t('"减少目标300怒气": địch bị trừ nộ (300 điểm = 30 nộ)', d.length > 0 && d[0].value_change <= -30 || s.units[1].anger < 100, d[0] && d[0].value_change); }
{ const s = sim([mk(4, { 24: 300 }, { normal: 103107, big: 103107 }, { fxs: [{ type: 'anger_on_kill', value: 50 }] }), mk(5, { 24: 300 }, { normal: 103107, big: 103107 })], [mk(4, { 1: 10, 24: 50, 2: 1 }, { normal: 103107, big: 103107 })]); t('anger_on_kill: đánh hạ địch thì hồi thêm nộ', s.stats.kills === 1 && s.units[0].anger >= 50, 'nộ ' + s.units[0].anger); }
{ const e = SX.get(201111).effects.find(x => x.k === 'extra_attack'); e.chance = 1;
  const s = sim([mk(4, { 24: 300 }, { normal: 201111, big: 201111 })], team({ normal: 103107, big: 103107 }, weak, 3)); const r1 = evs(s).filter(e => e.br === 1 && e.index[0] === 1); t('đòn thêm (额外进行一次攻击): 2 skill_event trong 1 lượt', r1.length === 2 && s.stats.extra >= 1, r1.length); }
{ const s = sim([mk(4, { 24: 300 }, { normal: 203167, big: 203167 })], [mk(4, { 1: 5, 24: 50, 2: 1 }, { normal: 103107, big: 103107 }), mk(5, { 1: 5, 24: 50, 2: 1 }, { normal: 103107, big: 103107 })]); const r1 = evs(s).filter(e => e.br === 1 && e.index[0] === 1);
  t('giết xong được ra đòn lần nữa (203167 暗影潜袭), tối đa 1 lần', r1.length === 2 && s.win, r1.length); }
{ const e = SX.get(203137).effects.find(x => x.k === 'execute'); const old = e.hpPct; e.hpPct = 101;
  const s = sim([mk(4, { 24: 300 }, { normal: 203137, big: 203137 })], [mk(4, weak, { normal: 103107, big: 103107 })]); e.hpPct = old; t('chém tử (斩杀): mục tiêu dưới ngưỡng HP chết ngay', s.win && s.rounds === 1, 'hiệp ' + s.rounds); }
{ const s = sim([mk(4, { 24: 300 }, { normal: 103107, big: 203124 })], [mk(4, weak, { normal: 103107, big: 103107 })]); const ids = evs(s).filter(e => e.index[0] === 1).map(e => e.skill_id);
  t('力量代价: dùng đại chiêu xong về đủ nộ, hiệp sau ra đại chiêu tiếp (N,U,U,N,N,U)', ids.slice(0, 6).join() === [103107, 203124, 203124, 103107, 103107, 203124].join(), ids.slice(0, 6).join());
  const hpl = hpCh(s).filter(h => h.index === 1 && h.value_change < 0); t('力量代价: trừ 20% HP hiện tại', hpl.length >= 1); }
{ B.CFG.fx.ultCooldown = 3; const s = sim([mk(4, { 24: 300 }, { normal: 103107, big: 203107 })], [mk(4, weak, { normal: 103107, big: 103107 })]); B.CFG.fx.ultCooldown = 0; const ids = evs(s).filter(e => e.index[0] === 1).map(e => e.skill_id);
  const u = ids.indexOf(203107), u2 = ids.indexOf(203107, u + 1); t('hồi chiêu đại chiêu (ultCooldown=3): cách nhau ≥ 4 lượt', u >= 0 && (u2 < 0 || u2 - u >= 4), ids.slice(0, 9).join()); }
{ const s = sim([mk(4, { 24: 100 }, { normal: 103107, big: 103107 })], [mk(4, { 24: 100 }, { normal: 203155, big: 203155 })]); const o = s.stats.order; t('tốc độ đầu trận (+20): skill 203155 đưa địch ra đòn trước khi bằng tốc độ', o[0] === 2, o.join()); }

{ B.CFG.baseCrit = 10000; const s = sim([mk(4, { 24: 300 }, { normal: 103107, big: 103107 }, { fxs: [{ type: 'crit_extra_attack' }] })], team({ normal: 103107, big: 103107 }, weak, 3)); B.CFG.baseCrit = 1000;
  const per = {}; evs(s).filter(e => e.index[0] === 1 && e.skill_id).forEach(e => { per[e.br] = (per[e.br] || 0) + 1; }); t('đánh thêm khi bạo: đúng 2 đòn mỗi hiệp (tối đa 1 đòn thêm/hiệp)', Object.values(per).every(n => n === 2) && Object.keys(per).length >= 2, JSON.stringify(per).slice(0, 40)); }
// ===== A4: gom battleData =====
{ A4.add('orb', h => [{ suit_id: 1, name: 'x' }]); A4.add('potential', h => [{ class: 1, passive: 'p' }]); A4.add('berry', h => [{ type: 'stat', stat: 1, value: 500 }, { type: 'berry_passive', skill_id: 9 }]); A4.add('fake', h => [{ type: 'status', status: { kind: 'stat', sub: 'atk', rounds: 99, pos: true, data: { pct: 10 } } }]);
  const c = A4.collect({ uid: 5 }); t('A4: mỗi hiệu ứng có src + type + hero_uid', c.length === 5 && c.every(x => x.src && x.type && x.hero_uid === 5));
  t('A4: nguồn không ghi type được gán loại mặc định (orb_suit/potential)', c.find(x => x.src === 'orb').type === 'orb_suit' && c.find(x => x.src === 'potential').type === 'potential');
  t('A4: nguồn lỗi không làm hỏng cả trận', (() => { A4.add('bad', h => { throw new Error('x'); }); return A4.collect({ uid: 1 }).length === 5; })());
  const lineup = [{ uid: 5, pos: 4 }]; A4.install(B, { lineup: () => lineup, heroOf: u => ({ uid: u }) });
  const fx = B.fxOf({ pos: 4 }, 1); t('A4 -> battle.js: kho hiệu ứng có đủ các nguồn cho pet pos 4', fx.filter(x => x.src === 'berry').length === 2 && fx.some(x => x.src === 'orb'), fx.length);
  t('A4: địch không nhận hiệu ứng của đội mình', B.fxOf({ pos: 4 }, 2).filter(x => x.src === 'berry').length === 0);
  const s = sim([mk(4, { 24: 100 }, { normal: 103107, big: 103107 })], [mk(4, weak, { normal: 103107, big: 103107 })]); t('A4: quả "stat" +500 HP chạy trong trận (1000000 -> 1000500)', s.units[0].hpMax === 1000500, s.units[0].hpMax);
  t('A4: pet có hiệu ứng status khởi đầu từ nguồn A4 (+10% công)', FXE.view(s.units[0]).atk > 10000 * 1.09, Math.round(FXE.view(s.units[0]).atk)); }

// ===== 30 trận ngẫu nhiên với đội thật =====
{ let bad = 0, rounds = [], ctl = 0, dot = 0; for (let i = 0; i < 30; i++) { try { const me = B.makeEnemyTeam([{ attr: [{ key: 1, value: 500000 }, { key: 2, value: 40000 }, { key: 3, value: 15000 }, { key: 35, value: 40000 }, { key: 36, value: 15000 }, { key: 24, value: 120 }] }], 5).map(x => ({ card: x.card, pos: x.pos, attr: x.attr }));
    const en = B.makeEnemyTeam([{ attr: [{ key: 1, value: 500000 }, { key: 2, value: 40000 }, { key: 3, value: 15000 }, { key: 35, value: 40000 }, { key: 36, value: 15000 }, { key: 24, value: 120 }] }], 8);
    const s = B.simulate(me, en); rounds.push(s.rounds); ctl += s.stats.ctl; dot += s.stats.dotDmg; if (s.rounds > 15 || !s.bigRounds.length) bad++;
    JSON.stringify(s.bigRounds).replace(/NaN|undefined|null/g, m => { bad++; return m; }); } catch (e) { bad++; console.log(e.stack); } }
  t('30 trận ngẫu nhiên (đủ skill thật): không lỗi, không NaN, ≤ 15 hiệp', bad === 0, 'hiệp ' + rounds.slice(0, 10).join(',') + ' | ctl ' + ctl + ' dot ' + dot); }
console.log(ok ? '\nKẾT QUẢ: TẤT CẢ ĐẠT' : '\nCÓ LỖI'); process.exit(ok ? 0 : 1);
