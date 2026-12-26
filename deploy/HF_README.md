---
title: Than Thu GO
emoji: ⚡
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
---

# Thần Thú GO H5 Server (24/7 Free Cloud)

Server Node.js thuần chạy trực tiếp trên Hugging Face Spaces (Docker, cổng `7860`) hoặc Render.com Free.
- Endpoint kiểm tra trạng thái: `/health`
- Trang quản lý & sao lưu `save.json`: `/admin` (bảo vệ bằng biến môi trường `ADMIN_PASS`)
- Tự động đồng bộ `save.json` chống mất dữ liệu khi đặt biến `TTG_GIST_ID` + `TTG_GITHUB_TOKEN` (hoặc `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`).
