# انجوي

تطبيق لحجز البيوت والشاليهات في السعودية. ينزل سعر الليلة الفاضية كل ساعة، ويحدد الضيف سعرًا يُحجز له تلقائيًا.

نسخة معاينة: البيانات افتراضية وتُحفظ في متصفح المستخدم، والدفع والرسائل محاكاة.

## التشغيل

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # يحتاج أول مرة: npx playwright install chromium
npm run test:api # خادم مستر عقار، بلا إنترنت ولا مفتاح
npm run test:db  # يحتاج PostgreSQL على الجهاز
npm run build    # نسخة النشر المضغوطة في dist
npm run test:prod # يفحص dist بترويسات الحماية
npm run secrets  # يبحث عن أسرار في الملفات
npm run seo      # صفحات محركات البحث في www/stay
npm run preview  # ملف واحد للمعاينة: preview/enjoy-preview.html
```

رمز الدخول في المعاينة: `1234`.

## النشر على Vercel

```bash
npx vercel          # معاينة
npx vercel --prod   # النسخة العامة
```

الإعدادات في `vercel.json`، والنشر من `dist`. الحماية وحدودها في `SECURITY.md`. ترويسة `noindex` تمنع محركات البحث، فاحذفها منه ومن `www/index.html` عند الإطلاق.

## مستر عقار

يعمل بإجابات محفوظة حتى يُربط الخادم. للتشغيل الكامل أضف `ANTHROPIC_API_KEY` و`UQAR_MODEL` (اسم النموذج) في إعدادات بيئة الاستضافة، ولا تكتبه في الكود أبدًا. حد الطلبات داخل `api/uqar.mjs` تقريبي، فأضف قاعدة حد في جدار حماية الاستضافة قبل الإطلاق العام. داخل تطبيقي أندرويد وآيفون يبقى على الإجابات المحفوظة حتى يُضبط عنوان الخادم.

## محركات البحث

`npm run seo` يولّد صفحة لكل منطقة ووحدة، وهي مغلقة أمام الفهرسة لأن الوحدات افتراضية. عند الإطلاق بوحدات حقيقية:

```bash
SITE_URL=https://your-domain npm run seo -- --index
```

ثم احذف `noindex` من `vercel.json` و`www/index.html`.

## تطبيق الجوال

```bash
npm run android:add && npm run android   # يحتاج Android Studio
npm run ios:add && npm run ios           # يحتاج جهاز Mac وXcode
```

- غيّر `appId` في `capacitor.config.json` إلى معرّف يملكه صاحب المشروع قبل أول رفع للمتجر، فلا يمكن تغييره بعد ذلك.
- يحتاج الرفع حساب مطور باسم صاحب المشروع في App Store وGoogle Play.

## تغيير الاسم والشعار

الشعار الأصلي في `brand/logo.js`، ويُولّد `brand/build.js` منه الملفات والدليل. والنسخة داخل التطبيق في `www/brand.js`. وغيّرهما أيضًا في `www/index.html` و`www/manifest.webmanifest` و`www/icon*` و`apple-touch-icon.png` و`capacitor.config.json`.
