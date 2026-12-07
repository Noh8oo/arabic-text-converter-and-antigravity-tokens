const assert = require('assert');
const path = require('path');

const analyzer = require(path.join(__dirname, '..', 'js', 'analyzer.js'));
const shared = require(path.join(__dirname, '..', 'shared', 'gemini-client.js'));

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

(async () => {
  runTest('analyzeText handles empty input cleanly', () => {
    const res = analyzer.analyzeText('');
    assert.strictEqual(res.words, 0);
    assert.strictEqual(res.charsWithSpaces, 0);
    assert.strictEqual(res.charsWithoutSpaces, 0);
    assert.strictEqual(res.diacritizationPercent, 0);
    assert.strictEqual(res.readingTimeFormatted, '0 ثانية');
    assert.strictEqual(res.speakingTimeFormatted, '0 ثانية');
  });

  runTest('analyzeText counts words, sentences, paragraphs, and diacritization percentage', () => {
    const sample = 'الْعِلْمُ نُورٌ.\nالْعَمَلُ عِبَادَةٌ!';
    const res = analyzer.analyzeText(sample, { readingWpm: 180, speakingWpm: 130 });
    assert.strictEqual(res.words, 4);
    assert.strictEqual(res.sentences, 2);
    assert.strictEqual(res.paragraphs, 2);
    assert.ok(res.diacritizationPercent > 50, 'Expected >50% diacritization');
    assert.ok(res.charsWithoutSpaces > res.charsWithoutDiacritics);
  });

  runTest('formatArabicDuration formats singular, dual, and minutes properly', () => {
    assert.strictEqual(analyzer.formatArabicDuration(0), '0 ثانية');
    assert.strictEqual(analyzer.formatArabicDuration(1), 'ثانية واحدة');
    assert.strictEqual(analyzer.formatArabicDuration(2), 'ثانيتان');
    assert.strictEqual(analyzer.formatArabicDuration(5), '5 ثوانٍ');
    assert.strictEqual(analyzer.formatArabicDuration(60), 'دقيقة واحدة');
    assert.strictEqual(analyzer.formatArabicDuration(122), 'دقيقتان وثانيتان');
  });

  runTest('estimateAntigravityTokensLocal reflects higher token rate for Arabic and tashkeel', () => {
    const plain = 'مرحبا بكم في أداة حساب التوكن للغة العربية';
    const diacritized = 'مَرْحَبًا بِكُمْ فِي أَدَاةِ حِسَابِ التُّوكِنْ لِلُّغَةِ الْعَرَبِيَّةِ';
    const english = 'Welcome to the Arabic token calculator tool';

    const estPlain = shared.estimateAntigravityTokensLocal(plain);
    const estDiacritized = shared.estimateAntigravityTokensLocal(diacritized);
    const estEnglish = shared.estimateAntigravityTokensLocal(english);

    assert.ok(estPlain.estimatedTokens > estEnglish.estimatedTokens, 'Arabic should take more tokens than equivalent English');
    assert.ok(estDiacritized.estimatedTokens > estPlain.estimatedTokens, 'Diacritized Arabic should take more tokens than plain Arabic');
    assert.ok(estDiacritized.extraTokensFromDiacritics > 0);
    assert.ok(estPlain.tokensPerArabicChar > 0.25, 'Arabic token per char should exceed English ~0.25');
  });

  runTest('calculateModelCost computes USD cost for Antigravity models', () => {
    const cost = shared.calculateModelCost(1_000_000, 'gemini-4-hydrogen', 'input');
    assert.strictEqual(cost.usd, 1.5);
    const neonOut = shared.calculateModelCost(1_000_000, 'gemini-4-neon', 'output');
    assert.strictEqual(neonOut.usd, 15.0);
  });

  await runAsyncTest('API helpers fail gracefully with clear Arabic message when API key is missing', async () => {
    await assert.rejects(
      () => shared.countTokensWithGoogleAI('مرحبا', { apiKey: '' }),
      /مفتاح Google AI Studio/
    );
    await assert.rejects(
      () => shared.diacritizeWithGoogleAI('مرحبا', { apiKey: '' }),
      /مفتاح Google AI Studio/
    );
  });

  console.log(`\nAll ${passed} Day-1 tests passed!`);
})();
