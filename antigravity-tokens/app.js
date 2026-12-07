(function () {
  const shared = window.ArabicToolShared;
  const analyzer = window.AntigravityTokenAnalyzer;

  const COMPARISON_SAMPLE = {
    arabicPlain:
      'مرحبا بكم في أداة حساب التوكن للغة العربية داخل بيئة أنتي جرافيتي، تساعدك هذه الأداة على معرفة تكلفة كل حرف عربي مقارنة بالإنجليزية.',
    arabicDiacritized:
      'مَرْحَبًا بِكُمْ فِي أَدَاةِ حِسَابِ التُّوكِنْ لِلُّغَةِ الْعَرَبِيَّةِ دَاخِلَ بِئَةِ أَنْتِي جْرَافِيتِي، تُسَاعِدُكَ هَذِهِ الْأَدَاةُ عَلَى مَعْرِفَةِ تَكْلِفَةِ كُلِّ حَرْفٍ عَرَبِيٍّ مُقَارَنَةً بِالْإِنْجِلِيزِيَّةِ.',
    arabicTatweel:
      'مَـــرْحَـــبًا بِكُمْ فِـــي أَدَاةِ حِسَابِ التُّوكِنْ لِلُّغَـــةِ الْعَرَبِيَّـــةِ دَاخِلَ بِئَةِ أَنْتِي جْرَافِيتِي؛ تَخْفِيفُ التَّشْكِيلِ وَالتَّطْوِيلِ يُوَفِّرُ التُّوكِنَاتِ.',
    english:
      'Welcome to the Arabic token calculator for Antigravity; this tool helps you understand the cost per Arabic character compared to English.',
  };

  const els = {
    tokenInput: document.getElementById('tokenInput'),
    englishCompareInput: document.getElementById('englishCompareInput'),
    statTotalTokens: document.getElementById('statTotalTokens'),
    statTokensModeBadge: document.getElementById('statTokensModeBadge'),
    statArabicPerChar: document.getElementById('statArabicPerChar'),
    statArabicCharsSub: document.getElementById('statArabicCharsSub'),
    statTashkeelTax: document.getElementById('statTashkeelTax'),
    statTashkeelSub: document.getElementById('statTashkeelSub'),
    statMultiplier: document.getElementById('statMultiplier'),
    statMultiplierSub: document.getElementById('statMultiplierSub'),
    arCompareBar: document.getElementById('arCompareBar'),
    enCompareBar: document.getElementById('enCompareBar'),
    arCompareLabel: document.getElementById('arCompareLabel'),
    enCompareLabel: document.getElementById('enCompareLabel'),
    arCharsPerTokenVal: document.getElementById('arCharsPerTokenVal'),
    arTokensPerCharVal: document.getElementById('arTokensPerCharVal'),
    enCharsPerTokenVal: document.getElementById('enCharsPerTokenVal'),
    enTokensPerCharVal: document.getElementById('enTokensPerCharVal'),
    compareGapNote: document.getElementById('compareGapNote'),
    stripTokenSavingBtn: document.getElementById('stripTokenSavingBtn'),
    stripSavingsHint: document.getElementById('stripSavingsHint'),
    breakdownSummaryPills: document.getElementById('breakdownSummaryPills'),
    breakdownCategoriesList: document.getElementById('breakdownCategoriesList'),
    optimizationTipsList: document.getElementById('optimizationTipsList'),
    simCallsPerDayInput: document.getElementById('simCallsPerDayInput'),
    simModelSelect: document.getElementById('simModelSelect'),
    simOutputRatioSelect: document.getElementById('simOutputRatioSelect'),
    simDailyTokens: document.getElementById('simDailyTokens'),
    simDailyBreakdown: document.getElementById('simDailyBreakdown'),
    simMonthlyTokens: document.getElementById('simMonthlyTokens'),
    simMonthlyBreakdown: document.getElementById('simMonthlyBreakdown'),
    simDailyUsd: document.getElementById('simDailyUsd'),
    simMonthlyUsd: document.getElementById('simMonthlyUsd'),
    simModelRateNote: document.getElementById('simModelRateNote'),
    simQuotaExplanation: document.getElementById('simQuotaExplanation'),
    modelsTableBody: document.getElementById('modelsTableBody'),
    exactComparisonBanner: document.getElementById('exactComparisonBanner'),
    exactComparisonMeta: document.getElementById('exactComparisonMeta'),
    exactArabicVal: document.getElementById('exactArabicVal'),
    exactStrippedVal: document.getElementById('exactStrippedVal'),
    exactEnglishVal: document.getElementById('exactEnglishVal'),
    exactCountBtn: document.getElementById('exactCountBtn'),
    importTokenFileBtn: document.getElementById('importTokenFileBtn'),
    importTokenFileInput: document.getElementById('importTokenFileInput'),
    exportReportBtn: document.getElementById('exportReportBtn'),
    copyReportBtn: document.getElementById('copyReportBtn'),
    importFromEditorBtn: document.getElementById('importFromEditorBtn'),
    sendToEditorBtn: document.getElementById('sendToEditorBtn'),
    loadPlainCompareBtn: document.getElementById('loadPlainCompareBtn'),
    loadDiacritizedCompareBtn: document.getElementById('loadDiacritizedCompareBtn'),
    loadTatweelSampleBtn: document.getElementById('loadTatweelSampleBtn'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    apiSettingsBtn: document.getElementById('apiSettingsBtn'),
    apiStatusDot: document.getElementById('apiStatusDot'),
    apiStatusText: document.getElementById('apiStatusText'),
    apiModal: document.getElementById('apiModal'),
    apiKeyInput: document.getElementById('apiKeyInput'),
    apiModelSelect: document.getElementById('apiModelSelect'),
    saveApiModalBtn: document.getElementById('saveApiModalBtn'),
    closeApiModalBtn: document.getElementById('closeApiModalBtn'),
    clearApiKeyBtn: document.getElementById('clearApiKeyBtn'),
    toast: document.getElementById('toast'),
  };

  let exactMeasurement = null;
  let lastDisplayedTokens = 0;
  let toastTimer = null;

  function showToast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove('show');
    }, 2800);
  }

  function applyTheme(theme) {
    const next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem(shared.STORAGE_KEYS.theme, next);
    } catch (_err) {
      // ignore
    }
    if (els.themeToggleBtn) {
      els.themeToggleBtn.textContent = next === 'dark' ? '☀️ الوضع النهاري' : '🌙 الوضع الليلي';
    }
  }

  function updateApiStatusBanner() {
    const key = shared.getSavedApiKey();
    const model = shared.getModelById(shared.getSavedModelId());
    if (els.apiStatusDot) {
      els.apiStatusDot.classList.toggle('connected', Boolean(key));
    }
    if (els.apiStatusText) {
      els.apiStatusText.textContent = key
        ? `مفتاح Google AI Studio جاهز — يمكنك الضغط على "قياس فعلي countTokens" (${model.name})`
        : 'وضع التقدير المحلي نشط — أضف مفتاح Google AI Studio المجاني للحصول على قياس countTokens الفعلي 100%';
    }
  }

  function formatUsd(amount) {
    if (amount === 0) return '$0.000000';
    if (amount < 0.0001) return `$${amount.toFixed(6)}`;
    if (amount < 0.01) return `$${amount.toFixed(5)}`;
    if (amount < 1) return `$${amount.toFixed(4)}`;
    return `$${amount.toFixed(2)}`;
  }

  function formatNumber(num) {
    return Number(num || 0).toLocaleString('en-US');
  }

  function populateSimulatorModels() {
    if (!els.simModelSelect) return;
    const prevValue = els.simModelSelect.value;
    els.simModelSelect.innerHTML = '';
    shared.ANTIGRAVITY_MODELS.forEach((model) => {
      const option = document.createElement('option');
      option.value = model.id;
      option.textContent = `${model.name} ($${model.inputPer1M.toFixed(2)} / $${model.outputPer1M.toFixed(2)} لكل 1M)`;
      els.simModelSelect.appendChild(option);
    });
    const preferred = prevValue || shared.getSavedModelId();
    els.simModelSelect.value = shared.ANTIGRAVITY_MODELS.some((m) => m.id === preferred)
      ? preferred
      : shared.DEFAULT_API_MODEL_ID;
  }

  function syncPresetButtons(callsVal) {
    const presetButtons = document.querySelectorAll('.sim-preset-btn');
    presetButtons.forEach((btn) => {
      const targetCalls = Number(btn.getAttribute('data-calls'));
      btn.classList.toggle('active-preset', targetCalls === callsVal);
    });
  }

  function renderBreakdownSection(breakdown, stripPreview) {
    if (els.stripTokenSavingBtn) {
      const removableTotal = stripPreview.removedDiacritics + stripPreview.removedTatweel;
      if (removableTotal > 0) {
        els.stripTokenSavingBtn.disabled = false;
        els.stripTokenSavingBtn.textContent =
          stripPreview.savedTokens > 0
            ? `✨ تخفيف التوكن — وفّر ~${stripPreview.savedTokens} توكن (${stripPreview.savedPercent}%)`
            : `✨ إزالة التشكيل والتطويل (${removableTotal} رمز)`;
      } else {
        els.stripTokenSavingBtn.disabled = true;
        els.stripTokenSavingBtn.textContent = '✓ النص خالٍ من التشكيل والتطويل';
      }
    }

    if (els.stripSavingsHint) {
      if (stripPreview.removedDiacritics > 0 || stripPreview.removedTatweel > 0) {
        els.stripSavingsHint.textContent = `سيُحذف ${stripPreview.removedDiacritics} حركة تشكيل و${stripPreview.removedTatweel} حرف تطويل (${stripPreview.originalTokens} ← ${stripPreview.cleanedTokens} توكن).`;
      } else if (breakdown.totalChars > 0) {
        els.stripSavingsHint.textContent = 'لا توجد حركات تشكيل أو تطويل إضافية يمكن إزالتها حالياً.';
      } else {
        els.stripSavingsHint.textContent =
          'يعرض توزيع الأحرف وحصة كل فئة من إجمالي التوكنات مع نصائح عملية للتوفير';
      }
    }

    if (els.breakdownSummaryPills) {
      els.breakdownSummaryPills.innerHTML = '';
      const pillItems = [
        { label: 'إجمالي الأحرف', value: breakdown.totalChars, warn: false },
        { label: 'حروف عربية', value: breakdown.arabicBaseLetters, warn: false },
        { label: 'حركات التشكيل', value: breakdown.diacriticsCount, warn: breakdown.diacriticsCount > 0 },
        { label: 'التطويل (ـ)', value: breakdown.tatweelCount, warn: breakdown.tatweelCount > 0 },
        { label: 'حروف إنجليزية', value: breakdown.latinLetters, warn: false },
        { label: 'أرقام', value: breakdown.digitsCount, warn: false },
        { label: 'ترقيم ورموز', value: breakdown.punctuationCount, warn: false },
        { label: 'مسافات', value: breakdown.whitespaceCount, warn: false },
      ];

      pillItems.forEach((item) => {
        const span = document.createElement('span');
        span.className = item.warn ? 'count-pill warn' : 'count-pill';
        const labelNode = document.createTextNode(`${item.label}: `);
        const strong = document.createElement('strong');
        strong.textContent = formatNumber(item.value);
        span.appendChild(labelNode);
        span.appendChild(strong);
        els.breakdownSummaryPills.appendChild(span);
      });
    }

    if (els.breakdownCategoriesList) {
      els.breakdownCategoriesList.innerHTML = '';
      breakdown.categories.forEach((cat) => {
        const row = document.createElement('div');
        row.className = 'breakdown-row';

        const head = document.createElement('div');
        head.className = 'breakdown-row-head';

        const left = document.createElement('span');
        left.textContent = `${cat.label} (${formatNumber(cat.chars)} حرف)`;

        const right = document.createElement('span');
        right.textContent = `~${cat.estimatedTokens} توكن • ${cat.sharePercent}%`;

        head.appendChild(left);
        head.appendChild(right);

        const wrap = document.createElement('div');
        wrap.className = 'progress-bar-wrap';

        const fill = document.createElement('div');
        fill.className =
          cat.id === 'diacritics' || cat.id === 'arabic'
            ? 'progress-bar-fill accent'
            : 'progress-bar-fill';
        fill.style.width = `${Math.min(100, Math.max(0, cat.sharePercent))}%`;

        wrap.appendChild(fill);
        row.appendChild(head);
        row.appendChild(wrap);
        els.breakdownCategoriesList.appendChild(row);
      });
    }

    if (els.optimizationTipsList) {
      els.optimizationTipsList.innerHTML = '';
      if (!breakdown.optimizationTips.length) {
        const li = document.createElement('li');
        li.textContent = 'أدخل نصاً عربياً لعرض نصائح تقليل استهلاك التوكن تلقائياً.';
        els.optimizationTipsList.appendChild(li);
      } else {
        breakdown.optimizationTips.forEach((tip) => {
          const li = document.createElement('li');
          if (
            tip.indexOf('خالٍ') === -1 &&
            (tip.indexOf('تشكيل') !== -1 || tip.indexOf('تطويل') !== -1 || tip.indexOf('ضعف') !== -1)
          ) {
            li.className = 'tip-warn';
          }
          li.textContent = tip;
          els.optimizationTipsList.appendChild(li);
        });
      }
    }
  }

  function renderUsageSimulator(tokensPerPrompt) {
    if (!analyzer) return;
    const rawCalls = els.simCallsPerDayInput ? Number(els.simCallsPerDayInput.value) : 25;
    const callsPerDay = Number.isFinite(rawCalls) && rawCalls > 0 ? Math.min(10000, Math.round(rawCalls)) : 0;
    const outputRatio = els.simOutputRatioSelect ? Number(els.simOutputRatioSelect.value) : 1.5;
    const modelId = els.simModelSelect ? els.simModelSelect.value : shared.getSavedModelId();

    syncPresetButtons(callsPerDay);

    const sim = analyzer.simulateAntigravityUsage(tokensPerPrompt, {
      callsPerDay,
      outputRatio,
      modelId,
      modelsList: shared.ANTIGRAVITY_MODELS,
    });

    if (els.simDailyTokens) {
      els.simDailyTokens.textContent = `${formatNumber(sim.dailyTotalTokens)} توكن`;
    }
    if (els.simDailyBreakdown) {
      els.simDailyBreakdown.textContent = `إدخال: ${formatNumber(sim.dailyInputTokens)} • إخراج: ${formatNumber(sim.dailyOutputTokens)}`;
    }
    if (els.simMonthlyTokens) {
      els.simMonthlyTokens.textContent = `${formatNumber(sim.monthlyTotalTokens)} توكن`;
    }
    if (els.simMonthlyBreakdown) {
      els.simMonthlyBreakdown.textContent = `إدخال: ${formatNumber(sim.monthlyInputTokens)} • إخراج: ${formatNumber(sim.monthlyOutputTokens)}`;
    }
    if (els.simDailyUsd) {
      els.simDailyUsd.textContent = formatUsd(sim.dailyUsdOverage);
    }
    if (els.simMonthlyUsd) {
      els.simMonthlyUsd.textContent = formatUsd(sim.monthlyUsdOverage);
    }
    if (els.simModelRateNote) {
      els.simModelRateNote.textContent = `النموذج: ${sim.model.name} ($${sim.model.inputPer1M.toFixed(2)} إدخال / $${sim.model.outputPer1M.toFixed(2)} إخراج لكل 1M توكن) — أساس الحساب: ${formatNumber(sim.tokensPerPrompt)} توكن لكل طلب.`;
    }
    if (els.simQuotaExplanation) {
      els.simQuotaExplanation.textContent = sim.quotaNote;
    }
  }

  function renderModelsTable(activeTokens, activeModelId, isExactGemini) {
    if (!els.modelsTableBody) return;
    els.modelsTableBody.innerHTML = '';

    shared.ANTIGRAVITY_MODELS.forEach((model) => {
      const tr = document.createElement('tr');
      if (model.id === activeModelId) {
        tr.classList.add('selected-row');
      }

      const inputCost = shared.calculateModelCost(activeTokens, model.id, 'input');
      const outputCost = shared.calculateModelCost(activeTokens, model.id, 'output');

      const nameTd = document.createElement('td');
      nameTd.innerHTML = `<strong>${model.name}</strong><div class="muted-note">${model.provider}</div>`;

      const modeTd = document.createElement('td');
      if (isExactGemini && model.supportsExactCountTokens) {
        modeTd.innerHTML = '<span class="badge-pill badge-exact">دقيق (countTokens)</span>';
      } else {
        modeTd.innerHTML = '<span class="badge-pill badge-estimate">تقدير محلي</span>';
      }

      const rateTd = document.createElement('td');
      rateTd.innerHTML = `$${model.inputPer1M.toFixed(2)} إدخال / $${model.outputPer1M.toFixed(2)} إخراج`;

      const costTd = document.createElement('td');
      costTd.innerHTML = `<strong>${formatUsd(inputCost.usd)}</strong><div class="muted-note">لـ 1,000 طلب: ${formatUsd(inputCost.usdFor1000Calls)}</div>`;

      const outTd = document.createElement('td');
      outTd.innerHTML = `<strong>${formatUsd(outputCost.usd)}</strong><div class="muted-note">${model.freeTierNote}</div>`;

      tr.appendChild(nameTd);
      tr.appendChild(modeTd);
      tr.appendChild(rateTd);
      tr.appendChild(costTd);
      tr.appendChild(outTd);
      els.modelsTableBody.appendChild(tr);
    });
  }

  function updateCalculator() {
    const arText = els.tokenInput ? els.tokenInput.value : '';
    const enText = els.englishCompareInput ? els.englishCompareInput.value : '';
    const activeModelId = shared.getSavedModelId();

    const breakdown = analyzer.analyzeArabicTokenBreakdown(arText);
    const stripPreview = analyzer.stripForTokenSaving(arText);
    const comparison = analyzer.compareArabicVsEnglish(arText, enText, shared.ANTIGRAVITY_MODELS);

    const usingExact =
      exactMeasurement &&
      exactMeasurement.sourceText === arText &&
      exactMeasurement.englishText === enText &&
      exactMeasurement.modelId === activeModelId;
    const displayTokens = usingExact ? exactMeasurement.totalTokens : breakdown.estimatedTokens;
    lastDisplayedTokens = displayTokens;

    els.statTotalTokens.textContent = formatNumber(displayTokens);
    if (usingExact) {
      els.statTokensModeBadge.textContent = 'قياس فعلي 100%';
      els.statTokensModeBadge.className = 'badge-pill badge-exact';
    } else {
      els.statTokensModeBadge.textContent = 'تقدير محلي';
      els.statTokensModeBadge.className = 'badge-pill badge-estimate';
    }

    if (els.exactComparisonBanner) {
      if (usingExact) {
        els.exactComparisonBanner.classList.add('visible');
        if (els.exactArabicVal) {
          els.exactArabicVal.textContent = `${formatNumber(exactMeasurement.totalTokens)} توكن`;
        }
        if (els.exactStrippedVal) {
          const overheadNote =
            exactMeasurement.exactTashkeelOverhead > 0
              ? ` (وفر فعلي: -${formatNumber(exactMeasurement.exactTashkeelOverhead)})`
              : ' (مطابق للأصل)';
          els.exactStrippedVal.textContent = `${formatNumber(exactMeasurement.strippedArabicTokens)} توكن${overheadNote}`;
        }
        if (els.exactEnglishVal) {
          els.exactEnglishVal.textContent =
            exactMeasurement.englishTokens !== null
              ? `${formatNumber(exactMeasurement.englishTokens)} توكن`
              : 'غير مدخل';
        }
        if (els.exactComparisonMeta) {
          const multText =
            exactMeasurement.exactMultiplier !== null
              ? ` • المضاعف الفعلي: ${exactMeasurement.exactMultiplier}x`
              : '';
          els.exactComparisonMeta.textContent = `النموذج: ${exactMeasurement.modelName}${multText}`;
        }
      } else {
        els.exactComparisonBanner.classList.remove('visible');
      }
    }

    const effectivePerArabicChar =
      breakdown.arabicBaseLetters > 0
        ? usingExact
          ? Number((displayTokens / Math.max(1, breakdown.arabicBaseLetters)).toFixed(2))
          : breakdown.tokensPerArabicChar
        : 0;
    const effectiveArCharsPerToken =
      displayTokens > 0 ? Number((arText.length / displayTokens).toFixed(2)) : 0;
    const effectiveArTokensPerChar =
      arText.length > 0 ? Number((displayTokens / arText.length).toFixed(3)) : 0;

    els.statArabicPerChar.textContent = `${effectivePerArabicChar} توكن/حرف`;
    els.statArabicCharsSub.textContent = `${breakdown.arabicBaseLetters} حرف عربي • ${effectiveArCharsPerToken} حرف لكل توكن`;

    const displayTashkeelTax = usingExact
      ? exactMeasurement.exactTashkeelOverhead
      : breakdown.extraTokensFromDiacritics;
    const displayStrippedTokens = usingExact
      ? exactMeasurement.strippedArabicTokens
      : breakdown.estimatedTokensWithoutDiacritics;
    const displayTashkeelPercent =
      usingExact && displayStrippedTokens > 0
        ? Math.round((displayTashkeelTax / displayStrippedTokens) * 100)
        : breakdown.diacriticsOverheadPercent;

    els.statTashkeelTax.textContent = `+${displayTashkeelTax} توكن`;
    els.statTashkeelSub.textContent = usingExact
      ? `${breakdown.diacriticsCount} حركة تشكيل (+${displayTashkeelPercent}% فعلياً • بدون تشكيل: ${displayStrippedTokens})`
      : `${breakdown.diacriticsCount} حركة تشكيل (+${breakdown.diacriticsOverheadPercent}% • بدون تشكيل: ~${breakdown.estimatedTokensWithoutDiacritics})`;

    const usingExactEnglish = Boolean(usingExact && exactMeasurement.englishTokens !== null);
    const enTokensForCompare = usingExactEnglish
      ? exactMeasurement.englishTokens
      : comparison.english.estimatedTokens;
    const multiplier = usingExactEnglish && exactMeasurement.exactMultiplier !== null
      ? exactMeasurement.exactMultiplier
      : displayTokens > 0 && enTokensForCompare > 0
        ? Number((displayTokens / enTokensForCompare).toFixed(2))
        : 1;

    els.statMultiplier.textContent = `${multiplier}x`;
    els.statMultiplierSub.textContent = usingExactEnglish
      ? `قياس فعلي: العربية (${displayTokens}) مقابل الإنجليزية (${enTokensForCompare})`
      : comparison.hasEnglishText
        ? `العربية (${displayTokens}) مقابل الإنجليزية (${enTokensForCompare})`
        : `مقابل المكافئ الإنجليزي التقديري (~${enTokensForCompare} توكن)`;

    const maxBar = Math.max(1, displayTokens, enTokensForCompare);
    els.arCompareBar.style.width = `${Math.round((displayTokens / maxBar) * 100)}%`;
    els.enCompareBar.style.width = `${Math.round((enTokensForCompare / maxBar) * 100)}%`;
    els.arCompareLabel.textContent = `${displayTokens} توكن (${arText.length} حرف)`;
    els.enCompareLabel.textContent = usingExactEnglish
      ? `${enTokensForCompare} توكن فعلي (${enText.length} حرف)`
      : comparison.hasEnglishText
        ? `${enTokensForCompare} توكن (${enText.length} حرف)`
        : `~${enTokensForCompare} توكن تقديرياً`;

    const effectiveEnCharsPerToken =
      usingExactEnglish && enTokensForCompare > 0
        ? Number((enText.length / enTokensForCompare).toFixed(2))
        : comparison.english.charsPerToken;
    const effectiveEnTokensPerChar =
      usingExactEnglish && enText.length > 0
        ? Number((enTokensForCompare / enText.length).toFixed(3))
        : comparison.english.tokensPerChar;

    if (els.arCharsPerTokenVal) {
      els.arCharsPerTokenVal.textContent = `${effectiveArCharsPerToken} حرف/توكن`;
    }
    if (els.arTokensPerCharVal) {
      els.arTokensPerCharVal.textContent = `${effectiveArTokensPerChar} توكن/حرف`;
    }
    if (els.enCharsPerTokenVal) {
      els.enCharsPerTokenVal.textContent = `${effectiveEnCharsPerToken} حرف/توكن`;
    }
    if (els.enTokensPerCharVal) {
      els.enTokensPerCharVal.textContent = `${effectiveEnTokensPerChar} توكن/حرف`;
    }
    if (els.compareGapNote) {
      const gap = Number((effectiveEnCharsPerToken - effectiveArCharsPerToken).toFixed(2));
      if (displayTokens === 0) {
        els.compareGapNote.textContent = '';
      } else if (gap > 0) {
        els.compareGapNote.textContent = `الإنجليزية تتسع لـ +${gap} حرف إضافي في كل توكن واحد (${multiplier}x استهلاك للعربية)`;
      } else {
        els.compareGapNote.textContent = `الفارق بين اللغتين: ${gap} حرف/توكن (${multiplier}x)`;
      }
    }

    renderBreakdownSection(breakdown, stripPreview);
    renderUsageSimulator(displayTokens);
    renderModelsTable(displayTokens, activeModelId, Boolean(usingExact));
    shared.saveSharedDraft(arText);
  }

  function openApiModal() {
    if (!els.apiModal) return;
    els.apiKeyInput.value = shared.getSavedApiKey();
    els.apiModelSelect.innerHTML = '';
    shared.ANTIGRAVITY_MODELS.filter((m) => m.supportsExactCountTokens).forEach((m) => {
      const option = document.createElement('option');
      option.value = m.id;
      option.textContent = `${m.name} — ${m.freeTierNote}`;
      els.apiModelSelect.appendChild(option);
    });
    els.apiModelSelect.value = shared.getSavedModelId();
    if (!els.apiModelSelect.value) {
      els.apiModelSelect.value = shared.DEFAULT_API_MODEL_ID;
    }
    els.apiModal.classList.add('open');
  }

  function closeApiModal() {
    if (els.apiModal) els.apiModal.classList.remove('open');
  }

  async function runExactCountTokens() {
    const text = els.tokenInput.value;
    const enText = els.englishCompareInput ? els.englishCompareInput.value : '';
    if (!text.trim()) {
      showToast('أدخل نصاً عربياً لقياس توكناته.');
      return;
    }

    if (!shared.getSavedApiKey()) {
      openApiModal();
      showToast('أضف مفتاح Google AI Studio المجاني أولاً.');
      return;
    }

    const originalText = els.exactCountBtn.textContent;
    els.exactCountBtn.disabled = true;
    els.exactCountBtn.textContent = 'جاري القياس الفعلي عبر countTokens...';

    try {
      const stripResult = analyzer.stripForTokenSaving(text);
      const result = await shared.countTokensComparisonWithGoogleAI({
        arabicText: text,
        strippedArabicText: stripResult.cleanedText,
        englishText: enText,
      });
      exactMeasurement = {
        sourceText: text,
        englishText: enText,
        modelId: result.modelId,
        modelName: result.modelName,
        totalTokens: result.arabicTokens,
        strippedArabicTokens: result.strippedArabicTokens,
        exactTashkeelOverhead: result.exactTashkeelOverhead,
        englishTokens: result.englishTokens,
        exactMultiplier: result.exactMultiplier,
      };
      updateCalculator();
      const enSummary =
        result.englishTokens !== null ? ` • الإنجليزي: ${result.englishTokens}` : '';
      showToast(
        `القياس الفعلي (${result.modelName}): ${result.arabicTokens} توكن (بدون تشكيل: ${result.strippedArabicTokens}${enSummary})`
      );
    } catch (err) {
      showToast(err.message || 'تعذر قياس التوكن الفعلي.');
    } finally {
      els.exactCountBtn.disabled = false;
      els.exactCountBtn.textContent = originalText;
    }
  }

  function buildCurrentReportText() {
    const arText = els.tokenInput ? els.tokenInput.value : '';
    const enText = els.englishCompareInput ? els.englishCompareInput.value : '';
    const activeModelId = shared.getSavedModelId();
    const breakdown = analyzer.analyzeArabicTokenBreakdown(arText);
    const comparison = analyzer.compareArabicVsEnglish(arText, enText, shared.ANTIGRAVITY_MODELS);

    const usingExact =
      exactMeasurement &&
      exactMeasurement.sourceText === arText &&
      exactMeasurement.englishText === enText &&
      exactMeasurement.modelId === activeModelId;

    const rawCalls = els.simCallsPerDayInput ? Number(els.simCallsPerDayInput.value) : 25;
    const callsPerDay = Number.isFinite(rawCalls) && rawCalls > 0 ? Math.min(10000, Math.round(rawCalls)) : 0;
    const outputRatio = els.simOutputRatioSelect ? Number(els.simOutputRatioSelect.value) : 1.5;
    const simModelId = els.simModelSelect ? els.simModelSelect.value : activeModelId;
    const displayTokens = usingExact ? exactMeasurement.totalTokens : breakdown.estimatedTokens;

    const simulation = analyzer.simulateAntigravityUsage(displayTokens, {
      callsPerDay,
      outputRatio,
      modelId: simModelId,
      modelsList: shared.ANTIGRAVITY_MODELS,
    });

    return analyzer.buildTokenReportText({
      arabicText: arText,
      englishText: enText,
      breakdown,
      comparison,
      simulation,
      exactMeasurement: usingExact ? exactMeasurement : null,
      modelsList: shared.ANTIGRAVITY_MODELS,
    });
  }

  function importTokenFile(file) {
    if (!file || !els.tokenInput) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast('حجم الملف كبير جداً (الحد الأقصى 5 ميجابايت).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '').replace(/^\uFEFF/, '');
      els.tokenInput.value = content;
      exactMeasurement = null;
      updateCalculator();
      showToast(`تم استيراد الملف لقياس توكناته: ${file.name}`);
    };
    reader.onerror = () => {
      showToast('تعذرت قراءة الملف المحدد.');
    };
    reader.readAsText(file, 'UTF-8');
  }

  function bindEvents() {
    if (els.tokenInput) {
      els.tokenInput.addEventListener('input', () => {
        exactMeasurement = null;
        updateCalculator();
      });

      els.tokenInput.addEventListener('dragenter', (event) => {
        event.preventDefault();
        els.tokenInput.classList.add('drag-over');
      });

      els.tokenInput.addEventListener('dragover', (event) => {
        event.preventDefault();
        els.tokenInput.classList.add('drag-over');
      });

      els.tokenInput.addEventListener('dragleave', () => {
        els.tokenInput.classList.remove('drag-over');
      });

      els.tokenInput.addEventListener('drop', (event) => {
        event.preventDefault();
        els.tokenInput.classList.remove('drag-over');
        const files = event.dataTransfer && event.dataTransfer.files;
        if (files && files.length > 0) {
          importTokenFile(files[0]);
        }
      });
    }

    if (els.englishCompareInput) {
      els.englishCompareInput.addEventListener('input', () => {
        exactMeasurement = null;
        updateCalculator();
      });
    }

    if (els.stripTokenSavingBtn) {
      els.stripTokenSavingBtn.addEventListener('click', () => {
        const result = analyzer.stripForTokenSaving(els.tokenInput.value);
        if (result.cleanedText === els.tokenInput.value) {
          showToast('لا توجد حركات تشكيل أو تطويل لإزالتها.');
          return;
        }
        els.tokenInput.value = result.cleanedText;
        exactMeasurement = null;
        updateCalculator();
        showToast(
          result.savedTokens > 0
            ? `تم تخفيف النص وتوفير ~${result.savedTokens} توكن (${result.savedPercent}%)`
            : 'تمت إزالة التشكيل والتطويل بنجاح'
        );
      });
    }

    if (els.simCallsPerDayInput) {
      els.simCallsPerDayInput.addEventListener('input', () => {
        renderUsageSimulator(lastDisplayedTokens);
      });
    }

    if (els.simModelSelect) {
      els.simModelSelect.addEventListener('change', () => {
        renderUsageSimulator(lastDisplayedTokens);
      });
    }

    if (els.simOutputRatioSelect) {
      els.simOutputRatioSelect.addEventListener('change', () => {
        renderUsageSimulator(lastDisplayedTokens);
      });
    }

    document.querySelectorAll('.sim-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const calls = Number(btn.getAttribute('data-calls')) || 25;
        if (els.simCallsPerDayInput) {
          els.simCallsPerDayInput.value = String(calls);
        }
        renderUsageSimulator(lastDisplayedTokens);
      });
    });

    if (els.exactCountBtn) {
      els.exactCountBtn.addEventListener('click', runExactCountTokens);
    }

    if (els.importTokenFileBtn && els.importTokenFileInput) {
      els.importTokenFileBtn.addEventListener('click', () => {
        els.importTokenFileInput.click();
      });
      els.importTokenFileInput.addEventListener('change', () => {
        const file = els.importTokenFileInput.files && els.importTokenFileInput.files[0];
        if (file) {
          importTokenFile(file);
        }
        els.importTokenFileInput.value = '';
      });
    }

    if (els.exportReportBtn) {
      els.exportReportBtn.addEventListener('click', () => {
        const arText = els.tokenInput ? els.tokenInput.value : '';
        if (!arText.trim()) {
          showToast('أدخل نصاً عربياً قبل تصدير التقرير.');
          return;
        }
        const reportText = buildCurrentReportText();
        const blob = new Blob(['\uFEFF' + reportText], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'antigravity-token-report.txt';
        link.click();
        URL.revokeObjectURL(url);
        showToast('تم تصدير تقرير التوكن (.txt)');
      });
    }

    if (els.copyReportBtn) {
      els.copyReportBtn.addEventListener('click', async () => {
        const arText = els.tokenInput ? els.tokenInput.value : '';
        if (!arText.trim()) {
          showToast('أدخل نصاً عربياً قبل نسخ التقرير.');
          return;
        }
        const reportText = buildCurrentReportText();
        try {
          await navigator.clipboard.writeText(reportText);
          showToast('تم نسخ تقرير التوكن إلى الحافظة');
        } catch (_err) {
          const temp = document.createElement('textarea');
          temp.value = reportText;
          temp.setAttribute('readonly', '');
          temp.style.position = 'fixed';
          temp.style.opacity = '0';
          document.body.appendChild(temp);
          temp.select();
          document.execCommand('copy');
          document.body.removeChild(temp);
          showToast('تم نسخ تقرير التوكن');
        }
      });
    }

    if (els.importFromEditorBtn) {
      els.importFromEditorBtn.addEventListener('click', () => {
        const draft = shared.getSharedDraft();
        if (!draft) {
          showToast('لا يوجد نص محفوظ في المحرر حالياً.');
          return;
        }
        els.tokenInput.value = draft;
        exactMeasurement = null;
        updateCalculator();
        showToast('تم استيراد النص من المحرر');
      });
    }

    if (els.sendToEditorBtn) {
      els.sendToEditorBtn.addEventListener('click', () => {
        shared.saveSharedDraft(els.tokenInput.value);
        window.location.href = '../index.html';
      });
    }

    if (els.loadPlainCompareBtn) {
      els.loadPlainCompareBtn.addEventListener('click', () => {
        els.tokenInput.value = COMPARISON_SAMPLE.arabicPlain;
        els.englishCompareInput.value = COMPARISON_SAMPLE.english;
        exactMeasurement = null;
        updateCalculator();
        showToast('تم تحميل مقارنة عربي بدون تشكيل مقابل إنجليزي');
      });
    }

    if (els.loadDiacritizedCompareBtn) {
      els.loadDiacritizedCompareBtn.addEventListener('click', () => {
        els.tokenInput.value = COMPARISON_SAMPLE.arabicDiacritized;
        els.englishCompareInput.value = COMPARISON_SAMPLE.english;
        exactMeasurement = null;
        updateCalculator();
        showToast('تم تحميل مقارنة عربي مُشكّل مقابل إنجليزي');
      });
    }

    if (els.loadTatweelSampleBtn) {
      els.loadTatweelSampleBtn.addEventListener('click', () => {
        els.tokenInput.value = COMPARISON_SAMPLE.arabicTatweel;
        els.englishCompareInput.value = COMPARISON_SAMPLE.english;
        exactMeasurement = null;
        updateCalculator();
        showToast('تم تحميل مثال بتشكيل وتطويل لتجربة زر التخفيف');
      });
    }

    if (els.themeToggleBtn) {
      els.themeToggleBtn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        applyTheme(current === 'dark' ? 'light' : 'dark');
      });
    }

    if (els.apiSettingsBtn) els.apiSettingsBtn.addEventListener('click', openApiModal);
    if (els.closeApiModalBtn) els.closeApiModalBtn.addEventListener('click', closeApiModal);
    if (els.apiModal) {
      els.apiModal.addEventListener('click', (event) => {
        if (event.target === els.apiModal) closeApiModal();
      });
    }

    if (els.saveApiModalBtn) {
      els.saveApiModalBtn.addEventListener('click', () => {
        shared.saveApiKey(els.apiKeyInput.value);
        shared.saveModelId(els.apiModelSelect.value);
        if (els.simModelSelect) {
          els.simModelSelect.value = shared.getSavedModelId();
        }
        exactMeasurement = null;
        updateApiStatusBanner();
        updateCalculator();
        closeApiModal();
        showToast('تم حفظ المفتاح والنموذج بنجاح');
      });
    }

    if (els.clearApiKeyBtn) {
      els.clearApiKeyBtn.addEventListener('click', () => {
        els.apiKeyInput.value = '';
        shared.saveApiKey('');
        exactMeasurement = null;
        updateApiStatusBanner();
        updateCalculator();
        showToast('تم مسح المفتاح');
      });
    }
  }

  function init() {
    let savedTheme = 'light';
    try {
      savedTheme = localStorage.getItem(shared.STORAGE_KEYS.theme) || 'light';
    } catch (_err) {
      savedTheme = 'light';
    }
    applyTheme(savedTheme);

    populateSimulatorModels();

    const draft = shared.getSharedDraft();
    els.tokenInput.value = draft || COMPARISON_SAMPLE.arabicPlain;
    els.englishCompareInput.value = COMPARISON_SAMPLE.english;

    updateApiStatusBanner();
    updateCalculator();
    bindEvents();
  }

  init();
})();
