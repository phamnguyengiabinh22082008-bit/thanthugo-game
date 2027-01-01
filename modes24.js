// Thần Thú GO – gom các chế độ đời 2024 vào một chỗ: khung chung (kit24), nối vào handlers.js, lưu, đếm nhiệm vụ tuần.
const KIT = require('./kit24');
const LIST = { // tên trong save -> file
  champ: './champ24', poke: './pokecatch', misc: './misc25', team: './jointteam', gboss: './crossgb', park: './beastpark', ancient: './ancient', ctrain: './crosstrainer', ev24: './events24', ev24b: './events24b', fill: './events_fill',
};
const MOD = Object.fromEntries(Object.entries(LIST).map(([k, f]) => [k, require(f)]));
// gói nào thành công thì tính tiến độ nhiệm vụ gì
const WATCH = {
  4252: r => (+r.shop_type === 1 ? ['{shop_type_buy,1}', +r.num || 1] : null),
  5104: () => ['god_com', 1], 5107: () => ['god_com', 1],
  4332: r => (+r.chest_type === 2 ? ['{chest,2}', +r.type === 2 || +r.num_type === 2 ? 10 : 1] : null),
  6006: () => ['egg_times', 1], 6073: () => ['egg_times', 1],
  14342: () => ['cross_island_pvp', 1], 14102: () => ['cross_island_pvp', 1],
  14287: (r, o) => (((o.battle_result || {}).result === 1) ? ['cross_level_ladder_win', 1] : null),
  11001: () => ['world_boss', 1], 14357: () => ['underground_new_battle', 1], 14371: () => ['underground_new_battle', 1],
  14058: () => ['duan_pk_num', 1], 12020: () => ['duan_pk_num', 1],
};
function make(ctx) {
  const kit = KIT.make(ctx), on = {}, handlers = {};
  ctx.kit = kit;
  for (const k in MOD) { on[k] = MOD[k].make(ctx, kit, on); Object.assign(handlers, on[k].handlers); }
  const bump = (ev, n) => { on.champ.bump(ev, n); on.team.bump(ev, n); };
  // kênh chat riêng: 11 Đội Liên Hợp; 9 Bang ở Chiến Trường Di Tích (chỉ người cùng bang thấy); 3-8, 10 là kênh chung của từng chế độ
  const CHAT = { 11: on.team }, gid = () => (ctx.GLD ? ctx.GLD.myGuildId() : 0);
  const room = chan => (chan === 9 ? '9_' + gid() : String(chan)), rooms = () => (ctx.hub ? ctx.hub.chatRooms || (ctx.hub.chatRooms = {}) : ctx.chatRooms || (ctx.chatRooms = {}));
  const say = (chan, msg, send) => {
    const l = rooms()[room(chan)] || (rooms()[room(chan)] = []), x = { chan, content_list: [msg] }; l.push(msg); if (l.length > 30) l.shift();
    if (!ctx.hub) { send(4202, x); return true; }
    ctx.hub.onlineIds().forEach(id => { if (chan === 9 && ((ctx.hub.getProfile(id) || {}).guild_id || 0) !== gid() && id !== kit.myId()) return; ctx.hub.sendTo(id, 4202, x); }); return true;
  };
  ctx.bump = bump;
  ctx.privilege = id => on.misc.privilege(id);
  const _take = ctx.BAG.takeItems; // nhiệm vụ "tiêu vật phẩm 10057" (Cột Trụ Trời)
  ctx.BAG.takeItems = (l, send) => { const x = _take(l, send); if (x && x.ok) (l || []).forEach(i => { const id = Array.isArray(i) ? +i[0] : +i.id, n = Array.isArray(i) ? +i[1] : +i.num; if (id === 10057) bump('{item_cost,10057}', n); }); return x; };
  return {
    on, kit, handlers, bump,
    chat: (chan, msg, send) => { on.misc.onChat(); const c = CHAT[chan]; if (c) { if (!c.chat(msg)) return false; send(4202, { chan, content_list: [msg] }); return true; } return chan > 2 && chan < 11 ? say(chan, msg, send) : false; },
    chatLog: chan => (chan > 2 ? rooms()[room(chan)] || [] : null),
    // bọc hàm gửi để biết gói trả về có thành công không
    spy: (op, r, send) => { const w = WATCH[op], d = on.ev24.spies(op); if (!w && !d) return send; return (o, x) => { if (+o === +op && x && !x.result) { const e = w && w(r || {}, x); if (e) bump(e[0], e[1]); if (d) on.ev24.spy(+op, r); } send(o, x); }; },
    battle: (dun, type, send) => on.champ.battle(+dun, type, send),
    // client cần biết Bang của mình (8001) trước khi vào Chiến Trường Di Tích
    pushInit: send => { if (gid() && ctx.M[8001]) ctx.M[8001]({}, send); for (const k in on) { try { if (on[k].pushInit) on[k].pushInit(send); } catch (e) { console.log('modes24', k, 'lỗi:', e.message); } } },
    acts: { heads: mk => on.ev24.heads(mk).concat(on.ev24b.heads(mk)), reds: () => Object.assign(on.ev24.reds(), on.ev24b.reds(), on.fill.reds()), onCharge: (id, send) => { on.ev24.onCharge(id, send); on.fill.onCharge(id, send); }, charges: on.ev24.charges },
    beat: send => { for (const k in on) { try { if (on[k].beat) on[k].beat(send); } catch (e) { console.log('modes24 nhịp', k, 'lỗi:', e.message); } } },
    dump: () => { const o = { v: 1 }; for (const k in on) o[k] = on[k].dump(); return o; },
    load: d => { for (const k in on) if (d && d[k]) on[k].load(d[k]); },
  };
}
module.exports = { make, WATCH };
