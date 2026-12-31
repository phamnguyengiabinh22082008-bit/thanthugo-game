# Thần Thú GO – Container chạy 24/7 cho Hugging Face Spaces (port 7860), Render, Koyeb & VPS
FROM node:20-alpine

WORKDIR /app

# Cấp quyền ghi thư mục /app và /app/data cho user 'node' (tránh lỗi EACCES khi tạo data/saves & save.json)
RUN mkdir -p /app/data/saves && chown -R node:node /app

# Không cần npm install (server viết 100% Node.js chuẩn, khởi chạy < 1 giây)
COPY --chown=node:node . /app

USER node

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=7860

EXPOSE 7860

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" >/dev/null || exit 1

CMD ["node", "boot.js"]
