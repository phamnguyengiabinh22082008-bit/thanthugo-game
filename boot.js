// Điểm khởi động 24/7 cho Cloud (Render / Hugging Face Spaces / Docker / VPS):
// 1. Kéo toàn bộ dữ liệu nhiều người chơi (accounts.json, world.json, u_*.json) & save.json từ Cloud Gist nếu có
// 2. Khởi chạy server.js (tự lắng nghe 0.0.0.0:$PORT, hỗ trợ Đăng nhập/Đăng ký + HTTP + WSS + /health)
const SAVE = require('./save');
const STORE = require('./world_store');

(async () => {
  if (STORE.isGistEnabled()) {
    console.log('[Boot] Đang đồng bộ dữ liệu nhiều người chơi từ GitHub Gist...');
    await STORE.pullAllFromCloud();
  }
  const mode = SAVE.isCloudEnabled();
  if (mode) {
    await SAVE.pullFromCloud();
  }
  require('./server');
})();
