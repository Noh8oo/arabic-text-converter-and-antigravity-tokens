(function () {
  const shared = window.ArabicToolShared;
  const analyzer = window.ArabicTextTool;
  const converter = window.ArabicTextTool;
  const corrector = window.ArabicTextTool;
  const diacritizer = window.ArabicTextTool;
  const diffTool = window.ArabicTextTool;

  const FONT_SIZE_STORAGE_KEY = 'arabic_tool_editor_font_rem';
  const MIN_FONT_REM = 0.95;
  const MAX_FONT_REM = 2.1;
  const DEFAULT_FONT_REM = 1.35;

  const SAMPLES = {
    student:
      'في عصر التحول الرقمي, خلال عام 2026 ( الموافق ١٤٤٨ هـ ) أصبح إستخدام ادوات معالجة اللغة العربيــة ضروريا للطلاب و الباحثين ايضا. هل تعلم كم تساعد هذه الاداه   على حساب عدد الكلمات و وقت القراءة بدقة عالية?',
    creator:
      'أهلاً بكم في حلقة اليوم! سنتحدث في دقيقتين عن كيف تكتب محتوى عربياً جذاباً وواضحاً، وكيف يؤثر التشكيل الصحيح على جودة النطق والالقاء الصوتي.',
    diacritized:
      'الْعِلْمُ نُورٌ يُضِيءُ طَرِيقَ الْإِنْسَانِ، وَالْكَلِمَةُ الطَّيِّبَةُ تَبْنِي جُسُورَ التَّوَاصُلِ وَالْمَعْرِفَةِ بَيْنَ النَّاسِ.',
  };

  const els = {
    editor: document.getElementById('mainEditor'),
    statWords: document.getElementById('statWords'),
    statCharsNoSpace: document.getElementById('statCharsNoSpace'),
    statCharsSub: document.getElementById('statCharsSub'),
    statStructure: document.getElementById('statStructure'),
    statStructureSub: document.getElementById('statStructureSub'),
    statReadingTime: document.getElementById('statReadingTime'),
    statSpeakingTime: document.getElementById('statSpeakingTime'),
    statDiacritization: document.getElementById('statDiacritization'),
    readingWpmSelect: document.getElementById('readingWpmSelect'),
    fontToggleBtn: document.getElementById('fontToggleBtn'),
    fontDecBtn: document.getElementById('fontDecBtn'),
    fontIncBtn: document.getElementById('fontIncBtn'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    undoBtn: document.getElementById('undoBtn'),
    redoBtn: document.getElementById('redoBtn'),
    diffToggleBtn: document.getElementById('diffToggleBtn'),
    setBaselineBtn: document.getElementById('setBaselineBtn'),
    diffPanel: document.getElementById('diffPanel'),
    diffSummary: document.getElementById('diffSummary'),
    diffOutput: document.getElementById('diffOutput'),
    importBtn: document.getElementById('importBtn'),
    importFileInput: document.getElementById('importFileInput'),
    copyBtn: document.getElementById('copyBtn'),
    clearBtn: document.getElementById('clearBtn'),
    exportBtn: document.getElementById('exportBtn'),
    apiDiacritizeFullBtn: document.getElementById('apiDiacritizeFullBtn'),
    apiDiacritizeLightBtn: document.getElementById('apiDiacritizeLightBtn'),
    localDiacritizeFullBtn: document.getElementById('localDiacritizeFullBtn'),
    localDiacritizeLightBtn: document.getElementById('localDiacritizeLightBtn'),
    correctSpellingBtn: document.getElementById('correctSpellingBtn'),
    correctionReport: document.getElementById('correctionReport'),
    correctionReportTitle: document.getElementById('correctionReportTitle'),
    correctionReportChips: document.getElementById('correctionReportChips'),
    closeCorrectionReportBtn: document.getElementById('closeCorrectionReportBtn'),
    harakatBar: document.getElementById('harakatBar'),
    stripDiacriticsBtn: document.getElementById('stripDiacriticsBtn'),
    removeTatweelBtn: document.getElementById('removeTatweelBtn'),
    toArabicNumeralsBtn: document.getElementById('toArabicNumeralsBtn'),
    toEnglishNumeralsBtn: document.getElementById('toEnglishNumeralsBtn'),
    cleanPunctBtn: document.getElementById('cleanPunctBtn'),
    normalizeAlefBtn: document.getElementById('normalizeAlefBtn'),
    openTokenToolBtn: document.getElementById('openTokenToolBtn'),
    apiSettingsBtn: document.getElementById('apiSettingsBtn'),
    apiStatusDot: document.getElementById('apiStatusDot'),
    apiStatusText: document.getElementById('apiStatusText'),
    liveTokenPreview: document.getElementById('liveTokenPreview'),
    apiModal: document.getElementById('apiModal'),
    apiKeyInput: document.getElementById('apiKeyInput'),
    apiModelSelect: document.getElementById('apiModelSelect'),
    saveApiModalBtn: document.getElementById('saveApiModalBtn'),
    closeApiModalBtn: document.getElementById('closeApiModalBtn'),
    clearApiKeyBtn: document.getElementById('clearApiKeyBtn'),
    toast: document.getElementById('toast'),
  };

  const undoStack = [];
  const redoStack = [];
  let isAmiriFont = true;
  let editorFontRem = DEFAULT_FONT_REM;
  let baselineText = '';
  let isDiffOpen = false;
  let toastTimer = null;

  function showToast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove('show');
    }, 2600);
  }

  function updateHistoryButtons() {
    if (els.undoBtn) {
      els.undoBtn.disabled = undoStack.length <= 1;
    }
    if (els.redoBtn) {
      els.redoBtn.disabled = redoStack.length === 0;
    }
  }

  function pushUndoSnapshot(text) {
    if (undoStack[undoStack.length - 1] !== text) {
      undoStack.push(text);
      if (undoStack.length > 40) undoStack.shift();
      redoStack.length = 0;
    }
    updateHistoryButtons();
  }

  function performUndo() {
    if (undoStack.length <= 1) return;
    const current = undoStack.pop();
    redoStack.push(current);
    els.editor.value = undoStack[undoStack.length - 1] || '';
    updateHistoryButtons();
    updateLiveMetrics();
    showToast('تم التراجع');
  }

  function performRedo() {
    if (redoStack.length === 0) return;
    const next = redoStack.pop();
    undoStack.push(next);
    els.editor.value = next;
    updateHistoryButtons();
    updateLiveMetrics();
    showToast('تمت الإعادة');
  }

  function applyEditorFontSize(remValue) {
    const clamped = Math.max(MIN_FONT_REM, Math.min(MAX_FONT_REM, Number(remValue) || DEFAULT_FONT_REM));
    editorFontRem = Number(clamped.toFixed(2));
    if (els.editor) {
      els.editor.style.fontSize = `${editorFontRem}rem`;
    }
    if (els.fontDecBtn) {
      els.fontDecBtn.disabled = editorFontRem <= MIN_FONT_REM + 0.001;
    }
    if (els.fontIncBtn) {
      els.fontIncBtn.disabled = editorFontRem >= MAX_FONT_REM - 0.001;
    }
    try {
      localStorage.setItem(FONT_SIZE_STORAGE_KEY, String(editorFontRem));
    } catch (_err) {
      // ignore
    }
  }

  function setBaseline(text) {
    baselineText = typeof text === 'string' ? text : '';
    renderDiffPanel();
  }

  function renderDiffPanel() {
    if (!isDiffOpen || !els.diffPanel || !els.diffOutput || !diffTool) return;
    const currentText = els.editor ? els.editor.value : '';
    const parts = diffTool.computeWordDiff(baselineText, currentText);
    const summary = diffTool.summarizeDiff(parts);

    if (els.diffSummary) {
      els.diffSummary.textContent = summary.hasChanges
        ? `إضافات: +${summary.addedWords} كلمة • محذوفات: -${summary.removedWords} كلمة`
        : 'لا توجد تعديلات مقارنة بالأصل المثبّت';
    }

    // renderDiffHtml and escapeHtml strictly escape all user text before innerHTML.
    els.diffOutput.innerHTML = summary.hasChanges
      ? diffTool.renderDiffHtml(parts)
      : diffTool.escapeHtml(currentText || '—');
  }

  function importTextFile(file) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast('حجم الملف كبير جداً (الحد الأقصى 5 ميجابايت).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '').replace(/^\uFEFF/, '');
      pushUndoSnapshot(els.editor.value);
      els.editor.value = content;
      pushUndoSnapshot(content);
      setBaseline(content);
      hideCorrectionReport();
      updateLiveMetrics();
      showToast(`تم استيراد الملف: ${file.name}`);
    };
    reader.onerror = () => {
      showToast('تعذرت قراءة الملف المحدد.');
    };
    reader.readAsText(file, 'UTF-8');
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
        ? `مربوط بمفتاح Google AI Studio (النموذج: ${model.name})`
        : 'مفتاح Google AI Studio غير مضاف بعد — يمكنك إضافته مجاناً من aistudio.google.com للتشكيل الدقيق';
    }
  }

  function updateLiveMetrics() {
    const text = els.editor ? els.editor.value : '';
    const wpm = Number(els.readingWpmSelect ? els.readingWpmSelect.value : 180) || 180;
    const stats = analyzer.analyzeText(text, { readingWpm: wpm, speakingWpm: 130 });
    const tokenEst = shared.estimateAntigravityTokensLocal(text);

    els.statWords.textContent = stats.words.toLocaleString('en-US');
    els.statCharsNoSpace.textContent = stats.charsWithoutSpaces.toLocaleString('en-US');
    els.statCharsSub.textContent = `مع المسافات: ${stats.charsWithSpaces} • بدون تشكيل: ${stats.charsWithoutDiacritics}`;
    els.statStructure.textContent = `${stats.sentences} جملة`;
    els.statStructureSub.textContent = `${stats.paragraphs} فقرة`;
    els.statReadingTime.textContent = stats.readingTimeFormatted;
    els.statSpeakingTime.textContent = stats.speakingTimeFormatted;
    els.statDiacritization.textContent = `${stats.diacritizationPercent}%`;

    if (els.liveTokenPreview) {
      els.liveTokenPreview.textContent =
        tokenEst.estimatedTokens > 0
          ? `تقدير توكن Antigravity: ~${tokenEst.estimatedTokens} توكن (${tokenEst.charsPerToken} حرف/توكن)`
          : 'تقدير توكن Antigravity: 0 توكن';
    }

    shared.saveSharedDraft(text);
    renderDiffPanel();
  }

  function openApiModal() {
    if (!els.apiModal) return;
    els.apiKeyInput.value = shared.getSavedApiKey();
    els.apiModelSelect.innerHTML = '';
    shared.ANTIGRAVITY_MODELS.filter((m) => m.supportsDiacritizationApi).forEach((m) => {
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
    if (els.apiModal) {
      els.apiModal.classList.remove('open');
    }
  }

  function applyTextTransform(transformFn, messages) {
    const before = els.editor ? els.editor.value : '';
    if (!before.trim()) {
      showToast('اكتب أو الصق نصاً عربياً أولاً.');
      return;
    }

    const rawResult = transformFn(before);
    const nextText = typeof rawResult === 'string' ? rawResult : rawResult.text;
    const changesCount =
      typeof rawResult === 'object' && rawResult !== null && typeof rawResult.changesCount === 'number'
        ? rawResult.changesCount
        : null;

    if (nextText === before) {
      showToast(messages.noChange);
      return;
    }

    pushUndoSnapshot(before);
    els.editor.value = nextText;
    pushUndoSnapshot(nextText);
    updateLiveMetrics();

    const successText =
      typeof messages.success === 'function'
        ? messages.success(before, nextText, changesCount)
        : messages.success;
    showToast(successText);
  }

  function renderCorrectionReport(result) {
    if (!els.correctionReport || !els.correctionReportTitle || !els.correctionReportChips) return;
    els.correctionReportChips.textContent = '';

    if (!result || result.totalChanges === 0) {
      els.correctionReport.classList.remove('visible');
      return;
    }

    els.correctionReportTitle.textContent = `تم تطبيق التصحيح الإملائي الشامل بنجاح (${result.totalChanges} تعديل):`;
    result.summary.forEach((item) => {
      const chip = document.createElement('span');
      chip.className = 'correction-chip';
      const labelNode = document.createTextNode(`${item.label}: `);
      const countEl = document.createElement('strong');
      countEl.textContent = String(item.count);
      chip.appendChild(labelNode);
      chip.appendChild(countEl);
      els.correctionReportChips.appendChild(chip);
    });

    els.correctionReport.classList.add('visible');
  }

  function hideCorrectionReport() {
    if (els.correctionReport) {
      els.correctionReport.classList.remove('visible');
    }
  }

  function insertHarakaAtCursor(harakaChar, harakaName) {
    if (!els.editor) return;
    const before = els.editor.value;
    const start = typeof els.editor.selectionStart === 'number' ? els.editor.selectionStart : before.length;
    const end = typeof els.editor.selectionEnd === 'number' ? els.editor.selectionEnd : before.length;

    const nextText = before.slice(0, start) + harakaChar + before.slice(end);
    pushUndoSnapshot(before);
    els.editor.value = nextText;
    pushUndoSnapshot(nextText);

    const nextPos = start + harakaChar.length;
    els.editor.focus();
    try {
      els.editor.setSelectionRange(nextPos, nextPos);
    } catch (_err) {
      // Ignore selection errors in non-interactive environments
    }

    updateLiveMetrics();
    showToast(`تم إدراج ${harakaName}`);
  }

  function renderHarakatBar() {
    if (!els.harakatBar || !diacritizer || !Array.isArray(diacritizer.HARAKAT_PALETTE)) return;
    diacritizer.HARAKAT_PALETTE.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'harakat-btn';
      btn.setAttribute('data-haraka', item.char);
      btn.title = `إدراج ${item.name}`;

      const glyph = document.createElement('span');
      glyph.className = 'harakat-glyph';
      glyph.textContent = item.sample;

      const label = document.createElement('span');
      label.textContent = item.name;

      btn.appendChild(glyph);
      btn.appendChild(label);

      btn.addEventListener('mousedown', (event) => {
        event.preventDefault();
      });
      btn.addEventListener('click', () => {
        insertHarakaAtCursor(item.char, item.name);
      });

      els.harakatBar.appendChild(btn);
    });
  }

  function runLocalDiacritization(mode) {
    const before = els.editor ? els.editor.value : '';
    if (!before.trim()) {
      showToast('اكتب أو الصق نصاً عربياً أولاً.');
      return;
    }

    const res = diacritizer.diacritizeArabicText(before, { mode, preserveExisting: false });
    if (res.text === before) {
      showToast('لم يتغير النص بالتشكيل المحلي (جرّب التشكيل عبر Google AI Studio لتغطية نحوية أوسع).');
      return;
    }

    pushUndoSnapshot(before);
    els.editor.value = res.text;
    pushUndoSnapshot(res.text);
    updateLiveMetrics();

    const modeLabel = mode === 'light' ? 'التشكيل المحلي الخفيف' : 'التشكيل المحلي الكامل';
    showToast(`تم ${modeLabel} (${res.matchedCount} من ${res.totalArabicWords} كلمة عربية)`);
  }

  async function runApiDiacritization(mode) {
    const text = els.editor.value;
    if (!text.trim()) {
      showToast('اكتب أو الصق نصاً عربياً أولاً.');
      return;
    }

    if (!shared.getSavedApiKey()) {
      openApiModal();
      showToast('أضف مفتاح Google AI Studio المجاني أولاً.');
      return;
    }

    const activeBtn = mode === 'light' ? els.apiDiacritizeLightBtn : els.apiDiacritizeFullBtn;
    const originalLabel = activeBtn.textContent;
    els.apiDiacritizeFullBtn.disabled = true;
    els.apiDiacritizeLightBtn.disabled = true;
    activeBtn.textContent = 'جاري التشكيل عبر Google AI Studio...';

    try {
      const result = await shared.diacritizeWithGoogleAI(text, { mode });
      pushUndoSnapshot(text);
      els.editor.value = result.text;
      pushUndoSnapshot(result.text);
      updateLiveMetrics();
      showToast(`تم التشكيل بنجاح عبر ${result.modelName}`);
    } catch (err) {
      showToast(err.message || 'تعذر الاتصال بـ Google AI Studio.');
    } finally {
      els.apiDiacritizeFullBtn.disabled = false;
      els.apiDiacritizeLightBtn.disabled = false;
      activeBtn.textContent = originalLabel;
    }
  }

  function bindEvents() {
    if (els.editor) {
      els.editor.addEventListener('input', () => {
        pushUndoSnapshot(els.editor.value);
        updateLiveMetrics();
      });

      els.editor.addEventListener('keydown', (event) => {
        if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
        const key = String(event.key || '').toLowerCase();
        if (key === 'z' && !event.shiftKey) {
          event.preventDefault();
          performUndo();
        } else if (key === 'y' || (key === 'z' && event.shiftKey)) {
          event.preventDefault();
          performRedo();
        }
      });

      els.editor.addEventListener('dragenter', (event) => {
        event.preventDefault();
        els.editor.classList.add('drag-over');
      });

      els.editor.addEventListener('dragover', (event) => {
        event.preventDefault();
        els.editor.classList.add('drag-over');
      });

      els.editor.addEventListener('dragleave', () => {
        els.editor.classList.remove('drag-over');
      });

      els.editor.addEventListener('drop', (event) => {
        event.preventDefault();
        els.editor.classList.remove('drag-over');
        const files = event.dataTransfer && event.dataTransfer.files;
        if (files && files.length > 0) {
          importTextFile(files[0]);
        }
      });
    }

    if (els.readingWpmSelect) {
      els.readingWpmSelect.addEventListener('change', updateLiveMetrics);
    }

    document.querySelectorAll('[data-sample]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-sample');
        if (SAMPLES[key]) {
          pushUndoSnapshot(els.editor.value);
          els.editor.value = SAMPLES[key];
          pushUndoSnapshot(SAMPLES[key]);
          setBaseline(SAMPLES[key]);
          hideCorrectionReport();
          updateLiveMetrics();
          showToast('تم تحميل النص التجريبي');
        }
      });
    });

    document.querySelectorAll('[data-planned]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const day = btn.getAttribute('data-planned');
        showToast(`هذه الميزة مجدولة للتنفيذ في ${day} ضمن PLAN.md`);
      });
    });

    if (els.themeToggleBtn) {
      els.themeToggleBtn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        applyTheme(current === 'dark' ? 'light' : 'dark');
      });
    }

    if (els.fontToggleBtn) {
      els.fontToggleBtn.addEventListener('click', () => {
        isAmiriFont = !isAmiriFont;
        els.editor.classList.toggle('font-ui', !isAmiriFont);
        els.fontToggleBtn.textContent = isAmiriFont ? 'الخط: أميري (للتشكيل)' : 'الخط: تجول (حديث)';
      });
    }

    if (els.fontDecBtn) {
      els.fontDecBtn.addEventListener('click', () => {
        applyEditorFontSize(editorFontRem - 0.1);
      });
    }

    if (els.fontIncBtn) {
      els.fontIncBtn.addEventListener('click', () => {
        applyEditorFontSize(editorFontRem + 0.1);
      });
    }

    if (els.undoBtn) {
      els.undoBtn.addEventListener('click', performUndo);
    }

    if (els.redoBtn) {
      els.redoBtn.addEventListener('click', performRedo);
    }

    if (els.diffToggleBtn) {
      els.diffToggleBtn.addEventListener('click', () => {
        isDiffOpen = !isDiffOpen;
        if (els.diffPanel) {
          els.diffPanel.classList.toggle('visible', isDiffOpen);
        }
        els.diffToggleBtn.textContent = isDiffOpen ? 'إخفاء المقارنة' : 'مقارنة قبل/بعد';
        renderDiffPanel();
      });
    }

    if (els.setBaselineBtn) {
      els.setBaselineBtn.addEventListener('click', () => {
        setBaseline(els.editor.value);
        showToast('تم تثبيت النص الحالي كأصل للمقارنة');
      });
    }

    if (els.importBtn && els.importFileInput) {
      els.importBtn.addEventListener('click', () => {
        els.importFileInput.click();
      });
      els.importFileInput.addEventListener('change', () => {
        const file = els.importFileInput.files && els.importFileInput.files[0];
        if (file) {
          importTextFile(file);
        }
        els.importFileInput.value = '';
      });
    }

    if (els.copyBtn) {
      els.copyBtn.addEventListener('click', async () => {
        if (!els.editor.value) {
          showToast('المحرر فارغ');
          return;
        }
        try {
          await navigator.clipboard.writeText(els.editor.value);
          showToast('تم نسخ النص إلى الحافظة');
        } catch (_err) {
          els.editor.select();
          document.execCommand('copy');
          showToast('تم نسخ النص');
        }
      });
    }

    if (els.clearBtn) {
      els.clearBtn.addEventListener('click', () => {
        if (!els.editor.value) return;
        pushUndoSnapshot(els.editor.value);
        els.editor.value = '';
        pushUndoSnapshot('');
        updateLiveMetrics();
        showToast('تم تفريغ المحرر');
      });
    }

    if (els.exportBtn) {
      els.exportBtn.addEventListener('click', () => {
        const text = els.editor.value;
        if (!text) {
          showToast('اكتب نصاً قبل التصدير');
          return;
        }
        const blob = new Blob(['\uFEFF' + text], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'arabic-text.txt';
        link.click();
        URL.revokeObjectURL(url);
        showToast('تم تنزيل الملف النصي');
      });
    }

    if (els.apiDiacritizeFullBtn) {
      els.apiDiacritizeFullBtn.addEventListener('click', () => runApiDiacritization('full'));
    }

    if (els.apiDiacritizeLightBtn) {
      els.apiDiacritizeLightBtn.addEventListener('click', () => runApiDiacritization('light'));
    }

    if (els.localDiacritizeFullBtn) {
      els.localDiacritizeFullBtn.addEventListener('click', () => runLocalDiacritization('full'));
    }

    if (els.localDiacritizeLightBtn) {
      els.localDiacritizeLightBtn.addEventListener('click', () => runLocalDiacritization('light'));
    }

    if (els.correctSpellingBtn) {
      els.correctSpellingBtn.addEventListener('click', () => {
        const before = els.editor ? els.editor.value : '';
        if (!before.trim()) {
          showToast('اكتب أو الصق نصاً عربياً أولاً.');
          return;
        }
        const res = corrector.correctArabicText(before);
        if (res.totalChanges === 0 || res.text === before) {
          hideCorrectionReport();
          showToast('النص سليم إملائياً ومنسّق بالفعل وفق قواعد التصحيح.');
          return;
        }
        pushUndoSnapshot(before);
        els.editor.value = res.text;
        pushUndoSnapshot(res.text);
        updateLiveMetrics();
        renderCorrectionReport(res);
        showToast(`تم التصحيح الإملائي الشامل (${res.totalChanges} تعديل)`);
      });
    }

    if (els.closeCorrectionReportBtn) {
      els.closeCorrectionReportBtn.addEventListener('click', hideCorrectionReport);
    }

    if (els.stripDiacriticsBtn) {
      els.stripDiacriticsBtn.addEventListener('click', () => {
        applyTextTransform(
          (text) => converter.stripDiacritics(text, { removeTatweel: false }),
          {
            noChange: 'لا يوجد تشكيل لإزالته في النص الحالي',
            success: (before, after) => `تمت إزالة التشكيل (${before.length - after.length} علامة)`,
          }
        );
      });
    }

    if (els.removeTatweelBtn) {
      els.removeTatweelBtn.addEventListener('click', () => {
        applyTextTransform(
          (text) => converter.removeTatweel(text),
          {
            noChange: 'لا يوجد تطويل (ـ) في النص الحالي',
            success: (before, after) => `تمت إزالة التطويل (${before.length - after.length} موضع)`,
          }
        );
      });
    }

    if (els.toArabicNumeralsBtn) {
      els.toArabicNumeralsBtn.addEventListener('click', () => {
        applyTextTransform(
          (text) => converter.toArabicNumerals(text),
          {
            noChange: 'لا توجد أرقام إنجليزية أو فارسية للتحويل',
            success: 'تم تحويل الأرقام إلى الأرقام العربية (٠-٩)',
          }
        );
      });
    }

    if (els.toEnglishNumeralsBtn) {
      els.toEnglishNumeralsBtn.addEventListener('click', () => {
        applyTextTransform(
          (text) => converter.toEnglishNumerals(text),
          {
            noChange: 'لا توجد أرقام عربية أو فارسية للتحويل',
            success: 'تم تحويل الأرقام إلى الأرقام الإنجليزية (0-9)',
          }
        );
      });
    }

    if (els.cleanPunctBtn) {
      els.cleanPunctBtn.addEventListener('click', () => {
        applyTextTransform(
          (text) => converter.cleanWhitespaceAndArabicPunctuation(text),
          {
            noChange: 'النص منسّق بالفعل ولا توجد مسافات أو علامات تحتاج تنظيفاً',
            success: (_before, _after, changesCount) =>
              `تم تنظيف المسافات والترقيم (${changesCount} تعديل)`,
          }
        );
      });
    }

    if (els.normalizeAlefBtn) {
      els.normalizeAlefBtn.addEventListener('click', () => {
        applyTextTransform(
          (text) => converter.normalizeAlef(text),
          {
            noChange: 'لا توجد همزات ألف (أ، إ، آ) تحتاج توحيداً',
            success: 'تم توحيد همزات الألف (أ/إ/آ ← ا)',
          }
        );
      });
    }

    if (els.openTokenToolBtn) {
      els.openTokenToolBtn.addEventListener('click', () => {
        shared.saveSharedDraft(els.editor.value);
        window.location.href = 'antigravity-tokens/index.html';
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
        updateApiStatusBanner();
        closeApiModal();
        showToast('تم حفظ إعدادات Google AI Studio');
      });
    }

    if (els.clearApiKeyBtn) {
      els.clearApiKeyBtn.addEventListener('click', () => {
        els.apiKeyInput.value = '';
        shared.saveApiKey('');
        updateApiStatusBanner();
        showToast('تم مسح المفتاح المحفوظ');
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

    let savedFontRem = DEFAULT_FONT_REM;
    try {
      const storedRem = Number(localStorage.getItem(FONT_SIZE_STORAGE_KEY));
      if (Number.isFinite(storedRem) && storedRem >= MIN_FONT_REM && storedRem <= MAX_FONT_REM) {
        savedFontRem = storedRem;
      }
    } catch (_err) {
      savedFontRem = DEFAULT_FONT_REM;
    }
    applyEditorFontSize(savedFontRem);

    const draft = shared.getSharedDraft();
    els.editor.value = draft || SAMPLES.student;
    pushUndoSnapshot(els.editor.value);
    setBaseline(els.editor.value);

    renderHarakatBar();
    updateApiStatusBanner();
    updateLiveMetrics();
    bindEvents();
  }

  init();
})();
