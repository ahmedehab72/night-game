# Game Night — ليلة لعب

متجر ألعاب ورقية (أونو، سكرابل، كوتشينة، دومينو، دوبل، القطط المتفجرة، تابو، مونوبولي ديل). الموقع كله ليلة واحدة حوالين ترابيزة: السكرول بيحرّك الكاميرا، وبعدها قاعة ألعاب 3D تتمشى فيها، وصفحة لكل لعبة.

React 19 · Vite · Three.js · TypeScript · RTL عربي. الألوان: برتقالي `#EC5D3D`، أخضر `#235451`، كريمي `#FDFBEF`.

## تشغيل

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
npm run lint     # tsc --noEmit
```

## الصفحات

| المسار | المحتوى |
|---|---|
| `/` | لوجو (splash ثم Intro) ← **قاعة الألعاب** (بتتمشى فيها بالسكرول) ← **ليلتك** (مكتبة ألعاب وترابيزة بتلف بالسحب) ← آراء ← Footer |
| `/bundles` | باقات الليلة |
| `/rules` | مكتبة القواعد (بحث + accordion) |
| `/#hall` | يفتح قاعة الألعاب مباشرة |
| `/game/:slug` | صفحة اللعبة: هيرو، محتويات العلبة، القواعد خطوة خطوة، أنيميشن دور واحد (3D)، نصيحة |
| `/checkout` | الـ Checkout (**تصميم بس**: مفيش دفع حقيقي ولا بيانات بتتبعت) |

## الهيكل

```
src/
  routes/                Home, GamePage, BundlesPage, RulesPage, Checkout, NotFound (+ router)
  features/
    intro/               شاشة اللوجو (2 ثانية ثم يطير للهيدر)
    story/               فصل "ليلتك": المكتبة واللمبة (TableChapter.tsx) والترابيزة الدوّارة (tableScene.ts)
    hall/                قاعة الألعاب (hallScene.ts)
    game/                مشغّل أنيميشن دور واحد (gameStage.ts)
    shop/                كولكشن، باقات، قواعد، آراء، آخر ورقة
    bag/                 drawer السلة
    checkout/, nav/
  shared/
    data/games.ts        بيانات الألعاب (الوصف، القواعد، السعر، جمل الأنيميشن)
    data/catalog.ts      الباقات والشحن (أسعار تجريبية)
    data/reviews.sample.ts  آراء تجريبية
    lib/bagStore.ts      السلة (localStorage)
public/
  models/                table-real.glb + game-night-table.glb + games/<slug>.glb (من Blender، Draco)
  games/<slug>.webp      بوسترات الألعاب
  brand/logo.webp        اللوجو (شفاف)
  fonts/                 ملفات Thmanyah Sans (شوف README جوه)
  draco/                 فك ضغط Draco
scripts/
  blender/               مصادر المشاهد (gn_helpers.py + games/*.py + make-logo.py)
  posters/posters.html   مصدر البوسترات (SVG ← PNG بـ Edge)
```

## ملفات الـ 3D والبوسترات

- **فصل «ليلتك»** (`/#collection`): اختار لعبة من المكتبة عشان علبتها تنزل على الترابيزة وتتضاف للسلة. اضغط على العلبة عشان ترجعها. اسحب أفقيًا بالماوس أو باللمس عشان تلفّ الترابيزة، وشدّ حبل اللمبة لتبديل الليل والنهار. على الموبايل المكتبة صف تحت الترابيزة.

- **Blender** (يشتغل من MCP أو يدويًا): `exec(open(r"scripts/blender/games/uno.py").read())` بيبني المشهد ويصدّره لـ `public/models/games/uno.glb`. بنفس الطريقة لباقي الألعاب. حروف سكرابل في `scripts/blender/tex-src/tile.html`.
- **البوسترات**: افتح `scripts/posters/posters.html#uno` (أو أي slug) وصوّرها 900×1200. الحروف العربي بتتركّب في المتصفح، لأن Blender مش بيركّبها.
- **اللوجو**: `scripts/blender/make-logo.py` بيشيل الخلفية البيضا من `src/assets/night-game-logo.webp`.

## قبل ما تنشر

- **ملفات الخط**: نزّل Thmanyah Sans من https://font.thmanyah.com/ وحطها في `public/fonts/` بالأسماء الموجودة في `public/fonts/README.txt`.
- **آراء العملاء** (`reviews.sample.ts`) تجريبية. بدّلها أو شيل القسم.
- **الأسعار والباقات والشحن** (`catalog.ts`, `games.ts`) تجريبية.
- **نصوص الـ FAQ** (`SiteFooter.tsx`) سياسات تجريبية.
- **الدفع**: الـ Checkout تصميم فقط. لازم backend/بوابة دفع حقيقية.
- **النشرة البريدية** في الـ Footer شكل بس.
- **العلامات التجارية**: UNO وScrabble وMonopoly Deal مسجّلة. الـ UI بيستخدم أسماءهم، والتصاميم (البوسترات والأنيميشن) من عندنا وليست رسمية. تأكد من حقوق البيع.
- **تنضيف dependencies**: الحزم دي مش مستخدمة في الكود ويمكن تتشال: `@google/genai`, `express`, `dotenv`, `motion`, `lucide-react`, `@types/express`, `tsx`.
