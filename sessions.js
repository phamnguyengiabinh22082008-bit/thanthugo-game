// Thần Thú GO – Quản lý Phiên Nhiều Người Chơi (SessionManager)
// Mỗi tài khoản đăng ký có 1 phiên riêng (handlers.createSession) + tự giải phóng phiên rỗi để tiết kiệm RAM trên Render Free 512MB!
const H = require('./handlers');
const AUTH = require('./auth');
const STORE = require('./world_store');
const { createWorldHub } = require('./world_hub');

const MAX_CACHED = 25;
const hub = createWorldHub();
hub.pruneNonPlayerData(AUTH.validRoleIds());
const sessions = new Map(); // role_id -> { M, lastUsed, role_id, username }
const opened = new Set(); // ai đã vào từ lúc bật server (handover.js không ghi đè dữ liệu của họ)

function getSession(acc) {
  if (!acc || !acc.role_id) return H;
  const rid = acc.role_id;
  let entry = sessions.get(rid);
  if (entry) {
    entry.lastUsed = Date.now();
    return entry.M;
  }
  // Nếu vượt quá giới hạn RAM cache, flush & dọn phiên offline lâu nhất
  if (sessions.size >= MAX_CACHED) {
    const onlineSet = new Set(hub.onlineIds());
    let oldestKey = null, oldestTime = Infinity;
    for (const [k, v] of sessions.entries()) {
      if (!onlineSet.has(k) && v.lastUsed < oldestTime) { oldestTime = v.lastUsed; oldestKey = k; }
    }
    if (oldestKey !== null) {
      try { sessions.get(oldestKey).M._flush(); } catch {}
      sessions.delete(oldestKey);
    }
  }
  const M = H.createSession({
    isMultiplayer: true,
    isAdmin: !!acc.isAdmin,
    roleId: rid,
    username: acc.username,
    displayName: acc.displayName,
    hub,
    saveAdapter: STORE.makePlayerSaveAdapter(rid),
  });
  entry = { M, lastUsed: Date.now(), role_id: rid, username: acc.username };
  sessions.set(rid, entry);
  opened.add(rid);
  return M;
}

// Người chơi vừa thoát: đưa save lên Gist luôn, không đợi nhịp 2 phút, vì lần vào lại có thể rơi trúng bản mới (handover.js)
function leave(rid) {
  const entry = sessions.get(rid);
  if (!entry || hub.onlineIds().includes(rid)) return;
  try { entry.M._flush(); } catch {}
  STORE.flushCloud(`u_${rid}.json`);
}

function flushAll() {
  for (const entry of sessions.values()) {
    try { entry.M._flush(); } catch {}
  }
  hub.flushWorld();
}

['SIGINT', 'SIGTERM'].forEach(sg => process.on(sg, () => {
  flushAll();
  STORE.flushCloud();
}));
process.on('exit', flushAll);

module.exports = { hub, getSession, opened, leave, flushAll, listActive: () => [...sessions.keys()] };
