// Thần Thú GO – D1b: TRẠNG THÁI trong trận (khống chế, sát thương theo thời gian, hồi máu theo lượt, khiên, chế giễu, phản thương, giải trừ, miễn khống chế, bất tử, chỉ số tạm "duy trì N hiệp, tối đa N tầng").
// Mỗi trạng thái là 1 mục trong u.st: { bid, key, kind, sub, id(buff_id client), rounds, stacks, max, pos(có lợi), noDispel, src, data }.
//   kind: ctl (sub: freeze|stun|petrify|sleep|bind chặn hành động · paralyze chặn đánh thường · silence chặn đại chiêu · flinch · confuse đánh đồng đội · taunted bị ép đánh người chế giễu)
//         stat (sub = tên chỉ số, data.pct hoặc data.value) | dot | hot | shield (data.amount) | taunt | thorns (data.val) | counter (data.pct, data.chance) | undying | immune_ctl
// Quy ước: kind ctl hết theo SỐ LẦN ĐƯỢC HÀNH ĐỘNG; các loại khác hết theo hiệp (cuối đại hiệp); dot/hot tính ở CUỐI đại hiệp rồi mới trừ hiệp ("3 hiệp" = 3 lần tính).
// Module khác (ngọc/quả/tiềm lực/thần khí… ở D2) cấp trạng thái đầu trận qua registerFx: {type:'status', status:{kind,sub,rounds,max,pos,data,id}} hoặc loại tắt {type:'immune_ctl'|'undying'|'thorns'|'counter'|'shield', ...} (xem startStatuses).
// Hệ số: battle.json -> fx. Cách hiểu mô tả skill là CHƯA XÁC MINH (xem skillfx.js).
const SX = require('./skillfx');
const BID = SX.BUFF_ID, DOT_SHOW = { frost: 16, armor: 24 };
function make(env) {
  const { CFG, R, clamp } = env;
  const F = CFG.fx;
  let seq = 0;
  const rnd = () => R();
  // eff = danh sách battle_skill_effect (mỗi buff_change tự bọc thành 1 mục có index của chủ buff); eff.plain=true -> danh sách buff_change thuần
  const emit = (out, tgt, item) => { if (!out) return; if (out.plain) out.push(item); else out.push({ index: tgt.index, show_stage: 2, attr_change: [], buff_change: [item] }); };
  // ----- thêm / bớt trạng thái -----
  function add(tgt, def, eff) {
    if (!tgt.st) tgt.st = [];
    const key = def.key || [def.kind, def.sub || '', def.skill || 0, def.pos ? 1 : 0].join(':'), n = def.stacks || 1;
    let s = tgt.st.find(x => x.key === key), status;
    if (s) { const was = s.stacks; s.stacks = Math.min(def.max || 1, s.stacks + n); s.rounds = Math.max(s.rounds, def.rounds); Object.assign(s.data, def.data || {}); status = s.stacks > was ? 4 : 3; }
    else { s = { bid: ++seq, key, kind: def.kind, sub: def.sub || '', id: def.id || 0, rounds: def.rounds, stacks: Math.min(def.max || 1, n), max: def.max || 1, pos: !!def.pos, noDispel: !!def.noDispel, src: def.src || 0, data: Object.assign({}, def.data || {}) }; tgt.st.push(s); status = 1; }
    if (s.id > 0) emit(eff, tgt, { buff_index: s.bid, buff_id: s.id, remain_round: s.rounds, status });
    return s;
  }
  function remove(tgt, s, eff) { const i = tgt.st.indexOf(s); if (i >= 0) tgt.st.splice(i, 1); if (s.id > 0) emit(eff, tgt, { buff_index: s.bid, buff_id: s.id, remain_round: 0, status: 2 }); }
  const has = (u, kind, sub) => (u.st || []).some(s => s.kind === kind && (sub === undefined || s.sub === sub) && s.rounds > 0);
  // ----- chỉ số hiệu dụng (gốc + trạng thái) -----
  const BASEK = ['atk', 'spatk', 'def', 'spdef', 'crit', 'critRes', 'critInt', 'block', 'blockInt', 'gb', 'boost', 'red', 'bossBoost', 'bossRed', 'life', 'ultBoost', 'pBoost', 'pRed', 'sBoost', 'sRed', 'ctlBoost', 'ctlRes', 'heal', 'spd'];
  function view(u) {
    const v = {}; BASEK.forEach(k => { v[k] = u[k] || 0; }); v.vuln = 0;
    (u.st || []).forEach(s => { if (s.kind !== 'stat' || s.rounds <= 0) return; const k = s.sub, n = s.stacks;
      if (k === 'vuln') v.vuln += s.data.pct * n;
      else if (k === 'healRecv') v.heal += s.data.pct * 100 * n;
      else if (k === 'speed') v.spd += (s.data.value || 0) * n;
      else if (SX.RATE.has(k) || k === 'ultBoost') v[k] += s.data.pct * 100 * n;
      else if (['atk', 'spatk', 'def', 'spdef'].includes(k)) v[k] *= Math.max(F.statFloor, 1 + s.data.pct / 100 * n); });
    v.heal = Math.max(F.healRecvMin, v.heal); v.spd = Math.max(1, v.spd);
    return v;
  }
  // ----- khống chế -----
  function gate(u) {
    const g = { act: true, normal: true, ult: true, confuse: false, taunted: 0, list: [] };
    (u.st || []).forEach(s => { if (s.kind !== 'ctl' || s.rounds <= 0) return; g.list.push(s);
      if (['freeze', 'stun', 'petrify', 'sleep', 'bind'].includes(s.sub)) g.act = false;
      else if (s.sub === 'paralyze') g.normal = false;
      else if (s.sub === 'silence') g.ult = false;
      else if (s.sub === 'confuse') g.confuse = true;
      else if (s.sub === 'taunted') g.taunted = s.data.by; });
    return g;
  }
  function consumeCtl(u, eff) { (u.st || []).filter(s => s.kind === 'ctl').forEach(s => { s.rounds--; if (s.rounds <= 0) remove(u, s, eff); else if (s.id > 0) emit(eff, u, { buff_index: s.bid, buff_id: s.id, remain_round: s.rounds, status: 3 }); }); }
  function tryCtl(src, vs, t, vt, e, skill, eff, crit) {
    if (e.onCrit && !crit) return false;
    if (has(t, 'immune_ctl')) return false;
    if (e.ctl !== 'taunted' && (t.boss && F.bossImmuneCtl)) return false;
    const ch = clamp(e.chance * (1 + vs.ctlBoost / 10000) - vt.ctlRes / 10000, 0, F.ctlChanceMax);
    if (e.chance < 1 ? rnd() >= ch : rnd() >= Math.max(ch, 1 - vt.ctlRes / 10000)) return false;
    add(t, { kind: 'ctl', sub: e.ctl, id: BID[e.ctl] || 0, rounds: e.rounds, max: 1, pos: false, src: src.index, skill, data: e.by ? { by: e.by } : {} }, eff);
    return true;
  }
  // ----- giải trừ -----
  function dispel(u, side, n, eff) {
    const want = side === 'enemy_buff' ? true : false;
    const list = (u.st || []).filter(s => s.pos === want && !s.noDispel && s.kind !== 'ctl' && s.rounds > 0 && !['undying', 'immune_ctl'].includes(s.kind) || (!want && s.kind === 'ctl' && !s.noDispel));
    let k = 0; while (k < n && list.length) { remove(u, list.pop(), eff); k++; } return k;
  }
  // ----- khiên / sát thương / hồi -----
  const shieldOf = u => (u.st || []).filter(s => s.kind === 'shield').reduce((a, s) => a + s.data.amount, 0);
  function absorb(t, dmg, eff) {
    let left = dmg;
    (t.st || []).filter(s => s.kind === 'shield').forEach(s => { if (left <= 0) return; const a = Math.min(left, s.data.amount); s.data.amount -= a; left -= a; if (s.data.amount <= 0) remove(t, s, eff); });
    return left;
  }
  // gây sát thương lên t, ghi attr_change. opt.dot: sát thương theo thời gian (khiên không đỡ nếu F.shieldAbsorbDot=false). Trả HP thật bị trừ.
  function hurt(t, dmg, eff, flag, opt) {
    opt = opt || {}; let left = Math.max(0, Math.round(dmg));
    if (!(opt.dot && !F.shieldAbsorbDot) && !opt.bypassShield) left = absorb(t, left, eff);
    if (left >= t.hp && has(t, 'undying')) left = Math.max(0, t.hp - 1);
    const real = Math.min(left, t.hp); t.hp -= real;
    eff.push({ index: t.index, show_stage: opt.stage || 2, buff_change: [], attr_change: [{ index: t.index, attr_type: 27, change_flag: flag || 0, value_change: real > 0 ? -real : 0, value: t.hp }] });
    if (t.hp <= 0) t.st = [];
    return real;
  }
  function heal(t, amt, eff, vt) {
    amt = Math.max(0, Math.round(amt * (1 + (vt || view(t)).heal / 10000))); const real = Math.min(amt, t.hpMax - t.hp); if (real <= 0) return 0;
    t.hp += real; eff.push({ index: t.index, show_stage: 2, buff_change: [], attr_change: [{ index: t.index, attr_type: 27, change_flag: 0, value_change: real, value: t.hp }] }); return real;
  }
  function setAnger(u, delta, eff, angerMax) {
    const o = u.anger; u.anger = clamp(u.anger + delta, 0, angerMax); if (u.anger !== o) eff.push({ index: u.index, show_stage: 1, buff_change: [], attr_change: [{ index: u.index, attr_type: 26, change_flag: 0, value_change: u.anger - o, value: u.anger }] });
  }
  // ----- trạng thái đầu trận từ module khác -----
  function startStatuses(u) {
    (u.fx || []).forEach(x => {
      const base = { src: u.index, pos: true, rounds: x.rounds || 99, max: x.max || 1 };
      if (x.type === 'status' && x.status) add(u, Object.assign({}, base, x.status), null);
      else if (x.type === 'immune_ctl') add(u, Object.assign({}, base, { kind: 'immune_ctl', id: BID.immune_ctl }), null);
      else if (x.type === 'undying') add(u, Object.assign({}, base, { kind: 'undying' }), null);
      else if (x.type === 'thorns') add(u, Object.assign({}, base, { kind: 'thorns', id: BID.thorns, data: { val: x.value || 0, pct: x.pct || 0, of: x.of || 'atk' } }), null);
      else if (x.type === 'counter') add(u, Object.assign({}, base, { kind: 'counter', data: { pct: x.pct || 100, chance: x.chance === undefined ? 1 : x.chance } }), null);
      else if (x.type === 'shield') add(u, Object.assign({}, base, { kind: 'shield', id: BID.shield, data: { amount: x.value || Math.round(u.hpMax * (x.pctMaxHp || 0) / 100) } }), null);
      else if (x.type === 'ctl_res') u.ctlRes = (u.ctlRes || 0) + (x.value || 0);
    });
  }
  // ----- sau mỗi đòn trúng: phản thương / phản kích (trả danh sách sự kiện phụ) -----
  function onHit(a, t, res, eff, extra) {
    if (res.dodge || t.hp <= 0 && !res.dmg) return;
    (t.st || []).filter(s => s.kind === 'thorns' && s.rounds > 0).forEach(s => { if (a.hp <= 0) return;
      const val = Math.round((s.data.val || (s.data.pct / 100 * (s.data.of === 'spatk' ? t.spatk : t.atk))) * s.stacks);
      if (val > 0) hurt(a, val, eff, CFG.flags.back, { bypassShield: false, stage: 2 }); });
    if (t.hp > 0 && a.hp > 0 && extra && extra.counter) { const c = (t.st || []).find(s => s.kind === 'counter' && s.rounds > 0); if (c && rnd() < c.data.chance) extra.counter(t, a, c); }
  }
  // ----- cuối đại hiệp: dot/hot, giảm hiệp, hết hạn -> danh sách battle_buff_event -----
  function tickEnd(U) {
    const evs = [];
    const bev = (u, s, attr, chg) => evs.push({ index: u.index, buff_index: s.bid, buff_id: s.id || DOT_SHOW[s.sub] || BID[s.sub] || 16, remain_round: Math.max(0, s.rounds), attr_change: attr || [], buff_change: chg || [] });
    U.forEach(u => {
      if (u.hp <= 0) return;
      (u.st || []).slice().forEach(s => {
        if (u.hp <= 0) return;
        if (s.kind === 'dot') {
          const d = s.data; let dmg = (d.flat || 0) + (d.hpPct ? u.hpMax * d.hpPct / 100 : 0) + (d.per || 0); dmg = Math.max(1, Math.round(dmg * s.stacks));
          if (d.hpPct && u.boss && F.bossImmuneDot) dmg = 0;
          if (dmg > 0) { const tmp = []; hurt(u, dmg, tmp, 0, { dot: true }); bev(u, s, tmp.flatMap(x => x.attr_change), []); }
        } else if (s.kind === 'hot') {
          const d = s.data, amt = (d.pctMaxHp ? u.hpMax * d.pctMaxHp / 100 : 0) + (d.per || 0); const tmp = []; heal(u, amt * s.stacks, tmp); if (tmp.length) bev(u, s, tmp.flatMap(x => x.attr_change), []);
        }
      });
    });
    U.forEach(u => {
      (u.st || []).slice().forEach(s => {
        if (s.kind === 'ctl') { if (u.hp <= 0 || s.rounds <= 0) remove(u, s, []); return; }   // khống chế hết theo số lần hành động
        s.rounds--;
        if (u.hp <= 0) return;
        if (s.rounds <= 0) { const chg = []; chg.plain = true; remove(u, s, chg); if (chg.length) bev(u, s, [], chg); }
        else if (s.id > 0 && s.rounds < 90) bev(u, s, [], [{ buff_index: s.bid, buff_id: s.id, remain_round: s.rounds, status: 3 }]);
      });
      if (u.pcCd > 0) u.pcCd--; if (u.ultCd > 0) u.ultCd--;
    });
    return evs;
  }
  const reset = () => { seq = 0; };
  return { reset, add, remove, has, view, gate, consumeCtl, tryCtl, dispel, shieldOf, absorb, hurt, heal, setAnger, startStatuses, onHit, tickEnd, cfg: F };
}
module.exports = { make };
