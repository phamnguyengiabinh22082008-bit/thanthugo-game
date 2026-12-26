# Thần Thú GO – Container chạy 24/7 cho Hugging Face Spaces (port 7860), Render, Koyeb & VPS
FROM node:20-alpine

# Tạo user UID 1000 theo yêu cầu bắt buộc của Hugging Face Spaces
RUN addgroup -g 1000 appuser && adduser -D -u 1000 -G appuser appuser

WORKDIR /app

# Không cần npm install (server viết 100% Node.js chuẩn, khởi chạy < 1 giây)
COPY --chown=appuser:appuser . /app

USER 1000

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=7860

EXPOSE 7860

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" >/dev/null || exit 1

CMD ["node", "boot.js"]
