// Thần Thú GO – VPS2: đẩy bản mới lên Render mà người đang chơi không bị quay lui.
// Render bật bản mới trước, bản cũ giữ người đang chơi thêm 60 giây rồi mới tắt, nên dữ liệu bản mới đọc lúc khởi động đã cũ vài phút.
// Vì vậy mấy phút đầu, ai vào bản mới lần đầu thì đọc lại Gist rồi mới mở phiên; hết khoảng đó đọc lại một lần chót cho người chưa vào.
const STORE = require('./world_store'), AUTH = require('./auth'), SESS = require('./sessions');

const WINDOW = 360; // giây kể từ lúc bật
let running = null, queued = null, reserved = false;

async function pull() {
  const c = await STORE.readCloud();
  if (!c.ok) return;
  if (c.files['accounts.json']) AUTH.mergeAccounts(c.files['accounts.json']);
  if (c.files['world.json'] && !SESS.opened.size) { SESS.hub.reloadWorld(c.files['world.json']); SESS.hub.pruneNonPlayerData(AUTH.validRoleIds()); }
  for (const [name, raw] of Object.entries(c.files)) {
    const m = /^u_(\d+)\.json$/.exec(name);
    if (m && !SESS.opened.has(+m[1])) STORE.writeLocal(name, raw); // người đã vào bản này thì dữ liệu trong RAM mới hơn Gist
  }
}

// Luôn trả về một lượt đọc bắt đầu SAU lúc gọi: lượt đang chạy dở có thể đã đọc trước khi bản cũ lưu lần cuối
function fresh() {
  if (!running) return running = pull().catch(e => console.log('[Đổi bản] lỗi:', e.message)).finally(() => { running = null; });
  return queued || (queued = running.then(() => { queued = null; return fresh(); }));
}

function needs(q) {
  if (!('upgrade' in q.headers)) return /^\/(api|admin)\//.test(q.url);
  const token = new URL(q.url, 'http://x').searchParams.get('token'), acc = AUTH.verifyToken(token);
  return !!token && !(acc && SESS.opened.has(acc.role_id));
}

// Trả về true nếu đã giữ yêu cầu lại, đọc Gist xong thì gọi again() để xử lý tiếp
function hold(q, again) {
  if (q.held || process.uptime() > WINDOW || !STORE.isGistEnabled()) return false;
  try { if (!needs(q)) return false; } catch { return false; }
  q.held = true;
  if (!q.socket.listenerCount('error')) q.socket.on('error', () => {}); // proxy dùng chung một kết nối cho nhiều yêu cầu, thêm mãi thì dồn lại
  if (!reserved && q.url.startsWith('/api/auth/register')) { reserved = true; AUTH.reserveIds(5); } // bản cũ có thể vừa cấp mấy mã người chơi kế tiếp
  fresh().then(() => { if (!q.socket.destroyed) again(); });
  return true;
}

if (STORE.isGistEnabled()) setTimeout(fresh, (WINDOW + 5) * 1000).unref();

module.exports = { hold };
