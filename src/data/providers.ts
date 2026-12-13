import type { CertificationBank } from '../types/exam';

export interface CloudProviderMeta {
  id: string;
  shortName: string;
  fullName: string;
  tagline: string;
  accentColor: string;
  badgeTextColor: string;
  sampleCodes: string[];
  aliases: string[];
}

export const DEFAULT_CLOUD_PROVIDERS: CloudProviderMeta[] = [
  {
    id: 'aws',
    shortName: 'AWS',
    fullName: 'Amazon Web Services',
    tagline: 'Solutions Architect, Developer, SysOps, DevOps',
    accentColor: '#FF9900',
    badgeTextColor: '#0F172A',
    sampleCodes: ['SAA-C03', 'DVA-C02', 'SOA-C02', 'SAP-C02'],
    aliases: ['aws', 'amazon', 'amazon web services'],
  },
  {
    id: 'azure',
    shortName: 'Azure',
    fullName: 'Microsoft Azure',
    tagline: 'Fundamentals, Administrator, Solutions Architect',
    accentColor: '#0078D4',
    badgeTextColor: '#FFFFFF',
    sampleCodes: ['AZ-900', 'AZ-104', 'AZ-204', 'AZ-305'],
    aliases: ['azure', 'microsoft', 'microsoft azure'],
  },
  {
    id: 'gcp',
    shortName: 'Google Cloud',
    fullName: 'Google Cloud Platform',
    tagline: 'Cloud Engineer, Architect, Data Engineer',
    accentColor: '#4285F4',
    badgeTextColor: '#FFFFFF',
    sampleCodes: ['ACE', 'PCA', 'PDE', 'CDL'],
    aliases: ['gcp', 'google', 'google cloud', 'google cloud platform'],
  },
  {
    id: 'oracle',
    shortName: 'Oracle Cloud',
    fullName: 'Oracle Cloud Infrastructure',
    tagline: 'OCI Foundations, Architect Associate & Professional',
    accentColor: '#F80000',
    badgeTextColor: '#FFFFFF',
    sampleCodes: ['1Z0-1085', '1Z0-1072', '1Z0-997'],
    aliases: ['oracle', 'oci', 'oracle cloud', 'oracle cloud infrastructure'],
  },
];

export function normalizeProviderId(rawProvider?: string): string {
  const clean = (rawProvider ?? '').trim().toLowerCase();
  if (!clean) return 'custom';
  for (const p of DEFAULT_CLOUD_PROVIDERS) {
    if (p.id === clean || p.aliases.includes(clean)) {
      return p.id;
    }
  }
  const slug = clean.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return slug || 'custom';
}

export function getProviderMeta(providerId: string): CloudProviderMeta {
  const normalized = normalizeProviderId(providerId);
  const found = DEFAULT_CLOUD_PROVIDERS.find((p) => p.id === normalized);
  if (found) return found;

  const label = providerId.trim() || 'Otros';
  return {
    id: normalized,
    shortName: label,
    fullName: label,
    tagline: 'Bancos de certificación personalizados',
    accentColor: '#10B981',
    badgeTextColor: '#0F172A',
    sampleCodes: [],
    aliases: [normalized],
  };
}

export interface ProviderGroup {
  provider: CloudProviderMeta;
  certifications: CertificationBank[];
}

export function buildProviderGroups(
  certifications: CertificationBank[]
): ProviderGroup[] {
  const byProvider = new Map<string, CertificationBank[]>();
  const customNames = new Map<string, string>();

  for (const cert of certifications) {
    const pid = normalizeProviderId(cert.provider);
    const list = byProvider.get(pid) ?? [];
    list.push(cert);
    byProvider.set(pid, list);
    if (!DEFAULT_CLOUD_PROVIDERS.some((p) => p.id === pid) && !customNames.has(pid)) {
      customNames.set(pid, cert.provider || 'Otros');
    }
  }

  const groups: ProviderGroup[] = DEFAULT_CLOUD_PROVIDERS.map((provider) => ({
    provider,
    certifications: byProvider.get(provider.id) ?? [],
  }));

  for (const [pid, rawName] of customNames.entries()) {
    groups.push({
      provider: getProviderMeta(rawName),
      certifications: byProvider.get(pid) ?? [],
    });
  }

  return groups;
}
