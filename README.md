# سمل SML — واجهة منصة إدارة التعلّم (Frontend)

واجهة الويب لمنصة **SML** التعليمية (سناتر ومدرسون مستقلون، طلاب، أولياء أمور، وإدارة المنصة).
Next.js 16.5 + React 19 + TypeScript + Tailwind CSS 4، بهيكل **FSD**، وعربي RTL افتراضيًا مع إنجليزية LTR كاملة، وثيمات Light/Dark من أول يوم. الهوية البصرية موثقة في [BRAND.md](./BRAND.md).

## المتطلبات

- **Node.js 20+** (بيئة التطوير والتحقق: Node 24) و npm 10+
- باك إند SML (Laravel API) شغال — انظر «التشغيل مع الباك» تحت. الواجهة تتحمل غياب الـ API وتعرض حالات خطأ اتصال واضحة، لكن البيانات الحقيقية تحتاج الباك.

## التشغيل المحلي

```bash
npm install
cp .env.example .env.local   # عدّل القيم حسب بيئتك
npm run dev                  # تطوير على http://localhost:3000
```

للإنتاج:

```bash
npm run build
npm run start
```

## متغيرات البيئة (`.env.local`)

| المتغير | الوصف | مثال |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | عنوان الـ API الأساسي (يشمل `/api/v1`) | `http://localhost:8000/api/v1` |
| `NEXT_PUBLIC_REVERB_APP_KEY` | مفتاح تطبيق Reverb للبث اللحظي (شات/إشعارات) | من إعدادات الباك |
| `NEXT_PUBLIC_REVERB_HOST` | مضيف Reverb | `localhost` |
| `NEXT_PUBLIC_REVERB_PORT` | منفذ Reverb | `8080` |
| `NEXT_PUBLIC_REVERB_SCHEME` | `http` محليًا / `https` في الإنتاج | `http` |
| `NEXT_PUBLIC_LIVEKIT_URL` | عنوان LiveKit للدروس اللايف والمكالمات | `wss://your-project.livekit.cloud` |

ملحوظات سلوكية موثقة: غياب Reverb لا يكسر الشات — الواجهة تتحول تلقائيًا لـ polling كل 15 ثانية مع تنويه ظاهر. غياب LiveKit يعرض رسالة اتصال صادقة في الغرفة بدل أي اتصال وهمي.

## التشغيل مع الباك محليًا (ترتيب التشغيل)

1. **الباك أولًا** (مشروع `lms-api`): شغّل قاعدة البيانات ثم `php artisan serve` على المنفذ 8000، ومعه حسب الحاجة: `php artisan reverb:start` (اللحظي) و`php artisan queue:work` و`scheduler`.
2. **الفرونت ثانيًا**: تأكد أن `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1` في `.env.local` ثم `npm run dev`.
3. افتح `http://localhost:3000` — سجّل حسابًا جديدًا (سنتر/مدرس)، أكّد الـ OTP (في بيئة التطوير يظهر `debug_otp` داخل الشاشة كتلميح)، وستجد الـ Tenant قد أُنشئ وحسابك في وضع المعاينة حتى تفعيل إدارة المنصة.

## أوامر مفيدة

| الأمر | الوصف |
|---|---|
| `npm run dev` | سيرفر التطوير |
| `npm run build` / `npm run start` | بناء وإنتاج |
| `npm run lint` | ESLint (توجد ملاحظات سابقة موثقة في تقرير الإطلاق) |
| `npm test` | اختبارات الوحدة (Vitest) — منطق التايمر، فكّ رد الـ API الموحد، تنسيق المبالغ، سكيمات الـ Auth |
| `npm run test:e2e` | سيناريوهات Playwright (تحتاج `npx playwright install chromium` أولًا) |

## بنية المشروع (FSD)

```
src/
  app/        رواتس Next الرفيعة فقط (*.page.tsx عبر pageExtensions) + layout/providers
  pages/      شاشات كاملة لكل مسار (landing, dashboard, courses, exams, chat, live, billing, guardian, admin...)
  widgets/    كتل مركبة: app-shell, sidebar, header, data-table, chat-panel, live-stage...
  features/   أفعال مستخدم: auth, take-exam, join-live, pay-order, send-message, link-guardian...
  entities/   كيانات وطبقات API الخاصة بها: course, exam, payment, guardian, notification, platform...
  shared/     api (http client موحد), ui (shadcn-style), lib, i18n, realtime (Echo/Reverb), config
public/brand/ ملفات اللوجو SVG (mark / horizontal / icon) و og.svg
tests/        اختبارات Vitest    |    e2e/  سيناريوهات Playwright
```

نصوص الترجمة (next-intl) بالعربية والإنجليزية داخل `src/shared/i18n/messages`.

قاعدة FSD المعتمدة: الرواتس في `src/app` رفيعة وتستدعي شاشة من `src/pages`، والطبقات الأدنى لا تستورد من الأعلى أبدًا. (انحراف موثق عن حرفية الـ SRS: `app/` الجذري + `src/pages` كرواتس Pages Router مستحيل في Next الحديث — الحل الحالي يحقق روح البنية، والتفاصيل في تقرير الإطلاق.)

## الإطلاق (مختصر)

- ابنِ على سيرفر Node (`npm run build && npm run start`) خلف HTTPS، واضبط متغيرات البيئة بقيم الإنتاج (API عام، Reverb بـ `https/wss`، LiveKit Cloud أو ذاتي الاستضافة).
- تحقق ما بعد النشر: `/` و`/login` و`/app` تستجيب 200، وفلو كامل (تسجيل → OTP → إنشاء Tenant → تفعيل من لوحة المنصة) يعمل ضد الـ API الحقيقي.
- التفاصيل الكاملة وجدول تغطية الـ SRS وفجوات الباك المعروفة: `FRONTEND-FINAL-REPORT.md` في مجلد وثائق الهدف.
