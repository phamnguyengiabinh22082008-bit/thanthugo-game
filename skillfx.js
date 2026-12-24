// Thần Thú GO – K2 (D1b/D1c): đọc MÔ TẢ skill (skill_initiative_json, cột desc) thành dữ liệu hiệu ứng cho battle.js.
// Server gốc không có trong client nên cách hiểu mô tả là CHƯA XÁC MINH; chỗ nào parser không hiểu thì ghi vào skill_fx_report.txt (node skillfx.js để tạo lại).
// Sửa tay từng skill: skill_fx_override.json  { "203124": { "effects": [...], "target": {...} } }  (ghi đè hoàn toàn skill đó).
// Đầu ra get(id) = { id, name, target:{k,col,n}, effects:[...], recastOnKill, extraAttack, execute, unparsed:[đoạn chưa hiểu] }.
// Mã hiệu ứng: ctl | dot | drain | heal | hot | shield | taunt | thorns | dispel | stat | anger | power_cost | extra_true (xem battle_fx.js).
const TB = require('./battle_tables.json');
let OV = {}; try { OV = require('./skill_fx_override.json'); } catch (e) { /* không có thì thôi */ }
const N = '(\\d+(?:\\.\\d+)?)';
// khống chế: tên Trung -> loại. buff_id = id trong buffer_basic_json để client hiện icon (đối chiếu config; 0 = không có id riêng)
const CTL = { '冰冻': 'freeze', '冻结': 'freeze', '眩晕': 'stun', '麻痹': 'paralyze', '沉默': 'silence', '混乱': 'confuse', '畏缩': 'flinch', '石化': 'petrify', '缠绕': 'bind', '沉睡': 'sleep', '浅眠': 'silence', '假寐': 'flinch' };
const BUFF_ID = { freeze: 9, stun: 18, silence: 25, paralyze: 45, bind: 500, confuse: 6037, flinch: 2151, petrify: 18, sleep: 18,
  poison: 16, burn: 33, bleed: 7401, seed: 7302, flame: 6018, sacred: 33, frost: 0, armor: 24, shield: 8102, taunt: 2031, thorns: 3, hot: 7501, vuln: 7706, immune_ctl: 8903 };
const DOT = { '中毒': 'poison', '灼烧': 'burn', '出血': 'bleed', '寄生种子': 'seed', '烈焰': 'flame', '圣火': 'sacred', '熔甲': 'armor', '霜气': 'frost' };
const STATW = [['物攻和特攻', ['atk', 'spatk']], ['物防和特防', ['def', 'spdef']], ['物攻伤害减免', ['pRed']], ['物攻', ['atk']], ['特攻', ['spatk']], ['攻击', ['atk', 'spatk']], ['物防', ['def']], ['特防', ['spdef']],
  ['暴击强度', ['critInt']], ['暴击抗性', ['critRes']], ['暴抗', ['critRes']], ['暴击率', ['crit']], ['暴击', ['crit']], ['格挡率', ['block']], ['格挡强度', ['blockInt']], ['格挡', ['block']],
  ['控制抵抗', ['ctlRes']], ['伤害减免', ['red']], ['伤害加深', ['boost']], ['增伤', ['boost']], ['吸血', ['life']]];
const RATE = new Set(['crit', 'critRes', 'critInt', 'block', 'blockInt', 'ctlRes', 'red', 'pRed', 'boost', 'life']);   // chỉ số % lưu x100 (1% = 100)
const num = s => parseFloat(s);

function parseTarget(d) {
  const head = (d.split(/造成|治疗|回复|恢复|为所有|为全体|增加护盾/)[0] || '').replace(/\s/g, '');
  let m;
  if ((m = head.match(/随机(\d)/))) return { k: 'random', n: +m[1] };
  if (/血量最低|最低血量/.test(head)) return { k: 'lowhp', n: 1 };
  if (/攻击最高/.test(head)) return { k: 'highatk', n: 1 };
  if (/横排/.test(head)) return { k: 'line', n: 2 };
  if (/后排全体|全体后排/.test(head)) return { k: 'col', col: 'back', n: 0 };
  if (/前排全体|全体前排/.test(head)) return { k: 'col', col: 'front', n: 0 };
  if (/全体|所有/.test(head)) return { k: 'all', n: 0 };
  if (/后排/.test(head)) return { k: 'col', col: 'back', n: /单体|单个/.test(head) ? 1 : 0 };
  if (/前排/.test(head)) return { k: 'col', col: 'front', n: /单体|单个/.test(head) ? 1 : 0 };
  if ((m = head.match(/(\d)个|(\d)名/))) return { k: 'random', n: +(m[1] || m[2]) };
  return { k: 'single', n: 1 };
}

// một "đoạn" (cắt theo 。；) -> danh sách hiệu ứng. ctx.cdText để lấy hồi chiêu
function parseSeg(seg, out, unparsed) {
  let used = false; const push = e => { out.push(e); used = true; };
  const dur = (seg.match(/持续(\d+)回合/) || seg.match(/(\d+)回合/) || [])[1];
  const maxS = /无限叠加/.test(seg) ? 99 : +((seg.match(/最多(?:叠加|拥有|叠)?(\d+)层/) || [])[1] || 1);
  const chance = (seg.match(new RegExp(N + '%(?:几率|概率)')) || [])[1];
  const onCrit = /暴击时/.test(seg), noDispel = /不可(?:被)?驱散|无法(?:被)?(?:驱散|移除)|不能被驱散/.test(seg);
  // ---- sức mạnh đánh đổi (力量代价) ----
  if (/力量代价/.test(seg) && /扣除/.test(seg)) {
    push({ k: 'power_cost', hpPct: num((seg.match(new RegExp('扣除' + N + '%')) || [])[1] || 0), ultBoost: num((seg.match(new RegExp('大招伤害' + N + '%')) || [])[1] || 0), rounds: +(dur || 1), cd: +((seg.match(/冷却时间(\d+)回合/) || [])[1] || 0) });
    return used;
  }
  // ---- khống chế ----
  for (const w in CTL) {
    if (!seg.includes(w)) continue;
    if (new RegExp('(免疫|抵抗|抗性)[^，；]{0,3}' + w).test(seg) || new RegExp(w + '(抵抗|免疫)').test(seg)) continue;
    if (/浅眠|假寐/.test(w) && !/使/.test(seg)) continue;
    const near = seg.slice(Math.max(0, seg.indexOf(w) - 14), seg.indexOf(w) + 12);
    const ch = (near.match(new RegExp(N + '%(?:几率|概率)')) || [])[1];
    push({ k: 'ctl', ctl: CTL[w], chance: ch ? num(ch) / 100 : (chance && !/几率额外/.test(seg) ? num(chance) / 100 : 1), rounds: +((seg.slice(seg.indexOf(w)).match(/(\d+)回合/) || [])[1] || dur || 1), onCrit });
  }
  // ---- sát thương theo thời gian ----
  for (const w in DOT) {
    if (!seg.includes(w) || new RegExp('免疫' + w).test(seg)) continue;
    if (/提高敌方全体受到的|受到的持续伤害|增加自身.*标记|对被.*影响的敌人/.test(seg) && !/叠加|添加|附加|施加|使对手/.test(seg)) continue;
    const e = { k: 'dot', dot: DOT[w], stacks: 1, maxStack: maxS, rounds: +(dur || 3), maxHpPct: 0, atkPct: 0, flat: 0 };
    let m;
    if ((m = seg.match(/(?:叠加|添加|附加|叠)(\d)层/))) e.stacks = +m[1]; else if ((m = seg.match(/一层/))) e.stacks = 1;
    if ((m = seg.match(new RegExp('每层[^，；]{0,12}?造成[^，；]{0,8}?最大生命值' + N + '%')))) e.maxHpPct = num(m[1]);
    else if ((m = seg.match(new RegExp('造成[^，；]{0,10}?(?:自身)?' + N + '%[^，；]{0,3}?(物攻|特攻)的真实伤害')))) { e.atkPct = num(m[1]); e.of = m[2] === '物攻' ? 'atk' : 'spatk'; }
    else if ((m = seg.match(new RegExp('每层[^，；]{0,10}?造成' + N + '%(?:自身)?(物攻|特攻)')))) { e.atkPct = num(m[1]); e.of = m[2] === '物攻' ? 'atk' : 'spatk'; }
    else if ((m = seg.match(/每层.*?(?:造成|掉血)(\d+)点/)) || (m = seg.match(/每回合造成(\d+)点伤害/))) e.flat = +m[1];
    else if ((m = seg.match(new RegExp('每层[^，；]{0,6}?' + N + '%(特攻|物攻)')))) { e.atkPct = num(m[1]); e.of = m[2] === '物攻' ? 'atk' : 'spatk'; }
    if (!e.maxHpPct && !e.atkPct && !e.flat) { if (w === '寄生种子') e.maxHpPct = 1.5; else if (w === '熔甲' || w === '霜气') { e.atkPct = 0; } else { e.atkPct = 30; e.of = 'spatk'; e.guess = true; } }
    if ((m = seg.match(new RegExp('(\\d+)%几率额外叠加(\\d)层')))) { e.extraChance = +m[1] / 100; e.extraStacks = +m[2]; }
    if ((m = seg.match(/持续(\d+)回合.*?最多(\d+)层/))) e.rounds = +m[1];
    if (w === '熔甲') { e.defCut = num((seg.match(new RegExp('降低对手' + N + '%物防')) || [])[1] || 0); }
    if (w === '霜气') { e.ctlResCut = num((seg.match(new RegExp('降低控制抵抗' + N + '%')) || [])[1] || 0); e.atkPct = num((seg.match(new RegExp('造成' + N + '%[^，；]{0,6}特攻')) || [])[1] || 0); e.of = 'spatk'; }
    if (noDispel) e.noDispel = true;
    push(e);
    break;   // mỗi đoạn tối đa 1 loại dot (đủ cho skill hiện có)
  }
  // ---- hút máu từ sát thương gây ra ----
  let m;
  if ((m = seg.match(new RegExp('(?:伤害(?:总值)?的|造成伤害的)' + N + '%(?:会)?(?:转化|转换)为自身血量')))) push({ k: 'drain', pct: num(m[1]) });
  else if ((m = seg.match(new RegExp('伤害的' + N + '%转为自身血量')))) push({ k: 'drain', pct: num(m[1]) });
  else if ((m = seg.match(new RegExp('伤害总值的' + N + '%转化为自身血量')))) push({ k: 'drain', pct: num(m[1]) });
  if ((m = seg.match(new RegExp('使所有友军单位获得' + N + '%吸血')))) push({ k: 'stat', who: 'allies', stat: 'life', pct: num(m[1]), rounds: +(dur || 2), max: 1 });
  // ---- hồi máu ----
  if ((m = seg.match(new RegExp('治疗血量最低的(?:(\\d)名)?友方单位' + N + '%自身(物攻|特攻)')))) push({ k: 'heal', who: m[1] ? 'lowest' + m[1] : 'lowest1', pct: num(m[2]), of: m[3] === '物攻' ? 'atk' : 'spatk', bonusIfDot: /持续伤害/.test(seg) ? 25 : 0 });
  else if ((m = seg.match(new RegExp('治疗所有友军自身' + N + '%特攻')))) push({ k: 'heal', who: 'all', pct: num(m[1]), of: 'spatk', lowBonus: /低于30%/.test(seg) ? 25 : 0 });
  else if ((m = seg.match(new RegExp('治疗血量最低的友方单位' + N + '%自身(物攻|特攻)')))) push({ k: 'heal', who: 'lowest1', pct: num(m[1]), of: m[2] === '物攻' ? 'atk' : 'spatk' });
  else if ((m = seg.match(new RegExp('回复血量最低的友军' + N + '%特攻')))) push({ k: 'heal', who: 'lowest1', pct: num(m[1]), of: 'spatk', rounds: +(dur || 1) });
  if (/并每回合恢复.{0,6}?(\d+)%特攻的血量/.test(seg) && (m = seg.match(new RegExp('每回合恢复[^，；]*?' + N + '%特攻')))) push({ k: 'hot', who: 'allies', pctOf: 'spatk', pct: num(m[1]), rounds: +(dur || 2) });
  if ((m = seg.match(new RegExp('【?愈合】?[^；]*?每回合回复自身' + N + '%最大生命值')))) push({ k: 'hot', who: 'self', pctMaxHp: num(m[1]), rounds: +(dur || 3) });
  // ---- khiên ----
  if (/护盾/.test(seg) && !/带有护盾|对方带有护盾/.test(seg) && ((m = seg.match(new RegExp('吸收最多[^，；]*?自身' + N + '%特攻'))))) push({ k: 'shield', who: 'allies', pct: num(m[1]), of: 'spatk', rounds: +(dur || 2) });
  // ---- chế giễu / phản thương ----
  if (/自身获得【嘲讽】/.test(seg)) push({ k: 'taunt', who: 'self', rounds: +(seg.match(/嘲讽[^，；]*?(\d+)回合|持续(\d+)回合/) || [0, 1, 1]).slice(1).find(Boolean) || 1 });
  else if (/嘲讽(?:前排)?敌人|嘲讽对手/.test(seg) || /张开【亚空间领域】/.test(seg)) push({ k: 'taunt', who: 'enemies', rounds: +((seg.match(/嘲讽[^，；]*?(\d+)回合/) || seg.match(/持续(\d+)回合/) || [])[1] || 1) });
  if ((m = seg.match(new RegExp('【反伤】[^；]*?造成' + N + '%[^，；]{0,6}?特攻的真实伤害')))) push({ k: 'thorns', pct: num(m[1]), of: 'spatk', rounds: +(dur || 2) });
  // ---- giải trừ ----
  if ((m = seg.match(/(?:驱散|清除)目标(\d)?个增益|必定驱散目标(\d)个增益效果|清除对手(\d)个增益|驱散(?:1个)?增益buff|清除目标1个增益/))) push({ k: 'dispel', side: 'enemy_buff', n: +(m[1] || m[2] || m[3] || 1) });
  if (/净化自身(\d)?个减益/.test(seg)) push({ k: 'dispel', side: 'self_debuff', n: +((seg.match(/净化自身(\d)?个减益/) || [])[1] || 1), onCrit });
  if (/驱散所有友军的(\d)个减益/.test(seg)) push({ k: 'dispel', side: 'ally_debuff', n: +seg.match(/驱散所有友军的(\d)个减益/)[1] });
  // ---- nộ ----
  if ((m = seg.match(new RegExp('(?:减少|降低)(?:目标|对手)?' + N + '(?:点)?怒气')))) push({ k: 'anger', who: 'hit', mode: 'pts', value: -num(m[1]) });
  if ((m = seg.match(new RegExp('我方后排友军获得' + N + '点怒气')))) push({ k: 'anger', who: 'allies_back', mode: 'pts', value: num(m[1]) });
  if ((m = seg.match(new RegExp('获得' + N + '%怒气'))) && !/力量代价/.test(seg)) push({ k: 'anger', who: 'self', mode: 'pct', value: num(m[1]), ifControlled: /已被控制/.test(seg) });
  // ---- thay đổi chỉ số có thời hạn (duy trì N hiệp, tối đa N tầng) ----
  if (!/力量代价/.test(seg)) {
    const re = new RegExp('(降低|减少|提升|增加|提高|偷取|获得)([^%，；。\\d]{0,10}?)' + N + '%([^，；。\\d]*)', 'g'); let mm;
    while ((mm = re.exec(seg))) {
      const verb = mm[1], subj = mm[2], pct = num(mm[3]), phrase = mm[4];
      if (/几率|概率|暴击时|伤害转化|转化/.test(subj + phrase) && !/暴击率|暴击强度|暴击抗性/.test(phrase)) continue;
      if (/小技能触发|治疗效果|受到的治疗/.test(phrase)) {
        if (/治疗效果/.test(phrase)) { out.push({ k: 'stat', who: 'hit', stat: 'healRecv', pct: -pct, rounds: +(dur || 2), max: maxS, chance: chance ? num(chance) / 100 : 1 }); used = true; }
        continue; }
      if (/%?(?:无视|转化)/.test(phrase) || /无视目标/.test(subj + phrase)) continue;
      const found = []; STATW.forEach(([w, ks]) => { if (phrase.includes(w) && !found.some(f => f.w.includes(w) && f.w !== w)) found.push({ w, ks }); });
      const stats = []; found.forEach(f => f.ks.forEach(k => { if (!stats.includes(k)) stats.push(k); }));
      let who = /自身|己方自己/.test(subj) ? 'self' : /后排友/.test(subj) || /友方后排/.test(subj) ? 'allies_back' : /友军|友方/.test(subj) ? 'allies' : /目标|对手|敌方/.test(subj) ? 'hit' : (verb === '降低' || verb === '减少') ? 'hit' : 'self';
      if (/全体友军|所有友军/.test(seg) && who === 'self' && /提升|增加/.test(verb) && !/自身/.test(subj)) who = 'allies';
      const neg = verb === '降低' || verb === '减少' || verb === '偷取' && false;
      if (!stats.length && /受到的伤害|受到伤害/.test(subj + phrase) || /易伤|目标受到的伤害/.test(seg) && /增加|提高/.test(verb) && /受到的?伤害/.test(seg.slice(mm.index - 6, mm.index + mm[0].length + 8))) {
        out.push({ k: 'stat', who: 'hit', stat: 'vuln', pct, rounds: +(dur || 2), max: maxS, chance: 1 }); used = true; continue; }
      stats.forEach(st => { out.push({ k: 'stat', who: verb === '偷取' ? 'hit' : who, stat: st, pct: neg || verb === '偷取' ? -pct : pct, rounds: +(dur || 2), max: maxS, chance: chance && who === 'hit' && !/几率额外/.test(seg) ? num(chance) / 100 : 1, onCrit: onCrit && who === 'hit' }); used = true; });
      if (verb === '偷取') stats.forEach(st => out.push({ k: 'stat', who: 'self', stat: st, pct, rounds: +(dur || 2), max: maxS, chance: 1 }));
    }
    if (/伤害加深/.test(seg) && !out.some(e => e.k === 'stat' && e.stat === 'boost' && e._seg === seg) && (m = seg.match(new RegExp('获得' + N + '%伤害加深')))) { /* đã bắt ở trên */ }
  }
  if ((m = seg.match(new RegExp('受到的伤害(?:提升|增加|提高)' + N + '%')))) { out.push({ k: 'stat', who: 'hit', stat: 'vuln', pct: num(m[1]), rounds: +(dur || 2), max: maxS, chance: 1 }); used = true; }
  if ((m = seg.match(new RegExp('提升自身' + N + '点速度')))) { out.push({ k: 'stat', who: 'self', stat: 'speed', value: num(m[1]), rounds: +(dur || 2), max: maxS, chance: 1 }); used = true; }
  if ((m = seg.match(new RegExp('第一次(?:行动|释放大招)前获得' + N + '速度')))) { out.push({ k: 'stat', who: 'self', stat: 'speed', value: num(m[1]), rounds: 1, max: 1, chance: 1, atStart: true }); used = true; }
  if ((m = seg.match(new RegExp('(暴击强度|暴击率|伤害减免)(?:提高|提升|增加)' + N + '%')))) { const ks = (STATW.find(x => x[0] === m[1]) || [0, []])[1]; ks.forEach(k => out.push({ k: 'stat', who: 'self', stat: k, pct: num(m[2]), rounds: +(dur || 1), max: 1, chance: 1 })); used = true; }
  if ((m = seg.match(/获得(\d)次【闪避】/))) { out.push({ k: 'dodge', n: +m[1] }); used = true; }
  // ---- hiệu ứng riêng ----
  if ((m = seg.match(new RegExp('直接斩杀血量低于' + N + '%')))) { out.push({ k: 'execute', hpPct: num(m[1]) }); used = true; }
  if ((m = seg.match(new RegExp('额外造成(\\d+)点的伤害')))) { out.push({ k: 'extra_true', flat: +m[1] }); used = true; }
  if ((m = seg.match(new RegExp('附加[^，；]*?已损失生命值' + N + '%的真实伤害')))) { out.push({ k: 'extra_true', lostSelfPct: num(m[1]) }); used = true; }
  if ((m = seg.match(new RegExp('附加目标已损失生命值' + N + '%的真实伤害')))) { out.push({ k: 'extra_true', lostTargetPct: num(m[1]) }); used = true; }
  if ((m = seg.match(new RegExp('附加目标当前生命值' + N + '%的真实伤害')))) { out.push({ k: 'extra_true', curTargetPct: num(m[1]) }); used = true; }
  if (/几率额外进行一次攻击/.test(seg)) { out.push({ k: 'extra_attack', chance: num((seg.match(new RegExp(N + '%几率额外进行一次攻击')) || [0, 0])[1]) / 100 }); used = true; }
  if (/可以再次释放/.test(seg)) { out.push({ k: 'recast_on_kill', max: +((seg.match(/最多(\d)次/) || [])[1] || 1) }); used = true; }
  if (/对.*?(?:额外造成|伤害提升|增伤)[^，；]*?(\d+)%/.test(seg) && /【防】宠|【攻】宠|【技】宠/.test(seg)) { out.push({ k: 'type_bonus', pct: num(seg.match(/(\d+)%/)[1]), vs: (seg.match(/【(.)】宠/) || [])[1] }); used = true; }
  return used;
}

const cache = {};
function get(id) {
  id = String(id); if (cache[id]) return cache[id];
  if (OV[id]) return (cache[id] = Object.assign({ id, effects: [], target: { k: 'single', n: 1 }, unparsed: [] }, OV[id]));
  const s = TB.skills[id], d = s ? s[3] || '' : '';
  const out = [], unparsed = [];
  const target = parseTarget(d);
  const segs = d.replace(/\n/g, '。').split(/[。；]/).map(x => x.trim()).filter(Boolean);
  segs.forEach(seg => {
    if (/^【.+】[：:]/.test(seg)) return;                                   // dòng chú thích kiểu 【短路】：无法回复怒气
    const ok = parseSeg(seg, out, unparsed);
    if (!ok && /(降低|减少|提升|增加|提高|驱散|清除|叠加|添加|附加|施加|使|获得|治疗|回复|恢复|护盾|标记|嘲讽|持续)/.test(seg) && !/^(?:对|攻击).{0,12}造成\d+(?:\.\d+)?%(?:物攻|特攻)?伤害[，。]?$/.test(seg) && !/^对[^，]*?造成\d+(?:\.\d+)?%(?:物攻|特攻)伤害$/.test(seg)) unparsed.push(seg);
  });
  const r = { id: +id, name: s ? s[0] : '', target, effects: out, unparsed };
  return (cache[id] = r);
}
const clear = () => { Object.keys(cache).forEach(k => delete cache[k]); };

// báo cáo độ phủ cho các skill pet chơi được (okcards)
function report() {
  const used = new Set(); TB.okcards.forEach(c => (TB.cards[c][1] || []).forEach(s => used.add(String(s))));
  const L = [], kinds = {}; let full = 0, part = 0;
  [...used].sort().forEach(id => { const f = get(id); f.effects.forEach(e => { kinds[e.k] = (kinds[e.k] || 0) + 1; });
    if (f.unparsed.length) { part++; L.push(id + ' ' + f.name + ' | chưa hiểu: ' + f.unparsed.join(' / ')); } else full++; });
  return { total: used.size, full, part, kinds, lines: L };
}
module.exports = { get, clear, report, parseTarget, BUFF_ID, RATE, CTL, DOT };
if (require.main === module) {
  const r = report(); const txt = '// skill_fx_report.txt – độ phủ bộ đọc mô tả skill (node skillfx.js)\n// Tổng skill chơi được: ' + r.total + ' | hiểu hết: ' + r.full + ' | còn đoạn chưa hiểu: ' + r.part + '\n// Số hiệu ứng theo loại: ' + JSON.stringify(r.kinds) + '\n// Sửa/bổ sung bằng skill_fx_override.json\n' + r.lines.join('\n') + '\n';
  require('fs').writeFileSync(__dirname + '/skill_fx_report.txt', txt); console.log(txt.slice(0, 6000));
}
