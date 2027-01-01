// Thần Thú GO – các sự kiện cũ trước đây mở ra trống hoặc chỉ có khung: Đập Trứng Vui Vẻ 9260/9261 · Hộp Quà Tự Chọn 9670–9673 · Rương Thần Bí 9846–9849 · Tầm Bảo Vận Mệnh 9901–9903.
// Quà, giá, số lần ở đây là [tự đặt] vì bảng gốc nằm trên máy chủ Trung. Lên lịch: Đập Trứng theo ngày/tuần/tháng, ba sự kiện kia làm mới mỗi thứ Hai.
const K = require('./kit24');
const { now, dayNo, weekNo, items, wpick } = K;
const U = { egg: 220, gift: 266, chest: 297, tre: 2105 };
// Đập Trứng: [tên tab, kỳ đếm, [[số lần quay, quà]]]
const EGG = [
  ['Hôm Nay', 'd', [[5, [[2, 100], [1, 200000]]], [10, [[10006, 2]]], [20, [[2, 300], [20601, 2000]]], [40, [[10006, 5], [26001, 2000]]]]],
  ['Tuần Này', 'w', [[50, [[2, 500], [28101, 100]]], [100, [[10006, 10], [30001, 200]]], [200, [[26101, 3], [2, 1000]]], [350, [[26102, 3], [10293, 5]]]]],
  ['Mùa Này', 'm', [[200, [[2, 1500], [28101, 300]]], [500, [[26102, 5], [10006, 20]]], [1000, [[41001, 20], [2, 5000]]]]],
];
// Hộp Tự Chọn: [tên, mã gói nạp, số lần mỗi tuần, quà chắc có, [các ô, mỗi ô vài món để chọn một]]
const GIFT = [
  ['Hộp Nuôi Pet', 10921, 3, [[2, 1000]], [[[20601, 8000], [27, 2000000], [1, 3000000]], [[10103, 60], [28002, 15], [26003, 60]], [[28101, 200], [30001, 200], [26001, 3000]]]],
  ['Hộp Thần Thú', 10922, 3, [[2, 2500]], [[[41001, 10], [41002, 10], [41003, 10]], [[26102, 2], [10293, 5], [28101, 300], [30001, 300]], [[10055, 10], [17, 8000], [10006, 15]]]],
];
// Rương Thần Bí: mỗi tầng có một giải lớn nằm ngẫu nhiên. [số rương của tầng]
const FLOOR = [9, 9, 16, 16, 16, 25, 25, 36], BOX_COST = 200;
const BIG = [[41001, 15, 6, 1], [41002, 15, 6, 1], [21501, 3, 6, 1], [26102, 5, 4, 2], [10293, 10, 4, 3], [2, 5000, 3, 4]]; // [món, số, số lần chọn được, từ tầng]
const SMALL = [[[2, 150], 20], [[1, 300000], 20], [[10006, 1], 20], [[20601, 800], 15], [[27, 200000], 15], [[28101, 50], 8], [[30001, 50], 8], [[26001, 800], 8], [[17, 600], 10]];
// Tầm Bảo: 12 món quanh bàn quay và 4 ô Kim Cương ăn theo phần trăm hũ. [món, trọng số, quý]
const TRE = [[[26102, 2], 2, 1], [[10006, 3], 12, 0], [[20601, 1500], 16, 0], [[41001, 5], 2, 1], [[1, 500000], 18, 0], [[28101, 80], 10, 0], [[26101, 1], 5, 1], [[27, 400000], 16, 0], [[30001, 80], 10, 0], [[10293, 2], 3, 1], [[26001, 1200], 12, 0], [[17, 1000], 14, 0]];
const POT = [[5, 3], [15, 1], [20, .6], [10, 1.6]]; // [phần trăm hũ, trọng số]
const TRE_SCORE = [[50, [[2, 200], [10006, 2]]], [150, [[28101, 150], [30001, 150]]], [300, [[26101, 3], [2, 500]]], [600, [[10293, 5], [26001, 5000]]], [1000, [[26102, 5], [41001, 10]]]];
const POT0 = 2000, POT_ADD = 20;

function make(ctx, kit, on) {
  const { BAG } = kit, it = l => items(l);
  const st = { egg: {}, wk: 0, gift: {}, chest: null, tre: null };
  const cnt = k => { const e = on.ev24.dump(), x = e[k]; return (x && x.c && x.c.draw) || 0; };
  const key = k => { on.ev24.reds(); return k + on.ev24.dump()[k].id; }; // reds() làm mới ngày/tuần/mùa của bộ đếm
  const fresh = () => {
    if (st.wk === weekNo() && st.chest && st.tre) return;
    st.wk = weekNo(); st.gift = {}; st.chest = { f: 1, pick: 0, used: {}, big: 0, open: {} }; st.tre = { pot: POT0, score: 0, got: {}, log: [] }; hide();
  };
  const size = () => FLOOR[st.chest.f - 1] || 36;
  function hide() { st.chest.big = 1 + Math.floor(Math.random() * size()); }
  // ===== Đập Trứng Vui Vẻ =====
  const eggTab = (i) => { const [name, k, l] = EGG[i], id = key(k), got = st.egg[id] || {}, c = cnt(k); return { assort_id: i + 1, assort_name: name, type: 2, task_list: l.map(([n, rw], j) => ({ index: j + 1, finish_num: Math.min(c, n), need_num: n, status: got[j] ? 2 : c >= n ? 1 : 0, reward: it(rw) })) }; };
  const egg = () => ({ uid: U.egg, result: 0, assort_list: EGG.map((_, i) => eggTab(i)) });
  // ===== Hộp Quà Tự Chọn =====
  const gOf = i => st.gift[i] || (st.gift[i] = { n: 0, sel: {}, look: {} });
  const gift = i => { const [name, charge, max, base, slots] = GIFT[i - 1], g = gOf(i); return { index: i, index_desc: name, charge_id: charge, base_item: it(base), limit_times: max, buy_times: g.n, optional_item_list: slots.map((l, s) => ({ optional_id: s + 1, is_looked: 1, last_task_id: g.sel[s + 1] || 0, task_list: l.map((x, k) => ({ task_id: k + 1, item: it([x]), task_desc: '', task_status: 1 })) })) }; };
  const gifts = () => ({ result: 0, uid: U.gift, bg_card: 'resource/assets/gameui/33_act/52_diy_gift/bg_word_diy_gift_0001.png', optional_gift: GIFT.map((_, i) => gift(i + 1)) });
  // ===== Rương Thần Bí =====
  const ci = ([id, num]) => ({ type: 1, id, num });
  const box = p => ({ pos: p, items: st.chest.open[p] ? [ci(st.chest.open[p])] : [], is_big: st.chest.open[p] && p === st.chest.big ? 1 : 0 });
  const chest = () => { const c = st.chest; return { result: 0, uid: U.chest, banner: '', floor: c.f, show_info_list: [{ type: 6, id: 1460105 }, { type: 6, id: 1910105 }], box_list: Array.from({ length: size() }, (_, i) => box(i + 1)), big_reward_list: BIG.map(([id, num, max, f], i) => ({ index: i + 1, items: ci([id, num]), chest_num: c.used[i + 1] || 0, max_num: max, unlock_floor: f })), cost: it([[2, BOX_COST]]), big_reward_choose: c.pick, is_all_end: c.f >= FLOOR.length && c.open[c.big] ? 1 : 0, card_res: '' }; };
  // ===== Tầm Bảo Vận Mệnh =====
  const tr = ([x, , s]) => ({ type: 2, id: x[0], num: x[1], percent: 0, is_super: s }), score = () => { let hit = 0; return TRE_SCORE.map(([n, rw], i) => ({ score: n, status: st.tre.got[i] ? 2 : st.tre.score >= n && !hit++ ? 1 : 0, reward: it(rw) })); };
  const treasure = () => ({ result: 0, uid: U.tre, reward_list: TRE.map(tr).concat(POT.map(([p]) => ({ type: 3, id: 2, num: 0, percent: p, is_super: 0 }))), one_cost: it([[2, 100]]), ten_cost: it([[2, 900]]), dial: st.tre.pot, add_dial: POT_ADD, fix_reward: it([[1, 50000]]), add_score: 10, cur_score: st.tre.score, score_list: score(), log_list: st.tre.log });

  const H = {
    9230: (r, send) => send(9230, { uid: +r.uid || 116, result: 0, shop_type: 1, shop_end_time: now() + 86400 * 30, tag_image: '' }),
    9260: (r, send) => send(9260, egg()),
    9261: (r, send) => {
      const i = (+r.assort || 0) - 1, j = (+(r.index || r.task_id) || 0) - 1, e = EGG[i], t = e && eggTab(i).task_list[j];
      if (!t || t.status !== 1) return send(9261, { uid: U.egg, assort_id: +r.assort || 1, result: 1, assort_info: eggTab(Math.max(0, Math.min(EGG.length - 1, i))) });
      const id = key(e[1]); (st.egg[id] = st.egg[id] || {})[j] = 1; for (const k in st.egg) if (!EGG.some(x => key(x[1]) === k)) delete st.egg[k];
      kit.give(e[2][j][1], send); send(9261, { uid: U.egg, assort_id: i + 1, result: 0, assort_info: eggTab(i) });
    },
    9670: (r, send) => { fresh(); send(9670, gifts()); },
    9671: (r, send) => {
      fresh(); const i = +r.index, d = GIFT[i - 1]; if (!d) return send(9671, { result: 1, uid: U.gift, charge_id: 0, optional_gift: [] });
      (r.optional_list || []).forEach(o => { const s = d[4][+o.optional_id - 1]; if (s && s[+o.task_id - 1]) gOf(i).sel[+o.optional_id] = +o.task_id; });
      send(9671, { result: 0, uid: U.gift, charge_id: d[1], optional_gift: [gift(i)] });
    },
    9672: (r, send) => send(9672, { result: 1, uid: U.gift, optional_gift: [] }), // quà giao ngay lúc mua, không còn gì để nhận
    9673: (r, send) => { fresh(); const i = +r.index; send(9673, { result: 0, uid: U.gift, optional_gift: GIFT[i - 1] ? [gift(i)] : [] }); },
    9846: (r, send) => { fresh(); send(9846, chest()); },
    9847: (r, send) => {
      fresh(); const i = +r.index, b = BIG[i - 1], c = st.chest, bad = !b || c.f < b[3] || (c.used[i] || 0) >= b[2] || c.open[c.big];
      if (!bad) c.pick = i; send(9847, { result: bad ? 1 : 0, uid: U.chest, index: c.pick });
    },
    9848: (r, send) => {
      fresh(); const c = st.chest, p = +r.pos, no = k => send(9848, { result: k, uid: U.chest, pos: p || 0, box: { pos: p || 0, items: [], is_big: 0 } });
      if (!c.pick || !(p >= 1 && p <= size()) || c.open[p] || c.open[c.big]) return no(1);
      if (!kit.pay([[2, BOX_COST]], send)) return no(2);
      const big = p === c.big, w = big ? BIG[c.pick - 1].slice(0, 2) : wpick(SMALL, x => x[1])[0];
      c.open[p] = w; if (big) c.used[c.pick] = (c.used[c.pick] || 0) + 1;
      kit.give([w], send); send(9848, { result: 0, uid: U.chest, pos: p, box: box(p) });
    },
    9849: (r, send) => {
      fresh(); const c = st.chest; if (!c.open[c.big] || c.f >= FLOOR.length) return send(9849, { result: 1, uid: U.chest });
      c.f++; c.open = {}; hide(); if (c.pick && (c.used[c.pick] || 0) >= BIG[c.pick - 1][2]) c.pick = 0;
      send(9849, { result: 0, uid: U.chest }); send(9846, chest());
    },
    9901: (r, send) => { fresh(); send(9901, treasure()); },
    9902: (r, send) => {
      fresh(); const ten = +r.type === 1, n = ten ? 10 : 1, t = st.tre;
      if (!kit.pay([[2, ten ? 900 : 100]], send)) return send(9902, { result: 1, uid: U.tre, type: +r.type || 0, reward_list: [], fix_reward: [] });
      const pool = TRE.map(x => [x[1], x]).concat(POT.map(x => [x[1], x[0]])), got = [], out = [];
      for (let i = 0; i < n; i++) {
        t.pot += POT_ADD; const x = wpick(pool, z => z[0])[1]; let o;
        if (Array.isArray(x)) o = tr(x); else { const v = Math.max(1, Math.floor(t.pot * x / 100)); t.pot = Math.max(500, t.pot - v); o = { type: 3, id: 2, num: v, percent: x, is_super: 1 }; }
        out.push(o); got.push([o.id, o.num]); if (o.is_super) { t.log.push({ log_id: (t.id = (t.id || 0) + 1), log_time: now(), role_id: kit.myId(), role_name: kit.role.name || 'HLV', item_reward: o }); if (t.log.length > 20) t.log.shift(); }
      }
      t.score += 10 * n; kit.give(got.concat([[1, 50000 * n]]), send);
      send(9902, { result: 0, uid: U.tre, type: +r.type || 0, reward_list: out, fix_reward: it([[1, 50000 * n]]) }); send(9901, treasure());
    },
    9903: (r, send) => {
      fresh(); const i = TRE_SCORE.findIndex(([n], k) => !st.tre.got[k] && st.tre.score >= n); if (i < 0) return send(9903, { result: 1, uid: U.tre });
      st.tre.got[i] = 1; kit.give(TRE_SCORE[i][1], send); send(9903, { result: 0, uid: U.tre });
    },
  };
  // mua gói: giao quà chắc có và các món đã chọn
  function onCharge(id, send) {
    const i = GIFT.findIndex(x => x[1] === id) + 1; if (!i) return; fresh(); const d = GIFT[i - 1], g = gOf(i); if (g.n >= d[2]) return;
    g.n++; kit.give(d[3].concat(d[4].map((l, s) => l[(g.sel[s + 1] || 1) - 1])), send); send(9670, gifts());
  }
  const reds = () => { fresh(); return { [U.egg]: EGG.some((_, i) => eggTab(i).task_list.some(x => x.status === 1)), [U.tre]: score().some(x => x.status === 1) }; };
  return { handlers: H, reds, onCharge, dump: () => st, load: d => Object.assign(st, d || {}) };
}
module.exports = { make };
