// Thần Thú GO – Trung tâm Thế Giới Nhiều Người Chơi (WorldHub):
// Quản lý thời gian thực toàn server:
// - Phiên online + broadcast tức thì (Chat Thế Giới 4201/4202, Chat Bang, Chat Riêng 4210–4213)
// - Hồ sơ & đội hình thật của từng người chơi (BXH 7002–7005, Xem đội hình 4420, Đấu Trường 12000–12020)
// - Bang Hội / Clan dùng chung (tạo Clan, xin vào/gia nhập Clan của người chơi khác, thành viên thật, quyên góp, lì xì, Boss Bang chung)
// - Bạn bè giữa người chơi thật (4411–4419), Boss Thế Giới (11000–11003), Điện Tinh Linh (12100–12104)
const STORE = require('./world_store');
const GUILD_CFG = (() => { try { return require('./guild.json'); } catch { return { demoGuilds: [] }; } })();

const now = () => Math.floor(Date.now() / 1000);
const WORLD_FILE = 'world.json';

function createWorldHub() {
  const online = new Map(); // role_id -> { send, role_id, username }
  let dirtyTimer = null;

  const saved = STORE.readJson(WORLD_FILE, null) || {};
  const isFakeBotId = id => { id = +id; return (id >= 100001 && id <= 100099) || (id >= 200001 && id <= 200099) || (id >= 900001 && id <= 900099); };
  const state = {
    profiles: saved.profiles || {},         // role_id -> { role_id, name, lev, vip_lev, power, stage, curDun, towerFloor, guild_id, guild_name, face_id, frame_id, arenaRank, crossArenaRank, crossAtkScore, worldBossDmg, eggScore, teamSnapshot, lastSeen }
    worldChat: Array.isArray(saved.worldChat) ? saved.worldChat.filter(m => m && !isFakeBotId(m.role_id)).slice(-50) : [],
    guildChats: saved.guildChats || {},     // guild_id -> [msg]
    privChats: saved.privChats || {},       // "minId_maxId" -> [{ from, to, send_time, content }]
    guilds: saved.guilds || {},             // guild_id -> { guild_id, icon, name, leader_id, leader_name, lev, exp, need_lev, apply_cond, notice, members: { role_id: { role_id, job, donate, joinedAt } }, redBags: [], logs: [], bossHarm: { role_id: dmg } }
    nextGuildId: saved.nextGuildId || 2001,
    nextRedBagId: saved.nextRedBagId || 100,
    friendReqs: saved.friendReqs || {},     // target_role_id -> [from_role_id]
    friendsMap: saved.friendsMap || {},     // role_id -> [friend_role_id]
    modes: saved.modes || {},               // dữ liệu chung của các chế độ 2024: đội liên hợp, boss liên bang, công viên, di tích...
    shrineSeats: saved.shrineSeats || {},   // pos(1..6) -> { role_id, name, face_id, frame_id, lev, power, guild_name }
  };

  // Dọn sạch mọi hồ sơ / bang demo / ghế / chat / bạn bè không thuộc tài khoản người chơi thật tạo trong accounts.json
  function pruneNonPlayerData(validIds) {
    let dirty = false;
    const valid = validIds instanceof Set ? validIds : new Set((validIds || []).map(Number));
    const isAllowed = id => {
      id = +id;
      if (!id || isFakeBotId(id)) return false;
      return valid.has(id);
    };
    for (const rid of Object.keys(state.profiles)) {
      if (!isAllowed(rid)) { delete state.profiles[rid]; dirty = true; }
    }
    const cleanChat = state.worldChat.filter(m => m && isAllowed(m.role_id));
    if (cleanChat.length !== state.worldChat.length) { state.worldChat = cleanChat; dirty = true; }
    for (const gid of Object.keys(state.guilds)) {
      const g = state.guilds[gid];
      if (!g) { delete state.guilds[gid]; dirty = true; continue; }
      if (g.members) {
        for (const mid of Object.keys(g.members)) {
          if (!isAllowed(mid)) { delete g.members[mid]; dirty = true; }
        }
      }
      const realCount = Object.keys(g.members || {}).length;
      if ((g.isDemo || isFakeBotId(g.leader_id)) && realCount === 0) {
        delete state.guilds[gid];
        dirty = true;
      } else if (g.isDemo) {
        g.isDemo = false;
        g.redBags = (g.redBags || []).filter(rb => rb && !isFakeBotId(rb.source_role_id));
        dirty = true;
      }
    }
    for (const pos of Object.keys(state.shrineSeats)) {
      const seat = state.shrineSeats[pos];
      if (!seat || !isAllowed(seat.role_id)) { delete state.shrineSeats[pos]; dirty = true; }
    }
    for (const uid of Object.keys(state.friendsMap)) {
      if (!isAllowed(uid)) { delete state.friendsMap[uid]; dirty = true; continue; }
      const fl = (state.friendsMap[uid] || []).filter(isAllowed);
      if (fl.length !== (state.friendsMap[uid] || []).length) { state.friendsMap[uid] = fl; dirty = true; }
    }
    for (const uid of Object.keys(state.friendReqs)) {
      if (!isAllowed(uid)) { delete state.friendReqs[uid]; dirty = true; continue; }
      const rl = (state.friendReqs[uid] || []).filter(isAllowed);
      if (rl.length !== (state.friendReqs[uid] || []).length) { state.friendReqs[uid] = rl; dirty = true; }
    }
    if (dirty) touchWorld();
    return dirty;
  }

  function touchWorld() {
    if (STORE.LAZY_MS && dirtyTimer) return;
    clearTimeout(dirtyTimer);
    dirtyTimer = setTimeout(flushWorld, STORE.LAZY_MS || 1000);
    if (dirtyTimer.unref) dirtyTimer.unref();
  }
  function flushWorld() {
    clearTimeout(dirtyTimer); dirtyTimer = null;
    STORE.writeJson(WORLD_FILE, state);
  }

  // Lấy lại dữ liệu chung (bang, bạn bè, chat…) mà bản cũ vừa lưu, xem handover.js
  function reloadWorld(raw) {
    const w = JSON.parse(raw);
    for (const k of Object.keys(state)) if (w[k] !== undefined) state[k] = w[k];
  }

  // ===== Online / Broadcast =====
  function setOnline(roleId, send, username) {
    online.set(roleId, { role_id: roleId, send, username });
  }
  function setOffline(roleId, send) {
    const cur = online.get(roleId);
    if (cur && (!send || cur.send === send)) online.delete(roleId);
  }
  function onlineCount() { return online.size; }
  function onlineIds() { return [...online.keys()]; }
  function sendTo(roleId, op, payload) {
    const o = online.get(roleId);
    if (o && o.send) { try { o.send(op, payload); return true; } catch {} }
    return false;
  }
  function broadcast(op, payload, filterFn) {
    for (const [rid, o] of online.entries()) {
      if (filterFn && !filterFn(rid, o)) continue;
      try { o.send(op, payload); } catch {}
    }
  }

  // ===== Hồ sơ & Đội hình thật của người chơi =====
  function updateProfile(prof) {
    if (!prof || !prof.role_id) return;
    const prev = state.profiles[prof.role_id] || {};
    const usedRanks = new Set(Object.values(state.profiles).map(p => p.arenaRank).filter(Boolean));
    let arenaRank = prev.arenaRank || prof.arenaRank || 0;
    if (!arenaRank) {
      arenaRank = 6;
      while (usedRanks.has(arenaRank)) arenaRank++;
    }
    state.profiles[prof.role_id] = Object.assign({}, prev, prof, {
      arenaRank,
      crossArenaRank: prev.crossArenaRank || prof.crossArenaRank || arenaRank,
      crossAtkScore: Math.max(prev.crossAtkScore || 1500, prof.crossAtkScore || 1500),
      worldBossDmg: Math.max(prev.worldBossDmg || 0, prof.worldBossDmg || 0),
      lastSeen: now(),
    });
    touchWorld();
  }

  function getProfile(roleId) {
    return state.profiles[roleId] || null;
  }
  function allProfiles() {
    return Object.values(state.profiles);
  }
  function profileToSimpleRole(p) {
    if (!p) return null;
    return {
      role_id: p.role_id,
      role_icon: { face_id: p.face_id || 1, frame_id: p.frame_id || 0 },
      fashion_use_list: [],
      name: p.name || ('HLV_' + p.role_id),
      srv_id: 1,
      power: p.power || 100000,
      vip_lev: p.vip_lev || 6,
      lev: p.lev || 1,
      guild_name: p.guild_name || '',
      title_list: [],
      attr_list: [],
      taoist_id: 0,
      medal_list: [],
      token_list: [],
      claw_lev: 1,
    };
  }

  function swapArenaRanks(winnerId, loserId) {
    const w = state.profiles[winnerId], l = state.profiles[loserId];
    if (!w || !l) return;
    if (l.arenaRank < w.arenaRank) {
      const tmp = w.arenaRank;
      w.arenaRank = l.arenaRank;
      l.arenaRank = tmp;
      touchWorld();
    }
  }
  function setArenaRank(roleId, rank) {
    const p = state.profiles[roleId];
    if (!p) return;
    // Đẩy người đang giữ hạng đó xuống hạng cũ của roleId nếu có
    const oldRank = p.arenaRank;
    for (const o of Object.values(state.profiles)) {
      if (o.role_id !== roleId && o.arenaRank === rank) o.arenaRank = oldRank || (rank + 1);
    }
    p.arenaRank = rank;
    touchWorld();
  }
  function recordWorldBossDmg(roleId, dmg) {
    const p = state.profiles[roleId];
    if (p) {
      p.worldBossDmg = (p.worldBossDmg || 0) + Math.max(0, Math.round(dmg));
      touchWorld();
    }
  }

  // ===== Chat Thời Gian Thực (Thế Giới / Bang / Riêng) =====
  function postWorldChat(msg) {
    state.worldChat.push(msg);
    if (state.worldChat.length > 50) state.worldChat.shift();
    touchWorld();
    broadcast(4202, { chan: 1, content_list: [msg] });
    return state.worldChat;
  }
  function getWorldChat() { return state.worldChat; }

  function postGuildChat(guildId, msg) {
    if (!guildId) return [];
    const list = state.guildChats[guildId] || (state.guildChats[guildId] = []);
    list.push(msg);
    if (list.length > 50) list.shift();
    touchWorld();
    const g = state.guilds[guildId];
    broadcast(4202, { chan: 2, content_list: [msg] }, rid => {
      const p = state.profiles[rid];
      return (p && p.guild_id === guildId) || (g && g.members && g.members[rid]);
    });
    return list;
  }
  function getGuildChat(guildId) {
    return state.guildChats[guildId] || [];
  }

  const pairKey = (a, b) => (Math.min(+a, +b) + '_' + Math.max(+a, +b));
  function postPrivateChat(fromId, toId, content) {
    const key = pairKey(fromId, toId);
    const list = state.privChats[key] || (state.privChats[key] = []);
    const rec = { from: +fromId, to: +toId, send_time: now(), content };
    list.push(rec);
    if (list.length > 50) list.shift();
    touchWorld();
    // Đẩy trực tiếp tới người nhận nếu đang online
    sendTo(+toId, 4212, {
      t_role_id: +fromId,
      chat_list: list.slice(-15).map((m, i) => ({
        index: i + 1, is_send: m.from === +toId ? 1 : 0, send_time: m.send_time, content: m.content,
      })),
    });
    return list.slice(-15).map((m, i) => ({
      index: i + 1, is_send: m.from === +fromId ? 1 : 0, send_time: m.send_time, content: m.content,
    }));
  }
  function getPrivateChat(myId, peerId) {
    const list = state.privChats[pairKey(myId, peerId)] || [];
    return list.slice(-20).map((m, i) => ({
      index: i + 1, is_send: m.from === +myId ? 1 : 0, send_time: m.send_time, content: m.content,
    }));
  }

  // ===== Bang Hội / Clan Dùng Chung =====
  function listGuilds() {
    return Object.values(state.guilds);
  }
  function getGuild(gid) {
    return state.guilds[gid] || null;
  }
  function createGuild(roleId, roleName, name, icon) {
    const gid = state.nextGuildId++;
    const g = {
      guild_id: gid,
      icon: icon || 1,
      name: String(name || 'Bang Mới').trim().slice(0, 20) || ('Bang ' + gid),
      leader_id: roleId,
      leader_name: roleName || ('HLV_' + roleId),
      lev: 1,
      exp: 0,
      need_lev: 1,
      apply_cond: 0,
      notice: 'Chào mừng tới ' + (name || 'Bang Mới') + '!',
      members: {
        [roleId]: { role_id: roleId, job: 1, donate: 0, joinedAt: now() },
      },
      redBags: [],
      logs: [{ log_time: now(), role_id: roleId, name: roleName, log_type: 1 }],
      bossHarm: {},
      isDemo: false,
    };
    state.guilds[gid] = g;
    if (state.profiles[roleId]) {
      state.profiles[roleId].guild_id = gid;
      state.profiles[roleId].guild_name = g.name;
    }
    touchWorld();
    return g;
  }
  function joinGuild(gid, roleId, roleName) {
    const g = state.guilds[gid];
    if (!g) return null;
    // Rời bang cũ nếu có
    for (const og of Object.values(state.guilds)) {
      if (og.guild_id !== gid && og.members && og.members[roleId]) delete og.members[roleId];
    }
    g.members = g.members || {};
    if (!g.members[roleId]) {
      g.members[roleId] = { role_id: roleId, job: g.isDemo && Object.keys(g.members).length === 0 ? 1 : 3, donate: 0, joinedAt: now() };
    }
    g.logs = g.logs || [];
    g.logs.unshift({ log_time: now(), role_id: roleId, name: roleName, log_type: 1 });
    if (g.logs.length > 30) g.logs.pop();
    if (state.profiles[roleId]) {
      state.profiles[roleId].guild_id = gid;
      state.profiles[roleId].guild_name = g.name;
    }
    touchWorld();
    return g;
  }
  function leaveGuild(gid, roleId) {
    const g = state.guilds[gid];
    if (g && g.members && g.members[roleId]) delete g.members[roleId];
    if (state.profiles[roleId]) {
      state.profiles[roleId].guild_id = 0;
      state.profiles[roleId].guild_name = '';
    }
    touchWorld();
  }
  function donateGuild(gid, roleId, roleName, expAdd, donateAdd) {
    const g = state.guilds[gid];
    if (!g) return null;
    g.exp = (g.exp || 0) + expAdd;
    while (g.exp >= (g.lev || 1) * 2000) {
      g.exp -= (g.lev || 1) * 2000;
      g.lev = (g.lev || 1) + 1;
    }
    if (g.members && g.members[roleId]) g.members[roleId].donate = (g.members[roleId].donate || 0) + donateAdd;
    g.logs = g.logs || [];
    g.logs.unshift({ log_time: now(), role_id: roleId, name: roleName, log_type: 2 });
    if (g.logs.length > 30) g.logs.pop();
    touchWorld();
    return g;
  }
  function addGuildRedBag(gid, roleId, roleName, faceId, redIndex, gold) {
    const g = state.guilds[gid];
    if (!g) return null;
    g.redBags = g.redBags || [];
    const bag = { id: state.nextRedBagId++, red_index: redIndex || 1, source_role_id: roleId, source_role_name: roleName, face_id: faceId || 1, gold: gold || 500, claimedBy: [] };
    g.redBags.unshift(bag);
    if (g.redBags.length > 20) g.redBags.pop();
    touchWorld();
    return bag;
  }
  function claimGuildRedBag(gid, bagId, roleId) {
    const g = state.guilds[gid];
    if (!g) return null;
    const bag = (g.redBags || []).find(b => b.id === bagId);
    if (!bag) return null;
    bag.claimedBy = bag.claimedBy || [];
    if (bag.claimedBy.includes(roleId)) return { already: true, bag };
    bag.claimedBy.push(roleId);
    touchWorld();
    return { already: false, bag };
  }
  const modeState = () => state.modes || (state.modes = {}); // kho chung của các chế độ 2024, nhớ gọi touchWorld() sau khi sửa
  function recordGuildBossDmg(gid, roleId, dmg) {
    const g = state.guilds[gid];
    if (!g) return;
    g.bossHarm = g.bossHarm || {};
    g.bossHarm[roleId] = (g.bossHarm[roleId] || 0) + Math.max(0, Math.round(dmg));
    touchWorld();
  }

  // ===== Bạn Bè Giữa Người Chơi Thật =====
  function getFriends(roleId) { return state.friendsMap[roleId] || []; }
  function getFriendReqs(roleId) { return state.friendReqs[roleId] || []; }
  function sendFriendReq(fromId, toId) {
    if (+fromId === +toId) return;
    const list = state.friendReqs[toId] || (state.friendReqs[toId] = []);
    if (!list.includes(+fromId)) list.push(+fromId);
    touchWorld();
  }
  function acceptFriend(myId, fromId, agree) {
    state.friendReqs[myId] = (state.friendReqs[myId] || []).filter(x => x !== +fromId);
    if (agree) {
      const a = state.friendsMap[myId] || (state.friendsMap[myId] = []);
      const b = state.friendsMap[fromId] || (state.friendsMap[fromId] = []);
      if (!a.includes(+fromId)) a.push(+fromId);
      if (!b.includes(+myId)) b.push(+myId);
    }
    touchWorld();
  }
  function removeFriend(myId, peerId) {
    if (state.friendsMap[myId]) state.friendsMap[myId] = state.friendsMap[myId].filter(x => x !== +peerId);
    if (state.friendsMap[peerId]) state.friendsMap[peerId] = state.friendsMap[peerId].filter(x => x !== +myId);
    touchWorld();
  }

  // ===== Điện Tinh Linh Chung (6 Ghế) =====
  function getShrineSeats() { return state.shrineSeats; }
  function setShrineSeat(pos, occupant) {
    state.shrineSeats[pos] = occupant;
    touchWorld();
  }

  return {
    state, touchWorld, flushWorld, reloadWorld, pruneNonPlayerData,
    setOnline, setOffline, onlineCount, onlineIds, sendTo, broadcast,
    updateProfile, getProfile, allProfiles, profileToSimpleRole,
    swapArenaRanks, setArenaRank, recordWorldBossDmg,
    postWorldChat, getWorldChat, postGuildChat, getGuildChat, postPrivateChat, getPrivateChat,
    listGuilds, getGuild, createGuild, joinGuild, leaveGuild, donateGuild, addGuildRedBag, claimGuildRedBag, recordGuildBossDmg, modeState,
    getFriends, getFriendReqs, sendFriendReq, acceptFriend, removeFriend,
    getShrineSeats, setShrineSeat,
  };
}

module.exports = { createWorldHub };
