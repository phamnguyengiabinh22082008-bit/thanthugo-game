// Thần Thú GO – C4a/C4b/C6a/C6b: Xúc xắc/quay ô (9881–9885), Tầm bảo (9901–9903), Túi Phúc Bingo (9741–9746, 9751–9752), Happy Egg (9260–9261).
const CFG = {
  dicePool: [[1, 50000], [2, 200], [10012, 500], [10153, 1], [10056, 300], [72111, 1]],
  treasurePool: [[2, 300], [10006, 2], [13002, 1], [10143, 10], [21201, 2000]],
  bingoPool: [[1, 100000], [2, 150], [10006, 1], [10153, 1], [10056, 200]],
  happyEggReward: [[2, 500], [10006, 5]],
};
try { Object.assign(CFG, require('./event_dice.json')); } catch (e) { console.log('event_dice.json lỗi:', e.message); }
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const toItems = l => (l || []).map(([id, num]) => ({ id: +id, num: +num }));

function make(ctx) { // ctx: { BAG }
  const { BAG } = ctx;
  const st = { bingoGrid: [], bingoReset: 10, treasureScore: 0, treasureDial: 0, diceCount: 0, eggDrawn: [] };
  const resetBingo = () => { st.bingoGrid = Array.from({ length: 16 }, (_, i) => ({ index: i + 1, num: i + 1, status: 0 })); };
  resetBingo();

  const H = {
    // C6a: Túi Phúc Bingo 4x4
    9741: (r, send) => send(9741, {
      result: 0, uid: r.uid || 1, conf_base_reward_pool_item: toItems(CFG.bingoPool),
      conf_reset_times: 10, has_entered: 1, left_reset_times: st.bingoReset,
      cost_one: [{ id: 2, num: 0 }], cost_five: [{ id: 2, num: 0 }],
      bingo_nums_list: st.bingoGrid, bingo_extra_reward_list: [], big_group_list: [],
    }),
    9742: (r, send) => {
      const n = r.draw_type === 2 ? 5 : 1, got = [];
      for (let i = 0; i < n; i++) {
        const open = st.bingoGrid.filter(x => !x.status);
        if (open.length) pick(open).status = 1;
        got.push(pick(CFG.bingoPool));
      }
      BAG.giveItems(got, send);
      send(9742, {
        result: 0, uid: r.uid || 1, draw_type: r.draw_type || 1,
        cost_one: [{ id: 2, num: 0 }], cost_five: [{ id: 2, num: 0 }],
        bingo_nums_list: st.bingoGrid, bingo_extra_reward_list: [], normal_reward_list: toItems(got),
      });
    },
    9743: (r, send) => { if (st.bingoReset > 0) st.bingoReset--; resetBingo(); send(9743, { result: 0 }); },
    9744: (r, send) => send(9744, { result: 0 }),
    9745: (r, send) => { BAG.giveItems(CFG.happyEggReward, send); send(9745, { result: 0 }); },
    9746: (r, send) => send(9746, { result: 0 }),
    9751: (r, send) => send(9751, { result: 0, task_list: [] }),
    9752: (r, send) => { BAG.giveItems(CFG.bingoPool.slice(0, 2), send); send(9752, { result: 0 }); },
    // C6b: Happy Egg
    9260: (r, send) => send(9260, { result: 0, draw_list: st.eggDrawn }),
    9261: (r, send) => {
      const id = +r.id || 1;
      if (!st.eggDrawn.includes(id)) { st.eggDrawn.push(id); BAG.giveItems(CFG.happyEggReward, send); }
      send(9261, { result: 0, id });
    },
    // C4a: Xúc xắc / Quay ô
    9881: (r, send) => send(9881, { result: 0, uid: r.uid || 1, count: st.diceCount }),
    9884: (r, send) => {
      st.diceCount++;
      const rw = [pick(CFG.dicePool)];
      BAG.giveItems(rw, send);
      send(9884, { result: 0, uid: r.uid || 1, item_list: toItems(rw) });
    },
    9885: (r, send) => { BAG.giveItems(CFG.happyEggReward, send); send(9885, { result: 0 }); },
    // C4b: Tầm Bảo
    9901: (r, send) => send(9901, {
      result: 0, uid: r.uid || 1, reward_list: [], one_cost: [{ id: 2, num: 0 }], ten_cost: [{ id: 2, num: 0 }],
      dial: st.treasureDial, add_dial: 1, fix_reward: toItems(CFG.treasurePool.slice(0, 1)),
      add_score: 10, cur_score: st.treasureScore, score_list: [], log_list: [],
    }),
    9902: (r, send) => {
      const n = r.type === 2 ? 10 : 1, got = [];
      for (let i = 0; i < n; i++) got.push(pick(CFG.treasurePool));
      st.treasureDial += n; st.treasureScore += n * 10;
      BAG.giveItems(got, send);
      send(9902, { result: 0, uid: r.uid || 1, type: r.type || 1, reward_list: [], fix_reward: toItems(got) });
    },
    9903: (r, send) => { BAG.giveItems(CFG.happyEggReward, send); send(9903, { result: 0, uid: r.uid || 1 }); },
  };
  const dump = () => ({ v: 1, st });
  const load = d => { if (d && d.st) Object.assign(st, d.st); };
  return { handlers: H, dump, load, st };
}
module.exports = { make, CFG };
