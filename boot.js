// Điểm khởi động 24/7 cho Cloud (Render / Hugging Face Spaces / Docker / VPS):
// 1. Kéo toàn bộ dữ liệu nhiều người chơi (accounts.json, world.json, u_*.json) & save.json từ Cloud Gist nếu có
// 2. Khởi chạy server.js (tự lắng nghe 0.0.0.0:$PORT, hỗ trợ Đăng nhập/Đăng ký + HTTP + WSS + /health)
const SAVE = require('./save');
const STORE = require('./world_store');

// Đọc hụt mà vẫn mở cửa thì ai vào cũng thấy mất acc, rồi dữ liệu trống đè lên dữ liệu thật. Nên thử tới khi được; trên Render bản cũ vẫn phục vụ trong lúc này
async function pullUntilRead() {
  for (const t0 = Date.now(); ;) {
    const c = await STORE.pullAllFromCloud();
    if (c.ok) return;
    if (c.status === 401 || c.status === 404) return console.log('[Boot] TTG_GITHUB_TOKEN hoặc TTG_GIST_ID không đúng (mã ' + c.status + '): vẫn chạy nhưng KHÔNG lưu được lên Gist');
    if (STORE.hasLocal()) return console.log('[Boot] Chưa đọc được Gist, dùng dữ liệu đang có trên máy');
    if (Date.now() - t0 > 600000) { console.log('[Boot] 10 phút không đọc được Gist, tắt để hệ thống bật lại'); process.exit(1); }
    console.log('[Boot] Chưa đọc được Gist (' + (c.status || c.error) + '), 3 giây nữa thử lại');
    await new Promise(r => setTimeout(r, 3000));
  }
}

(async () => {
  if (STORE.isGistEnabled()) {
    console.log('[Boot] Đang đồng bộ dữ liệu nhiều người chơi từ GitHub Gist...');
    await pullUntilRead();
  }
  const mode = SAVE.isCloudEnabled();
  if (mode) {
    await SAVE.pullFromCloud();
  }
  require('./server');
})();
