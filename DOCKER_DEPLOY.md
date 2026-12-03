# دليل النشر المنفصل على Docker (4 مشاريع مستقلة)

تم تنظيم المشروع الآن في **4 مجلدات مستقلة** بحيث يمكن تشغيل كل جزء في حاوية Docker منفصلة:
- `backend/` ← سيرفر الـ API (Node.js + Express + Sequelize)
- `admin_panel/` ← لوحة مدير النظام (React + Nginx)
- `landing_page/` ← صفحة الهبوط والتسويق (React + Nginx)
- `mobile/` ← تطبيقات الجوال/الويب (`customer_app` و `store_owner_app`)

---

## 1. تشغيل الباك إند لحال (`backend/`)

### أ) تجهيز ملف البيئة `backend/.env`
انسخ `backend/.env.example` إلى `backend/.env` واضبط القيم التالية لإنتاج آمن:
```env
NODE_ENV=production
PORT=5000

DB_HOST=host.docker.internal   # أو اسم حاوية MySQL المشتركة أو عنوان الخادم
DB_PORT=3306
DB_NAME=yemeni_market
DB_USER=root
DB_PASS=كلمة_مرور_قوية
REDIS_URL=redis://host.docker.internal:6379

JWT_SECRET=ضع_هنا_مفتاحاً_طويلاً_ومعقداً_64_حرفاً_على_الأقل

TRUST_PROXY=true
CORS_ORIGINS=https://yourdomain.com,https://admin.yourdomain.com
ALLOWED_HOSTS=api.yourdomain.com
ALLOWED_REDIRECT_HOSTS=yourdomain.com,admin.yourdomain.com
```

### ب) تشغيل الكونتينر من مجلد `backend/` مباشرة:
```bash
cd backend
docker compose up -d --build
```
*(أو مع MySQL و Redis مدمجين: `docker compose --profile with-db up -d --build`)*

### ج) تشغيل الترحيلات (Migrations) لأول مرة:
```bash
docker compose exec api npm run db:migrate
```

### د) فحص الصحة:
```bash
curl http://localhost:5000/health
```

---

## 2. تشغيل لوحة الإدارة لحال (`admin_panel/`)
```bash
cd admin_panel
VITE_API_BASE_URL=https://api.yourdomain.com/api/v1 docker compose up -d --build
```
*(تعمل على المنفذ الافتراضي `3001` ويمكن تغييره عبر `ADMIN_PORT`)*

---

## 3. تشغيل صفحة الهبوط لحال (`landing_page/`)
```bash
cd landing_page
VITE_API_BASE_URL=https://api.yourdomain.com/api/v1 docker compose up -d --build
```
*(تعمل على المنفذ الافتراضي `3000` ويمكن تغييره عبر `LANDING_PORT`)*

---

## 4. تطبيقات الجوال والويب (`mobile/`)
* تطبيق العميل: `mobile/customer_app`
* تطبيق التاجر: `mobile/store_owner_app`

لبناء أي منهما وربطه بالسيرفر الحي:
```bash
flutter build apk --release --dart-define=API_BASE_URL=https://api.yourdomain.com/api/v1
# أو لنسخة الويب:
flutter build web --release --dart-define=API_BASE_URL=https://api.yourdomain.com/api/v1
```

---

## 5. النشر عبر Portainer (Stacks ← Git Repository)
1. ارفع المشروع إلى GitHub (ملف `.env` مستثنى تلقائياً).
2. داخل Portainer افتح: **Stacks** ← **+ Add stack** ← اختر **Repository**:
   * **Stack 1 (`sellink-backend`):**
     * **Compose path:** `backend/docker-compose.yml`
     * في قسم **Environment variables** اضغط **Load variables from .env file** (أو أضف `JWT_SECRET`, `DB_HOST`, `DB_PASS`, `CORS_ORIGINS`, `ALLOWED_HOSTS`, ...).
     * اضغط **Deploy the stack**.
     * بعد التشغيل: افتح **Containers** ← `sellink_api` ← **Exec Console** ونفّذ `npm run db:migrate`.
   * **Stack 2 (`sellink-admin`):**
     * **Compose path:** `admin_panel/docker-compose.yml`
     * أضف متغيراً في **Environment variables**: `VITE_API_BASE_URL=https://api.yourdomain.com/api/v1` و `ADMIN_PORT=3001`.
   * **Stack 3 (`sellink-landing`):**
     * **Compose path:** `landing_page/docker-compose.yml`
     * أضف متغيراً في **Environment variables**: `VITE_API_BASE_URL=https://api.yourdomain.com/api/v1` و `LANDING_PORT=3000`.

