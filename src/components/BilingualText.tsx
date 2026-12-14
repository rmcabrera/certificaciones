import { useMemo } from 'react';
import { buildBilingualSegments } from '../lib/localization';

interface BilingualTextProps {
  primary: string;
  secondary?: string;
  enabled: boolean;
  className?: string;
  secondaryClassName?: string;
  spacing?: 'normal' | 'tight';
}

export function BilingualText({
  primary,
  secondary,
  enabled,
  className = '',
  secondaryClassName = 'text-slate-500 dark:text-slate-400',
  spacing = 'normal',
}: BilingualTextProps) {
  const segments = useMemo(
    () =>
      enabled && secondary
        ? buildBilingualSegments(primary, secondary)
        : [{ primary }],
    [primary, secondary, enabled]
  );

  if (!enabled || !secondary || secondary.trim() === primary.trim()) {
    return <span className={`whitespace-pre-line ${className}`}>{primary}</span>;
  }

  return (
    <span className={`block ${spacing === 'tight' ? 'space-y-1.5' : 'space-y-2.5'} ${className}`}>
      {segments.map((seg, idx) => (
        <span key={idx} className="block">
          <span className="block">{seg.primary}</span>
          {seg.secondary && (
            <span
              className={`mt-0.5 block text-[0.84em] italic leading-snug ${secondaryClassName}`}
            >
              ({seg.secondary})
            </span>
          )}
        </span>
      ))}
    </span>
  );
}
