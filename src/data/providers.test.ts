import { describe, expect, it } from 'vitest';
import type { CertificationBank } from '../types/exam';
import {
  buildProviderGroups,
  DEFAULT_CLOUD_PROVIDERS,
  normalizeProviderId,
} from './providers';

function makeStubBank(id: string, provider: string, code: string): CertificationBank {
  return {
    id,
    code,
    name: `${provider} ${code}`,
    provider,
    level: 'Associate',
    questionsPerExam: 65,
    durationMinutes: 130,
    passingScore: 72,
    accentColor: '#FF9900',
    totalQuestions: 10,
    questions: [],
  };
}

describe('providers catalog', () => {
  it('normalizes known cloud provider aliases', () => {
    expect(normalizeProviderId('AWS')).toBe('aws');
    expect(normalizeProviderId('Amazon Web Services')).toBe('aws');
    expect(normalizeProviderId('Microsoft Azure')).toBe('azure');
    expect(normalizeProviderId('Google Cloud')).toBe('gcp');
    expect(normalizeProviderId('GCP')).toBe('gcp');
    expect(normalizeProviderId('OCI')).toBe('oracle');
    expect(normalizeProviderId('Oracle Cloud')).toBe('oracle');
    expect(normalizeProviderId('Kubernetes CNCF')).toBe('kubernetes-cncf');
  });

  it('always includes the 4 flagship clouds and appends custom providers', () => {
    const banks = [
      makeStubBank('b1', 'AWS', 'SAA-C03'),
      makeStubBank('b2', 'Microsoft Azure', 'AZ-104'),
      makeStubBank('b3', 'CNCF', 'CKA'),
    ];
    const groups = buildProviderGroups(banks);

    expect(groups.length).toBe(DEFAULT_CLOUD_PROVIDERS.length + 1);
    expect(groups.find((g) => g.provider.id === 'aws')?.certifications).toHaveLength(1);
    expect(groups.find((g) => g.provider.id === 'azure')?.certifications).toHaveLength(1);
    expect(groups.find((g) => g.provider.id === 'gcp')?.certifications).toHaveLength(0);
    expect(groups.find((g) => g.provider.id === 'oracle')?.certifications).toHaveLength(0);
    expect(groups.find((g) => g.provider.id === 'cncf')?.certifications).toHaveLength(1);
  });
});
