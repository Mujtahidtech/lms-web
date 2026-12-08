# FSD pages layer — NOT the Next.js Pages Router
هذا الفولدر هو طبقة **FSD pages** (مكونات الصفحات كـ slices)، وليس Pages Router.
رواتس Next الحقيقية في `src/app` (ملفات *.page.tsx رفيعة تستورد من هنا)،
وإعداد `pageExtensions: ["*.page.*"]` في next.config.ts يمنع الراوتر من
اعتبار ملفات الـ slices هنا رواتس. كل slice فيه ui/model/api و index.ts كواجهة عامة وحيدة.
