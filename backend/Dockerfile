FROM node:20-alpine

WORKDIR /app

# تثبيت حزم الإنتاج فقط لتصغير حجم الصورة وتسريع البناء
COPY package*.json ./
RUN (npm ci --omit=dev --no-audit --no-fund || npm install --omit=dev --no-audit --no-fund) && npm cache clean --force

# نسخ ملفات الباك إند فقط
COPY .sequelizerc ./
COPY src ./src

# التشغيل بمستخدم غير الجذر (non-root) لرفع الأمان
RUN chown -R node:node /app
USER node

ENV NODE_ENV=production
ENV PORT=5000
ENV HOST=0.0.0.0

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5000) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "src/server.js"]
