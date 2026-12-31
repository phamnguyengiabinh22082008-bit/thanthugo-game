// Thần Thú GO – C4a/C4b/C6a/C6b: Xúc xắc/quay ô (9881–9885), Tầm bảo Vận Mệnh (9901–9903), Túi Phúc Bingo (9741–9746, 9751–9752), Happy Egg (9260–9261).
const CFG = {
  dicePool: [[1, 50000], [2, 200], [10012, 500], [10153, 1], [10056, 300], [72111, 1]],
  treasurePool: [[2, 300], [10006, 2], [13002, 1], [10143, 10], [21201, 2000], [21300, 3000]],
  bingoPool: [[1, 100000], [2, 150], [10006, 1], [10153, 1], [10056, 200], [21300, 2000]],
  happyEggReward: [[2, 500], [10006, 5]],
};
try { Object.assign(CFG, require('./event_dice.json')); } catch (e) {}
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const toItems = l => (l || []).map(([id, num]) => ({ id: +id, num: +num }));

function make(ctx) { // ctx: { BAG, role }
  const { BAG, role } = ctx;
  const st = {
    bingoGrid: [], bingoReset: 10, bingoBigChoice: 1, bingoLineDrawn: [], bingoTaskDrawn: [], bingoDraws: 0,
    treasureScore: 0, treasureDial: 0, treasureScoreDrawn: [], treasureLogs: [],
    diceCount: 0, diceBoxDrawn: [], eggDrawn: [],
  };
  const resetBingo = () => {
    st.bingoGrid = Array.from({ length: 16 }, (_, i) => ({ index: i + 1, num: i + 1, status: 0 }));
    st.bingoLineDrawn = [];
  };
  resetBingo();

  const BINGO_LINES = [
    { index: 1, nums: [1, 2, 3, 4], isBig: 0, item: [[2, 500], [10006, 3]] },
    { index: 2, nums: [5, 6, 7, 8], isBig: 0, item: [[2, 500], [20601, 5000]] },
    { index: 3, nums: [9, 10, 11, 12], isBig: 0, item: [[2, 500], [21300, 5000]] },
    { index: 4, nums: [13, 14, 15, 16], isBig: 1, item: [[2, 2000], [41001, 10]] },
  ];
  const BINGO_BIGS = [
    { reward_index: 1, item: [[41001, 15], [2, 2000]], desc: 'Quà Lớn Origin Rayquaza' },
    { reward_index: 2, item: [[41002, 15], [2, 2000]], desc: 'Quà Lớn Origin Lugia' },
    { reward_index: 3, item: [[21501, 3], [21301, 200]], desc: 'Quà Lớn Châu Báu Trainer' },
  ];
  const TREASURE_SCORES = [
    { index: 1, score: 50, item: [[2, 1000], [10006, 5]] },
    { index: 2, score: 150, item: [[2, 2000], [10055, 5]] },
    { index: 3, score: 300, item: [[2, 5000], [41001, 15]] },
  ];

  function bingoExtraList() {
    return BINGO_LINES.map(l => {
      const done = l.nums.every(idx => (st.bingoGrid[idx - 1] && st.bingoGrid[idx - 1].status === 1));
      const status = st.bingoLineDrawn.includes(l.index) ? 2 : (done ? 1 : 0);
      return { index: l.index, conf_nums_list: l.nums, status, is_big_flag: l.isBig, item: toItems(l.item) };
    });
  }
  function bingoBigList() {
    return BINGO_BIGS.map(b => ({
      reward_index: b.reward_index, item: toItems(b.item), select_count: 0, max_select_count: 10,
      cur_selected: st.bingoBigChoice === b.reward_index ? 1 : 0, star: 5, desc: b.desc,
    }));
  }

  const H = {
    // C6a: Túi Phúc Bingo 4x4 (9741–9746, 9751–9752)
    9741: (r, send) => send(9741, {
      result: 0, uid: +r.uid || 259, conf_base_reward_pool_item: toItems(CFG.bingoPool),
      conf_reset_times: 10, has_entered: 1, left_reset_times: st.bingoReset,
      cost_one: [{ id: 2, num: 50 }], cost_five: [{ id: 2, num: 220 }],
      bingo_nums_list: st.bingoGrid,
      bingo_extra_reward_list: bingoExtraList(),
      big_group_list: bingoBigList(),
    }),
    9742: (r, send) => {
      const n = +r.draw_type === 2 ? 5 : 1;
      const cost = n === 5 ? 220 : 50;
      const pay = BAG.takeItems([[2, cost]], send);
      if (!pay.ok) {
        return send(9742, {
          result: 1, uid: +r.uid || 259, draw_type: +r.draw_type || 1,
          cost_one: [{ id: 2, num: 50 }], cost_five: [{ id: 2, num: 220 }],
          bingo_nums_list: st.bingoGrid, bingo_extra_reward_list: bingoExtraList(), normal_reward_list: [],
        });
      }
      const got = [];
      for (let i = 0; i < n; i++) {
        const open = st.bingoGrid.filter(x => !x.status);
        if (open.length) pick(open).status = 1;
        got.push(pick(CFG.bingoPool));
      }
      st.bingoDraws += n;
      BAG.giveItems(got, send);
      send(9742, {
        result: 0, uid: +r.uid || 259, draw_type: +r.draw_type || 1,
        cost_one: [{ id: 2, num: 50 }], cost_five: [{ id: 2, num: 220 }],
        bingo_nums_list: st.bingoGrid, bingo_extra_reward_list: bingoExtraList(), normal_reward_list: toItems(got),
      });
    },
    9743: (r, send) => { if (st.bingoReset > 0) st.bingoReset--; resetBingo(); send(9743, { result: 0 }); },
    9744: (r, send) => { st.bingoBigChoice = +r.reward_index || 1; send(9744, { result: 0 }); },
    9745: (r, send) => {
      const idx = +r.index || 1;
      const line = BINGO_LINES.find(l => l.index === idx);
      if (line && !st.bingoLineDrawn.includes(idx)) {
        st.bingoLineDrawn.push(idx);
        BAG.giveItems(line.item, send);
      } else {
        BAG.giveItems(CFG.happyEggReward, send);
      }
      send(9745, { result: 0 });
    },
    9746: (r, send) => send(9746, { result: 0 }),
    9751: (r, send) => send(9751, {
      result: 0,
      task_list: [
        { task_index: 1, cur_num: Math.min(st.bingoDraws, 5), need_num: 5, status: st.bingoTaskDrawn.includes(1) ? 2 : (st.bingoDraws >= 5 ? 1 : 0), desc: 'Quay Bingo 5 lần', reward: toItems([[2, 500], [10006, 3]]) },
        { task_index: 2, cur_num: Math.min(st.bingoDraws, 15), need_num: 15, status: st.bingoTaskDrawn.includes(2) ? 2 : (st.bingoDraws >= 15 ? 1 : 0), desc: 'Quay Bingo 15 lần', reward: toItems([[2, 1500], [10055, 5]]) },
      ],
    }),
    9752: (r, send) => {
      const idx = +r.task_index || 1;
      if (!st.bingoTaskDrawn.includes(idx)) {
        st.bingoTaskDrawn.push(idx);
        BAG.giveItems(idx === 2 ? [[2, 1500], [10055, 5]] : [[2, 500], [10006, 3]], send);
      }
      send(9752, { result: 0 });
    },

    // C6b: Happy Egg (9260–9261)
    9260: (r, send) => send(9260, { result: 0, draw_list: st.eggDrawn }),
    9261: (r, send) => {
      const id = +r.id || 1;
      if (!st.eggDrawn.includes(id)) { st.eggDrawn.push(id); BAG.giveItems(CFG.happyEggReward, send); }
      send(9261, { result: 0, id });
    },

    // C4a: Xúc xắc / Quay ô (9881, 9884–9885)
    9881: (r, send) => send(9881, { result: 0, uid: +r.uid || 2103, count: st.diceCount }),
    9884: (r, send) => {
      const pay = BAG.takeItems([[2, 50]], send);
      if (!pay.ok) return send(9884, { result: 1, uid: +r.uid || 2103, item_list: [] });
      st.diceCount++;
      const rw = [pick(CFG.dicePool)];
      BAG.giveItems(rw, send);
      send(9884, { result: 0, uid: +r.uid || 2103, item_list: toItems(rw) });
    },
    9885: (r, send) => {
      const idx = +r.index || 1;
      if (!st.diceBoxDrawn.includes(idx)) { st.diceBoxDrawn.push(idx); BAG.giveItems(CFG.happyEggReward, send); }
      send(9885, { result: 0 });
    },

    // C4b: Tầm Bảo Vận Mệnh (9901–9903)
    9901: (r, send) => send(9901, {
      result: 0, uid: +r.uid || 2105, reward_list: [],
      one_cost: [{ id: 2, num: 100 }], ten_cost: [{ id: 2, num: 900 }],
      dial: st.treasureDial, add_dial: 1,
      fix_reward: toItems(CFG.treasurePool.slice(0, 1)),
      add_score: 10, cur_score: st.treasureScore,
      score_list: TREASURE_SCORES.map(s => ({
        index: s.index, score: s.score,
        status: st.treasureScoreDrawn.includes(s.index) ? 2 : (st.treasureScore >= s.score ? 1 : 0),
        reward: toItems(s.item),
      })),
      log_list: (st.treasureLogs || []).slice(-10),
    }),
    9902: (r, send) => {
      const n = +r.type === 2 ? 10 : 1;
      const cost = n === 10 ? 900 : 100;
      const pay = BAG.takeItems([[2, cost]], send);
      if (!pay.ok) return send(9902, { result: 1, uid: +r.uid || 2105, type: +r.type || 1, reward_list: [], fix_reward: [] });
      const got = [];
      for (let i = 0; i < n; i++) got.push(pick(CFG.treasurePool));
      st.treasureDial += n; st.treasureScore += n * 10;
      BAG.giveItems(got, send);
      send(9902, { result: 0, uid: +r.uid || 2105, type: +r.type || 1, reward_list: [], fix_reward: toItems(got) });
    },
    9903: (r, send) => {
      const idx = +r.index || 1;
      const s = TREASURE_SCORES.find(x => x.index === idx);
      if (s && st.treasureScore >= s.score && !st.treasureScoreDrawn.includes(idx)) {
        st.treasureScoreDrawn.push(idx);
        BAG.giveItems(s.item, send);
      } else {
        BAG.giveItems(CFG.happyEggReward, send);
      }
      send(9903, { result: 0, uid: +r.uid || 2105 });
    },
  };
  const dump = () => ({ v: 2, st });
  const load = d => { if (d && d.st) Object.assign(st, d.st); };
  return { handlers: H, dump, load, st };
}
module.exports = { make, CFG };
