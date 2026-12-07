(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.ArabicTextTool = root.ArabicTextTool || {};
  Object.assign(root.ArabicTextTool, api);
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  const TATWEEL_REGEX = /\u0640/g;
  const DIGIT_CHAR_REGEX = /[0-9\u0660-\u0669\u06F0-\u06F9]/;
  const URL_MASK_REGEX = /https?:\/\/[^\s،؛؟«»<>]+/g;

  const ARABIC_BOUNDARY_BEFORE = '(?<![\\u0621-\\u064A\\u064B-\\u065F\\u0670])';
  const ARABIC_BOUNDARY_AFTER = '(?![\\u0621-\\u064A\\u064B-\\u065F\\u0670])';

  // Multi-word unambiguous phrase corrections (run before word-level dictionary).
  const PHRASE_RULES = [
    {
      regex: new RegExp(
        `${ARABIC_BOUNDARY_BEFORE}(?:[اإ]نشاء[ \\t]+الل[هة]|ان[ \\t]+شاء[ \\t]+الل[هة]|إن[ \\t]+شاء[ \\t]+اللة)${ARABIC_BOUNDARY_AFTER}`,
        'g'
      ),
      replacement: 'إن شاء الله',
    },
    {
      regex: new RegExp(
        `${ARABIC_BOUNDARY_BEFORE}ماشاء[ \\t]+الل[هة]${ARABIC_BOUNDARY_AFTER}`,
        'g'
      ),
      replacement: 'ما شاء الله',
    },
    {
      regex: new RegExp(
        `${ARABIC_BOUNDARY_BEFORE}جزاك[ \\t]+اللة${ARABIC_BOUNDARY_AFTER}`,
        'g'
      ),
      replacement: 'جزاك الله',
    },
  ];

  // Unambiguous word-level Arabic orthography dictionary.
  // Explicitly excludes ambiguous words such as كتابه، فكره، مقاله، علي، لدي.
  const SPELLING_DICTIONARY = {
    // همزات الوصل والقطع الشائعة
    إستخدام: 'استخدام',
    الإستخدام: 'الاستخدام',
    إستعمال: 'استعمال',
    الإستعمال: 'الاستعمال',
    إختبار: 'اختبار',
    الإختبار: 'الاختبار',
    إجتماع: 'اجتماع',
    الإجتماع: 'الاجتماع',
    إنتهى: 'انتهى',
    إسم: 'اسم',
    اذا: 'إذا',
    واذا: 'وإذا',
    انسان: 'إنسان',
    الانسان: 'الإنسان',
    اضافة: 'إضافة',
    الاضافة: 'الإضافة',
    ازالة: 'إزالة',
    الازالة: 'الإزالة',
    ادارة: 'إدارة',
    الادارة: 'الإدارة',
    اكثر: 'أكثر',
    الاكثر: 'الأكثر',
    افضل: 'أفضل',
    الافضل: 'الأفضل',
    اهم: 'أهم',
    الاهم: 'الأهم',
    اول: 'أول',
    الاول: 'الأول',
    اخطاء: 'أخطاء',
    الاخطاء: 'الأخطاء',
    ادوات: 'أدوات',
    الادوات: 'الأدوات',
    ارقام: 'أرقام',
    الارقام: 'الأرقام',

    // أخطاء إملائية شائعة
    اللة: 'الله',
    لاكن: 'لكن',
    ولاكن: 'ولكن',
    هاذا: 'هذا',
    وهاذا: 'وهذا',
    هاذه: 'هذه',
    وهاذه: 'وهذه',
    هولاء: 'هؤلاء',
    ذالك: 'ذلك',
    الذى: 'الذي',
    اللذي: 'الذي',
    والذى: 'والذي',
    التى: 'التي',
    اللتي: 'التي',
    والتى: 'والتي',
    فى: 'في',
    وفى: 'وفي',
    الى: 'إلى',
    والى: 'وإلى',
    حتي: 'حتى',
    وحتي: 'وحتى',

    // تنوين الفتح
    ايضا: 'أيضًا',
    أيضا: 'أيضًا',
    وايضا: 'وأيضًا',
    وأيضا: 'وأيضًا',
    جدا: 'جدًا',
    دائما: 'دائمًا',
    احيانا: 'أحيانًا',
    أحيانا: 'أحيانًا',
    غالبا: 'غالبًا',
    تقريبا: 'تقريبًا',
    مثلا: 'مثلًا',
    شكرا: 'شكرًا',
    عفوا: 'عفوًا',
    مساءا: 'مساءً',

    // التاء المربوطة غير الملتبسة
    مدرسه: 'مدرسة',
    المدرسه: 'المدرسة',
    جامعه: 'جامعة',
    الجامعه: 'الجامعة',
    قراءه: 'قراءة',
    القراءه: 'القراءة',
    طريقه: 'طريقة',
    الطريقه: 'الطريقة',
    نتيجه: 'نتيجة',
    النتيجه: 'النتيجة',
    لغه: 'لغة',
    اللغه: 'اللغة',
    كلمه: 'كلمة',
    الكلمه: 'الكلمة',
    جمله: 'جملة',
    الجمله: 'الجملة',
    صفحه: 'صفحة',
    الصفحه: 'الصفحة',
    اداه: 'أداة',
    أداه: 'أداة',
    الاداه: 'الأداة',
    الأداه: 'الأداة',
    دقيقه: 'دقيقة',
    الدقيقه: 'الدقيقة',
    ثانيه: 'ثانية',
    الثانيه: 'الثانية',
    بسيطه: 'بسيطة',
    البسيطه: 'البسيطة',
    مفيده: 'مفيدة',
    المفيده: 'المفيدة',
    عربيه: 'عربية',
    العربيه: 'العربية',
  };

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  const SPELLING_KEYS = Object.keys(SPELLING_DICTIONARY).sort((a, b) => b.length - a.length);
  const SPELLING_WORD_REGEX = new RegExp(
    `${ARABIC_BOUNDARY_BEFORE}(${SPELLING_KEYS.map(escapeRegex).join('|')})${ARABIC_BOUNDARY_AFTER}`,
    'g'
  );

  function toStringSafe(text) {
    return text == null ? '' : String(text);
  }

  function correctArabicText(text, options) {
    const raw = toStringSafe(text);
    if (!raw) {
      return { text: '', totalChanges: 0, summary: [] };
    }

    const opts = Object.assign(
      {
        fixSpacing: true,
        fixPunctuation: true,
        fixWaw: true,
        fixSpelling: true,
        removeTatweel: false,
      },
      options || {}
    );

    const summary = [];
    let totalChanges = 0;

    function recordRule(label, count) {
      if (count > 0) {
        summary.push({ label, count });
        totalChanges += count;
      }
    }

    function replaceCounted(input, regex, replacer) {
      let count = 0;
      const output = input.replace(regex, function () {
        const match = arguments[0];
        const replacement = replacer.apply(null, arguments);
        if (replacement !== match) {
          count += 1;
        }
        return replacement;
      });
      return { output, count };
    }

    let working = raw.replace(/\r\n?/g, '\n');

    // Temporarily mask URLs so cleanup and spelling rules never alter links.
    const maskedUrls = [];
    working = working.replace(URL_MASK_REGEX, (url) => {
      const token = `\uE000URL${maskedUrls.length}\uE001`;
      maskedUrls.push(url);
      return token;
    });

    // 1. Optional tatweel removal.
    if (opts.removeTatweel) {
      const res = replaceCounted(working, TATWEEL_REGEX, () => '');
      working = res.output;
      recordRule('إزالة التطويل (ـ)', res.count);
    }

    // 2. Spacing, line edges, repeated blank lines, and inner bracket/guillemet spaces.
    if (opts.fixSpacing) {
      let spacingCount = 0;
      let step = replaceCounted(working, /[ \t]{2,}|\t+/g, () => ' ');
      working = step.output;
      spacingCount += step.count;

      step = replaceCounted(working, /^[ \t]+|[ \t]+$/gm, () => '');
      working = step.output;
      spacingCount += step.count;

      step = replaceCounted(working, /\n{3,}/g, () => '\n\n');
      working = step.output;
      spacingCount += step.count;

      step = replaceCounted(working, /\([ \t]+/g, () => '(');
      working = step.output;
      spacingCount += step.count;

      step = replaceCounted(working, /[ \t]+\)/g, () => ')');
      working = step.output;
      spacingCount += step.count;

      step = replaceCounted(working, /«[ \t]+/g, () => '«');
      working = step.output;
      spacingCount += step.count;

      step = replaceCounted(working, /[ \t]+»/g, () => '»');
      working = step.output;
      spacingCount += step.count;

      recordRule('تنظيف المسافات والأقواس', spacingCount);
    }

    // 3. Arabic punctuation conversion and spacing around punctuation (preserving decimals & times).
    if (opts.fixPunctuation) {
      let punctCount = 0;
      const latinToArabicPunct = { ',': '،', '?': '؟', ';': '؛' };

      let step = replaceCounted(
        working,
        /([\u0621-\u064A\u0671\u064B-\u065F\u0670])[ \t]*([,?;])/g,
        (_m, prevArabic, punct) => `${prevArabic}${latinToArabicPunct[punct]}`
      );
      working = step.output;
      punctCount += step.count;

      step = replaceCounted(working, /[ \t]+([،؛؟.!:])/g, (_m, punct) => punct);
      working = step.output;
      punctCount += step.count;

      step = replaceCounted(
        working,
        /([،؛؟.!:])(?=(?:[\u0621-\u064A0-9\u0660-\u0669\u06F0-\u06F9a-zA-Z(\[«\uE000]|["'][\u0621-\u064A0-9\u0660-\u0669\u06F0-\u06F9a-zA-Z]))/g,
        (_m, punct, offset, fullStr) => {
          const prevChar = offset > 0 ? fullStr[offset - 1] : '';
          const nextChar = fullStr[offset + 1] || '';
          if (
            (punct === '.' || punct === ':') &&
            DIGIT_CHAR_REGEX.test(prevChar) &&
            DIGIT_CHAR_REGEX.test(nextChar)
          ) {
            return punct;
          }
          return `${punct} `;
        }
      );
      working = step.output;
      punctCount += step.count;

      recordRule('ضبط علامات الترقيم', punctCount);
    }

    // 4. Unambiguous Arabic orthography corrections (phrases first, then word dictionary).
    if (opts.fixSpelling) {
      let phraseCount = 0;
      for (let i = 0; i < PHRASE_RULES.length; i += 1) {
        const rule = PHRASE_RULES[i];
        const step = replaceCounted(working, rule.regex, () => rule.replacement);
        working = step.output;
        phraseCount += step.count;
      }
      recordRule('تصحيح عبارات شائعة', phraseCount);

      const wordStep = replaceCounted(working, SPELLING_WORD_REGEX, (_m, word) => {
        return SPELLING_DICTIONARY[word] || word;
      });
      working = wordStep.output;
      recordRule('تصحيح إملائي وهمزات وتاء مربوطة', wordStep.count);
    }

    // 5. Attach detached conjunction "و " before Arabic words of 2+ letters.
    if (opts.fixWaw) {
      const wawStep = replaceCounted(
        working,
        /(^|[\s،؛:(\[«"'])و[ \t]+((?:[\u0621-\u064A][\u064B-\u065F\u0670]*){2,})/g,
        (_m, prefix, word) => `${prefix}و${word}`
      );
      working = wawStep.output;
      recordRule('وصل واو العطف', wawStep.count);
    }

    // Restore masked URLs verbatim.
    if (maskedUrls.length > 0) {
      working = working.replace(/\uE000URL(\d+)\uE001/g, (_m, idx) => maskedUrls[Number(idx)]);
    }

    return {
      text: working,
      totalChanges,
      summary,
    };
  }

  return {
    SPELLING_DICTIONARY,
    correctArabicText,
  };
});
