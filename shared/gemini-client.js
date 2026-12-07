(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.ArabicToolShared = root.ArabicToolShared || {};
  Object.assign(root.ArabicToolShared, api);
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

  const STORAGE_KEYS = {
    apiKey: 'arabic_tool_google_ai_studio_key',
    modelId: 'arabic_tool_selected_model',
    theme: 'arabic_tool_theme',
    sharedDraft: 'arabic_tool_shared_draft_text',
  };

  /**
   * النماذج المتاحة في Google Antigravity و Google AI Studio
   * الأسعار لكل مليون توكن بالدولار الأمريكي وفق البيانات الموثقة.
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

  const DEFAULT_API_MODEL_ID = 'gemini-4-hydrogen';

  const DIACRITICS_REGEX = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED]/g;
  const ARABIC_LETTER_REGEX = /[\u0621-\u063A\u0641-\u064A]/g;
  const LATIN_LETTER_REGEX = /[a-zA-Z]/g;
  const DIGIT_REGEX = /[0-9\u0660-\u0669\u06F0-\u06F9]/g;

  function safeStorageGet(key, fallback) {
    try {
      if (typeof localStorage === 'undefined') return fallback;
      const value = localStorage.getItem(key);
      return value !== null ? value : fallback;
    } catch (_err) {
      return fallback;
    }
  }

  function safeStorageSet(key, value) {
    try {
      if (typeof localStorage === 'undefined') return;
      if (value === null || value === undefined || value === '') {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, String(value));
      }
    } catch (_err) {
      // Ignore storage access errors in restricted contexts
    }
  }

  function getSavedApiKey() {
    return safeStorageGet(STORAGE_KEYS.apiKey, '').trim();
  }

  function saveApiKey(key) {
    safeStorageSet(STORAGE_KEYS.apiKey, (key || '').trim());
  }

  function getSavedModelId() {
    const saved = safeStorageGet(STORAGE_KEYS.modelId, DEFAULT_API_MODEL_ID);
    return ANTIGRAVITY_MODELS.some((m) => m.id === saved) ? saved : DEFAULT_API_MODEL_ID;
  }

  function saveModelId(modelId) {
    safeStorageSet(STORAGE_KEYS.modelId, modelId);
  }

  function getModelById(modelId) {
    return ANTIGRAVITY_MODELS.find((m) => m.id === modelId) || ANTIGRAVITY_MODELS[0];
  }

  function getSharedDraft() {
    return safeStorageGet(STORAGE_KEYS.sharedDraft, '');
  }

  function saveSharedDraft(text) {
    safeStorageSet(STORAGE_KEYS.sharedDraft, text || '');
  }

  /**
   * تحليل محلي تقديري لعدد التوكنات واستهلاك الحروف العربية مقابل الإنجليزية
   * يوضح سبب ارتفاع استهلاك التوكن في العربية والتشكيل مقارنة بالإنجليزية.
   */
  function estimateAntigravityTokensLocal(text) {
    const raw = typeof text === 'string' ? text : '';
    const withoutDiacritics = raw.replace(DIACRITICS_REGEX, '');

    const arabicLetters = (raw.match(ARABIC_LETTER_REGEX) || []).length;
    const diacriticsCount = (raw.match(DIACRITICS_REGEX) || []).length;
    const latinLetters = (raw.match(LATIN_LETTER_REGEX) || []).length;
    const digitsCount = (raw.match(DIGIT_REGEX) || []).length;
    const whitespaceCount = (raw.match(/\s/g) || []).length;
    const otherChars = Math.max(
      0,
      raw.length - (arabicLetters + diacriticsCount + latinLetters + digitsCount + whitespaceCount)
    );

    if (raw.trim().length === 0) {
      return {
        mode: 'estimated',
        totalChars: raw.length,
        charsWithoutDiacritics: withoutDiacritics.length,
        arabicLetters: 0,
        diacriticsCount: 0,
        latinLetters: 0,
        digitsCount: 0,
        otherChars: 0,
        estimatedTokens: 0,
        estimatedTokensWithoutDiacritics: 0,
        extraTokensFromDiacritics: 0,
        charsPerToken: 0,
        tokensPerArabicChar: 0,
        englishEquivalentTokens: 0,
        arabicVsEnglishMultiplier: 1,
      };
    }

    // تقدير معتمد على خصائص SentencePiece للغات السامية مقابل اللاتينية:
    // الإنجليزية: ~4 أحرف لكل توكن (0.25 توكن/حرف)
    // العربية بدون تشكيل: ~1.9 حرف/توكن (~0.52 توكن/حرف أساسي مع المسافات)
    // التشكيل: يزيد التجزئة الفرعية بنحو ~0.45 توكن لكل حركة تشكيل
    const arabicBaseTokens = arabicLetters * 0.52;
    const diacriticExtraTokens = diacriticsCount * 0.45;
    const latinTokens = latinLetters * 0.25;
    const digitTokens = digitsCount * 0.45;
    const punctuationTokens = otherChars * 0.55;
    const spaceTokens = whitespaceCount * 0.12;

    const estimatedTokensWithoutDiacritics = Math.max(
      1,
      Math.round(arabicBaseTokens + latinTokens + digitTokens + punctuationTokens + spaceTokens)
    );

    const estimatedTokens = Math.max(
      estimatedTokensWithoutDiacritics,
      Math.round(
        arabicBaseTokens + diacriticExtraTokens + latinTokens + digitTokens + punctuationTokens + spaceTokens
      )
    );

    const extraTokensFromDiacritics = Math.max(0, estimatedTokens - estimatedTokensWithoutDiacritics);
    const charsPerToken = Number((raw.length / estimatedTokens).toFixed(2));
    const tokensPerArabicChar =
      arabicLetters > 0
        ? Number(((arabicBaseTokens + diacriticExtraTokens) / arabicLetters).toFixed(2))
        : 0;

    // كم يستهلك نفس عدد الحروف الأساسية لو كانت إنجليزية صافية (~4 أحرف/توكن)
    const semanticCharBase = arabicLetters + latinLetters + digitsCount + otherChars;
    const englishEquivalentTokens = Math.max(1, Math.round(semanticCharBase / 4));
    const arabicVsEnglishMultiplier = Number((estimatedTokens / englishEquivalentTokens).toFixed(2));

    return {
      mode: 'estimated',
      totalChars: raw.length,
      charsWithoutDiacritics: withoutDiacritics.length,
      arabicLetters,
      diacriticsCount,
      latinLetters,
      digitsCount,
      otherChars,
      estimatedTokens,
      estimatedTokensWithoutDiacritics,
      extraTokensFromDiacritics,
      charsPerToken,
      tokensPerArabicChar,
      englishEquivalentTokens,
      arabicVsEnglishMultiplier,
    };
  }

  function calculateModelCost(tokens, modelId, direction) {
    const model = getModelById(modelId);
    const rate = direction === 'output' ? model.outputPer1M : model.inputPer1M;
    const usd = (tokens / 1_000_000) * rate;
    return {
      modelId: model.id,
      modelName: model.name,
      ratePer1M: rate,
      usd,
      usdFor1000Calls: usd * 1000,
    };
  }

  /**
   * استدعاء مجاني من Google AI Studio لحساب العدد الفعلي الدقيق للتوكنات
   * POST /v1beta/models/{model}:countTokens
   */
  async function countTokensWithGoogleAI(text, options) {
    const opts = options || {};
    const apiKey = (opts.apiKey || getSavedApiKey() || '').trim();
    if (!apiKey) {
      throw new Error('يرجى إدخال مفتاح Google AI Studio أولاً للحصول على قياس التوكن الفعلي.');
    }

    const model = getModelById(opts.modelId || getSavedModelId());
    if (!model.supportsExactCountTokens) {
      throw new Error(`النموذج ${model.name} لا يدعم واجهة countTokens من Google AI Studio؛ اختر أحد نماذج Gemini.`);
    }

    const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model.id)}:countTokens?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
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

  /**
   * قياس فعلي ثلاثي مجاني عبر countTokens:
   * النص العربي الأصلي + العربي بعد إزالة التشكيل والتطويل (دون تكرار الطلب إن لم يتغير) + النص الإنجليزي
   */
  async function countTokensComparisonWithGoogleAI(input, options) {
    const payload = input || {};
    const opts = options || {};
    const arabicText = String(payload.arabicText || '');
    const strippedArabicText =
      payload.strippedArabicText !== undefined
        ? String(payload.strippedArabicText)
        : arabicText.replace(DIACRITICS_REGEX, '').replace(/\u0640/g, '');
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

  /**
   * تشكيل النص العربي نحوياً عبر Google AI Studio (نموذج Gemini مجاني)
   * POST /v1beta/models/{model}:generateContent
   */
  async function diacritizeWithGoogleAI(text, options) {
    const opts = options || {};
    const apiKey = (opts.apiKey || getSavedApiKey() || '').trim();
    if (!apiKey) {
      throw new Error('يرجى إضافة مفتاح Google AI Studio المجاني من إعدادات API أولاً.');
    }

    const inputText = String(text || '').trim();
    if (!inputText) {
      throw new Error('لا يوجد نص لتشكيله.');
    }

    let model = getModelById(opts.modelId || getSavedModelId());
    if (!model.supportsDiacritizationApi) {
      model = getModelById(DEFAULT_API_MODEL_ID);
    }

    const mode = opts.mode === 'light' ? 'light' : 'full';
    const instruction =
      mode === 'light'
        ? 'أضف تشكيلاً عربياً خفيفاً وواضحاً (الشدة والتنوين وحركات أواخر الكلمات الضرورية لمنع اللبس فقط) على النص التالي. أرجع النص المشكّل فقط دون أي مقدمات أو شروحات أو علامات اقتباس إضافية.'
        : 'شكّل النص العربي التالي تشكيلاً كاملاً ودقيقاً وفق قواعد النحو والصرف العربية، مع الحفاظ على الكلمات والأرقام وعلامات الترقيم والفقرات كما هي. أرجع النص المشكّل فقط دون أي مقدمات أو شروحات.';

    const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model.id)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: `${instruction}\n\nالنص:\n${text}` }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
        },
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const msg = (data && data.error && data.error.message) || `خطأ HTTP ${response.status}`;
      throw new Error(`فشل التشكيل عبر Google AI Studio: ${msg}`);
    }

    const parts =
      data &&
      data.candidates &&
      data.candidates[0] &&
      data.candidates[0].content &&
      data.candidates[0].content.parts;
    const outputText = Array.isArray(parts) ? parts.map((p) => p.text || '').join('').trim() : '';

    if (!outputText) {
      throw new Error('لم يُرجع النموذج نصاً مشكّلاً. حاول مرة أخرى.');
    }

    return {
      text: outputText,
      modelId: model.id,
      modelName: model.name,
      usageMetadata: data.usageMetadata || null,
    };
  }

  return {
    STORAGE_KEYS,
    ANTIGRAVITY_MODELS,
    DEFAULT_API_MODEL_ID,
    DIACRITICS_REGEX,
    getSavedApiKey,
    saveApiKey,
    getSavedModelId,
    saveModelId,
    getModelById,
    getSharedDraft,
    saveSharedDraft,
    estimateAntigravityTokensLocal,
    calculateModelCost,
    countTokensWithGoogleAI,
    countTokensComparisonWithGoogleAI,
    diacritizeWithGoogleAI,
  };
});
