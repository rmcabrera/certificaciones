import type { CertificationBank } from '../../types/exam';

const modules = import.meta.glob<{ default: CertificationBank }>('./*.json', {
  eager: true,
});

export function getBuiltInCertifications(): CertificationBank[] {
  return Object.values(modules)
    .map((mod) => ({
      ...mod.default,
      isBuiltIn: true,
    }))
    .sort((a, b) => a.code.localeCompare(b.code));
}
