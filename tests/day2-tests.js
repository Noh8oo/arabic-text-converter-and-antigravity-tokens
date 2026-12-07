const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');

const ROOT_DIR = path.join(__dirname, '..');
const converter = require(path.join(ROOT_DIR, 'js', 'converter.js'));
const shared = require(path.join(ROOT_DIR, 'shared', 'gemini-client.js'));
const tokenAnalyzer = require(path.join(ROOT_DIR, 'antigravity-tokens', 'token-analyzer.js'));

let passed = 0;

function runTest(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

// ============================================================================
// 1. js/converter.js tests
// ============================================================================

runTest('converter exposes UMD exports on module.exports and globalThis.ArabicTextTool', () => {
  const expectedFns = [
    'stripDiacritics',
    'removeTatweel',
    'toArabicNumerals',
    'toEnglishNumerals',
    'normalizeAlef',
    'normalizeYa',
    'cleanWhitespaceAndArabicPunctuation',
  ];
  for (const fnName of expectedFns) {
    assert.strictEqual(typeof converter[fnName], 'function', `Missing module export: ${fnName}`);
    assert.strictEqual(
      typeof globalThis.ArabicTextTool[fnName],
      'function',
      `Missing globalThis.ArabicTextTool.${fnName}`
    );
  }
  assert.ok(converter.DIACRITICS_REGEX instanceof RegExp);
  assert.ok(converter.TATWEEL_REGEX instanceof RegExp);
});

runTest('stripDiacritics removes tashkeel while respecting removeTatweel option', () => {
  const sample = 'الْعِـــلْمُ نُـــورٌ وَالْعَمَلُ عِبَادَةٌ هٰذَا';
  const strippedKeepTatweel = converter.stripDiacritics(sample);
  assert.strictEqual(strippedKeepTatweel, 'العـــلم نـــور والعمل عبادة هذا');
  assert.ok(strippedKeepTatweel.includes('ـ'), 'Tatweel should remain by default');

  const strippedNoTatweel = converter.stripDiacritics(sample, { removeTatweel: true });
  assert.strictEqual(strippedNoTatweel, 'العلم نور والعمل عبادة هذا');
  assert.ok(!strippedNoTatweel.includes('ـ'), 'Tatweel should be removed when removeTatweel is true');

  assert.strictEqual(converter.stripDiacritics(''), '');
  assert.strictEqual(converter.stripDiacritics(null), '');
});

runTest('removeTatweel strips tatweel only and preserves diacritics', () => {
  const sample = 'الْعَـــرَبِيَّـــةُ جَمِيـــلَةٌ';
  const res = converter.removeTatweel(sample);
  assert.strictEqual(res, 'الْعَرَبِيَّةُ جَمِيلَةٌ');
  assert.ok(!res.includes('\u0640'));
  assert.ok(converter.DIACRITICS_REGEX.test(res), 'Diacritics should be preserved');
});

runTest('toArabicNumerals converts both Western and Persian digits to Eastern Arabic', () => {
  const input = 'عام 2026 الموافق ۱۴۴۸ هـ — الأرقام 0123456789 و ۰۱۲۳۴۵۶۷۸۹';
  const expected = 'عام ٢٠٢٦ الموافق ١٤٤٨ هـ — الأرقام ٠١٢٣٤٥٦٧٨٩ و ٠١٢٣٤٥٦٧٨٩';
  assert.strictEqual(converter.toArabicNumerals(input), expected);
});

runTest('toEnglishNumerals converts both Eastern Arabic and Persian digits to Western', () => {
  const input = 'السنة ٢٠٢٦ الموافق ۱۴۴۸ — ٠١٢٣٤٥٦٧٨٩ و ۰۱۲۳۴۵۶۷۸۹';
  const expected = 'السنة 2026 الموافق 1448 — 0123456789 و 0123456789';
  assert.strictEqual(converter.toEnglishNumerals(input), expected);
});

runTest('normalizeAlef unifies أ إ آ ٱ into ا without corrupting other hamzas', () => {
  const input = 'أحمد وإبراهيم وآمنة وٱسم مؤمن وبئر وشيء';
  const expected = 'احمد وابراهيم وامنة واسم مؤمن وبئر وشيء';
  assert.strictEqual(converter.normalizeAlef(input), expected);
});

runTest('normalizeYa converts word-final ى/ي cleanly without corrupting mid-word letters', () => {
  // Default mode: toYa
  const toYaInput = 'على مكتبتى الجديدة، إلى متى؟ في بيت كبير';
  const toYaExpected = 'علي مكتبتي الجديدة، إلي متي؟ في بيت كبير';
  assert.strictEqual(converter.normalizeYa(toYaInput), toYaExpected);
  assert.strictEqual(converter.normalizeYa(toYaInput, { mode: 'toYa' }), toYaExpected);

  // Mode: toAlefMaksura — mid-word ي in بيت / كبير / مدينتي must remain untouched
  const toMaksuraInput = 'في بيت كبير ومدينتي جميلة، كتابي.';
  const toMaksuraExpected = 'فى بيت كبير ومدينتى جميلة، كتابى.';
  assert.strictEqual(
    converter.normalizeYa(toMaksuraInput, { mode: 'toAlefMaksura' }),
    toMaksuraExpected
  );
});

runTest('cleanWhitespaceAndArabicPunctuation cleans spaces, Arabic punct, parens, guillemets, and detached و', () => {
  const messy =
    '   مرحبا ,   كيف   حالك ?  \n\n\n\n  أولاً ;  ثانياً :هذا ( نص مهم ) و « اقتباس »  للطلاب و الباحثين .و الكتاب  \t  ';
  const res = converter.cleanWhitespaceAndArabicPunctuation(messy);

  assert.ok(res.changesCount > 0, 'Expected positive changesCount');
  assert.ok(!res.text.includes('   '), 'Repeated spaces should be collapsed');
  assert.ok(!res.text.includes('\n\n\n'), '3+ newlines should collapse to 2');
  assert.ok(res.text.includes('مرحبا، كيف حالك؟'), `Got: ${res.text}`);
  assert.ok(res.text.includes('أولاً؛ ثانياً: هذا (نص مهم)'), `Got: ${res.text}`);
  assert.ok(res.text.includes('«اقتباس»'), `Got: ${res.text}`);
  assert.ok(res.text.includes('للطلاب والباحثين. والكتاب'), `Got: ${res.text}`);
});

runTest('cleanWhitespaceAndArabicPunctuation preserves URLs, decimals, times, non-conjunction و, and English text', () => {
  const safeText =
    'رابط https://example.com/?a=1,2 والسعر 3.14 أو 3,500 الساعة 12:30 و ١٢:٣٠.\n' +
    'هو الكتاب وأبو بكر و 5 طلاب.\n' +
    'Hello, world! How are you? Fine; thanks. Visit https://example.com/?x=1,2&y=3.';
  const res = converter.cleanWhitespaceAndArabicPunctuation(safeText);

  assert.strictEqual(res.text, safeText, `Safe text was altered:\nExpected: ${safeText}\nActual:   ${res.text}`);
  assert.strictEqual(res.changesCount, 0, 'Already-clean text should report 0 changes');
});

runTest('cleanWhitespaceAndArabicPunctuation handles empty input cleanly', () => {
  const res = converter.cleanWhitespaceAndArabicPunctuation('');
  assert.deepStrictEqual(res, { text: '', changesCount: 0 });
});

// ============================================================================
// 2. antigravity-tokens/token-analyzer.js tests
// ============================================================================

runTest('token-analyzer exposes UMD exports on module.exports and globalThis.AntigravityTokenAnalyzer', () => {
  const expectedFns = [
    'analyzeArabicTokenBreakdown',
    'stripForTokenSaving',
    'compareArabicVsEnglish',
    'simulateAntigravityUsage',
  ];
  for (const fnName of expectedFns) {
    assert.strictEqual(typeof tokenAnalyzer[fnName], 'function', `Missing export: ${fnName}`);
    assert.strictEqual(
      typeof globalThis.AntigravityTokenAnalyzer[fnName],
      'function',
      `Missing globalThis.AntigravityTokenAnalyzer.${fnName}`
    );
  }
});

runTest('analyzeArabicTokenBreakdown handles empty input cleanly', () => {
  const empty = tokenAnalyzer.analyzeArabicTokenBreakdown('   ');
  assert.strictEqual(empty.estimatedTokens, 0);
  assert.strictEqual(empty.arabicBaseLetters, 0);
  assert.strictEqual(empty.diacriticsCount, 0);
  assert.strictEqual(empty.tatweelCount, 0);
  assert.strictEqual(empty.diacriticsOverheadPercent, 0);
  assert.strictEqual(empty.categories.length, 5);
  assert.deepStrictEqual(empty.optimizationTips, []);
});

runTest('analyzeArabicTokenBreakdown reports exact counts, diacritics overhead, categories, and tips', () => {
  const sample = 'الْعِـــلْمُ نُورٌ 2026 AI!';
  const breakdown = tokenAnalyzer.analyzeArabicTokenBreakdown(sample);
  const sharedEst = shared.estimateAntigravityTokensLocal(sample);

  assert.strictEqual(breakdown.totalChars, sample.length);
  assert.ok(breakdown.arabicBaseLetters > 0);
  assert.ok(breakdown.diacriticsCount > 0);
  assert.strictEqual(breakdown.tatweelCount, 3);
  assert.strictEqual(breakdown.latinLetters, 2);
  assert.strictEqual(breakdown.digitsCount, 4);
  assert.ok(breakdown.whitespaceCount >= 3);
  assert.strictEqual(breakdown.punctuationCount, 1);

  // Must stay strictly consistent with shared/gemini-client.js
  assert.strictEqual(breakdown.estimatedTokens, sharedEst.estimatedTokens);
  assert.strictEqual(
    breakdown.estimatedTokensWithoutDiacritics,
    sharedEst.estimatedTokensWithoutDiacritics
  );
  assert.strictEqual(breakdown.extraTokensFromDiacritics, sharedEst.extraTokensFromDiacritics);
  assert.ok(breakdown.extraTokensFromDiacritics > 0, 'Diacritics should add extra tokens');
  assert.ok(breakdown.diacriticsOverheadPercent > 0, 'Diacritics overhead percent should be > 0');
  assert.ok(breakdown.tokensPerArabicChar > 0.5);
  assert.ok(breakdown.charsPerToken > 0);

  assert.strictEqual(breakdown.categories.length, 5);
  const totalShare = breakdown.categories.reduce((sum, c) => sum + c.sharePercent, 0);
  assert.ok(totalShare >= 99 && totalShare <= 101, `Category shares should sum to ~100, got ${totalShare}`);

  // Expect actionable tips for tashkeel, tatweel, and Arabic ratio
  assert.ok(breakdown.optimizationTips.length >= 3, 'Expected >= 3 optimization tips');
  assert.ok(breakdown.optimizationTips.some((t) => t.includes('تشكيل')));
  assert.ok(breakdown.optimizationTips.some((t) => t.includes('تطويل') || t.includes('التطويل')));
  assert.ok(breakdown.optimizationTips.some((t) => t.includes('SentencePiece') || t.includes('2x')));
});

runTest('stripForTokenSaving yields positive savedTokens on diacritized and tatweel Arabic text', () => {
  const heavy =
    'مَـــرْحَـــبًا بِكُمْ فِـــي أَدَاةِ حِسَابِ التُّوكِنْ لِلُّغَـــةِ الْعَرَبِيَّـــةِ';
  const result = tokenAnalyzer.stripForTokenSaving(heavy);

  assert.ok(!converter.DIACRITICS_REGEX.test(result.cleanedText), 'Cleaned text must have no diacritics');
  assert.ok(!result.cleanedText.includes('\u0640'), 'Cleaned text must have no tatweel');
  assert.ok(result.originalTokens > result.cleanedTokens, 'Token count should decrease after stripping');
  assert.strictEqual(result.savedTokens, result.originalTokens - result.cleanedTokens);
  assert.ok(result.savedTokens > 0);
  assert.ok(result.savedPercent > 0 && result.savedPercent < 100);

  // Already-clean text should save 0 tokens
  const alreadyClean = tokenAnalyzer.stripForTokenSaving(result.cleanedText);
  assert.strictEqual(alreadyClean.cleanedText, result.cleanedText);
  assert.strictEqual(alreadyClean.savedTokens, 0);
  assert.strictEqual(alreadyClean.savedPercent, 0);
});

runTest('compareArabicVsEnglish shows Arabic > English tokens, multiplier > 1, and accurate model costs', () => {
  const arabic =
    'مرحبا بكم في أداة حساب التوكن للغة العربية داخل بيئة أنتي جرافيتي، تساعدك هذه الأداة على معرفة تكلفة كل حرف عربي مقارنة بالإنجليزية.';
  const english =
    'Welcome to the Arabic token calculator for Antigravity; this tool helps you understand the cost per Arabic character compared to English.';

  const cmp = tokenAnalyzer.compareArabicVsEnglish(arabic, english, shared.ANTIGRAVITY_MODELS);
  assert.strictEqual(cmp.hasEnglishText, true);
  assert.ok(
    cmp.arabic.estimatedTokens > cmp.english.estimatedTokens,
    `Expected Arabic (${cmp.arabic.estimatedTokens}) > English (${cmp.english.estimatedTokens})`
  );
  assert.ok(cmp.tokenMultiplier > 1, `Expected tokenMultiplier > 1, got ${cmp.tokenMultiplier}`);
  assert.ok(cmp.charsPerTokenGap > 0, `Expected English chars/token > Arabic chars/token`);
  assert.strictEqual(cmp.modelComparisons.length, shared.ANTIGRAVITY_MODELS.length);

  const hydrogenCmp = cmp.modelComparisons.find((m) => m.modelId === 'gemini-4-hydrogen');
  assert.ok(hydrogenCmp);
  const expectedArUsd = (cmp.arabic.estimatedTokens / 1_000_000) * 1.5;
  const expectedEnUsd = (cmp.english.estimatedTokens / 1_000_000) * 1.5;
  assert.ok(Math.abs(hydrogenCmp.arabicInputUsd - expectedArUsd) < 1e-12);
  assert.ok(Math.abs(hydrogenCmp.englishInputUsd - expectedEnUsd) < 1e-12);
  assert.ok(hydrogenCmp.extraInputUsd > 0);

  // Also test equivalent-estimate mode when English text is omitted
  const cmpAuto = tokenAnalyzer.compareArabicVsEnglish(arabic, '');
  assert.strictEqual(cmpAuto.hasEnglishText, false);
  assert.strictEqual(cmpAuto.english.isEquivalentEstimate, true);
  assert.ok(cmpAuto.tokenMultiplier > 1);
});

runTest('simulateAntigravityUsage computes exact daily/monthly token totals and USD overage math', () => {
  // Default options: callsPerDay=20, outputRatio=1.5, modelId='gemini-4-hydrogen' ($1.50 in / $7.50 out)
  const simDefault = tokenAnalyzer.simulateAntigravityUsage(1000);
  assert.strictEqual(simDefault.callsPerDay, 20);
  assert.strictEqual(simDefault.outputRatio, 1.5);
  assert.strictEqual(simDefault.dailyInputTokens, 20_000);
  assert.strictEqual(simDefault.dailyOutputTokens, 30_000);
  assert.strictEqual(simDefault.dailyTotalTokens, 50_000);
  assert.strictEqual(simDefault.monthlyTotalTokens, 1_500_000);
  assert.strictEqual(simDefault.model.id, 'gemini-4-hydrogen');

  // Daily USD = (20,000 / 1M * 1.5) + (30,000 / 1M * 7.5) = 0.03 + 0.225 = 0.255
  assert.ok(Math.abs(simDefault.dailyUsdOverage - 0.255) < 1e-12);
  assert.ok(Math.abs(simDefault.monthlyUsdOverage - 0.255 * 30) < 1e-12);

  // Custom options: 100 calls/day, outputRatio=2, gemini-4-neon ($3.00 in / $15.00 out)
  const simNeon = tokenAnalyzer.simulateAntigravityUsage(500, {
    callsPerDay: 100,
    outputRatio: 2,
    modelId: 'gemini-4-neon',
    modelsList: shared.ANTIGRAVITY_MODELS,
  });
  assert.strictEqual(simNeon.dailyInputTokens, 50_000);
  assert.strictEqual(simNeon.dailyOutputTokens, 100_000);
  assert.strictEqual(simNeon.dailyTotalTokens, 150_000);
  assert.strictEqual(simNeon.monthlyTotalTokens, 4_500_000);
  // Daily USD = (50,000 / 1M * 3) + (100,000 / 1M * 15) = 0.15 + 1.5 = 1.65
  assert.ok(Math.abs(simNeon.dailyUsdOverage - 1.65) < 1e-12);
  assert.ok(Math.abs(simNeon.monthlyUsdOverage - 49.5) < 1e-12);

  // Zero, NaN, and Infinity edge cases (regression test)
  const simZero = tokenAnalyzer.simulateAntigravityUsage(0, { callsPerDay: 50 });
  assert.strictEqual(simZero.dailyTotalTokens, 0);
  assert.strictEqual(simZero.monthlyTotalTokens, 0);
  assert.strictEqual(simZero.dailyUsdOverage, 0);
  assert.strictEqual(simZero.monthlyUsdOverage, 0);

  const simInf = tokenAnalyzer.simulateAntigravityUsage(Infinity, { callsPerDay: Infinity, outputRatio: Infinity });
  assert.strictEqual(simInf.dailyTotalTokens, 0);
  assert.strictEqual(simInf.dailyUsdOverage, 0);
  assert.strictEqual(simInf.monthlyUsdOverage, 0);
});

// ============================================================================
// 3. Static HTML / DOM / file:// compatibility & Arabic regex invariants
// ============================================================================

runTest('HTML pages use plain <script> tags (no type="module") and load Day 2 modules before app.js', () => {
  const mainHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  const tokensHtml = fs.readFileSync(path.join(ROOT_DIR, 'antigravity-tokens', 'index.html'), 'utf8');

  assert.ok(!/<script[^>]*type\s*=\s*['"]module['"]/i.test(mainHtml), 'index.html must not use type="module"');
  assert.ok(
    !/<script[^>]*type\s*=\s*['"]module['"]/i.test(tokensHtml),
    'antigravity-tokens/index.html must not use type="module"'
  );

  const convIdx = mainHtml.indexOf('js/converter.js');
  const mainAppIdx = mainHtml.indexOf('js/app.js');
  assert.ok(convIdx !== -1 && mainAppIdx !== -1 && convIdx < mainAppIdx, 'js/converter.js must load before js/app.js');

  const taIdx = tokensHtml.indexOf('token-analyzer.js');
  const tokAppIdx = tokensHtml.indexOf('app.js');
  assert.ok(taIdx !== -1 && tokAppIdx !== -1 && taIdx < tokAppIdx, 'token-analyzer.js must load before app.js');
});

runTest('All DOM IDs referenced by js/app.js and antigravity-tokens/app.js exist in their HTML files', () => {
  function verifyDomIds(htmlRelPath, appRelPath) {
    const html = fs.readFileSync(path.join(ROOT_DIR, htmlRelPath), 'utf8');
    const app = fs.readFileSync(path.join(ROOT_DIR, appRelPath), 'utf8');
    const htmlIds = new Set([...html.matchAll(/\bid\s*=\s*['"]([^'"]+)['"]/g)].map((m) => m[1]));
    const appIds = [...app.matchAll(/getElementById\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
    assert.ok(appIds.length > 0, `Expected getElementById calls in ${appRelPath}`);
    const missing = appIds.filter((id) => !htmlIds.has(id));
    assert.deepStrictEqual(missing, [], `Missing DOM IDs in ${htmlRelPath}: ${missing.join(', ')}`);
  }

  verifyDomIds('index.html', 'js/app.js');
  verifyDomIds(path.join('antigravity-tokens', 'index.html'), path.join('antigravity-tokens', 'app.js'));
});

runTest('No JS module uses \\b word boundary regexes on Arabic text', () => {
  const files = [
    path.join('js', 'converter.js'),
    path.join('js', 'analyzer.js'),
    path.join('js', 'app.js'),
    path.join('antigravity-tokens', 'token-analyzer.js'),
    path.join('antigravity-tokens', 'app.js'),
    path.join('shared', 'gemini-client.js'),
  ];
  for (const rel of files) {
    const src = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
    assert.ok(!/\/[^/\n]*\\b[^/\n]*\//.test(src), `Found forbidden \\b regex in ${rel}`);
  }
});

runTest('All local href/src links in both HTML files resolve to existing files on disk', () => {
  for (const htmlRel of ['index.html', path.join('antigravity-tokens', 'index.html')]) {
    const htmlAbs = path.join(ROOT_DIR, htmlRel);
    const baseDir = path.dirname(htmlAbs);
    const html = fs.readFileSync(htmlAbs, 'utf8');
    const refs = [...html.matchAll(/(?:href|src)=["']([^"']+)["']/g)].map((m) => m[1]);
    for (const ref of refs) {
      if (/^https?:\/\//i.test(ref)) continue;
      const target = path.resolve(baseDir, ref.split('?')[0].split('#')[0]);
      assert.ok(fs.existsSync(target), `Broken local link "${ref}" in ${htmlRel}`);
    }
  }
});

// ============================================================================
// 4. server.js HTTP smoke & regression tests
// ============================================================================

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
          location: res.headers.location || '',
          body,
        });
      });
    });
    req.on('error', reject);
  });
}

(async () => {
  const port = 3199;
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

    const okRoutes = [
      ['/', 'text/html; charset=utf-8'],
      ['/antigravity-tokens/', 'text/html; charset=utf-8'],
      ['/shared/styles.css', 'text/css; charset=utf-8'],
      ['/js/converter.js', 'application/javascript; charset=utf-8'],
      ['/antigravity-tokens/token-analyzer.js', 'application/javascript; charset=utf-8'],
    ];
    for (const [route, expectedType] of okRoutes) {
      const res = await httpGet(port, route);
      assert.strictEqual(res.status, 200, `Expected 200 on ${route}, got ${res.status}`);
      assert.strictEqual(res.contentType, expectedType, `Unexpected Content-Type on ${route}: ${res.contentType}`);
      assert.ok(res.body.length > 0, `Empty body on ${route}`);
    }

    // Regression: directory without trailing slash redirects so relative assets keep working
    const redir = await httpGet(port, '/antigravity-tokens');
    assert.strictEqual(redir.status, 302, `Expected 302 on /antigravity-tokens, got ${redir.status}`);
    assert.strictEqual(redir.location, '/antigravity-tokens/');

    // Regression: path traversal blocked
    const trav = await httpGet(port, '/../package.json');
    assert.strictEqual(trav.status, 404);

    // Regression: malformed percent-encoding returns 400 without crashing server
    const badUri = await httpGet(port, '/%ZZ');
    assert.strictEqual(badUri.status, 400);
    assert.strictEqual(badUri.contentType, 'text/plain; charset=utf-8');

    // Confirm server is still alive and serving after malformed URI
    const afterBad = await httpGet(port, '/');
    assert.strictEqual(afterBad.status, 200);

    passed += 1;
    console.log('PASS: server.js HTTP smoke & regression tests (200 UTF-8, 302 dir redirect, 404 traversal, 400 malformed URI)');
  } finally {
    serverProc.kill();
  }

  console.log(`\nAll ${passed} Day-2 tests passed!`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
