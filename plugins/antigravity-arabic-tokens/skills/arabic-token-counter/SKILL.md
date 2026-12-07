---
name: arabic-token-counter
description: Estimate and measure exact Arabic vs English token consumption, tashkeel (diacritics) and tatweel overhead, token-saving cleanup, and Antigravity model/AI Credits costs using the arabic-tokens MCP server. Use whenever the user asks how many tokens Arabic text consumes in Antigravity, wants to compare Arabic vs English token cost, wants to strip tashkeel/tatweel to save tokens, or wants daily/monthly Antigravity quota and AI Credits estimates.
---

# Arabic Token Counter for Antigravity

Use the `arabic-tokens` MCP server provided by the `antigravity-arabic-tokens` plugin whenever a user asks about Arabic token consumption, diacritics/tatweel token overhead, Arabic vs English token efficiency, or Antigravity model & AI Credits cost projections.

## Available MCP Tools

1. **`analyze_arabic_tokens`** (`text`)
   - Computes character composition (`arabicBaseLetters`, `diacriticsCount`, `tatweelCount`, `latinLetters`, `digitsCount`, `whitespaceCount`, `punctuationCount`), estimated total tokens vs tokens without diacritics, tashkeel overhead percentage, `chars/token`, `tokensPerArabicChar`, and actionable Arabic optimization tips.
   - Use for fast local estimation (no API key required).

2. **`compare_arabic_vs_english`** (`arabicText`, optional `englishText`)
   - Compares Arabic text against an English equivalent (or an automatic English semantic baseline if `englishText` is omitted).
   - Returns the token multiplier (`x`), `chars/token` efficiency gap, and per-model Antigravity input/output USD comparisons (`Gemini 4 Hydrogen`, `Gemini 3.8 Flash`, `Gemini 4 Neon`, `Claude Sonnet 5.5`, `Claude Opus 5.5`).

3. **`strip_for_token_saving`** (`text`)
   - Strips Arabic diacritics (tashkeel) and tatweel (`ـ`) while reporting `originalTokens`, `cleanedTokens`, `savedTokens`, `savedPercent`, and the cleaned text ready to paste or send.

4. **`simulate_antigravity_usage`** (`tokensPerPrompt`, optional `callsPerDay`, `outputRatio`, `modelId`)
   - Calculates daily and 30-day monthly input/output/total tokens and estimated AI Credits overage USD cost.
   - Always clarify Antigravity's billing model: rolling quotas are consumed first (weekly on Free, 5-hour refresh on Pro/Ultra), and dollar overage figures represent AI Credits used only after the rolling quota is exhausted.

5. **`count_tokens_exact`** (`arabicText`, optional `englishText`, optional `modelId`, optional `apiKey`)
   - Calls Google AI Studio's free `countTokens` endpoint (`POST /v1beta/models/{model}:countTokens`) for 100% exact 3-way counts: original Arabic, stripped Arabic without tashkeel/tatweel (skipping redundant API requests when unchanged), and optional English comparison text.
   - Automatically falls back to `process.env.GEMINI_API_KEY` when `apiKey` is not passed.
   - If no key is configured, fall back smoothly to `analyze_arabic_tokens` / `compare_arabic_vs_english` and let the user know they can set `GEMINI_API_KEY` (free from `aistudio.google.com`) for exact counts.

## Recommended Workflow

- **Quick token question ("كم توكن يستهلك هذا النص؟")**: Call `analyze_arabic_tokens` first (or `count_tokens_exact` if the user explicitly asks for exact Google AI Studio counts / has `GEMINI_API_KEY` set).
- **Arabic vs English comparison**: Call `compare_arabic_vs_english` (and optionally `count_tokens_exact` for exact Gemini SentencePiece counts).
- **Saving tokens on diacritized/tatweel Arabic prompts**: Call `strip_for_token_saving` and present both the token savings and cleaned text.
- **Budgeting / project sizing**: Combine `analyze_arabic_tokens` (or `count_tokens_exact`) with `simulate_antigravity_usage`.
