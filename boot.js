// Điểm khởi động 24/7 cho Cloud (Render / Hugging Face Spaces / Docker / VPS):
// 1. Kéo save.json mới nhất từ Cloud (GitHub Gist / Upstash / HTTP) nếu có cấu hình
// 2. Khởi chạy server.js (tự lắng nghe 0.0.0.0:$PORT, hỗ trợ HTTP + WSS + /health)
const SAVE = require('./save');

(async () => {
  const mode = SAVE.isCloudEnabled();
  if (mode) {
    console.log('[Boot] Phát hiện Cloud Save (' + mode + '), đang kiểm tra bản lưu...');
    await SAVE.pullFromCloud();
  }
  require('./server');
})();
