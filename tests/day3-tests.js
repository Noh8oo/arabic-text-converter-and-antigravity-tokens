const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');

const ROOT_DIR = path.join(__dirname, '..');
const corrector = require(path.join(ROOT_DIR, 'js', 'corrector.js'));
const diacritizer = require(path.join(ROOT_DIR, 'js', 'diacritizer.js'));
const shared = require(path.join(ROOT_DIR, 'shared', 'gemini-client.js'));

let passed = 0;

function runTest(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

async function runAsyncTest(name, fn) {
  await fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

function countDiacritics(str) {
  return (str.match(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED]/g) || []).length;
}

function httpGet(port, urlPath) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port, path: urlPath }, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          contentType: res.headers['content-type'] || '',
          body,
        });
      });
    });
    req.on('error', reject);
  });
}

(async () => {
  // ============================================================================
  // 1. js/corrector.js tests
  // ============================================================================

  runTest('corrector exposes UMD exports on module.exports and globalThis.ArabicTextTool', () => {
    assert.strictEqual(typeof corrector.correctArabicText, 'function');
    assert.strictEqual(typeof globalThis.ArabicTextTool.correctArabicText, 'function');
    assert.strictEqual(typeof corrector.SPELLING_DICTIONARY, 'object');
    assert.ok(Object.keys(corrector.SPELLING_DICTIONARY).length >= 50);
  });

  runTest('correctArabicText fixes multi-word phrases (إن شاء الله / ما شاء الله / جزاك الله)', () => {
    const input = 'انشاء الله ننجح، إنشاء الله قريباً، ان شاء الله خير، ماشاء الله تبارك الله، جزاك اللة خيراً.';
    const res = corrector.correctArabicText(input);
    assert.ok(res.text.includes('إن شاء الله ننجح، إن شاء الله قريباً، إن شاء الله خير'), `Got: ${res.text}`);
    assert.ok(res.text.includes('ما شاء الله تبارك الله'), `Got: ${res.text}`);
    assert.ok(res.text.includes('جزاك الله خيراً'), `Got: ${res.text}`);
    assert.ok(res.totalChanges >= 5);
    assert.strictEqual(
      res.summary.reduce((acc, s) => acc + s.count, 0),
      res.totalChanges
    );
  });

  runTest('correctArabicText fixes hamza, common typos, tanween fathah, and unambiguous teh marbuta', () => {
    const cases = [
      ['إستخدام إستعمال إختبار إجتماع إنتهى إسم', 'استخدام استعمال اختبار اجتماع انتهى اسم'],
      ['اذا انسان اضافة ازالة ادارة اكثر افضل اهم اول اخطاء ادوات ارقام', 'إذا إنسان إضافة إزالة إدارة أكثر أفضل أهم أول أخطاء أدوات أرقام'],
      ['اللة لاكن هاذا هاذه هولاء ذالك الذى اللذي التى اللتي فى الى حتي', 'الله لكن هذا هذه هؤلاء ذلك الذي الذي التي التي في إلى حتى'],
      ['ايضا أيضا جدا دائما احيانا أحيانا غالبا تقريبا مثلا شكرا عفوا مساءا', 'أيضًا أيضًا جدًا دائمًا أحيانًا أحيانًا غالبًا تقريبًا مثلًا شكرًا عفوًا مساءً'],
      ['مدرسه جامعه قراءه طريقه نتيجه لغه كلمه جمله صفحه اداه أداه دقيقه ثانيه بسيطه مفيده عربيه', 'مدرسة جامعة قراءة طريقة نتيجة لغة كلمة جملة صفحة أداة أداة دقيقة ثانية بسيطة مفيدة عربية'],
    ];

    for (const [wrong, expected] of cases) {
      const res = corrector.correctArabicText(wrong);
      assert.strictEqual(res.text, expected, `Expected "${expected}", got "${res.text}"`);
      assert.ok(res.totalChanges > 0);
    }
  });

  runTest('correctArabicText strictly preserves ambiguous Arabic words (كتابه، فكره، مقاله، علي، لدي)', () => {
    const ambiguous = 'كتابه جميل، فكره واضح، مقاله مفيد، علي صديقي ولدي عمل اليوم.';
    const res = corrector.correctArabicText(ambiguous);
    assert.strictEqual(res.text, ambiguous);
    assert.strictEqual(res.totalChanges, 0);
    assert.deepStrictEqual(res.summary, []);
  });

  runTest('correctArabicText preserves URLs, decimals, times, and English while respecting option flags', () => {
    const mixed =
      'انظر  https://example.com/?q=انشاء&a=1,2 , السعر 3.14 في 12:30 ( هاذا   مفيد جدا ) للطلاب و الباحثين و العربيــة. Hello, world? ok; yes.';
    const resDefault = corrector.correctArabicText(mixed);
    assert.ok(resDefault.text.includes('https://example.com/?q=انشاء&a=1,2'), 'URL must stay verbatim');
    assert.ok(resDefault.text.includes('3.14'), 'Decimal must stay intact');
    assert.ok(resDefault.text.includes('12:30'), 'Time must stay intact');
    assert.ok(resDefault.text.includes('Hello, world? ok; yes.'), 'English punctuation must stay intact');
    assert.ok(resDefault.text.includes('(هذا مفيد جدًا)'), `Got: ${resDefault.text}`);
    assert.ok(resDefault.text.includes('للطلاب والباحثين'), `Got: ${resDefault.text}`);
    assert.ok(resDefault.text.includes('العربيــة'), 'Tatweel should remain by default (removeTatweel: false)');

    const resRemoveTatweel = corrector.correctArabicText(mixed, { removeTatweel: true });
    assert.ok(!resRemoveTatweel.text.includes('\u0640'), 'Tatweel should be removed when removeTatweel: true');

    const resNoSpelling = corrector.correctArabicText('هاذا فى المدرسه', { fixSpelling: false });
    assert.strictEqual(resNoSpelling.text, 'هاذا فى المدرسه');
    assert.strictEqual(resNoSpelling.totalChanges, 0);

    assert.deepStrictEqual(corrector.correctArabicText(''), { text: '', totalChanges: 0, summary: [] });
    assert.deepStrictEqual(corrector.correctArabicText(null), { text: '', totalChanges: 0, summary: [] });
  });

  // ============================================================================
  // 2. js/diacritizer.js tests
  // ============================================================================

  runTest('diacritizer exposes UMD exports and 8-item HARAKAT_PALETTE', () => {
    assert.strictEqual(typeof diacritizer.diacritizeArabicText, 'function');
    assert.strictEqual(typeof globalThis.ArabicTextTool.diacritizeArabicText, 'function');
    assert.ok(Array.isArray(diacritizer.HARAKAT_PALETTE));
    assert.strictEqual(diacritizer.HARAKAT_PALETTE.length, 8);
    const chars = diacritizer.HARAKAT_PALETTE.map((h) => h.char);
    for (const expectedChar of ['\u064E', '\u064F', '\u0650', '\u0652', '\u0651', '\u064B', '\u064C', '\u064D']) {
      assert.ok(chars.includes(expectedChar), `Missing haraka ${expectedChar.codePointAt(0).toString(16)}`);
    }
  });

  runTest('diacritizeArabicText vocalizes common Arabic phrases accurately', () => {
    const input = 'بسم الله الرحمن الرحيم، السلام عليكم ورحمة الله وبركاته، إن شاء الله في اللغة العربية ووقت القراءة.';
    const res = diacritizer.diacritizeArabicText(input, { mode: 'full' });
    assert.ok(res.text.includes('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ'), `Got: ${res.text}`);
    assert.ok(res.text.includes('السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ'), `Got: ${res.text}`);
    assert.ok(res.text.includes('إِنْ شَاءَ اللَّهُ'), `Got: ${res.text}`);
    assert.ok(res.text.includes('اللُّغَةُ الْعَرَبِيَّةُ'), `Got: ${res.text}`);
    assert.strictEqual(res.matchedCount, res.totalArabicWords);
  });

  runTest('diacritizeArabicText applies Sun/Moon ال rules, proclitics, enclitics, and morphological fallbacks', () => {
    // Sun letters: NO sukun on ل, HAS shadda on sun letter
    const sunRes = diacritizer.diacritizeArabicText('الشمس والطلاب للرسول', { mode: 'full' });
    const [shams, tullab, rasul] = sunRes.text.split(' ');
    assert.ok(!shams.includes('لْ'), `Sun word should not have sukun on lam: ${shams}`);
    assert.ok(shams.includes('\u0651'), `Sun word should have shadda: ${shams}`);
    assert.ok(!tullab.includes('لْ') && tullab.includes('\u0651'), `Got: ${tullab}`);
    assert.ok(!rasul.includes('لْ') && rasul.includes('\u0651'), `Got: ${rasul}`);

    // Moon letters: HAS sukun on ل
    const moonRes = diacritizer.diacritizeArabicText('القمر والكتاب بالقلم للمدرسة الكمبيوتر', { mode: 'full' });
    for (const w of moonRes.text.split(' ')) {
      assert.ok(w.includes('لْ'), `Moon word should have sukun on lam: ${w}`);
    }

    // Enclitics & morphological patterns (استفعال / انفعال / افتعال / تفعيل / مفعول / فعالة / فاعل)
    const morphInput = 'مدرستهم كلماتنا استكشاف انتشار احتفال تطوير مكتوب صناعة شامل https://example.com/?a=1';
    const morphRes = diacritizer.diacritizeArabicText(morphInput, { mode: 'full' });
    assert.ok(morphRes.text.includes('https://example.com/?a=1'), 'URL must be preserved verbatim');
    assert.strictEqual(morphRes.matchedCount, morphRes.totalArabicWords);
    assert.ok(countDiacritics(morphRes.text) >= 20);
  });

  runTest('diacritizeArabicText supports light mode, preserveExisting, and empty/non-Arabic inputs', () => {
    const sample = 'الشمس والقمر والكتاب والمدرسة في اللغة العربية صناع المحتوى';
    const fullRes = diacritizer.diacritizeArabicText(sample, { mode: 'full' });
    const lightRes = diacritizer.diacritizeArabicText(sample, { mode: 'light' });

    const fullMarks = countDiacritics(fullRes.text);
    const lightMarks = countDiacritics(lightRes.text);
    assert.ok(lightMarks > 0 && lightMarks < fullMarks, `Expected 0 < light (${lightMarks}) < full (${fullMarks})`);
    assert.ok(lightRes.text.includes('\u0651'), 'Light mode should keep shadda');
    assert.ok(lightRes.text.includes('لْ'), 'Light mode should keep moon lam sukun');

    // preserveExisting: already diacritized words stay untouched while plain words get diacritized
    const partial = 'الْعِلْمُ نُورٌ والكتاب جديد';
    const preserved = diacritizer.diacritizeArabicText(partial, { mode: 'full', preserveExisting: true });
    assert.ok(preserved.text.startsWith('الْعِلْمُ نُورٌ '), `Existing diacritics must stay intact: ${preserved.text}`);
    assert.strictEqual(preserved.matchedCount, 2);
    assert.strictEqual(preserved.totalArabicWords, 4);

    assert.deepStrictEqual(diacritizer.diacritizeArabicText(''), { text: '', matchedCount: 0, totalArabicWords: 0 });
    assert.deepStrictEqual(diacritizer.diacritizeArabicText('Hello 2026'), {
      text: 'Hello 2026',
      matchedCount: 0,
      totalArabicWords: 0,
    });
  });

  // ============================================================================
  // 3. shared/gemini-client.js Day 3 countTokensComparisonWithGoogleAI tests
  // ============================================================================

  await runAsyncTest('countTokensComparisonWithGoogleAI runs 3-way comparison and skips redundant calls', async () => {
    const originalFetch = globalThis.fetch;
    const calls = [];

    globalThis.fetch = async (url, init) => {
      const parsed = JSON.parse(init.body);
      const sentText = parsed.contents[0].parts[0].text;
      calls.push({ url, sentText });
      // Deterministic mock counts: diacritized=42, stripped=24, english=14
      let totalTokens = 14;
      if (/[\u064B-\u065F]/.test(sentText)) {
        totalTokens = 42;
      } else if (/[\u0621-\u064A]/.test(sentText)) {
        totalTokens = 24;
      }
      return {
        ok: true,
        status: 200,
        async json() {
          return { totalTokens };
        },
      };
    };

    try {
      // Case 1: Diacritized Arabic + English -> 3 API calls
      calls.length = 0;
      const fullCmp = await shared.countTokensComparisonWithGoogleAI(
        {
          arabicText: 'الْعِلْمُ نُورٌ',
          strippedArabicText: 'العلم نور',
          englishText: 'Knowledge is light',
        },
        { apiKey: 'test-key', modelId: 'gemini-4-hydrogen' }
      );
      assert.strictEqual(calls.length, 3, 'Expected 3 countTokens calls for diacritized Arabic + English');
      assert.strictEqual(fullCmp.arabicTokens, 42);
      assert.strictEqual(fullCmp.strippedArabicTokens, 24);
      assert.strictEqual(fullCmp.exactTashkeelOverhead, 18);
      assert.strictEqual(fullCmp.englishTokens, 14);
      assert.strictEqual(fullCmp.exactMultiplier, 3);
      assert.strictEqual(fullCmp.modelId, 'gemini-4-hydrogen');

      // Case 2: Plain Arabic (stripped === original) + English -> 2 calls (skips redundant stripped call)
      calls.length = 0;
      const plainCmp = await shared.countTokensComparisonWithGoogleAI(
        {
          arabicText: 'العلم نور',
          strippedArabicText: 'العلم نور',
          englishText: 'Knowledge is light',
        },
        { apiKey: 'test-key', modelId: 'gemini-4-hydrogen' }
      );
      assert.strictEqual(calls.length, 2, 'Should reuse arabicTokens when stripped text is unchanged');
      assert.strictEqual(plainCmp.arabicTokens, 24);
      assert.strictEqual(plainCmp.strippedArabicTokens, 24);
      assert.strictEqual(plainCmp.exactTashkeelOverhead, 0);
      assert.strictEqual(plainCmp.englishTokens, 14);
      assert.strictEqual(plainCmp.exactMultiplier, 1.71);

      // Case 3: Diacritized Arabic without English -> 2 calls, englishTokens=null
      calls.length = 0;
      const noEnCmp = await shared.countTokensComparisonWithGoogleAI(
        { arabicText: 'الْعِلْمُ نُورٌ', englishText: '' },
        { apiKey: 'test-key', modelId: 'gemini-4-hydrogen' }
      );
      assert.strictEqual(calls.length, 2);
      assert.strictEqual(noEnCmp.englishTokens, null);
      assert.strictEqual(noEnCmp.exactMultiplier, null);
      assert.strictEqual(noEnCmp.exactTashkeelOverhead, 18);

      // Case 4: Validation errors (empty inputs / missing key)
      await assert.rejects(
        () => shared.countTokensComparisonWithGoogleAI({ arabicText: '   ', englishText: '' }, { apiKey: 'test-key' }),
        /أدخل نصاً/
      );
      await assert.rejects(
        () => shared.countTokensComparisonWithGoogleAI({ arabicText: 'مرحبا' }, { apiKey: '' }),
        /مفتاح Google AI Studio/
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  // ============================================================================
  // 4. Day 3 static HTML / DOM / security / regex invariants & HTTP check
  // ============================================================================

  runTest('Day 3 HTML badges, script loading order, DOM IDs, zero type="module", and zero \\b Arabic regexes', () => {
    const mainHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    const tokensHtml = fs.readFileSync(path.join(ROOT_DIR, 'antigravity-tokens', 'index.html'), 'utf8');

    assert.ok(
      mainHtml.includes('اليوم 3 جاهز') || mainHtml.includes('مكتمل — 4 أيام'),
      'index.html badge should reflect Day 3 or final completion'
    );
    assert.ok(
      tokensHtml.includes('اليوم 3 جاهز — مشروع منفصل') || tokensHtml.includes('مكتمل — مشروع منفصل'),
      'antigravity-tokens/index.html badge should reflect Day 3 or final completion'
    );

    assert.ok(!/<script[^>]*type\s*=\s*['"]module['"]/i.test(mainHtml));
    assert.ok(!/<script[^>]*type\s*=\s*['"]module['"]/i.test(tokensHtml));

    const corrIdx = mainHtml.indexOf('js/corrector.js');
    const diacIdx = mainHtml.indexOf('js/diacritizer.js');
    const appIdx = mainHtml.indexOf('js/app.js');
    assert.ok(corrIdx !== -1 && diacIdx !== -1 && appIdx !== -1 && corrIdx < appIdx && diacIdx < appIdx);

    // Check all DOM IDs in both apps exist in their respective HTML files
    for (const [htmlRel, appRel] of [
      ['index.html', path.join('js', 'app.js')],
      [path.join('antigravity-tokens', 'index.html'), path.join('antigravity-tokens', 'app.js')],
    ]) {
      const html = fs.readFileSync(path.join(ROOT_DIR, htmlRel), 'utf8');
      const app = fs.readFileSync(path.join(ROOT_DIR, appRel), 'utf8');
      const htmlIds = new Set([...html.matchAll(/\bid\s*=\s*['"]([^'"]+)['"]/g)].map((m) => m[1]));
      const appIds = [...app.matchAll(/getElementById\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
      const missing = appIds.filter((id) => !htmlIds.has(id));
      assert.deepStrictEqual(missing, [], `Missing DOM IDs in ${htmlRel}: ${missing.join(', ')}`);
    }

    // Zero \b word boundary regexes across all JS modules
    const jsFiles = [
      path.join('js', 'analyzer.js'),
      path.join('js', 'converter.js'),
      path.join('js', 'corrector.js'),
      path.join('js', 'diacritizer.js'),
      path.join('js', 'app.js'),
      path.join('antigravity-tokens', 'token-analyzer.js'),
      path.join('antigravity-tokens', 'app.js'),
      path.join('shared', 'gemini-client.js'),
    ];
    for (const rel of jsFiles) {
      const src = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
      assert.ok(!/\/[^/\n]*\\b[^/\n]*\//.test(src), `Found forbidden \\b regex in ${rel}`);
    }

    // Ensure js/app.js never injects unescaped user text via innerHTML
    const mainAppSrc = fs.readFileSync(path.join(ROOT_DIR, 'js', 'app.js'), 'utf8');
    const innerHtmlUsages = mainAppSrc.match(/\.innerHTML\s*=\s*[^;]+/g) || [];
    for (const usage of innerHtmlUsages) {
      const isClearing = /\.innerHTML\s*=\s*['"]['"]/.test(usage);
      const isEscapedDiff =
        usage.includes('diffTool.renderDiffHtml(') && usage.includes('diffTool.escapeHtml(');
      assert.ok(
        isClearing || isEscapedDiff,
        `Unexpected unescaped innerHTML assignment in js/app.js: ${usage}`
      );
    }
  });

  await runAsyncTest('server.js serves Day 3 scripts (js/corrector.js, js/diacritizer.js) with HTTP 200 UTF-8', async () => {
    const port = 3197;
    const serverProc = spawn(process.execPath, [path.join(ROOT_DIR, 'server.js')], {
      env: { ...process.env, PORT: String(port) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    try {
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('server.js startup timed out')), 4000);
        serverProc.stdout.once('data', () => {
          clearTimeout(timeout);
          resolve();
        });
        serverProc.once('exit', (code) => {
          clearTimeout(timeout);
          reject(new Error(`server.js exited early with code ${code}`));
        });
      });

      for (const route of ['/js/corrector.js', '/js/diacritizer.js']) {
        const res = await httpGet(port, route);
        assert.strictEqual(res.status, 200, `Expected 200 on ${route}`);
        assert.strictEqual(res.contentType, 'application/javascript; charset=utf-8');
        assert.ok(res.body.length > 500, `Expected non-trivial payload on ${route}`);
      }
    } finally {
      serverProc.kill();
    }
  });

  console.log(`\nAll ${passed} Day-3 tests passed!`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
