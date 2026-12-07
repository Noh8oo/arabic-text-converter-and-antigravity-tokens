const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT_DIR = path.join(__dirname, '..');
const PLUGIN_DIR = path.join(ROOT_DIR, 'plugins', 'antigravity-arabic-tokens');
const tokenCore = require(path.join(PLUGIN_DIR, 'server', 'token-core.js'));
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

function runMcpSession(linesToSend, envOverrides) {
  return new Promise((resolve, reject) => {
    const serverPath = path.join(PLUGIN_DIR, 'server', 'mcp-server.js');
    const env = Object.assign({}, process.env, envOverrides || {});
    const proc = spawn(process.execPath, [serverPath], {
      env,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });

    const timer = setTimeout(() => {
      proc.kill();
      reject(new Error('MCP stdio server timed out'));
    }, 6000);

    proc.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });

    proc.on('close', (code) => {
      clearTimeout(timer);
      const rawLines = stdout
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      let messages;
      try {
        messages = rawLines.map((l) => JSON.parse(l));
      } catch (err) {
        reject(new Error(`Non-JSON line written to stdout: ${stdout}\n${err.message}`));
        return;
      }
      resolve({ code, messages, stderr });
    });

    for (const line of linesToSend) {
      proc.stdin.write((typeof line === 'string' ? line : JSON.stringify(line)) + '\n');
    }
    proc.stdin.end();
  });
}

(async () => {
  // ============================================================================
  // 1. Plugin manifests, skill frontmatter, and self-contained isolation
  // ============================================================================

  runTest('plugin.json, mcp_config.json, and SKILL.md are valid and complete', () => {
    const pluginJson = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'plugin.json'), 'utf8'));
    assert.strictEqual(pluginJson.name, 'antigravity-arabic-tokens');
    assert.ok(pluginJson.description && pluginJson.description.length > 20);
    assert.strictEqual(pluginJson.author && pluginJson.author.name, 'Noh8oo');
    assert.ok(pluginJson.homepage && pluginJson.homepage.includes('arabic-text-converter-and-antigravity-tokens'));

    const mcpConfig = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'mcp_config.json'), 'utf8'));
    assert.ok(mcpConfig.mcpServers && mcpConfig.mcpServers['arabic-tokens']);
    const srvCfg = mcpConfig.mcpServers['arabic-tokens'];
    assert.strictEqual(srvCfg.command, 'node');
    assert.deepStrictEqual(srvCfg.args, ['${PLUGIN_ROOT}/server/mcp-server.js']);
    const resolvedEntry = path.join(PLUGIN_DIR, srvCfg.args[0].replace('${PLUGIN_ROOT}/', ''));
    assert.ok(fs.existsSync(resolvedEntry), `Resolved MCP server entry does not exist: ${resolvedEntry}`);

    const skillMd = fs.readFileSync(
      path.join(PLUGIN_DIR, 'skills', 'arabic-token-counter', 'SKILL.md'),
      'utf8'
    );
    assert.ok(/^---\r?\n[\s\S]*?name:\s*arabic-token-counter\r?\n[\s\S]*?description:\s*.+\r?\n---/.test(skillMd));
    for (const toolName of [
      'analyze_arabic_tokens',
      'compare_arabic_vs_english',
      'strip_for_token_saving',
      'simulate_antigravity_usage',
      'count_tokens_exact',
    ]) {
      assert.ok(skillMd.includes(toolName), `SKILL.md should document tool: ${toolName}`);
    }
  });

  runTest('plugin server files are 100% self-contained (zero npm dependencies, zero ../ requires)', () => {
    const allowedBuiltins = new Set(['readline', 'path', 'fs', 'url', 'util']);
    for (const rel of [path.join('server', 'token-core.js'), path.join('server', 'mcp-server.js')]) {
      const src = fs.readFileSync(path.join(PLUGIN_DIR, rel), 'utf8');
      const reqs = [...src.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
      for (const reqTarget of reqs) {
        const isLocalSibling = reqTarget.startsWith('./');
        const isBuiltin = allowedBuiltins.has(reqTarget);
        assert.ok(
          isLocalSibling || isBuiltin,
          `Forbidden external or parent require("${reqTarget}") in ${rel}`
        );
      }
      assert.ok(!/\/[^/\n]*\\b[^/\n]*\//.test(src), `Found forbidden \\b regex in ${rel}`);
    }

    // Pricing in token-core.js must strictly match shared/gemini-client.js
    assert.strictEqual(tokenCore.ANTIGRAVITY_MODELS.length, shared.ANTIGRAVITY_MODELS.length);
    for (let i = 0; i < shared.ANTIGRAVITY_MODELS.length; i += 1) {
      assert.strictEqual(tokenCore.ANTIGRAVITY_MODELS[i].id, shared.ANTIGRAVITY_MODELS[i].id);
      assert.strictEqual(tokenCore.ANTIGRAVITY_MODELS[i].inputPer1M, shared.ANTIGRAVITY_MODELS[i].inputPer1M);
      assert.strictEqual(tokenCore.ANTIGRAVITY_MODELS[i].outputPer1M, shared.ANTIGRAVITY_MODELS[i].outputPer1M);
    }
  });

  await runAsyncTest('token-core countTokensComparisonWithGoogleAI supports GEMINI_API_KEY env and skips redundant calls', async () => {
    const calls = [];
    const mockFetch = async (url, init) => {
      const text = JSON.parse(init.body).contents[0].parts[0].text;
      calls.push({ url, text });
      const totalTokens = /[\u064B-\u065F]/.test(text) ? 36 : /[\u0621-\u064A]/.test(text) ? 20 : 10;
      return {
        ok: true,
        status: 200,
        async json() {
          return { totalTokens };
        },
      };
    };

    const prevKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'env-test-key';
    try {
      const res = await tokenCore.countTokensComparisonWithGoogleAI(
        { arabicText: 'الْعِلْمُ نُورٌ', englishText: 'Knowledge is light' },
        { fetch: mockFetch }
      );
      assert.strictEqual(calls.length, 3);
      assert.ok(calls[0].url.includes('key=env-test-key'));
      assert.strictEqual(res.arabicTokens, 36);
      assert.strictEqual(res.strippedArabicTokens, 20);
      assert.strictEqual(res.exactTashkeelOverhead, 16);
      assert.strictEqual(res.englishTokens, 10);
      assert.strictEqual(res.exactMultiplier, 3.6);

      calls.length = 0;
      const plainRes = await tokenCore.countTokensComparisonWithGoogleAI(
        { arabicText: 'العلم نور', englishText: '' },
        { fetch: mockFetch }
      );
      assert.strictEqual(calls.length, 1, 'Plain Arabic with no English should only make 1 API call');
      assert.strictEqual(plainRes.strippedArabicTokens, 20);
      assert.strictEqual(plainRes.exactTashkeelOverhead, 0);
      assert.strictEqual(plainRes.englishTokens, null);
    } finally {
      if (prevKey === undefined) {
        delete process.env.GEMINI_API_KEY;
      } else {
        process.env.GEMINI_API_KEY = prevKey;
      }
    }
  });

  // ============================================================================
  // 2. Live stdio JSON-RPC 2.0 MCP server tests
  // ============================================================================

  await runAsyncTest('mcp-server handles initialize, notification, ping, tools/list, all 5 tools, and JSON-RPC errors over stdio', async () => {
    const requests = [
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } },
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      { jsonrpc: '2.0', id: 2, method: 'ping' },
      { jsonrpc: '2.0', id: 3, method: 'tools/list' },
      {
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: {
          name: 'analyze_arabic_tokens',
          arguments: { text: 'الْعِـــلْمُ نُورٌ يُضِيءُ الطَّرِيقَ' },
        },
      },
      {
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: {
          name: 'compare_arabic_vs_english',
          arguments: {
            arabicText: 'مرحبا بكم في أداة حساب توكن اللغة العربية داخل أنتي جرافيتي',
            englishText: 'Welcome to the Arabic token calculator inside Antigravity',
          },
        },
      },
      {
        jsonrpc: '2.0',
        id: 6,
        method: 'tools/call',
        params: {
          name: 'strip_for_token_saving',
          arguments: { text: 'مَـــرْحَـــبًا بِكُمْ فِـــي أَدَاةِ التُّوكِنْ' },
        },
      },
      {
        jsonrpc: '2.0',
        id: 7,
        method: 'tools/call',
        params: {
          name: 'simulate_antigravity_usage',
          arguments: { tokensPerPrompt: 1000, callsPerDay: 20, outputRatio: 1.5, modelId: 'gemini-4-hydrogen' },
        },
      },
      {
        jsonrpc: '2.0',
        id: 8,
        method: 'tools/call',
        params: {
          name: 'count_tokens_exact',
          arguments: { arabicText: 'مرحبا بالعالم' },
        },
      },
      {
        jsonrpc: '2.0',
        id: 9,
        method: 'tools/call',
        params: { name: 'unknown_tool', arguments: {} },
      },
      {
        jsonrpc: '2.0',
        id: 10,
        method: 'tools/call',
        params: { name: 'analyze_arabic_tokens', arguments: {} },
      },
      { jsonrpc: '2.0', id: 11, method: 'nonexistent/method' },
      '{malformed json',
      { jsonrpc: '2.0', id: 12, method: 'ping' },
    ];

    const { code, messages, stderr } = await runMcpSession(requests, { GEMINI_API_KEY: '' });
    assert.strictEqual(code, 0, `Expected clean exit 0, got ${code}. stderr: ${stderr}`);
    assert.strictEqual(stderr, '', `Expected clean stderr, got: ${stderr}`);

    // 14 input lines minus 1 notification = 13 responses
    assert.strictEqual(messages.length, 13, `Expected 13 responses, got ${messages.length}`);

    const byId = new Map();
    let parseErrorMsg = null;
    for (const m of messages) {
      if (m.id === null && m.error && m.error.code === -32700) {
        parseErrorMsg = m;
      } else {
        byId.set(m.id, m);
      }
    }

    // id 1: initialize
    const initRes = byId.get(1);
    assert.strictEqual(initRes.result.protocolVersion, '2025-03-26');
    assert.strictEqual(initRes.result.serverInfo.name, 'antigravity-arabic-tokens');
    assert.ok(initRes.result.capabilities && initRes.result.capabilities.tools);

    // id 2 & 12: ping (verifying server survived malformed JSON too)
    assert.deepStrictEqual(byId.get(2).result, {});
    assert.deepStrictEqual(byId.get(12).result, {});

    // id 3: tools/list
    const listedTools = byId.get(3).result.tools;
    assert.strictEqual(listedTools.length, 5);
    assert.deepStrictEqual(
      listedTools.map((t) => t.name),
      [
        'analyze_arabic_tokens',
        'compare_arabic_vs_english',
        'strip_for_token_saving',
        'simulate_antigravity_usage',
        'count_tokens_exact',
      ]
    );

    // id 4: analyze_arabic_tokens
    const analyzeRes = byId.get(4).result;
    assert.ok(!analyzeRes.isError);
    assert.ok(analyzeRes.content[0].text.includes('تحليل توكن'));
    assert.ok(analyzeRes.structuredContent.estimatedTokens > 0);
    assert.ok(analyzeRes.structuredContent.extraTokensFromDiacritics > 0);
    assert.strictEqual(analyzeRes.structuredContent.tatweelCount, 3);

    // id 5: compare_arabic_vs_english
    const cmpRes = byId.get(5).result;
    assert.ok(!cmpRes.isError);
    assert.ok(cmpRes.structuredContent.tokenMultiplier > 1);
    assert.ok(cmpRes.structuredContent.arabic.estimatedTokens > cmpRes.structuredContent.english.estimatedTokens);
    assert.strictEqual(cmpRes.structuredContent.modelComparisons.length, 5);

    // id 6: strip_for_token_saving
    const stripRes = byId.get(6).result;
    assert.ok(!stripRes.isError);
    assert.ok(stripRes.structuredContent.savedTokens > 0);
    assert.ok(!stripRes.structuredContent.cleanedText.includes('\u0640'));

    // id 7: simulate_antigravity_usage
    const simRes = byId.get(7).result;
    assert.ok(!simRes.isError);
    assert.strictEqual(simRes.structuredContent.dailyTotalTokens, 50_000);
    assert.strictEqual(simRes.structuredContent.monthlyTotalTokens, 1_500_000);
    assert.ok(Math.abs(simRes.structuredContent.dailyUsdOverage - 0.255) < 1e-12);

    // id 8: count_tokens_exact without key -> graceful tool error
    const exactErr = byId.get(8).result;
    assert.strictEqual(exactErr.isError, true);
    assert.ok(exactErr.content[0].text.includes('GEMINI_API_KEY'));

    // id 9 & 10: unknown tool & missing required arg -> graceful tool error
    assert.strictEqual(byId.get(9).result.isError, true);
    assert.strictEqual(byId.get(10).result.isError, true);

    // id 11: unknown JSON-RPC method -> -32601
    assert.strictEqual(byId.get(11).error.code, -32601);

    // Malformed JSON -> -32700
    assert.ok(parseErrorMsg && parseErrorMsg.error.code === -32700);
  });

  // ============================================================================
  // 3. README.md quick-install & broken-link invariants
  // ============================================================================

  runTest('README.md has copy-paste Antigravity install prompts and zero broken local or unenabled Pages links', () => {
    const readme = fs.readFileSync(path.join(ROOT_DIR, 'README.md'), 'utf8');

    assert.ok(readme.includes('التثبيت السريع لإضافة Antigravity'));
    assert.ok(readme.includes('plugins/antigravity-arabic-tokens'));
    assert.ok(readme.includes('~/.gemini/config/plugins/antigravity-arabic-tokens/'));
    assert.ok(readme.includes('GEMINI_API_KEY'));

    // Must not render unenabled github.io Pages URLs as clickable markdown links
    assert.ok(
      !/\]\(https?:\/\/noh8oo\.github\.io\//i.test(readme),
      'README.md must not contain clickable unenabled github.io links'
    );

    // Every relative markdown link [label](./path) must exist on disk
    const relLinks = [...readme.matchAll(/\]\((\.\/[^)#?\s]+)\)/g)].map((m) => m[1]);
    assert.ok(relLinks.length >= 4, 'Expected relative repo file links in README.md');
    for (const rel of relLinks) {
      const target = path.resolve(ROOT_DIR, rel);
      assert.ok(fs.existsSync(target), `Broken relative link in README.md: ${rel}`);
    }
  });

  console.log(`\nAll ${passed} plugin tests passed!`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
