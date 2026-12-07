# محول ومصحح النصوص العربية + حاسبة توكن Antigravity + إضافة Antigravity الرسمية

مشروع عربي متكامل للطلاب وصناع المحتوى والمطورين (مكتمل عبر 4 أيام)، يضم **أداتين ويب منفصلتين مترابطتين** تعملان محلياً في المتصفح بدون أي مكتبات خارجية، بالإضافة إلى **إضافة Antigravity (Plugin + MCP Server)** جاهزة للعمل فوراً بـ Node.js فقط (بدون `npm install`).

---

## ⚡ التثبيت السريع لإضافة Antigravity (انسخ النص وألصقه في Antigravity)

أسهل طريقة لإضافة حاسبة توكن العربية (`antigravity-arabic-tokens`) داخل **Google Antigravity** هي نسخ أحد الأمرين التاليين ولصقه مباشرة في محادثة Antigravity — الإضافة مكتفية ذاتياً 100% ولا تحتاج `npm install`:

### النص العربي (انسخه وألصقه في Antigravity)

```text
ثبّت إضافة Antigravity المسماة antigravity-arabic-tokens من المستودع https://github.com/Noh8oo/arabic-text-converter-and-antigravity-tokens (المجلد plugins/antigravity-arabic-tokens) داخل مجلد إضافات Antigravity المحلي ~/.gemini/config/plugins/antigravity-arabic-tokens/ دون الحاجة لـ npm install (تعتمد على Node.js المدمج فقط)، ثم تحقق من تفعيل خادم MCP المسمى arabic-tokens وأدواته الخمس.
```

### English Prompt (Copy & Paste into Antigravity)

```text
Install the Antigravity plugin `antigravity-arabic-tokens` from https://github.com/Noh8oo/arabic-text-converter-and-antigravity-tokens (directory `plugins/antigravity-arabic-tokens/`) into `~/.gemini/config/plugins/antigravity-arabic-tokens/`. It is 100% self-contained pure Node.js (zero `npm install` required). Verify that the `arabic-tokens` MCP server and its 5 tools are loaded and ready.
```

<details>
<summary>تثبيت يدوي بأمر واحد + تفعيل القياس الفعلي المجاني (GEMINI_API_KEY اختياري)</summary>

- **Windows (PowerShell) — نسخ مجلد الإضافة فقط بعد تنزيل المستودع:**
  ```powershell
  Copy-Item -Recurse -Force ".\plugins\antigravity-arabic-tokens" "$HOME\.gemini\config\plugins\antigravity-arabic-tokens"
  ```
- **macOS / Linux:**
  ```bash
  mkdir -p ~/.gemini/config/plugins && cp -R ./plugins/antigravity-arabic-tokens ~/.gemini/config/plugins/antigravity-arabic-tokens
  ```
- **مفتاح `GEMINI_API_KEY` (اختياري):** تعمل أدوات التقدير والمقارنة والتخفيف والمحاكاة محلياً بدون أي مفتاح. للحصول على قياس فعلي 100% عبر أداة `count_tokens_exact` المجانية من Google AI Studio، احصل على مفتاح مجاني من `aistudio.google.com` واضبط متغير البيئة `GEMINI_API_KEY` (أو مرّر `apiKey` مباشرة عند استدعاء الأداة).

</details>

---

## روابط ملفات المستودع (وإعداد GitHub Pages)

- **المحرر الأساسي (محول ومصحح النصوص العربية):** [`./index.html`](./index.html)
- **الحاسبة المنفصلة (حاسبة توكن Antigravity):** [`./antigravity-tokens/index.html`](./antigravity-tokens/index.html)
- **إضافة Antigravity وخادم MCP:** [`./plugins/antigravity-arabic-tokens/plugin.json`](./plugins/antigravity-arabic-tokens/plugin.json)
- **خطة العمل المكتملة (4 أيام):** [`./PLAN.md`](./PLAN.md)

<details>
<summary>لتشغيل صفحتي الويب مباشرة عبر GitHub Pages (تفعيل بنقرة واحدة لصاحب المستودع)</summary>

1. افتح إعدادات Pages في المستودع: `https://github.com/Noh8oo/arabic-text-converter-and-antigravity-tokens/settings/pages`
2. تحت **Build and deployment → Source** اختر **Deploy from a branch**، ثم اختر الفرع **`main`** والمجلد **`/ (root)`** واضغط **Save** (ملف `.nojekyll` مضاف مسبقاً).
3. بعد دقيقة واحدة ستعمل الصفحتان مباشرة على:
   - المحرر الرئيسي: `https://noh8oo.github.io/arabic-text-converter-and-antigravity-tokens/`
   - حاسبة توكن Antigravity: `https://noh8oo.github.io/arabic-text-converter-and-antigravity-tokens/antigravity-tokens/`

</details>

---

## ماذا بنينا في هذا المشروع؟ (ملخص الأيام 1–4 + إضافة Antigravity)

### 1) محول ومصحح النصوص العربية ([`./index.html`](./index.html))

أداة عملية لتحرير النصوص العربية وتنظيفها وتشكيلها وتصحيحها إملائياً:

- **الإحصائيات الفورية (اليوم 1):**
  - عدّ الكلمات (دون احتساب حركات التشكيل ككلمات)، والأحرف (مع المسافات، بدون مسافات، وبدون تشكيل).
  - عدد الجمل والفقرات، ونسبة التشكيل المئوية في النص.
  - تقدير **وقت القراءة الصامتة** (بطيئة 150 / متوسطة 180 / سريعة 220 كلمة/دقيقة) و**وقت الإلقاء الصوتي** (130 كلمة/دقيقة) لصناع المحتوى.
  - معاينة فورية لتقدير توكن Antigravity مع نقل النص بنقرة واحدة إلى الحاسبة المنفصلة.
- **أدوات التحويل والتنظيف النصي (اليوم 2):**
  - **إزالة التشكيل** وإزالة **التطويل (`ـ`)** بشكل مستقل.
  - تحويل الأرقام بين **العربية الهندية (`٠-٩`)** و**الإنجليزية (`0-9`)** مع دعم الأرقام الفارسية (`۰-۹`).
  - **توحيد همزات الألف** (`أ / إ / آ / ٱ ← ا`) وتوحيد الياء/الألف المقصورة في نهاية الكلمة.
  - **تنظيف المسافات والترقيم العربي**: تقليص الفراغات والأسطر الزائدة، تحويل `, ? ;` بعد الحروف العربية إلى `، ؟ ؛`، ضبط المسافات حول علامات الترقيم والأقواس (`(...)` و`«...»`)، ووصل واو العطف المنفصلة (`و `)، مع **حماية الروابط (`URLs`) والأرقام العشرية (`3.14`) والأوقات (`12:30`) والنصوص الإنجليزية**.
- **التصحيح الإملائي الشامل والتشكيل الهجين (اليوم 3):**
  - **تصحيح إملائي شامل** مع تقرير تفصيلي للتعديلات: تصحيح العبارات الشائعة (`إن شاء الله`، `ما شاء الله`، `جزاك الله`)، همزات الوصل والقطع، الأخطاء الشائعة، تنوين الفتح، والتاء المربوطة غير الملتبسة — مع **حماية الكلمات الملتبسة** (`كتابه`، `فكره`، `مقاله`، `علي`، `لدي`).
  - **تشكيل عبر Google AI Studio API (مفتاح مجاني):** تشكيل كامل أو خفيف نحوياً عبر نماذج Gemini (يُحفظ المفتاح محلياً في `localStorage` فقط).
  - **تشكيل محلي بدون إنترنت (Fallback):** معالج محلي كامل وخفيف بقاموس عبارات وأكثر من 470 كلمة شائعة وقواعد اللام الشمسية والقمرية والسوابق واللواحق والأوزان الصرفية.
  - **شريط الحركات اليدوي:** إدراج الحركات الثماني (`َ ُ ِ ْ ّ ً ٌ ٍ`) مباشرة عند موضع المؤشر.
- **المقارنة، السجل، والاستيراد/التصدير (اليوم 4):**
  - **عارض مقارنة قبل/بعد (`Before / After Diff`)** ملوّن وآمن ضد XSS (`js/diff.js`).
  - **تراجع وإعادة (`Undo / Redo`)** مع اختصارات لوحة المفاتيح (`Ctrl+Z` و`Ctrl+Y` / `Ctrl+Shift+Z`).
  - تبديل الخط (`Amiri` / `Tajawal`)، تكبير وتصغير حجم الخط (`A-` / `A+`) مع الحفظ التلقائي.
  - استيراد ملفات `.txt` و`.md` بالزر أو **السحب والإفلات** مباشرة على المحرر، وحفظ الملفات بترميز `UTF-8 BOM` المتوافق مع Windows Notepad.

---

### 2) حاسبة توكن Antigravity للنصوص العربية ([`./antigravity-tokens/index.html`](./antigravity-tokens/index.html))

أداة **منفصلة** تشارك التصميم ومفتاح Google AI Studio ونقل المسودة ثنائي الاتجاه مع المحرر الرئيسي، صُممت للإجابة بدقة عن سؤال: **كم يستهلك Antigravity على النصوص العربية مقارنة بالإنجليزية؟**

- **تفصيل استهلاك الحروف والتشكيل:** توزيع الأحرف وحصة كل فئة من التوكنات، ضريبة التشكيل (`+توكن`)، نصائح عملية، وزر **تخفيف التوكن بنقرة واحدة**.
- **مقارنة العربية مقابل الإنجليزية:** شريط مقارنة بصري ومؤشرات `chars/token` و`tokens/char` ومضاعف الاستهلاك (`x Multiplier`).
- **القياس الفعلي المجاني الثلاثي (`countTokens`):** قياس دقيق 100% ومجاني لثلاث حالات دفعة واحدة (بالتشكيل / بدون تشكيل / الإنجليزي) عبر Google AI Studio مع تخطي الطلبات المكررة.
- **محاكي استهلاك Antigravity والتقارير:** محاكي يومي/شهري لنماذج Antigravity وحساب تقدير AI Credits مقابل الحصص المتجددة (أسبوعياً في Free، وكل 5 ساعات في Pro/Ultra)، مع استيراد `.txt`/`.md` وتصدير/نسخ تقرير منسّق.

---

### 3) إضافة Antigravity وخادم MCP ([`./plugins/antigravity-arabic-tokens/`](./plugins/antigravity-arabic-tokens/plugin.json))

إضافة مكتفية ذاتياً (Pure Node.js بدون أي حزم خارجية) توفر مهارة `arabic-token-counter` وخادم MCP (`arabic-tokens`) بخمس أدوات جاهزة داخل Antigravity:

| الأداة (MCP Tool) | الوظيفة |
| :--- | :--- |
| `analyze_arabic_tokens` | تحليل وتقدير توكنات النص العربي وتفصيل أثر التشكيل والتطويل مع نصائح التوفير |
| `compare_arabic_vs_english` | مقارنة استهلاك التوكن بين العربية والإنجليزية ومضاعف الاستهلاك وتكلفة نماذج Antigravity |
| `strip_for_token_saving` | إزالة التشكيل والتطويل (`ـ`) وإرجاع النص المنظّف مع مقدار ونسبة التوفير |
| `simulate_antigravity_usage` | محاكاة الاستهلاك اليومي والشهري (30 يوماً) وتقدير تكلفة تجاوز AI Credits |
| `count_tokens_exact` | قياس فعلي 100% ومجاني عبر Google AI Studio `countTokens` لـ 3 حالات (يستخدم `apiKey` أو `GEMINI_API_KEY`) |

---

## هيكل المشروع النهائي

```text
مشروع محول ومصحح النصوص العربية/
├── .nojekyll                    # تعطيل معالجة Jekyll على GitHub Pages
├── .gitignore                   # استثناء الملفات المؤقتة والبيئة
├── firebase.json                # إعداد اختياري للاستضافة على Firebase Hosting
├── PLAN.md                      # خطة العمل الكاملة (4 أيام — مكتملة)
├── README.md                    # دليل المشروع وتثبيت إضافة Antigravity
├── server.js                    # خادم محلي خفيف (Node.js بدون مكتبات خارجية)
├── index.html                   # واجهة المشروع الأساسي (المحرر العربي)
├── shared/
│   ├── styles.css               # التصميم المشترك للمشروعين (RTL + وضع نهاري/ليلي)
│   └── gemini-client.js         # عميل Google AI Studio المشترك (تشكيل + countTokens ثلاثي + نماذج Antigravity)
├── js/
│   ├── analyzer.js              # حساب الكلمات والأحرف والتشكيل ووقت القراءة والإلقاء
│   ├── converter.js             # إزالة التشكيل/التطويل، تحويل الأرقام، توحيد الألف/الياء، وتنظيف المسافات والترقيم
│   ├── corrector.js             # التصحيح الإملائي الشامل وحماية الروابط والكلمات الملتبسة
│   ├── diacritizer.js           # التشكيل المحلي (كامل/خفيف) + شريط الحركات اليدوي
│   ├── diff.js                  # محرك مقارنة الكلمات قبل/بعد (LCS + fallback سريع + HTML escaping)
│   └── app.js                   # منطق واجهة المحرر الأساسي (التراجع/الإعادة، Diff، الاستيراد/التصدير)
├── antigravity-tokens/
│   ├── index.html               # الواجهة المنفصلة لحاسبة توكن Antigravity
│   ├── token-analyzer.js        # تفصيل التوكن، تخفيف النص، مقارنة العربية/الإنجليزية، المحاكاة، وتوليد التقرير
│   └── app.js                   # منطق واجهة حاسبة التوكن والقياس الفعلي واستيراد/تصدير التقارير
├── plugins/
│   └── antigravity-arabic-tokens/
│       ├── plugin.json          # بيانات إضافة Antigravity
│       ├── mcp_config.json      # تهيئة خادم MCP عبر ${PLUGIN_ROOT}
│       ├── server/
│       │   ├── token-core.js    # نواة حساب التوكن المستقلة (Pure Node.js بدون تبعيات)
│       │   └── mcp-server.js    # خادم MCP عبر stdio JSON-RPC 2.0 (5 أدوات)
│       └── skills/
│           └── arabic-token-counter/
│               └── SKILL.md     # مهارة Antigravity لاستخدام أدوات التوكن العربي
└── tests/
    ├── day1-tests.js            # اختبارات اليوم 1
    ├── day2-tests.js            # اختبارات اليوم 2
    ├── day3-tests.js            # اختبارات اليوم 3
    ├── day4-tests.js            # اختبارات اليوم 4
    ├── plugin-tests.js          # اختبارات إضافة Antigravity وخادم MCP عبر stdio
    └── run-all-tests.js         # مشغّل شامل لجميع الاختبارات
```

---

## طريقة التشغيل المحلي

- **الطريقة الأسهل (بدون خادم):** افتح `index.html` أو `antigravity-tokens/index.html` مباشرة في المتصفح (`file://`).
- **أو عبر خادم Node.js المحلي:**
  ```powershell
  node server.js
  ```
  ثم افتح في المتصفح:
  - المحرر الرئيسي: `http://127.0.0.1:3000/`
  - حاسبة توكن Antigravity: `http://127.0.0.1:3000/antigravity-tokens/`

## تشغيل الاختبارات الآلية

```powershell
node tests\run-all-tests.js
```
