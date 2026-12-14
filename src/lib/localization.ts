import type { Question, QuestionLanguage, QuestionOption } from '../types/exam';

export interface LocalizedQuestion {
  prompt: string;
  options: QuestionOption[];
  explanation?: string;
  isTranslated: boolean;
}

export interface BilingualSegment {
  primary: string;
  secondary?: string;
}

/**
 * Resolves question text in the requested language while keeping option keys (A..F)
 * and correctAnswers completely invariant so live EN <-> ES switching never
 * alters user selections or grading.
 */
export function getLocalizedQuestion(
  question: Question,
  language: QuestionLanguage
): LocalizedQuestion {
  if (language === 'en') {
    return {
      prompt: question.prompt,
      options: question.options,
      explanation: question.explanation,
      isTranslated: true,
    };
  }

  const tr = question.translations?.[language];
  if (!tr || !tr.prompt) {
    return {
      prompt: question.prompt,
      options: question.options,
      explanation: question.explanation,
      isTranslated: false,
    };
  }

  return {
    prompt: tr.prompt,
    options: question.options.map((opt) => ({
      key: opt.key,
      text: tr.options?.[opt.key]?.trim() ? tr.options[opt.key] : opt.text,
    })),
    explanation: tr.explanation?.trim() ? tr.explanation : question.explanation,
    isTranslated: true,
  };
}

/**
 * Splits a paragraph into sentences on `.`, `?`, `!` followed by whitespace,
 * without splitting decimal numbers like `99.99%` or `3.5 TB`.
 */
export function splitIntoSentences(text: string): string[] {
  const clean = text.trim();
  if (!clean) return [];

  const parts: string[] = [];
  let start = 0;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === '.' || ch === '?' || ch === '!') {
      const prev = clean[i - 1] ?? '';
      const next = clean[i + 1] ?? '';
      // Avoid splitting decimal numbers like 99.99 or 3.5
      if (ch === '.' && /\d/.test(prev) && /\d/.test(next)) {
        continue;
      }
      // Split if end of string or followed by whitespace
      if (i === clean.length - 1 || /\s/.test(next)) {
        const sentence = clean.slice(start, i + 1).trim();
        if (sentence) parts.push(sentence);
        start = i + 1;
        while (start < clean.length && /\s/.test(clean[start])) {
          start++;
        }
        i = start - 1;
      }
    }
  }

  if (start < clean.length) {
    const tail = clean.slice(start).trim();
    if (tail) parts.push(tail);
  }

  return parts;
}

/**
 * Builds aligned bilingual segments for Dual mode:
 * - Splits by paragraphs (`\n+`). When paragraph counts match, interleaves
 *   sentence-by-sentence when sentence counts match, or keeps that paragraph
 *   aligned as a single block when sentence counts differ.
 * - Falls back cleanly if paragraph counts differ.
 */
export function buildBilingualSegments(
  primaryText: string,
  secondaryText?: string
): BilingualSegment[] {
  const pClean = primaryText.trim();
  if (!secondaryText || !secondaryText.trim()) {
    return pClean ? [{ primary: pClean }] : [];
  }
  const sClean = secondaryText.trim();
  if (pClean === sClean) {
    return [{ primary: pClean }];
  }

  const pParas = pClean.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const sParas = sClean.split(/\n+/).map((p) => p.trim()).filter(Boolean);

  if (pParas.length === sParas.length) {
    const segments: BilingualSegment[] = [];
    for (let i = 0; i < pParas.length; i++) {
      const pSents = splitIntoSentences(pParas[i]);
      const sSents = splitIntoSentences(sParas[i]);
      if (pSents.length > 0 && pSents.length === sSents.length) {
        for (let j = 0; j < pSents.length; j++) {
          segments.push({ primary: pSents[j], secondary: sSents[j] });
        }
      } else {
        segments.push({ primary: pParas[i], secondary: sParas[i] });
      }
    }
    return segments;
  }

  // Fallback if paragraph counts differ: try full-text sentence match
  const pAll = splitIntoSentences(pClean);
  const sAll = splitIntoSentences(sClean);
  if (pAll.length > 0 && pAll.length === sAll.length) {
    return pAll.map((p, idx) => ({ primary: p, secondary: sAll[idx] }));
  }

  return [{ primary: pClean, secondary: sClean }];
}
