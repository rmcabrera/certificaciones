import type { Question, QuestionLanguage, QuestionOption } from '../types/exam';

export interface LocalizedQuestion {
  prompt: string;
  options: QuestionOption[];
  explanation?: string;
  isTranslated: boolean;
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
