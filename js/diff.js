(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.ArabicTextTool = root.ArabicTextTool || {};
  Object.assign(root.ArabicTextTool, api);
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  const MAX_LCS_CELLS = 250000;

  function toStringSafe(value) {
    return value == null ? '' : String(value);
  }

  function escapeHtml(str) {
    return toStringSafe(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function mergeParts(parts) {
    const merged = [];
    for (let i = 0; i < parts.length; i += 1) {
      const part = parts[i];
      if (!part || !part.value) continue;
      const last = merged[merged.length - 1];
      if (last && last.type === part.type) {
        last.value += part.value;
      } else {
        merged.push({ type: part.type, value: part.value });
      }
    }
    return merged;
  }

  function computeWordDiff(beforeText, afterText) {
    const before = toStringSafe(beforeText);
    const after = toStringSafe(afterText);

    if (before === after) {
      return before ? [{ type: 'same', value: before }] : [];
    }
    if (!before) {
      return [{ type: 'added', value: after }];
    }
    if (!after) {
      return [{ type: 'removed', value: before }];
    }

    const a = before.split(/(\s+)/).filter(Boolean);
    const b = after.split(/(\s+)/).filter(Boolean);
    const m = a.length;
    const n = b.length;

    // Fast linear prefix/suffix fallback for very large documents so UI stays responsive.
    if (m * n > MAX_LCS_CELLS) {
      let prefixLen = 0;
      const minLen = Math.min(m, n);
      while (prefixLen < minLen && a[prefixLen] === b[prefixLen]) {
        prefixLen += 1;
      }

      let suffixLen = 0;
      const maxSuffix = minLen - prefixLen;
      while (
        suffixLen < maxSuffix &&
        a[m - 1 - suffixLen] === b[n - 1 - suffixLen]
      ) {
        suffixLen += 1;
      }

      const fallbackParts = [];
      if (prefixLen > 0) {
        fallbackParts.push({ type: 'same', value: a.slice(0, prefixLen).join('') });
      }
      if (prefixLen < m - suffixLen) {
        fallbackParts.push({ type: 'removed', value: a.slice(prefixLen, m - suffixLen).join('') });
      }
      if (prefixLen < n - suffixLen) {
        fallbackParts.push({ type: 'added', value: b.slice(prefixLen, n - suffixLen).join('') });
      }
      if (suffixLen > 0) {
        fallbackParts.push({ type: 'same', value: a.slice(m - suffixLen).join('') });
      }
      return mergeParts(fallbackParts);
    }

    // Bottom-up LCS DP table (flat Uint32Array for low memory & high speed).
    const cols = n + 1;
    const dp = new Uint32Array((m + 1) * cols);

    for (let i = m - 1; i >= 0; i -= 1) {
      const rowOffset = i * cols;
      const nextRowOffset = (i + 1) * cols;
      const tokenA = a[i];
      for (let j = n - 1; j >= 0; j -= 1) {
        if (tokenA === b[j]) {
          dp[rowOffset + j] = dp[nextRowOffset + j + 1] + 1;
        } else {
          const down = dp[nextRowOffset + j];
          const right = dp[rowOffset + j + 1];
          dp[rowOffset + j] = down >= right ? down : right;
        }
      }
    }

    const rawParts = [];
    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (a[i] === b[j]) {
        rawParts.push({ type: 'same', value: a[i] });
        i += 1;
        j += 1;
      } else if (dp[(i + 1) * cols + j] >= dp[i * cols + (j + 1)]) {
        rawParts.push({ type: 'removed', value: a[i] });
        i += 1;
      } else {
        rawParts.push({ type: 'added', value: b[j] });
        j += 1;
      }
    }
    while (i < m) {
      rawParts.push({ type: 'removed', value: a[i] });
      i += 1;
    }
    while (j < n) {
      rawParts.push({ type: 'added', value: b[j] });
      j += 1;
    }

    return mergeParts(rawParts);
  }

  function countNonWhitespaceTokens(str) {
    const trimmed = toStringSafe(str).trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).filter(Boolean).length;
  }

  function summarizeDiff(parts) {
    const list = Array.isArray(parts) ? parts : [];
    let addedWords = 0;
    let removedWords = 0;
    let hasChanges = false;

    for (let i = 0; i < list.length; i += 1) {
      const part = list[i];
      if (!part || !part.value) continue;
      if (part.type === 'added') {
        hasChanges = true;
        addedWords += countNonWhitespaceTokens(part.value);
      } else if (part.type === 'removed') {
        hasChanges = true;
        removedWords += countNonWhitespaceTokens(part.value);
      }
    }

    return {
      addedWords,
      removedWords,
      hasChanges,
    };
  }

  function renderDiffHtml(parts) {
    const list = Array.isArray(parts) ? parts : [];
    const chunks = [];

    for (let i = 0; i < list.length; i += 1) {
      const part = list[i];
      if (!part || !part.value) continue;
      const escaped = escapeHtml(part.value);
      if (part.type === 'removed') {
        chunks.push(`<del class="diff-removed">${escaped}</del>`);
      } else if (part.type === 'added') {
        chunks.push(`<ins class="diff-added">${escaped}</ins>`);
      } else {
        chunks.push(escaped);
      }
    }

    return chunks.join('');
  }

  return {
    escapeHtml,
    computeWordDiff,
    summarizeDiff,
    renderDiffHtml,
  };
});
