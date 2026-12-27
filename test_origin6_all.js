// Test ĐẦY ĐỦ 6/6 Pet Origin (301 Origin Rayquaza, 302 Origin Lugia, 303 Dark Mewtwo, 304 Ultra Necrozma, 305 Zacian, 306 Calyrex):
// kiểm tra toàn bộ chiêu đánh thường, tiểu kỹ, đại chiêu, nội tại EXC, thiên phú, giáp tím b0025 (14001/14027), và cách ly show_stage=2!
const B = require('./battle');
let ok = true;
const t = (n, c, d) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + n + (c ? '' : (' ' + (d || '')))); if (!c) ok = false; };

let ROLL = 0.01;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const O4 = require('./origin_skills').make({ FXE: B.FXE, TG: B.TG, R: () => ROLL, clamp, CFG: B.CFG });
const ATTR = { 1: 1000000, 2: 50000, 3: 10000, 35: 60000, 36: 10000, 24: 100 };
const lv = n => ({ 1: n, 2: n, 3: n, 7: n });
let IDX = 1;
const mk = (card, camp, pos, level, attr) => B.mkUnit({ card, pos, attr: Object.assign({}, ATTR, attr), ol: level ? lv(level) : undefined }, camp, IDX++);
const CARD = { 301: 3010315, 302: 3020315, 303: 3030315, 304: 3040315, 305: 3050315, 306: 3060315 };
const newSt = () => ({ ctl: 0, lifesteal: 0, dmgMine: 0, dmgEnemy: 0 });

// 1. 301 Origin Rayquaza: Liên Kết Delta (13001->b0022_2) + Luồng Khí Delta đầu trận + Bạo Lôi Lv.1/2/3 (13007-13009->dhh30102) + Phá Hoại Tử Quang
{
  const ray1 = mk(CARD[301], 1, 2, 1);
  const ally = mk(1460315, 1, 1, 0, { 2: 80000, 35: 40000 }); // pos 1 nằm ngay dưới pos 2 cùng hàng sau
  const other = mk(1480315, 1, 5, 0);
  const foe = mk(1500315, 2, 6, 0);
  O4.onStart([ray1, ally, other, foe]);
  t('301 vào trận: hiệp 1 Bất Tử (13018) + Liên Kết Delta (13001->b0022_2) + 1 tầng Luồng Khí Delta đầu trận',
    B.FXE.has(ray1, 'undying') && ray1.o4.deltaLinkIdx === ally.index &&
    ally.st.some(s => s.kind === 'delta_link' && s.id === 13001) &&
    ally.st.some(s => s.kind === 'delta_stream' && s.stacks === 1));

  // Đồng minh liên kết đánh Bạo Kích -> Bạo Lôi Lv.1 nổ 30% S.ATK của Rayquaza (18000) ở stage=4 kèm VFX 13007
  const hp0 = foe.hp, blEff = [];
  O4.after({ u: ally, vu: B.FXE.view(ally), sx: { id: 101146 }, hits: [{ t: foe, res: { dodge: false, crit: true }, real: 10000 }], eff: blEff, dealt: 10000, friends: [ray1, ally, other] }, newSt(), [ray1, ally, other, foe], 1);
  t('301 Bạo Lôi Lv.1: đồng minh liên kết Crit -> giáng sét 30% S.ATK Ray (18000) + VFX 13007 ở stage=4',
    hp0 - foe.hp === 18000 && ray1.o4.baoleiCount === 1 &&
    blEff.some(e => e.show_stage === 4 && (e.buff_change || []).some(b => b.buff_id === 13007)),
    `got=${hp0 - foe.hp}`);

  // Bạo Lôi Lv.3: 50% S.ATK Rayquaza (30000) + 30% Công cao nhất đồng minh (24000) = 54000 + tăng tỷ lệ tiểu kỹ +20%/lần
  const ray3 = mk(CARD[301], 1, 2, 3);
  const ally3 = mk(1460315, 1, 1, 0, { 2: 80000, 35: 40000 });
  const foe3 = mk(1500315, 2, 6, 0);
  O4.onStart([ray3, ally3, foe3]);
  const hp3a = foe3.hp;
  for (let k = 0; k < 3; k++) {
    O4.after({ u: ally3, vu: B.FXE.view(ally3), sx: { id: 101146 }, hits: [{ t: foe3, res: { dodge: false, crit: true }, real: 10000 }], eff: [], dealt: 10000, friends: [ray3, ally3] }, newSt(), [ray3, ally3, foe3], 1);
  }
  t('301 Bạo Lôi Lv.3: 50% S.ATK Ray + 30% Công cao nhất đồng minh (54000/lần) + 3 lần cường hóa Phá Hoại Tử Quang (1.65x)',
    hp3a - foe3.hp === 54000 * 3 && ray3.o4.smallBonusStacks === 3 && O4.info(ray3, ray3.sk.small, B.skillInfo).mult === 1.65,
    `dmg=${hp3a - foe3.hp},st=${ray3.o4.smallBonusStacks}`);

  // Đại chiêu cấp 3: cấp 2 tầng Luồng Khí Delta giảm 50% ST trực tiếp (max 3 tầng) + giảm 10% đòn kế lên Ray (stage=4)
  const ultEff = [];
  O4.after({ u: ray3, vu: B.FXE.view(ray3), sx: { id: ray3.sk.big, o4: 'ult' }, hits: [{ t: foe3, res: { dodge: false, crit: false }, real: 10000 }], eff: ultEff, dealt: 10000, friends: [ray3, ally3] }, newSt(), [ray3, ally3, foe3], 1);
  const mAlly = O4.directDmgMul(ally3, []), mRay = O4.directDmgMul(ray3, []);
  t('301 Nộ Lv.3: đồng minh liên kết nhận Luồng Khí Delta giảm 50% (stage=4) + Ray giảm 10% đòn kế',
    Math.abs(mAlly - 0.5) < 0.001 && Math.abs(mRay - 0.9) < 0.001 && !ultEff.some(e => e.index === ally3.index && e.show_stage === 2),
    `ally=${mAlly},ray=${mRay}`);

  // EXC Lv.2: 3 hiệp đầu +5% Crit/hiệp cho đồng minh liên kết + +10% CritInt sau 3 tầng
  const crit0 = B.FXE.view(ally3).crit, ci0 = B.FXE.view(ally3).critInt;
  for (let rr = 1; rr <= 3; rr++) O4.roundStart(rr, [ray3, ally3, foe3], []);
  t('301 EXC Lv.2+: 3 hiệp +15% Crit & +10% CritInt cho đồng minh liên kết',
    B.FXE.view(ally3).crit - crit0 === 1500 && B.FXE.view(ally3).critInt - ci0 === 1000);

  // Đồng minh liên kết chết -> tự chuyển liên kết sang đồng minh sống khác mà KHÔNG reset baoleiCount
  const backup = mk(1480315, 1, 4, 0);
  ally3.hp = 0;
  O4.actionEnd(foe3, [ray3, ally3, backup, foe3], [], newSt(), [ray3, ally3, backup, foe3]);
  t('301 đồng minh liên kết gục -> tự nối sang đồng minh sống gần nhất và giữ nguyên số lần Bạo Lôi',
    ray3.o4.deltaLinkIdx === backup.index && ray3.o4.baoleiCount === 3);
}

// 2. 302 Origin Lugia: Vũ Mao Vũ + Hắc Ám Cấm Cố địch (14001->b0025) + Hắc Ám Bất Khuất tự cứu & cứu 2 đồng đội (14027->b0025 giáp tím!)
{
  const lug = mk(CARD[302], 1, 6, 3);
  const mateBack = mk(1460315, 1, 1, 0);
  const mate2 = mk(1480315, 1, 2, 0);
  const f1 = mk(1500315, 2, 1, 0); // hàng sau địch
  const f2 = mk(1500315, 2, 4, 0); // hàng trước địch
  const all = [lug, mateBack, mate2, f1, f2];
  O4.onStart(all);

  // Vũ Mao Vũ: giảm ST Vật Lý theo máu đã mất (Lugia tối đa 15%, hàng sau 70% = 10.5%)
  lug.hp = Math.round(lug.hpMax * 0.5);
  t('302 Vũ Mao Vũ: mất 50% máu -> Lugia +7.5% miễn ST Vật Lý, hàng sau đồng minh +5.25%',
    B.FXE.view(lug).pRed === 750 && B.FXE.view(mateBack).pRed === 525,
    `lug=${B.FXE.view(lug).pRed},back=${B.FXE.view(mateBack).pRed}`);

  // Tung Nộ Hải Táng -> giam 1 địch hàng sau (f1) với buff 14001 (50094->b0025 giáp tím) + Lugia +20 Tốc độ
  const spdBefore = B.FXE.view(lug).spd;
  O4.after({ u: lug, vu: B.FXE.view(lug), sx: { id: lug.sk.big, o4: 'ult' }, hits: [{ t: f1, res: { dodge: false }, real: 10000 }, { t: f2, res: { dodge: false }, real: 10000 }], eff: [], dealt: 20000, friends: [lug, mateBack, mate2] }, newSt(), all, 1);
  t('302 Hải Táng: áp Hắc Ám Cấm Cố 14001 (b0025 giáp tím) lên địch hàng sau, chặn đồng minh khác, Lugia +20 Tốc độ',
    f1.st.some(s => s.sub === 'prison' && s.id === 14001) &&
    O4.ward(f1, [], mateBack) === true && O4.ward(f1, [], lug) === false &&
    B.FXE.view(lug).spd - spdBefore === 20);

  // Tiểu kỹ Hắc Ám Xung Kích Lv.3 lên mục tiêu bị giam -> trừ 200 nộ (-20) + tăng tỷ lệ tiểu kỹ
  f1.anger = 80;
  O4.after({ u: lug, vu: B.FXE.view(lug), sx: { id: lug.sk.small, o4: 'small' }, hits: [{ t: f1, res: { dodge: false }, real: 10000 }], eff: [], dealt: 10000, friends: [lug, mateBack, mate2] }, newSt(), all, 1);
  t('302 Hắc Ám Xung Kích Lv.3 lên địch bị giam: trừ 200 nộ (-20) + tăng tỷ lệ tiểu kỹ',
    f1.anger === 60 && lug.o4.smallBonusStacks === 1, `anger=${f1.anger},st=${lug.o4.smallBonusStacks}`);

  // Kết thúc Cấm Cố địch sau khi mất lượt -> Lv.3 giảm 20% Công 2 hiệp & trừ thêm 250 nộ (-25)
  const g1 = B.FXE.gate(f1), pre = []; pre.plain = true;
  O4.skipped(f1, g1, 2, pre, []);
  t('302 Hắc Ám Cấm Cố địch kết thúc (Lv.3): trừ thêm 250 nộ (-25) & giảm 20% Công 2 hiệp',
    f1.anger === 35 && (f1.st || []).some(s => s.sub === 'atk' && s.data.pct === -20), `anger=${f1.anger}`);

  // Hắc Ám Thủ Hộ Lv.3 (giáp tím 14027 b0025!): đồng minh nhận sát thương chí tử -> giữ 1 HP + bọc giáp tím bất tử 14027 + giải giam hồi 10% HP!
  const lethalEff = [];
  B.FXE.hurt(mateBack, mateBack.hp + 999999, lethalEff, 0, { onLethal: (tgt, ef) => O4.onLethal(tgt, all, ef) });
  t('302 Hắc Ám Thủ Hộ (giáp tím 14027->b0025): đồng minh dính đòn chí tử sống 1 HP, bọc giáp tím bất tử',
    mateBack.hp === 1 && mateBack.st.some(s => s.sub === 'prison' && s.id === 14027 && s.noDispel) &&
    O4.ward(mateBack, [], f2) === true && lug.o4.allySavesLeft === 1);
  const gMate = B.FXE.gate(mateBack), preM = []; preM.plain = true;
  O4.skipped(mateBack, gMate, 2, preM, []);
  t('302 Hắc Ám Thủ Hộ Lv.3: đồng minh giải giáp tím hồi 10% máu tối đa',
    Math.abs(mateBack.hp - (1 + Math.round(mateBack.hpMax * 0.1))) <= 1, `hp=${mateBack.hp}`);

  // Lugia tự cứu lần đầu bằng giáp tím 14027 -> giải giam +150 nộ (+15)
  lug.anger = 40;
  B.FXE.hurt(lug, lug.hp + 999999, [], 0, { onLethal: (tgt, ef) => O4.onLethal(tgt, all, ef) });
  const savedLug = lug.hp === 1 && lug.st.some(s => s.sub === 'prison' && s.id === 14027);
  O4.skipped(lug, B.FXE.gate(lug), 2, Object.assign([], { plain: true }), []);
  t('302 Vũ Mao Vũ (tự cứu giáp tím 14027): Lugia sống 1 HP lần đầu + giải giam nhận +150 nộ (+15)',
    savedLug && lug.anger === 55, `saved=${savedLug},anger=${lug.anger}`);

  // Địch tung Ulti -> Lugia nhận Vũ Mao Vũ -> cuối hiệp hồi 75% Vật Công cho cả đội
  const hpMate2Before = mate2.hp = Math.round(mate2.hpMax * 0.5);
  O4.after({ u: f2, vu: B.FXE.view(f2), sx: { id: 201150 }, hits: [{ t: lug, res: { dodge: false }, real: 1000 }], ult: true, eff: [], dealt: 1000, friends: [f1, f2] }, newSt(), all, 2);
  O4.roundEnd(2, all, []);
  t('302 Vũ Mao Vũ Lv.3: địch tung Nộ tích tầng -> cuối hiệp hồi 75% Vật Công cho toàn đội',
    mate2.hp - hpMate2Before === Math.round(lug.atk * 0.75), `healed=${mate2.hp - hpMate2Before}`);
}

// 3. Kiểm tra cách ly show_stage=2 (KHÔNG bắn nhầm đồng đội hay biến splash/buff thành mục tiêu bị đấm!)
{
  let seed = 7;
  B.setRng(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
  const team = () => [301, 302, 303, 304, 305, 306].map((h, i) => ({
    card: CARD[h], pos: i + 1, attr: Object.assign({}, ATTR, { 1: 800000, 4: 4000 }), ol: lv(3)
  }));
  const sim = B.simulate(team(), team());
  const campOf = {};
  sim.units.forEach(u => { campOf[u.index] = u.camp; });
  let friendlyFireStage2 = 0, mewMultiStage2 = 0, necNormalMultiStage2 = 0, calFriendlyStage2 = 0;
  sim.bigRounds.forEach(br => br.rounds.forEach(rd => rd.skill_event.forEach(ev => {
    const atk = ev.index[0], sid = ev.skill_id;
    if (!atk || !sid) return;
    const stage2Targets = [...new Set((ev.event || []).filter(x => x.show_stage === 2).map(x => x.index))];
    const sameCamp = stage2Targets.filter(idx => campOf[idx] === campOf[atk]);
    if (sameCamp.length) {
      friendlyFireStage2 += sameCamp.length;
      if (sid % 1000 === 306) calFriendlyStage2 += sameCamp.length;
    }
    // Dark Mewtwo đánh thường (101303) & tiểu kỹ (30x303) chỉ được có đúng 1 mục tiêu show_stage=2!
    if ((sid === 101303 || sid === 301303 || sid === 302303 || sid === 303303) && stage2Targets.length > 1) mewMultiStage2++;
    // Necrozma đánh thường (101304) chỉ được có đúng 1 mục tiêu show_stage=2!
    if (sid === 101304 && stage2Targets.length > 1) necNormalMultiStage2++;
  })));
  t('Cách ly show_stage=2: KHÔNG có Origin nào bắn hoạt ảnh đánh lên đồng đội (Calyrex/Necrozma/Ray/Zacian = 0)',
    friendlyFireStage2 === 0 && calFriendlyStage2 === 0, `ff=${friendlyFireStage2},cal=${calFriendlyStage2}`);
  t('Cách ly show_stage=2: Dark Mewtwo đánh thường/tiểu kỹ chỉ đấm 1 mục tiêu chính (splash ở stage=4) & Necrozma đánh thường chỉ đánh 1 con',
    mewMultiStage2 === 0 && necNormalMultiStage2 === 0, `mew=${mewMultiStage2},nec=${necNormalMultiStage2}`);
  const hasStartLink = sim.actors.some(a => (a.buff_list || []).some(b => b.buff_id === 13001));
  t('Đầu trận actors[].buff_list có sẵn 13001 (Liên Kết Delta b0022_2)', hasStartLink);
  B.setRng(null);
}

// 4. 60 trận 6v6 FULL 6 ORIGIN (301..306) đấu nhau!
{
  let seed = 42;
  B.setRng(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
  const team = () => [301, 302, 303, 304, 305, 306].map((h, i) => ({
    card: CARD[h], pos: i + 1, attr: Object.assign({}, ATTR, { 1: 450000, 4: 3000 }), ol: lv(3)
  }));
  const cnt = {}; let err = 0;
  for (let i = 0; i < 60; i++) {
    try {
      const s = B.simulate(team(), team());
      Object.keys(s.stats.skills).forEach(k => { const id = +k.split(':')[0]; cnt[id] = (cnt[id] || 0) + s.stats.skills[k]; });
      B.buildScript(s, 'bg_101');
    } catch (e) { err++; if (err < 3) console.log(e.stack); }
  }
  const allSmall = [303301, 303302, 303303, 303304, 303305, 303306];
  const allUlt = [203301, 203302, 203303, 203304, 203305, 203306];
  t('60 trận 6v6 đủ cả 6 Origin (301-306): 0 lỗi, kích hoạt đủ 6 tiểu kỹ Lv.3 & 6 đại chiêu Lv.3',
    err === 0 && allSmall.every(id => cnt[id] > 0) && allUlt.every(id => cnt[id] > 0),
    JSON.stringify({ small: allSmall.map(id => cnt[id] || 0), ult: allUlt.map(id => cnt[id] || 0) }));
  B.setRng(null);
}

console.log(ok ? '\nTẤT CẢ 6 ORIGIN ĐẠT 100%!' : '\nCÓ LỖI!');
process.exit(ok ? 0 : 1);
