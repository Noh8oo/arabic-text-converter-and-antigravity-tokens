(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.ArabicTextTool = root.ArabicTextTool || {};
  Object.assign(root.ArabicTextTool, api);
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  const DIACRITICS_REGEX = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED]/g;
  const TATWEEL_REGEX = /\u0640/g;
  const PUNCT_REPLACE_REGEX = /[.,!?;:،؛؟«»"'\(\)\[\]{}—–\-_/\\|<>~`@#$%^&*+=]+/g;
  const VALID_WORD_REGEX = /[\u0600-\u06FFa-zA-Z0-9]/;
  const ARABIC_BASE_LETTER_REGEX = /[\u0621-\u063A\u0641-\u064A]/;
  const HARAKA_AFTER_LETTER_REGEX = /[\u064B-\u065F\u0670]/;

  function formatArabicUnit(value, singular, dual, plural3To10, plural11Plus) {
    if (value === 1) return singular;
    if (value === 2) return dual;
    if (value >= 3 && value <= 10) return `${value} ${plural3To10}`;
    return `${value} ${plural11Plus}`;
  }

  function formatArabicDuration(totalSeconds) {
    const secs = Math.max(0, Math.round(Number(totalSeconds) || 0));
    if (secs === 0) return '0 ثانية';

    const minutes = Math.floor(secs / 60);
    const remainingSeconds = secs % 60;

    if (minutes === 0) {
      return formatArabicUnit(secs, 'ثانية واحدة', 'ثانيتان', 'ثوانٍ', 'ثانية');
    }

    const minutesText = formatArabicUnit(minutes, 'دقيقة واحدة', 'دقيقتان', 'دقائق', 'دقيقة');
    if (remainingSeconds === 0) {
      return minutesText;
    }

    const secondsText = formatArabicUnit(remainingSeconds, 'ثانية واحدة', 'ثانيتان', 'ثوانٍ', 'ثانية');
    return `${minutesText} و${secondsText}`;
  }

  function countWords(text) {
    const cleaned = String(text || '')
      .replace(DIACRITICS_REGEX, '')
      .replace(TATWEEL_REGEX, '')
      .replace(PUNCT_REPLACE_REGEX, ' ')
      .trim();

    if (!cleaned) return 0;

    return cleaned
      .split(/\s+/)
      .filter((token) => VALID_WORD_REGEX.test(token))
      .length;
  }

  function calculateDiacritizationPercent(text) {
    const chars = Array.from(String(text || ''));
    let baseArabicLetters = 0;
    let diacritizedLetters = 0;

    for (let i = 0; i < chars.length; i += 1) {
      if (ARABIC_BASE_LETTER_REGEX.test(chars[i])) {
        baseArabicLetters += 1;
        let j = i + 1;
        let hasHaraka = false;
        while (j < chars.length && /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/.test(chars[j])) {
          if (HARAKA_AFTER_LETTER_REGEX.test(chars[j])) {
            hasHaraka = true;
          }
          j += 1;
        }
        if (hasHaraka) {
          diacritizedLetters += 1;
        }
      }
    }

    if (baseArabicLetters === 0) return 0;
    return Math.round((diacritizedLetters / baseArabicLetters) * 100);
  }

  function analyzeText(text, options) {
    const raw = typeof text === 'string' ? text : '';
    const opts = options || {};
    const readingWpm = Math.max(60, Number(opts.readingWpm) || 180);
    const speakingWpm = Math.max(60, Number(opts.speakingWpm) || 130);

    const words = countWords(raw);
    const charsWithSpaces = raw.length;
    const charsWithoutSpaces = raw.replace(/\s/g, '').length;
    const charsWithoutDiacritics = raw.replace(DIACRITICS_REGEX, '').replace(/\s/g, '').length;

    const trimmed = raw.trim();
    const sentences = trimmed
      ? trimmed
          .split(/[.!?؟\n]+/)
          .filter((part) => VALID_WORD_REGEX.test(part)).length
      : 0;

    const paragraphs = trimmed
      ? trimmed
          .split(/\r?\n+/)
          .filter((line) => line.trim().length > 0).length
      : 0;

    const diacritizationPercent = calculateDiacritizationPercent(raw);
    const readingSeconds = words === 0 ? 0 : Math.ceil((words / readingWpm) * 60);
    const speakingSeconds = words === 0 ? 0 : Math.ceil((words / speakingWpm) * 60);

    return {
      words,
      charsWithSpaces,
      charsWithoutSpaces,
      charsWithoutDiacritics,
      sentences,
      paragraphs,
      diacritizationPercent,
      readingSeconds,
      speakingSeconds,
      readingTimeFormatted: formatArabicDuration(readingSeconds),
      speakingTimeFormatted: formatArabicDuration(speakingSeconds),
    };
  }

  return {
    DIACRITICS_REGEX,
    TATWEEL_REGEX,
    analyzeText,
    countWords,
    calculateDiacritizationPercent,
    formatArabicDuration,
  };
});
