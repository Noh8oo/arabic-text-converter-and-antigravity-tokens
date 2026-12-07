'use strict';

const readline = require('readline');
const core = require('./token-core.js');

const SERVER_INFO = {
  name: 'antigravity-arabic-tokens',
  version: '1.0.0',
};

const DEFAULT_PROTOCOL_VERSION = '2025-03-26';

const TOOLS = [
  {
    name: 'analyze_arabic_tokens',
    description:
      'Estimate Antigravity token count for Arabic text with full breakdown of Arabic letters, tashkeel (diacritics) overhead, tatweel waste, English letters, digits, whitespace, chars/token efficiency, and actionable optimization tips.',
    inputSchema: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description: 'Arabic (or mixed) text to analyze for token consumption.',
        },
      },
      required: ['text'],
      additionalProperties: false,
    },
  },
  {
    name: 'compare_arabic_vs_english',
    description:
      'Compare Arabic text token consumption side-by-side against an optional English equivalent (or automatic English baseline), reporting token multiplier, chars/token gap, and per-model Antigravity input/output USD costs.',
    inputSchema: {
      type: 'object',
      properties: {
        arabicText: {
          type: 'string',
          description: 'The Arabic text to evaluate.',
        },
        englishText: {
          type: 'string',
          description: 'Optional English translation/equivalent to compare directly.',
        },
      },
      required: ['arabicText'],
      additionalProperties: false,
    },
  },
  {
    name: 'strip_for_token_saving',
    description:
      'Remove Arabic diacritics (tashkeel) and tatweel (ـ) from text to save Antigravity tokens, returning the cleaned text along with exact token savings and percentage reduced.',
    inputSchema: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description: 'Arabic text containing optional diacritics and/or tatweel to strip.',
        },
      },
      required: ['text'],
      additionalProperties: false,
    },
  },
  {
    name: 'simulate_antigravity_usage',
    description:
      'Simulate daily and 30-day monthly Antigravity token usage and AI Credits overage USD cost for a given prompt token size, daily call volume, output ratio, and Antigravity model.',
    inputSchema: {
      type: 'object',
      properties: {
        tokensPerPrompt: {
          type: 'number',
          minimum: 0,
          description: 'Estimated or exact input tokens per prompt.',
        },
        callsPerDay: {
          type: 'number',
          minimum: 0,
          description: 'Number of prompts sent per day (default: 20).',
        },
        outputRatio: {
          type: 'number',
          minimum: 0,
          description: 'Expected output-to-input token ratio (default: 1.5).',
        },
        modelId: {
          type: 'string',
          enum: core.ANTIGRAVITY_MODELS.map((m) => m.id),
          description: 'Target Antigravity model ID (default: gemini-4-hydrogen).',
        },
      },
      required: ['tokensPerPrompt'],
      additionalProperties: false,
    },
  },
  {
    name: 'count_tokens_exact',
    description:
      'Measure 100% exact token counts via Google AI Studio free countTokens API for 3 cases: original Arabic, stripped Arabic without tashkeel/tatweel (skipping redundant calls if unchanged), and optional English text. Uses apiKey argument or GEMINI_API_KEY env var.',
    inputSchema: {
      type: 'object',
      properties: {
        arabicText: {
          type: 'string',
          description: 'Arabic text to measure with Google AI Studio countTokens.',
        },
        englishText: {
          type: 'string',
          description: 'Optional English comparison text to measure alongside Arabic.',
        },
        modelId: {
          type: 'string',
          enum: core.ANTIGRAVITY_MODELS.filter((m) => m.supportsExactCountTokens).map((m) => m.id),
          description: 'Gemini model ID supporting countTokens (default: gemini-4-hydrogen).',
        },
        apiKey: {
          type: 'string',
          description: 'Optional Google AI Studio API key (falls back to process.env.GEMINI_API_KEY).',
        },
      },
      required: ['arabicText'],
      additionalProperties: false,
    },
  },
];

function formatUsd(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return '$0.000000';
  if (num < 0.0001) return `$${num.toFixed(6)}`;
  if (num < 0.01) return `$${num.toFixed(5)}`;
  if (num < 1) return `$${num.toFixed(4)}`;
  return `$${num.toFixed(2)}`;
}

function makeToolError(message) {
  return {
    isError: true,
    content: [{ type: 'text', text: String(message) }],
  };
}

function makeToolSuccess(summaryText, structuredContent) {
  return {
    content: [{ type: 'text', text: summaryText }],
    structuredContent,
  };
}

async function executeToolCall(name, args) {
  const safeArgs = args && typeof args === 'object' ? args : {};

  if (name === 'analyze_arabic_tokens') {
    if (typeof safeArgs.text !== 'string') {
      return makeToolError('الحقل المطلوب "text" يجب أن يكون نصاً (string).');
    }
    const res = core.analyzeArabicTokenBreakdown(safeArgs.text);
    const lines = [
      `تحليل توكن Antigravity للنص العربي (تقدير محلي):`,
      `- إجمالي التوكنات المقدّرة: ${res.estimatedTokens} توكن (بدون تشكيل: ${res.estimatedTokensWithoutDiacritics} توكن)`,
      `- أثر التشكيل: +${res.extraTokensFromDiacritics} توكن (+${res.diacriticsOverheadPercent}% من ${res.diacriticsCount} حركة)`,
      `- التطويل (ـ): ${res.tatweelCount} • الحروف العربية: ${res.arabicBaseLetters} • الإنجليزية: ${res.latinLetters} • الإجمالي: ${res.totalChars} حرف`,
      `- الكفاءة: ${res.charsPerToken} حرف/توكن (${res.tokensPerArabicChar} توكن لكل حرف عربي)`,
    ];
    if (res.optimizationTips.length > 0) {
      lines.push('نصائح التوفير:', ...res.optimizationTips.map((t) => `- ${t}`));
    }
    return makeToolSuccess(lines.join('\n'), res);
  }

  if (name === 'compare_arabic_vs_english') {
    if (typeof safeArgs.arabicText !== 'string') {
      return makeToolError('الحقل المطلوب "arabicText" يجب أن يكون نصاً (string).');
    }
    const enText = typeof safeArgs.englishText === 'string' ? safeArgs.englishText : '';
    const res = core.compareArabicVsEnglish(safeArgs.arabicText, enText);
    const topModel = res.modelComparisons[0];
    const lines = [
      `مقارنة استهلاك التوكن في Antigravity (العربية مقابل الإنجليزية):`,
      `- العربي: ${res.arabic.estimatedTokens} توكن (${res.arabic.totalChars} حرف • ${res.arabic.charsPerToken} حرف/توكن • ${res.arabic.tokensPerChar} توكن/حرف)`,
      `- الإنجليزي (${res.hasEnglishText ? 'نص مقارن' : 'مكافئ تقديري'}): ${res.english.estimatedTokens} توكن (${res.english.charsPerToken} حرف/توكن • ${res.english.tokensPerChar} توكن/حرف)`,
      `- مضاعف العربية مقابل الإنجليزية: ${res.tokenMultiplier}x (فارق الكفاءة: ${res.charsPerTokenGap} حرف/توكن)`,
      topModel
        ? `- تكلفة الإدخال على ${topModel.modelName}: العربي ${formatUsd(topModel.arabicInputUsd)} مقابل الإنجليزي ${formatUsd(topModel.englishInputUsd)}`
        : '',
    ].filter(Boolean);
    return makeToolSuccess(lines.join('\n'), res);
  }

  if (name === 'strip_for_token_saving') {
    if (typeof safeArgs.text !== 'string') {
      return makeToolError('الحقل المطلوب "text" يجب أن يكون نصاً (string).');
    }
    const res = core.stripForTokenSaving(safeArgs.text);
    const lines = [
      `نتيجة تخفيف النص لتوفير توكن Antigravity:`,
      `- قبل التنظيف: ${res.originalTokens} توكن ← بعد التنظيف: ${res.cleanedTokens} توكن`,
      `- التوفير: ${res.savedTokens} توكن (${res.savedPercent}%)`,
      `- المحذوف: ${res.removedDiacritics} حركة تشكيل و ${res.removedTatweel} حرف تطويل (ـ)`,
      `النص النظيف:\n${res.cleanedText}`,
    ];
    return makeToolSuccess(lines.join('\n'), res);
  }

  if (name === 'simulate_antigravity_usage') {
    if (typeof safeArgs.tokensPerPrompt !== 'number' || !Number.isFinite(safeArgs.tokensPerPrompt) || safeArgs.tokensPerPrompt < 0) {
      return makeToolError('الحقل المطلوب "tokensPerPrompt" يجب أن يكون رقماً غير سالب.');
    }
    const res = core.simulateAntigravityUsage(safeArgs.tokensPerPrompt, {
      callsPerDay: safeArgs.callsPerDay,
      outputRatio: safeArgs.outputRatio,
      modelId: safeArgs.modelId,
    });
    const lines = [
      `محاكاة استهلاك Antigravity (${res.model.name}):`,
      `- الإعدادات: ${res.tokensPerPrompt} توكن/طلب × ${res.callsPerDay} طلب/يوم • نسبة الإخراج ${res.outputRatio}x`,
      `- اليومي: ${res.dailyTotalTokens.toLocaleString('en-US')} توكن (إدخال ${res.dailyInputTokens.toLocaleString('en-US')} + إخراج ${res.dailyOutputTokens.toLocaleString('en-US')})`,
      `- الشهري (30 يوماً): ${res.monthlyTotalTokens.toLocaleString('en-US')} توكن`,
      `- تقدير AI Credits عند تجاوز الحصة المتجددة: يومياً ${formatUsd(res.dailyUsdOverage)} • شهرياً ${formatUsd(res.monthlyUsdOverage)}`,
      `- ${res.quotaNote}`,
    ];
    return makeToolSuccess(lines.join('\n'), res);
  }

  if (name === 'count_tokens_exact') {
    if (typeof safeArgs.arabicText !== 'string' || !safeArgs.arabicText.trim()) {
      return makeToolError('الحقل المطلوب "arabicText" يجب أن يكون نصاً غير فارغ.');
    }
    const stripped = core.stripForTokenSaving(safeArgs.arabicText).cleanedText;
    try {
      const res = await core.countTokensComparisonWithGoogleAI(
        {
          arabicText: safeArgs.arabicText,
          strippedArabicText: stripped,
          englishText: typeof safeArgs.englishText === 'string' ? safeArgs.englishText : '',
        },
        {
          modelId: safeArgs.modelId,
          apiKey: safeArgs.apiKey,
        }
      );
      const lines = [
        `القياس الفعلي 100% عبر Google AI Studio countTokens (${res.modelName}):`,
        `- العربي الأصلي: ${res.arabicTokens} توكن`,
        `- العربي بدون تشكيل وتطويل: ${res.strippedArabicTokens} توكن (أثر التشكيل الفعلي: +${res.exactTashkeelOverhead} توكن)`,
        res.englishTokens !== null
          ? `- الإنجليزي المقارن: ${res.englishTokens} توكن (المضاعف الفعلي: ${res.exactMultiplier}x)`
          : '- الإنجليزي المقارن: غير مُدخل',
      ];
      return makeToolSuccess(lines.join('\n'), res);
    } catch (err) {
      return makeToolError(err && err.message ? err.message : 'تعذر القياس الفعلي عبر Google AI Studio.');
    }
  }

  return makeToolError(`أداة غير معروفة: ${name}`);
}

async function handleJsonRpcMessage(msg) {
  if (!msg || typeof msg !== 'object') {
    return {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32600, message: 'Invalid Request' },
    };
  }

  const hasId = Object.prototype.hasOwnProperty.call(msg, 'id') && msg.id !== undefined;
  const id = msg.id;
  const method = msg.method;
  const params = msg.params || {};

  // JSON-RPC notifications (no id) must not receive a response.
  if (!hasId) {
    return null;
  }

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion:
          typeof params.protocolVersion === 'string' && params.protocolVersion
            ? params.protocolVersion
            : DEFAULT_PROTOCOL_VERSION,
        capabilities: {
          tools: {},
        },
        serverInfo: SERVER_INFO,
      },
    };
  }

  if (method === 'ping') {
    return {
      jsonrpc: '2.0',
      id,
      result: {},
    };
  }

  if (method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        tools: TOOLS,
      },
    };
  }

  if (method === 'tools/call') {
    const toolName = params && typeof params.name === 'string' ? params.name : '';
    const toolArgs = params && params.arguments ? params.arguments : {};
    if (!toolName) {
      return {
        jsonrpc: '2.0',
        id,
        result: makeToolError('Missing tool name in tools/call request.'),
      };
    }
    const callResult = await executeToolCall(toolName, toolArgs);
    return {
      jsonrpc: '2.0',
      id,
      result: callResult,
    };
  }

  return {
    jsonrpc: '2.0',
    id,
    error: {
      code: -32601,
      message: `Method not found: ${String(method)}`,
    },
  };
}

function startStdioServer() {
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });

  let inFlight = 0;
  let stdinClosed = false;

  function maybeExit() {
    if (stdinClosed && inFlight === 0) {
      process.exit(0);
    }
  }

  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;

    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch (_err) {
      process.stdout.write(
        JSON.stringify({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: 'Parse error' },
        }) + '\n'
      );
      return;
    }

    inFlight += 1;
    handleJsonRpcMessage(parsed)
      .then((response) => {
        if (response !== null) {
          process.stdout.write(JSON.stringify(response) + '\n');
        }
      })
      .catch((err) => {
        process.stderr.write(`[antigravity-arabic-tokens] Internal error: ${err && err.stack ? err.stack : err}\n`);
        if (parsed && Object.prototype.hasOwnProperty.call(parsed, 'id') && parsed.id !== undefined) {
          process.stdout.write(
            JSON.stringify({
              jsonrpc: '2.0',
              id: parsed.id,
              error: { code: -32603, message: 'Internal error' },
            }) + '\n'
          );
        }
      })
      .finally(() => {
        inFlight -= 1;
        maybeExit();
      });
  });

  rl.on('close', () => {
    stdinClosed = true;
    maybeExit();
  });
}

if (require.main === module) {
  startStdioServer();
}

module.exports = {
  SERVER_INFO,
  TOOLS,
  executeToolCall,
  handleJsonRpcMessage,
};
