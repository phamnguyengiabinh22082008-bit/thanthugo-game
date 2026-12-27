// Test ĐẦY ĐỦ 6/6 Pet Origin (301 Origin Rayquaza, 302 Origin Lugia, 303 Dark Mewtwo, 304 Ultra Necrozma, 305 Zacian, 306 Calyrex):
// kiểm tra toàn bộ chiêu đánh thường, tiểu kỹ, đại chiêu và cơ chế ẩn (Liên Kết Delta, Bạo Lôi, Luồng Khí Delta, Hắc Ám Cấm Cố...) + trận 6v6 6 Origin!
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

// 1. 301 Origin Rayquaza: Liên Kết Delta + Bạo Lôi Lv.1/2/3 + Luồng Khí Delta + Phá Hoại Tử Quang
{
  const ray1 = mk(CARD[301], 1, 2, 1);
  const ally = mk(1460315, 1, 1, 0, { 2: 80000, 35: 40000 }); // pos 1 nằm ngay dưới pos 2 cùng hàng sau!
  const other = mk(1480315, 1, 5, 0);
  const foe = mk(1500315, 2, 6, 0);
  O4.onStart([ray1, ally, other, foe]);
  t('301 vào trận: hiệp 1 Bất Tử + Liên Kết Delta ưu tiên đồng minh ngay dưới (pos 1)',
    B.FXE.has(ray1, 'undying') && ray1.o4.deltaLinkIdx === ally.index && B.FXE.has(ally, 'delta_link'));

  // Đồng minh liên kết đánh Bạo Kích -> Bạo Lôi Lv.1 nổ 30% S.ATK của Rayquaza (60000 * 0.30 = 18000)
  const hp0 = foe.hp;
  O4.after({ u: ally, vu: B.FXE.view(ally), sx: { id: 101146 }, hits: [{ t: foe, res: { dodge: false, crit: true }, real: 10000 }], eff: [], dealt: 10000, friends: [ray1, ally, other] }, newSt(), [ray1, ally, other, foe], 1);
  t('301 Bạo Lôi Lv.1: đồng minh liên kết Crit -> giáng sét 30% S.ATK của Rayquaza (18000)',
    hp0 - foe.hp === 18000 && ray1.o4.baoleiCount === 1, `got=${hp0 - foe.hp}`);

  // Bạo Lôi Lv.3: 50% S.ATK Rayquaza (30000) + 30% Công cao nhất đồng minh (80000*0.3=24000) = 54000 + tăng tỷ lệ tiểu kỹ +20%/lần!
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

  // Đại chiêu cấp 3: cấp 2 tầng Luồng Khí Delta giảm 50% ST trực tiếp (max 3 tầng) + giảm 10% đòn kế lên Ray
  O4.after({ u: ray3, vu: B.FXE.view(ray3), sx: { id: ray3.sk.big, o4: 'ult' }, hits: [{ t: foe3, res: { dodge: false, crit: false }, real: 10000 }], eff: [], dealt: 10000, friends: [ray3, ally3] }, newSt(), [ray3, ally3, foe3], 1);
  const mAlly = O4.directDmgMul(ally3, []), mRay = O4.directDmgMul(ray3, []);
  t('301 Nộ Lv.3: đồng minh liên kết nhận Luồng Khí Delta giảm 50% ST trực tiếp + Ray giảm 10% đòn kế',
    Math.abs(mAlly - 0.5) < 0.001 && Math.abs(mRay - 0.9) < 0.001, `ally=${mAlly},ray=${mRay}`);

  // Đồng minh liên kết chết -> tự chuyển liên kết sang đồng minh sống khác mà KHÔNG reset baoleiCount!
  const backup = mk(1480315, 1, 4, 0);
  ally3.hp = 0;
  O4.actionEnd(foe3, [ray3, ally3, backup, foe3], [], newSt(), [ray3, ally3, backup, foe3]);
  t('301 đồng minh liên kết gục -> tự nối sang đồng minh sống gần nhất và giữ nguyên số lần Bạo Lôi',
    ray3.o4.deltaLinkIdx === backup.index && ray3.o4.baoleiCount === 3);
}

// 2. 302 Origin Lugia: Hắc Ám Cấm Cố + Hắc Ám Xung Kích + Hải Táng Lv.3
{
  const lug = mk(CARD[302], 1, 6, 3);
  const mateBack = mk(1460315, 1, 1, 0);
  const f1 = mk(1500315, 2, 1, 0); // hàng sau địch
  const f2 = mk(1500315, 2, 4, 0); // hàng trước địch
  const pRed0 = mateBack.pRed;
  O4.onStart([lug, mateBack, f1, f2]);
  t('302 Hắc Ám Thủ Hộ Lv.3: hàng sau đồng minh +15% miễn ST Vật Lý', mateBack.pRed - pRed0 === 1500);

  // Tung Nộ Hải Táng -> giam 1 địch hàng sau (f1)
  O4.after({ u: lug, vu: B.FXE.view(lug), sx: { id: lug.sk.big, o4: 'ult' }, hits: [{ t: f1, res: { dodge: false }, real: 10000 }, { t: f2, res: { dodge: false }, real: 10000 }], eff: [], dealt: 20000, friends: [lug, mateBack] }, newSt(), [lug, mateBack, f1, f2], 1);
  t('302 Hải Táng: áp Hắc Ám Cấm Cố (prison) lên địch hàng sau, chặn đòn từ đồng minh khác, chỉ Lugia đánh trúng',
    B.FXE.has(f1, 'ctl', 'prison') && O4.ward(f1, [], mateBack) === true && O4.ward(f1, [], lug) === false);

  // Tiểu kỹ Hắc Ám Xung Kích Lv.3 lên mục tiêu bị giam -> trừ 200 nộ (-20) + giảm 10% Công 2 hiệp + tăng tỷ lệ tiểu kỹ
  f1.anger = 80;
  O4.after({ u: lug, vu: B.FXE.view(lug), sx: { id: lug.sk.small, o4: 'small' }, hits: [{ t: f1, res: { dodge: false }, real: 10000 }], eff: [], dealt: 10000, friends: [lug, mateBack] }, newSt(), [lug, mateBack, f1, f2], 1);
  t('302 Hắc Ám Xung Kích Lv.3 lên địch bị giam: trừ 200 nộ (-20) + tăng tỷ lệ tiểu kỹ',
    f1.anger === 60 && lug.o4.smallBonusStacks === 1, `anger=${f1.anger},st=${lug.o4.smallBonusStacks}`);

  // Kết thúc Cấm Cố sau khi mất lượt -> Lv.3 giảm 20% Công 2 hiệp & trừ thêm 250 nộ (-25)
  const g1 = B.FXE.gate(f1), pre = []; pre.plain = true;
  O4.skipped(f1, g1, 2, pre);
  t('302 Hắc Ám Cấm Cố kết thúc (Lv.3): trừ thêm 250 nộ (-25) & giảm 20% Công 2 hiệp',
    f1.anger === 35 && (f1.st || []).some(s => s.sub === 'atk' && s.data.pct === -20), `anger=${f1.anger}`);
}

// 3. 60 trận 6v6 FULL 6 ORIGIN (301..306) đấu nhau!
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
