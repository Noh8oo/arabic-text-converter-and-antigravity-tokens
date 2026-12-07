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
  const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  const DIGIT_CHAR_REGEX = /[0-9\u0660-\u0669\u06F0-\u06F9]/;
  const URL_MASK_REGEX = /https?:\/\/[^\s،؛؟«»<>]+/g;

  function toStringSafe(text) {
    return text == null ? '' : String(text);
  }

  function stripDiacritics(text, options) {
    const raw = toStringSafe(text);
    const opts = options || {};
    let result = raw.replace(DIACRITICS_REGEX, '');
    if (opts.removeTatweel) {
      result = result.replace(TATWEEL_REGEX, '');
    }
    return result;
  }

  function removeTatweel(text) {
    return toStringSafe(text).replace(TATWEEL_REGEX, '');
  }

  function toArabicNumerals(text) {
    return toStringSafe(text).replace(/[0-9\u06F0-\u06F9]/g, (ch) => {
      const code = ch.charCodeAt(0);
      const digit = code >= 0x06f0 ? code - 0x06f0 : code - 0x30;
      return ARABIC_DIGITS[digit];
    });
  }

  function toEnglishNumerals(text) {
    return toStringSafe(text).replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (ch) => {
      const code = ch.charCodeAt(0);
      const digit = code >= 0x06f0 ? code - 0x06f0 : code - 0x0660;
      return String(digit);
    });
  }

  function normalizeAlef(text) {
    return toStringSafe(text).replace(/[أإآٱ]/g, 'ا');
  }

  function normalizeYa(text, options) {
    const raw = toStringSafe(text);
    const mode = options && options.mode ? options.mode : 'toYa';
    if (mode === 'toAlefMaksura') {
      return raw.replace(/ي(?![\u0621-\u064A\u0640\u064B-\u065F\u0670])/g, 'ى');
    }
    return raw.replace(/ى(?![\u0621-\u064A\u0640\u064B-\u065F\u0670])/g, 'ي');
  }

  function cleanWhitespaceAndArabicPunctuation(text) {
    const raw = toStringSafe(text);
    if (!raw) {
      return { text: '', changesCount: 0 };
    }

    let changesCount = 0;

    function replaceAndCount(input, regex, replacer) {
      return input.replace(regex, function () {
        const match = arguments[0];
        const replacement = replacer.apply(null, arguments);
        if (replacement !== match) {
          changesCount += 1;
        }
        return replacement;
      });
    }

    let working = raw.replace(/\r\n?/g, '\n');

    // Temporarily mask URLs so cleanup never touches punctuation or colons inside them.
    const maskedUrls = [];
    working = working.replace(URL_MASK_REGEX, (url) => {
      const token = `\uE000URL${maskedUrls.length}\uE001`;
      maskedUrls.push(url);
      return token;
    });

    // (a) Collapse repeated horizontal spaces/tabs per line, trim line edges, collapse 3+ newlines to 2.
    working = replaceAndCount(working, /[ \t]{2,}|\t+/g, () => ' ');
    working = replaceAndCount(working, /^[ \t]+|[ \t]+$/gm, () => '');
    working = replaceAndCount(working, /\n{3,}/g, () => '\n\n');

    // (b) Convert Latin , ? ; to Arabic ، ؟ ؛ only when immediately preceded by an Arabic letter or diacritic.
    const latinToArabicPunct = { ',': '،', '?': '؟', ';': '؛' };
    working = replaceAndCount(
      working,
      /([\u0621-\u064A\u0671\u064B-\u065F\u0670])[ \t]*([,?;])/g,
      (_m, prevArabic, punct) => `${prevArabic}${latinToArabicPunct[punct]}`
    );

    // (d) Remove inner spaces inside parentheses ( نص ) and guillemets « نص ».
    working = replaceAndCount(working, /\([ \t]+/g, () => '(');
    working = replaceAndCount(working, /[ \t]+\)/g, () => ')');
    working = replaceAndCount(working, /«[ \t]+/g, () => '«');
    working = replaceAndCount(working, /[ \t]+»/g, () => '»');

    // (c) Remove horizontal spaces before [،؛؟.!:] and ensure a single space after them when followed by
    //     a word, opening quote, open paren, or masked URL — without breaking decimals (3.14) or times (12:30).
    working = replaceAndCount(working, /[ \t]+([،؛؟.!:])/g, (_m, punct) => punct);
    working = replaceAndCount(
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

    // (e) Attach detached conjunction "و " before Arabic words of 2+ letters.
    working = replaceAndCount(
      working,
      /(^|[\s،؛:(\[«"'])و[ \t]+((?:[\u0621-\u064A][\u064B-\u065F\u0670]*){2,})/g,
      (_m, prefix, word) => `${prefix}و${word}`
    );

    // Restore masked URLs verbatim.
    if (maskedUrls.length > 0) {
      working = working.replace(/\uE000URL(\d+)\uE001/g, (_m, idx) => maskedUrls[Number(idx)]);
    }

    return {
      text: working,
      changesCount,
    };
  }

  return {
    DIACRITICS_REGEX,
    TATWEEL_REGEX,
    stripDiacritics,
    removeTatweel,
    toArabicNumerals,
    toEnglishNumerals,
    normalizeAlef,
    normalizeYa,
    cleanWhitespaceAndArabicPunctuation,
  };
});
