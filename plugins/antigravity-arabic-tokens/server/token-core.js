'use strict';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_API_MODEL_ID = 'gemini-4-hydrogen';

const DIACRITICS_REGEX = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED]/g;
const TATWEEL_REGEX = /\u0640/g;
const ARABIC_LETTER_REGEX = /[\u0621-\u063A\u0641-\u064A]/g;
const LATIN_LETTER_REGEX = /[a-zA-Z]/g;
const DIGIT_REGEX = /[0-9\u0660-\u0669\u06F0-\u06F9]/g;

/**
 * تسعيرة النماذج الموثقة في Google Antigravity و Google AI Studio (لكل 1M توكن بالدولار)
 */
const ANTIGRAVITY_MODELS = [
  {
    id: 'gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen',
    provider: 'Google (Antigravity Free / Pro + AI Studio Free)',
    inputPer1M: 1.5,
    outputPer1M: 7.5,
    cachedInputPer1M: 0.075,
    supportsExactCountTokens: true,
    supportsDiacritizationApi: true,
    freeTierNote: 'مجاني للتجربة عبر Google AI Studio (ضمن حدود الطلبات اليومية)',
  },
  {
    id: 'gemini-3.8-flash',
    name: 'Gemini 3.8 Flash',
    provider: 'Google (AI Studio Free / Business)',
    inputPer1M: 0.75,
    outputPer1M: 3.75,
    cachedInputPer1M: 0.075,
    supportsExactCountTokens: true,
    supportsDiacritizationApi: true,
    freeTierNote: 'سريع واقتصادي ومجاني مبدئياً في Google AI Studio ($0.75 تعريفة تمهيدية)',
  },
  {
    id: 'gemini-4-neon',
    name: 'Gemini 4 Neon',
    provider: 'Google (Antigravity Pro / Ultra)',
    inputPer1M: 3.0,
    outputPer1M: 15.0,
    cachedInputPer1M: 0.15,
    supportsExactCountTokens: true,
    supportsDiacritizationApi: true,
    freeTierNote: 'نموذج الاستدلال المتقدم في خطط Antigravity Pro و Ultra',
  },
  {
    id: 'claude-sonnet-5.5',
    name: 'Claude Sonnet 5.5',
    provider: 'Anthropic (شريك في Antigravity Pro / Ultra)',
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    cachedInputPer1M: null,
    supportsExactCountTokens: false,
    supportsDiacritizationApi: false,
    freeTierNote: 'عدّ التوكن هنا تقديري لأن Claude يستخدم مقطّع توكن مختلف عن Gemini',
  },
  {
    id: 'claude-opus-5.5',
    name: 'Claude Opus 5.5',
    provider: 'Anthropic (شريك في Antigravity Pro / Ultra)',
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    cachedInputPer1M: null,
    supportsExactCountTokens: false,
    supportsDiacritizationApi: false,
    freeTierNote: 'نموذج شريك عالي القدرة؛ عدّ التوكن هنا تقديري',
  },
];

function resolveModelsList(modelsList) {
  return Array.isArray(modelsList) && modelsList.length > 0 ? modelsList : ANTIGRAVITY_MODELS;
}

function getModelById(modelId, modelsList) {
  const models = resolveModelsList(modelsList);
  return models.find((m) => m.id === modelId) || models[0];
}

function analyzeArabicTokenBreakdown(text) {
  const raw = typeof text === 'string' ? text : '';
  const totalChars = raw.length;

  const arabicBaseLetters = (raw.match(ARABIC_LETTER_REGEX) || []).length;
  const diacriticsCount = (raw.match(DIACRITICS_REGEX) || []).length;
  const tatweelCount = (raw.match(TATWEEL_REGEX) || []).length;
  const latinLetters = (raw.match(LATIN_LETTER_REGEX) || []).length;
  const digitsCount = (raw.match(DIGIT_REGEX) || []).length;
  const whitespaceCount = (raw.match(/\s/g) || []).length;
  const punctuationCount = Math.max(
    0,
    totalChars -
      (arabicBaseLetters + diacriticsCount + tatweelCount + latinLetters + digitsCount + whitespaceCount)
  );

  if (raw.trim().length === 0) {
    return {
      totalChars,
      arabicBaseLetters: 0,
      diacriticsCount: 0,
      tatweelCount: 0,
      latinLetters: 0,
      digitsCount: 0,
      whitespaceCount,
      punctuationCount: 0,
      estimatedTokens: 0,
      estimatedTokensWithoutDiacritics: 0,
      extraTokensFromDiacritics: 0,
      diacriticsOverheadPercent: 0,
      tokensPerArabicChar: 0,
      charsPerToken: 0,
      tokensPerChar: 0,
      categories: [
        { id: 'arabic', label: 'الحروف العربية', chars: 0, estimatedTokens: 0, sharePercent: 0 },
        { id: 'diacritics', label: 'التشكيل (الحركات)', chars: 0, estimatedTokens: 0, sharePercent: 0 },
        { id: 'latin', label: 'الحروف الإنجليزية', chars: 0, estimatedTokens: 0, sharePercent: 0 },
        { id: 'digits_punctuation', label: 'الأرقام والترقيم', chars: 0, estimatedTokens: 0, sharePercent: 0 },
        { id: 'whitespace', label: 'المسافات والأسطر', chars: whitespaceCount, estimatedTokens: 0, sharePercent: 0 },
      ],
      optimizationTips: [],
    };
  }

  const arabicBaseTokens = arabicBaseLetters * 0.52;
  const diacriticExtraTokens = diacriticsCount * 0.45;
  const latinTokens = latinLetters * 0.25;
  const digitTokens = digitsCount * 0.45;
  const tatweelTokens = tatweelCount * 0.55;
  const punctuationOnlyTokens = punctuationCount * 0.55;
  const spaceTokens = whitespaceCount * 0.12;
  const digitsPunctTatweelTokens = digitTokens + punctuationOnlyTokens + tatweelTokens;

  const estimatedTokensWithoutDiacritics = Math.max(
    1,
    Math.round(arabicBaseTokens + latinTokens + digitsPunctTatweelTokens + spaceTokens)
  );

  const estimatedTokens = Math.max(
    estimatedTokensWithoutDiacritics,
    Math.round(arabicBaseTokens + diacriticExtraTokens + latinTokens + digitsPunctTatweelTokens + spaceTokens)
  );

  const extraTokensFromDiacritics = Math.max(0, estimatedTokens - estimatedTokensWithoutDiacritics);
  const diacriticsOverheadPercent =
    estimatedTokensWithoutDiacritics > 0
      ? Number(((extraTokensFromDiacritics / estimatedTokensWithoutDiacritics) * 100).toFixed(1))
      : 0;

  const charsPerToken = Number((totalChars / estimatedTokens).toFixed(2));
  const tokensPerChar = Number((estimatedTokens / totalChars).toFixed(3));
  const tokensPerArabicChar =
    arabicBaseLetters > 0
      ? Number(((arabicBaseTokens + diacriticExtraTokens) / arabicBaseLetters).toFixed(2))
      : 0;

  const rawTokenSum =
    arabicBaseTokens + diacriticExtraTokens + latinTokens + digitsPunctTatweelTokens + spaceTokens;

  function buildCategory(id, label, chars, rawTokens) {
    return {
      id,
      label,
      chars,
      estimatedTokens: rawTokenSum > 0 ? Number(rawTokens.toFixed(2)) : 0,
      sharePercent: rawTokenSum > 0 ? Number(((rawTokens / rawTokenSum) * 100).toFixed(1)) : 0,
    };
  }

  const categories = [
    buildCategory('arabic', 'الحروف العربية', arabicBaseLetters, arabicBaseTokens),
    buildCategory('diacritics', 'التشكيل (الحركات)', diacriticsCount, diacriticExtraTokens),
    buildCategory('latin', 'الحروف الإنجليزية', latinLetters, latinTokens),
    buildCategory(
      'digits_punctuation',
      tatweelCount > 0 ? 'الأرقام والترقيم والتطويل' : 'الأرقام والترقيم',
      digitsCount + punctuationCount + tatweelCount,
      digitsPunctTatweelTokens
    ),
    buildCategory('whitespace', 'المسافات والأسطر', whitespaceCount, spaceTokens),
  ];

  const optimizationTips = [];
  if (diacriticsCount > 0) {
    optimizationTips.push(
      `يحتوي النص على ${diacriticsCount} حركة تشكيل تزيد الاستهلاك بمقدار +${extraTokensFromDiacritics} توكن (${diacriticsOverheadPercent}%). أزل التشكيل غير الضروري قبل الإرسال لتوفير التوكن.`
    );
  }
  if (tatweelCount > 0) {
    const wastedTatweelTokens = Math.max(1, Math.round(tatweelTokens));
    optimizationTips.push(
      `التطويل (ـ) تكرر ${tatweelCount} مرة ويهدر نحو ~${wastedTatweelTokens} توكن بلا فائدة دلالية؛ يُنصح بإزالته قبل الإرسال إلى Antigravity.`
    );
  }

  const letterTotal = arabicBaseLetters + latinLetters;
  if (arabicBaseLetters > 0 && letterTotal > 0 && arabicBaseLetters / letterTotal >= 0.5) {
    optimizationTips.push(
      'يغلب على النص الحرف العربي؛ في مقطّع SentencePiece لدى نماذج Gemini يستهلك النص العربي عادةً قرابة ضعف (≈2x) التوكنات مقارنة بالإنجليزية لنفس المعنى، لذا يُفضّل صياغة التعليمات باختصار وتجنّب الحشو.'
    );
  }

  if (totalChars > 20 && whitespaceCount / totalChars >= 0.25) {
    optimizationTips.push(
      `نسبة المسافات والأسطر الفارغة مرتفعة (${whitespaceCount} مسافة)؛ تقليص الفراغات الزائدة يرفع كفاءة النص.`
    );
  }

  if (diacriticsCount === 0 && tatweelCount === 0) {
    optimizationTips.push(
      'النص خالٍ من التشكيل والتطويل، وهو في أفضل حالة توفير ممكنة للغة العربية.'
    );
  }

  return {
    totalChars,
    arabicBaseLetters,
    diacriticsCount,
    tatweelCount,
    latinLetters,
    digitsCount,
    whitespaceCount,
    punctuationCount,
    estimatedTokens,
    estimatedTokensWithoutDiacritics,
    extraTokensFromDiacritics,
    diacriticsOverheadPercent,
    tokensPerArabicChar,
    charsPerToken,
    tokensPerChar,
    categories,
    optimizationTips,
  };
}

function stripForTokenSaving(text) {
  const raw = typeof text === 'string' ? text : '';
  const originalBreakdown = analyzeArabicTokenBreakdown(raw);
  const cleanedText = raw.replace(DIACRITICS_REGEX, '').replace(TATWEEL_REGEX, '');
  const cleanedBreakdown = analyzeArabicTokenBreakdown(cleanedText);

  const originalTokens = originalBreakdown.estimatedTokens;
  const cleanedTokens = cleanedBreakdown.estimatedTokens;
  const savedTokens = Math.max(0, originalTokens - cleanedTokens);
  const savedPercent =
    originalTokens > 0 ? Number(((savedTokens / originalTokens) * 100).toFixed(1)) : 0;

  return {
    cleanedText,
    originalTokens,
    cleanedTokens,
    savedTokens,
    savedPercent,
    removedDiacritics: originalBreakdown.diacriticsCount,
    removedTatweel: originalBreakdown.tatweelCount,
  };
}

function compareArabicVsEnglish(arabicText, englishText, modelsList) {
  const arBreakdown = analyzeArabicTokenBreakdown(arabicText);
  const enRaw = typeof englishText === 'string' ? englishText : '';
  const hasEnglishText = enRaw.trim().length > 0;
  const enBreakdown = hasEnglishText ? analyzeArabicTokenBreakdown(enRaw) : null;

  const arTokens = arBreakdown.estimatedTokens;
  const semanticCharBase =
    arBreakdown.arabicBaseLetters +
    arBreakdown.latinLetters +
    arBreakdown.digitsCount +
    arBreakdown.punctuationCount +
    arBreakdown.tatweelCount;

  const enTokens = hasEnglishText
    ? enBreakdown.estimatedTokens
    : semanticCharBase > 0
      ? Math.max(1, Math.round(semanticCharBase / 4))
      : 0;

  const enChars = hasEnglishText ? enBreakdown.totalChars : 0;
  const enCharsPerToken = hasEnglishText
    ? enBreakdown.charsPerToken
    : enTokens > 0
      ? 4
      : 0;
  const enTokensPerChar = hasEnglishText
    ? enBreakdown.tokensPerChar
    : enTokens > 0
      ? 0.25
      : 0;

  const tokenMultiplier =
    arTokens > 0 && enTokens > 0 ? Number((arTokens / enTokens).toFixed(2)) : 1;
  const charsPerTokenGap = Number((enCharsPerToken - arBreakdown.charsPerToken).toFixed(2));

  const models = resolveModelsList(modelsList);
  const modelComparisons = models.map((model) => {
    const arabicInputUsd = (arTokens / 1_000_000) * model.inputPer1M;
    const englishInputUsd = (enTokens / 1_000_000) * model.inputPer1M;
    const arabicOutputUsd = (arTokens / 1_000_000) * model.outputPer1M;
    const englishOutputUsd = (enTokens / 1_000_000) * model.outputPer1M;
    return {
      modelId: model.id,
      modelName: model.name,
      provider: model.provider,
      inputPer1M: model.inputPer1M,
      outputPer1M: model.outputPer1M,
      arabicInputUsd,
      englishInputUsd,
      extraInputUsd: arabicInputUsd - englishInputUsd,
      arabicOutputUsd,
      englishOutputUsd,
      extraOutputUsd: arabicOutputUsd - englishOutputUsd,
    };
  });

  return {
    hasEnglishText,
    arabic: {
      totalChars: arBreakdown.totalChars,
      estimatedTokens: arTokens,
      charsPerToken: arBreakdown.charsPerToken,
      tokensPerChar: arBreakdown.tokensPerChar,
      tokensPerArabicChar: arBreakdown.tokensPerArabicChar,
      breakdown: arBreakdown,
    },
    english: {
      totalChars: enChars,
      estimatedTokens: enTokens,
      charsPerToken: enCharsPerToken,
      tokensPerChar: enTokensPerChar,
      isEquivalentEstimate: !hasEnglishText,
      breakdown: enBreakdown,
    },
    tokenMultiplier,
    charsPerTokenGap,
    modelComparisons,
  };
}

function simulateAntigravityUsage(tokensPerPrompt, options) {
  const opts = options || {};
  const parsedTokens = Number(tokensPerPrompt);
  const safeTokensPerPrompt = Number.isFinite(parsedTokens) ? Math.max(0, parsedTokens) : 0;

  const parsedCalls = Number(opts.callsPerDay);
  const callsPerDay =
    opts.callsPerDay !== undefined && opts.callsPerDay !== null && opts.callsPerDay !== ''
      ? Number.isFinite(parsedCalls)
        ? Math.max(0, parsedCalls)
        : 0
      : 20;

  const parsedRatio = Number(opts.outputRatio);
  const outputRatio =
    opts.outputRatio !== undefined &&
    opts.outputRatio !== null &&
    opts.outputRatio !== '' &&
    Number.isFinite(parsedRatio)
      ? Math.max(0, parsedRatio)
      : 1.5;

  const models = resolveModelsList(opts.modelsList);
  const targetModelId = opts.modelId || DEFAULT_API_MODEL_ID;
  const model = models.find((m) => m.id === targetModelId) || models[0];
  const daysPerMonth = 30;

  const dailyInputTokens = Math.round(safeTokensPerPrompt * callsPerDay);
  const dailyOutputTokens = Math.round(dailyInputTokens * outputRatio);
  const dailyTotalTokens = dailyInputTokens + dailyOutputTokens;

  const monthlyInputTokens = dailyInputTokens * daysPerMonth;
  const monthlyOutputTokens = dailyOutputTokens * daysPerMonth;
  const monthlyTotalTokens = dailyTotalTokens * daysPerMonth;

  const dailyInputUsd = (dailyInputTokens / 1_000_000) * model.inputPer1M;
  const dailyOutputUsd = (dailyOutputTokens / 1_000_000) * model.outputPer1M;
  const dailyUsdOverage = dailyInputUsd + dailyOutputUsd;

  const monthlyInputUsd = (monthlyInputTokens / 1_000_000) * model.inputPer1M;
  const monthlyOutputUsd = (monthlyOutputTokens / 1_000_000) * model.outputPer1M;
  const monthlyUsdOverage = monthlyInputUsd + monthlyOutputUsd;

  return {
    tokensPerPrompt: safeTokensPerPrompt,
    callsPerDay,
    outputRatio,
    daysPerMonth,
    dailyInputTokens,
    dailyOutputTokens,
    dailyTotalTokens,
    monthlyInputTokens,
    monthlyOutputTokens,
    monthlyTotalTokens,
    dailyInputUsd,
    dailyOutputUsd,
    dailyUsdOverage,
    monthlyInputUsd,
    monthlyOutputUsd,
    monthlyUsdOverage,
    model: {
      id: model.id,
      name: model.name,
      provider: model.provider,
      inputPer1M: model.inputPer1M,
      outputPer1M: model.outputPer1M,
      cachedInputPer1M: model.cachedInputPer1M,
      supportsExactCountTokens: Boolean(model.supportsExactCountTokens),
      freeTierNote: model.freeTierNote || '',
    },
    quotaNote:
      'في Antigravity يُستهلك الاستخدام أولاً من الحصص المتجددة (تجدد أسبوعياً في الخطة المجانية Free، وكل 5 ساعات في Pro و Ultra)؛ وتُحسب مبالغ AI Credits التقديرية فقط عند استنفاد الحصة المتجددة.',
  };
}

function formatUsdReport(amount) {
  const val = Number(amount);
  if (!Number.isFinite(val) || val <= 0) return '$0.000000';
  if (val < 0.0001) return `$${val.toFixed(6)}`;
  if (val < 0.01) return `$${val.toFixed(5)}`;
  if (val < 1) return `$${val.toFixed(4)}`;
  return `$${val.toFixed(2)}`;
}

function buildTokenReportText(reportData) {
  const data = reportData && typeof reportData === 'object' ? reportData : {};
  const models = resolveModelsList(data.modelsList);
  const arabicText = typeof data.arabicText === 'string' ? data.arabicText : '';
  const englishText = typeof data.englishText === 'string' ? data.englishText : '';

  const breakdown = data.breakdown || analyzeArabicTokenBreakdown(arabicText);
  const comparison = data.comparison || compareArabicVsEnglish(arabicText, englishText, models);

  const exact =
    data.exactMeasurement && typeof data.exactMeasurement === 'object' ? data.exactMeasurement : null;
  const isExact = Boolean(exact && Number.isFinite(Number(exact.totalTokens)));

  const totalTokens = isExact
    ? Number(exact.totalTokens)
    : Number(data.totalTokens !== undefined ? data.totalTokens : breakdown.estimatedTokens) || 0;
  const strippedTokens =
    isExact && Number.isFinite(Number(exact.strippedArabicTokens))
      ? Number(exact.strippedArabicTokens)
      : breakdown.estimatedTokensWithoutDiacritics;
  const tashkeelOverhead =
    isExact && Number.isFinite(Number(exact.exactTashkeelOverhead))
      ? Number(exact.exactTashkeelOverhead)
      : breakdown.extraTokensFromDiacritics;

  const hasExactEnglish = Boolean(
    isExact && exact.englishTokens !== null && Number.isFinite(Number(exact.englishTokens))
  );
  const englishTokens = hasExactEnglish
    ? Number(exact.englishTokens)
    : comparison.english.estimatedTokens;
  const multiplier =
    hasExactEnglish && Number.isFinite(Number(exact.exactMultiplier))
      ? Number(exact.exactMultiplier)
      : totalTokens > 0 && englishTokens > 0
        ? Number((totalTokens / englishTokens).toFixed(2))
        : comparison.tokenMultiplier;

  const simulation =
    data.simulation ||
    simulateAntigravityUsage(totalTokens, {
      callsPerDay: data.callsPerDay !== undefined ? data.callsPerDay : 25,
      outputRatio: data.outputRatio !== undefined ? data.outputRatio : 1.5,
      modelId: data.modelId || (exact && exact.modelId) || DEFAULT_API_MODEL_ID,
      modelsList: models,
    });

  const modeLabel = isExact
    ? `قياس فعلي 100% عبر Google AI Studio countTokens (${exact.modelName || exact.modelId || 'Gemini'})`
    : 'تقدير محلي (بدون استدعاء API)';

  const arCharsPerToken =
    totalTokens > 0 && breakdown.totalChars > 0
      ? Number((breakdown.totalChars / totalTokens).toFixed(2))
      : breakdown.charsPerToken;

  const lines = [
    '============================================================',
    'تقرير استهلاك وتكلفة توكن Antigravity للنصوص العربية',
    '============================================================',
    `طريقة القياس: ${modeLabel}`,
    '',
    '1) ملخص التوكنات وتفصيل الأحرف العربية:',
    `- إجمالي التوكنات: ${totalTokens} توكن`,
    `- التوكنات بدون تشكيل: ${strippedTokens} توكن`,
    `- أثر التشكيل الإضافي: +${tashkeelOverhead} توكن (${breakdown.diacriticsCount} حركة تشكيل)`,
    `- إجمالي الأحرف: ${breakdown.totalChars} حرف (عربية: ${breakdown.arabicBaseLetters} | إنجليزية: ${breakdown.latinLetters} | أرقام: ${breakdown.digitsCount} | تطويل: ${breakdown.tatweelCount} | مسافات: ${breakdown.whitespaceCount})`,
    `- كفاءة الحرف العربي: ${arCharsPerToken} حرف/توكن (${breakdown.tokensPerArabicChar} توكن/حرف عربي)`,
    '',
    '2) مقارنة العربية مقابل الإنجليزية:',
    `- توكن النص العربي: ${totalTokens} توكن`,
    `- توكن النص الإنجليزي (${comparison.hasEnglishText || hasExactEnglish ? 'نص مقارن' : 'مكافئ تقديري'}): ${englishTokens} توكن`,
    `- مضاعف استهلاك العربية: ${multiplier}x`,
    `- كفاءة الإنجليزية: ${comparison.english.charsPerToken} حرف/توكن (${comparison.english.tokensPerChar} توكن/حرف)`,
    '',
    '3) محاكاة استهلاك Antigravity اليومي والشهري (30 يوماً):',
    `- النموذج المختار: ${simulation.model.name} ($${simulation.model.inputPer1M.toFixed(2)} إدخال / $${simulation.model.outputPer1M.toFixed(2)} إخراج لكل 1M توكن)`,
    `- معدل الاستخدام: ${simulation.callsPerDay} طلب/يوم • نسبة الإخراج: ${simulation.outputRatio}x`,
    `- الاستهلاك اليومي: ${simulation.dailyTotalTokens} توكن (إدخال: ${simulation.dailyInputTokens} • إخراج: ${simulation.dailyOutputTokens})`,
    `- الاستهلاك الشهري: ${simulation.monthlyTotalTokens} توكن (إدخال: ${simulation.monthlyInputTokens} • إخراج: ${simulation.monthlyOutputTokens})`,
    `- تقدير تجاوز AI Credits يومياً: ${formatUsdReport(simulation.dailyUsdOverage)}`,
    `- تقدير تجاوز AI Credits شهرياً: ${formatUsdReport(simulation.monthlyUsdOverage)}`,
    `- ملاحظة الحصص: ${simulation.quotaNote}`,
    '',
    '4) ملخص تكلفة نماذج Antigravity لهذا النص:',
  ];

  models.forEach((model) => {
    const inUsd = (totalTokens / 1_000_000) * model.inputPer1M;
    const outUsd = (totalTokens / 1_000_000) * model.outputPer1M;
    lines.push(
      `- ${model.name}: إدخال ${formatUsdReport(inUsd)} (لـ 1,000 طلب: ${formatUsdReport(inUsd * 1000)}) | إخراج ${formatUsdReport(outUsd)}`
    );
  });

  if (breakdown.optimizationTips && breakdown.optimizationTips.length > 0) {
    lines.push('', '5) نصائح تقليل استهلاك التوكن:');
    breakdown.optimizationTips.forEach((tip) => {
      lines.push(`- ${tip}`);
    });
  }

  lines.push('============================================================');
  return lines.join('\n');
}

async function countTokensWithGoogleAI(text, options) {
  const opts = options || {};
  const apiKey = String(opts.apiKey || process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error(
      'مفتاح Google AI Studio غير متوفر. مرّر apiKey أو اضبط متغير البيئة GEMINI_API_KEY للحصول على قياس countTokens الفعلي المجاني.'
    );
  }

  const model = getModelById(opts.modelId || DEFAULT_API_MODEL_ID);
  if (!model.supportsExactCountTokens) {
    throw new Error(
      `النموذج ${model.name} لا يدعم واجهة countTokens من Google AI Studio؛ اختر أحد نماذج Gemini (${ANTIGRAVITY_MODELS.filter((m) => m.supportsExactCountTokens).map((m) => m.id).join(', ')}).`
    );
  }

  const fetchImpl = typeof opts.fetch === 'function' ? opts.fetch : globalThis.fetch;
  if (typeof fetchImpl !== 'function') {
    throw new Error('بيئة Node.js الحالية لا تدعم fetch (يلزم Node 18+).');
  }

  const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model.id)}:countTokens?key=${encodeURIComponent(apiKey)}`;
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: String(text || '') }] }],
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const msg = (data && data.error && data.error.message) || `فشل الاتصال (HTTP ${response.status})`;
    throw new Error(`تعذر قياس التوكن من Google AI Studio: ${msg}`);
  }

  return {
    totalTokens: Number(data.totalTokens || 0),
    modelId: model.id,
    modelName: model.name,
  };
}

async function countTokensComparisonWithGoogleAI(input, options) {
  const payload = input || {};
  const opts = options || {};
  const arabicText = String(payload.arabicText || '');
  const strippedArabicText =
    payload.strippedArabicText !== undefined
      ? String(payload.strippedArabicText)
      : arabicText.replace(DIACRITICS_REGEX, '').replace(TATWEEL_REGEX, '');
  const englishText = String(payload.englishText || '');

  if (!arabicText.trim() && !englishText.trim()) {
    throw new Error('أدخل نصاً عربياً أو إنجليزياً لقياس التوكن الفعلي.');
  }

  const needArabic = Boolean(arabicText.trim());
  const needStripped = Boolean(strippedArabicText.trim()) && strippedArabicText !== arabicText;
  const needEnglish = Boolean(englishText.trim());

  const [arabicRes, strippedRes, englishRes] = await Promise.all([
    needArabic ? countTokensWithGoogleAI(arabicText, opts) : Promise.resolve(null),
    needStripped ? countTokensWithGoogleAI(strippedArabicText, opts) : Promise.resolve(null),
    needEnglish ? countTokensWithGoogleAI(englishText, opts) : Promise.resolve(null),
  ]);

  const modelMeta = arabicRes || englishRes || strippedRes;
  const arabicTokens = arabicRes ? arabicRes.totalTokens : 0;
  const strippedArabicTokens =
    strippedArabicText === arabicText
      ? arabicTokens
      : strippedRes
        ? strippedRes.totalTokens
        : 0;
  const exactTashkeelOverhead = Math.max(0, arabicTokens - strippedArabicTokens);
  const englishTokens = englishRes ? englishRes.totalTokens : null;
  const exactMultiplier =
    arabicTokens > 0 && englishTokens && englishTokens > 0
      ? Number((arabicTokens / englishTokens).toFixed(2))
      : null;

  return {
    arabicTokens,
    strippedArabicTokens,
    exactTashkeelOverhead,
    englishTokens,
    exactMultiplier,
    modelId: modelMeta.modelId,
    modelName: modelMeta.modelName,
  };
}

module.exports = {
  DIACRITICS_REGEX,
  TATWEEL_REGEX,
  DEFAULT_API_MODEL_ID,
  ANTIGRAVITY_MODELS,
  getModelById,
  analyzeArabicTokenBreakdown,
  stripForTokenSaving,
  compareArabicVsEnglish,
  simulateAntigravityUsage,
  buildTokenReportText,
  countTokensWithGoogleAI,
  countTokensComparisonWithGoogleAI,
};
