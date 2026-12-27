# Abu-Yahya: الواجهة

واجهة React + TypeScript مبنية على الـ REST والـ socket الموجودين في الباك، من غير أي تعديل فيه.

## التشغيل

محتاج Node 22 أو أحدث، والباك شغال.

```powershell
npm install
```
```powershell
Copy-Item .env.example .env
```
```powershell
npm run dev
```

الموقع بيفتح على http://localhost:5173. النسخة النهائية: `npm run build`، والناتج في `dist`.
على السيرفر لازم أي مسار مش ملف يرجّع `index.html`.

## ملف `.env`

| المتغير | معناه |
|---|---|
| `VITE_API_URL` | عنوان الباك. الافتراضي `http://localhost:3000` |
| `VITE_GOOGLE_CLIENT_ID` | اختياري، نفس `WEB_CLIENT_ID` في الباك. لو فاضي زرار Google بيختفي |

أي قيمة أولها `VITE_` بتظهر لأي حد يفتح الموقع، فمتحطش فيها أسرار.

## خط Dubai

مش موجود على npm. لو متسطب على الجهاز بيشتغل لوحده، ولو لأ بيظهر Tajawal مكانه.
عشان يظهر عند كل الناس حط الملفات دي في `public/fonts`:
`Dubai-Regular.woff2`، `Dubai-Medium.woff2`، `Dubai-Bold.woff2`

## مكان كل حاجة

| المجلد | فيه |
|---|---|
| `src/lib` | الاتصال بالباك، الجلسة، البوستات، الأشخاص، الشات |
| `src/features` | المنشور، التعليقات، التفاعلات، كتابة منشور، المتابعة |
| `src/pages` | الصفحات |
| `src/theme` | اللون والوضع والخط |
| `src/brand` | اللوجو (SVG بياخد لون الثيم) |
| `src/styles` | `tokens.css` للألوان، و`app.css` للشكل |
