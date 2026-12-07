const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');

const ROOT_DIR = path.join(__dirname, '..');
const diffTool = require(path.join(ROOT_DIR, 'js', 'diff.js'));
const shared = require(path.join(ROOT_DIR, 'shared', 'gemini-client.js'));
const tokenAnalyzer = require(path.join(ROOT_DIR, 'antigravity-tokens', 'token-analyzer.js'));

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

function reconstructBefore(parts) {
  return parts
    .filter((p) => p.type !== 'added')
    .map((p) => p.value)
    .join('');
}

function reconstructAfter(parts) {
  return parts
    .filter((p) => p.type !== 'removed')
    .map((p) => p.value)
    .join('');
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
  // 1. js/diff.js tests
  // ============================================================================

  runTest('diff exposes UMD exports on module.exports and globalThis.ArabicTextTool', () => {
    for (const fnName of ['escapeHtml', 'computeWordDiff', 'summarizeDiff', 'renderDiffHtml']) {
      assert.strictEqual(typeof diffTool[fnName], 'function', `Missing module export: ${fnName}`);
      assert.strictEqual(
        typeof globalThis.ArabicTextTool[fnName],
        'function',
        `Missing globalThis.ArabicTextTool.${fnName}`
      );
    }
  });

  runTest('escapeHtml escapes all 5 HTML metacharacters and handles null/undefined', () => {
    assert.strictEqual(
      diffTool.escapeHtml('<script>alert("xss" & \'test\')</script>'),
      '&lt;script&gt;alert(&quot;xss&quot; &amp; &#39;test&#39;)&lt;/script&gt;'
    );
    assert.strictEqual(diffTool.escapeHtml(''), '');
    assert.strictEqual(diffTool.escapeHtml(null), '');
    assert.strictEqual(diffTool.escapeHtml(undefined), '');
  });

  runTest('computeWordDiff handles Arabic edits, identical text, empty inputs, and round-trip invariants', () => {
    const before = 'إستخدام هاذه الاداه مفيد جدا للطلاب.';
    const after = 'استخدام هذه الأداة مفيد جدًا للطلاب والباحثين.';
    const parts = diffTool.computeWordDiff(before, after);

    assert.strictEqual(reconstructBefore(parts), before, 'Before reconstruction failed');
    assert.strictEqual(reconstructAfter(parts), after, 'After reconstruction failed');
    assert.ok(parts.some((p) => p.type === 'same' && p.value.includes('مفيد')));
    assert.ok(parts.some((p) => p.type === 'removed' && p.value.includes('إستخدام')));
    assert.ok(parts.some((p) => p.type === 'added' && p.value.includes('استخدام')));

    // Edge cases
    assert.deepStrictEqual(diffTool.computeWordDiff('', ''), []);
    assert.deepStrictEqual(diffTool.computeWordDiff('مرحبا', 'مرحبا'), [{ type: 'same', value: 'مرحبا' }]);
    assert.deepStrictEqual(diffTool.computeWordDiff('', 'جديد'), [{ type: 'added', value: 'جديد' }]);
    assert.deepStrictEqual(diffTool.computeWordDiff('قديم', ''), [{ type: 'removed', value: 'قديم' }]);
  });

  runTest('computeWordDiff uses fast linear fallback above 250k LCS cells while preserving round-trip exactness', () => {
    // 320 words * 2 (with spaces) = ~640 tokens per side -> 640 * 640 = 409,600 > 250,000
    const prefix = 'كلمة '.repeat(160);
    const suffix = 'نهاية '.repeat(160);
    const bigBefore = `${prefix}قديمة واحد اثنان ${suffix}`;
    const bigAfter = `${prefix}جديدة ثلاثة ${suffix}`;

    const t0 = Date.now();
    const parts = diffTool.computeWordDiff(bigBefore, bigAfter);
    const elapsedMs = Date.now() - t0;

    assert.ok(elapsedMs < 500, `Large diff fallback took too long: ${elapsedMs}ms`);
    assert.strictEqual(reconstructBefore(parts), bigBefore);
    assert.strictEqual(reconstructAfter(parts), bigAfter);
    assert.ok(parts.some((p) => p.type === 'removed' && p.value.includes('قديمة')));
    assert.ok(parts.some((p) => p.type === 'added' && p.value.includes('جديدة')));
  });

  runTest('summarizeDiff counts addedWords, removedWords, and detects changes accurately', () => {
    const unchanged = diffTool.summarizeDiff(diffTool.computeWordDiff('العلم نور', 'العلم نور'));
    assert.deepStrictEqual(unchanged, { addedWords: 0, removedWords: 0, hasChanges: false });

    const edited = diffTool.summarizeDiff(
      diffTool.computeWordDiff('هذا نص قديم جدا', 'هذا نص حديث ومفيد جدًا')
    );
    assert.strictEqual(edited.hasChanges, true);
    assert.strictEqual(edited.removedWords, 2);
    assert.strictEqual(edited.addedWords, 3);

    const wsOnly = diffTool.summarizeDiff(diffTool.computeWordDiff('كلمة  أخرى', 'كلمة أخرى'));
    assert.strictEqual(wsOnly.hasChanges, true);
    assert.strictEqual(wsOnly.addedWords, 0);
    assert.strictEqual(wsOnly.removedWords, 0);
  });

  runTest('renderDiffHtml wraps added/removed parts and strictly escapes XSS payloads', () => {
    const before = 'نص <script>alert(1)</script> قديم';
    const after = 'نص <img src=x onerror="alert(2)"> جديد & آمن';
    const parts = diffTool.computeWordDiff(before, after);
    const html = diffTool.renderDiffHtml(parts);

    assert.ok(html.includes('<del class="diff-removed">'), 'Expected <del class="diff-removed">');
    assert.ok(html.includes('<ins class="diff-added">'), 'Expected <ins class="diff-added">');
    assert.ok(!html.includes('<script>'), 'Raw <script> tag must be escaped');
    assert.ok(!html.includes('<img '), 'Raw <img> tag must be escaped');
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.ok(html.includes('&lt;img'));
    assert.ok(html.includes('&amp;'));
  });

  // ============================================================================
  // 2. antigravity-tokens/token-analyzer.js buildTokenReportText tests
  // ============================================================================

  runTest('buildTokenReportText generates complete Arabic report for estimated and exact modes', () => {
    assert.strictEqual(typeof tokenAnalyzer.buildTokenReportText, 'function');
    assert.strictEqual(typeof globalThis.AntigravityTokenAnalyzer.buildTokenReportText, 'function');

    const arabicText = 'الْعِـــلْمُ نُورٌ يُضِيءُ طَرِيقَ الْإِنْسَانِ.';
    const englishText = 'Knowledge is a light that illuminates the human path.';

    const estReport = tokenAnalyzer.buildTokenReportText({
      arabicText,
      englishText,
      callsPerDay: 50,
      outputRatio: 2,
      modelId: 'gemini-4-neon',
      modelsList: shared.ANTIGRAVITY_MODELS,
    });

    assert.ok(estReport.includes('تقرير استهلاك وتكلفة توكن Antigravity'));
    assert.ok(estReport.includes('تقدير محلي'));
    assert.ok(estReport.includes('Gemini 4 Neon'));
    assert.ok(estReport.includes('Gemini 4 Hydrogen'));
    assert.ok(estReport.includes('Claude Opus 5.5'));
    assert.ok(estReport.includes('50 طلب/يوم'));
    assert.ok(estReport.includes('2x'));
    assert.ok(estReport.includes('نصائح تقليل استهلاك التوكن'));

    // Exact API measurement mode
    const exactReport = tokenAnalyzer.buildTokenReportText({
      arabicText,
      englishText,
      exactMeasurement: {
        totalTokens: 40,
        strippedArabicTokens: 22,
        exactTashkeelOverhead: 18,
        englishTokens: 12,
        exactMultiplier: 3.33,
        modelId: 'gemini-4-hydrogen',
        modelName: 'Gemini 4 Hydrogen',
      },
      modelsList: shared.ANTIGRAVITY_MODELS,
    });

    assert.ok(exactReport.includes('قياس فعلي 100%'));
    assert.ok(exactReport.includes('40 توكن'));
    assert.ok(exactReport.includes('22 توكن'));
    assert.ok(exactReport.includes('+18 توكن'));
    assert.ok(exactReport.includes('3.33x'));

    // Empty/minimal fallback should never throw
    const emptyReport = tokenAnalyzer.buildTokenReportText({});
    assert.strictEqual(typeof emptyReport, 'string');
    assert.ok(emptyReport.includes('0 توكن'));
  });

  // ============================================================================
  // 3. Final Day 4 static HTML / DOM / docs / HTTP checks
  // ============================================================================

  runTest('Final Day 4 HTML badges, scripts, DOM IDs, zero type="module", and updated docs', () => {
    const mainHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    const tokensHtml = fs.readFileSync(path.join(ROOT_DIR, 'antigravity-tokens', 'index.html'), 'utf8');
    const planMd = fs.readFileSync(path.join(ROOT_DIR, 'PLAN.md'), 'utf8');
    const readmeMd = fs.readFileSync(path.join(ROOT_DIR, 'README.md'), 'utf8');

    assert.ok(mainHtml.includes('مكتمل — 4 أيام'), 'index.html should show final completion badge');
    assert.ok(
      tokensHtml.includes('مكتمل — مشروع منفصل'),
      'antigravity-tokens/index.html should show final completion badge'
    );

    assert.ok(!/<script[^>]*type\s*=\s*['"]module['"]/i.test(mainHtml));
    assert.ok(!/<script[^>]*type\s*=\s*['"]module['"]/i.test(tokensHtml));

    const diffIdx = mainHtml.indexOf('js/diff.js');
    const appIdx = mainHtml.indexOf('js/app.js');
    assert.ok(diffIdx !== -1 && appIdx !== -1 && diffIdx < appIdx, 'js/diff.js must load before js/app.js');

    // Verify all DOM IDs in both apps exist in HTML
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

    // Verify zero \b regexes in js/diff.js
    const diffSrc = fs.readFileSync(path.join(ROOT_DIR, 'js', 'diff.js'), 'utf8');
    assert.ok(!/\/[^/\n]*\\b[^/\n]*\//.test(diffSrc));

    // Verify PLAN.md marks all 4 days complete and README.md references run-all-tests.js
    assert.ok((planMd.match(/✅/g) || []).length >= 4, 'PLAN.md should mark all 4 days complete');
    assert.ok(readmeMd.includes('run-all-tests.js'), 'README.md should document run-all-tests.js');
    assert.ok(readmeMd.includes('diff.js'), 'README.md should list js/diff.js in project tree');
  });

  await runAsyncTest('server.js serves js/diff.js and both final apps with HTTP 200 UTF-8', async () => {
    const port = 3196;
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

      const routes = [
        ['/', 'text/html; charset=utf-8'],
        ['/antigravity-tokens/', 'text/html; charset=utf-8'],
        ['/js/diff.js', 'application/javascript; charset=utf-8'],
        ['/shared/styles.css', 'text/css; charset=utf-8'],
      ];
      for (const [route, expectedType] of routes) {
        const res = await httpGet(port, route);
        assert.strictEqual(res.status, 200, `Expected 200 on ${route}`);
        assert.strictEqual(res.contentType, expectedType, `Unexpected Content-Type on ${route}`);
        assert.ok(res.body.length > 0);
      }
    } finally {
      serverProc.kill();
    }
  });

  console.log(`\nAll ${passed} Day-4 tests passed!`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
