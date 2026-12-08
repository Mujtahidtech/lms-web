# Next.js App Router lives here (src/app) + FSD app layer
ملحوظة معمارية موثقة (انحراف اضطراري عن حرفية SRS 8.2): Next.js يرفض وجود
`app/` في الجذر و`src/pages` في نفس المشروع ("pages and app directories should
be under the same folder")، فانتقلت رواتس Next الرفيعة إلى `src/app` نفسها
(page.page.tsx / layout.page.tsx) بجانب طبقة FSD app (providers, theme).
ملفات الرواتس هنا رفيعة وتستورد صفحاتها من طبقة `src/pages`.
و`pageExtensions` في next.config.ts مقيدة بـ *.page.* حتى لا يلتقط الراوتر
ملفات طبقة FSD pages كرواتس Pages Router.
