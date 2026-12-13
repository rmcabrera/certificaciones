import type {
  CertificationBank,
  QuestionLanguage,
  QuestionTranslation,
} from '../../types/exam';

interface TranslationPack {
  certificationId: string;
  language: QuestionLanguage;
  questions: Record<string, QuestionTranslation>;
}

const allJsonModules = import.meta.glob<{ default: unknown }>('./*.json', {
  eager: true,
});

export function getBuiltInCertifications(): CertificationBank[] {
  const banks: CertificationBank[] = [];
  const translationPacks: TranslationPack[] = [];

  for (const [path, mod] of Object.entries(allJsonModules)) {
    const data = mod.default;
    if (/\.(es|en)\.json$/i.test(path)) {
      translationPacks.push(data as TranslationPack);
    } else {
      banks.push(data as CertificationBank);
    }
  }

  const packByCertId = new Map<string, TranslationPack[]>();
  for (const pack of translationPacks) {
    const list = packByCertId.get(pack.certificationId) ?? [];
    list.push(pack);
    packByCertId.set(pack.certificationId, list);
  }

  return banks
    .map((bank) => {
      const packs = packByCertId.get(bank.id) ?? [];
      const langs = new Set<QuestionLanguage>(['en']);

      const mergedQuestions = bank.questions.map((q) => {
        const nextTranslations = { ...(q.translations ?? {}) };
        for (const pack of packs) {
          const tr = pack.questions?.[q.id];
          if (tr) {
            nextTranslations[pack.language] = tr;
            langs.add(pack.language);
          }
        }
        return Object.keys(nextTranslations).length > 0
          ? { ...q, translations: nextTranslations }
          : q;
      });

      return {
        ...bank,
        questions: mergedQuestions,
        isBuiltIn: true,
        availableLanguages: Array.from(langs),
      };
    })
    .sort((a, b) => a.code.localeCompare(b.code));
}
