import { describe, expect, it } from 'vitest';
import { buildBilingualSegments, splitIntoSentences } from './localization';

describe('bilingual Dual mode helpers', () => {
  it('splits sentences cleanly without breaking decimal numbers', () => {
    const text =
      'Amazon S3 offers 99.99% availability and 3.5 TB throughput. Which option fits best?';
    const sentences = splitIntoSentences(text);
    expect(sentences).toEqual([
      'Amazon S3 offers 99.99% availability and 3.5 TB throughput.',
      'Which option fits best?',
    ]);
  });

  it('interleaves sentence-by-sentence when sentence counts match', () => {
    const es =
      'Una empresa recopila datos diarios. ¿Qué solución minimiza la sobrecarga?';
    const en =
      'A company collects daily data. Which solution minimizes overhead?';

    const segs = buildBilingualSegments(es, en);
    expect(segs).toEqual([
      {
        primary: 'Una empresa recopila datos diarios.',
        secondary: 'A company collects daily data.',
      },
      {
        primary: '¿Qué solución minimiza la sobrecarga?',
        secondary: 'Which solution minimizes overhead?',
      },
    ]);
  });

  it('falls back to aligned paragraph block when sentence counts differ', () => {
    const es = 'Primera oración. Segunda oración.';
    const en = 'Single combined English sentence without split.';

    const segs = buildBilingualSegments(es, en);
    expect(segs).toEqual([
      {
        primary: 'Primera oración. Segunda oración.',
        secondary: 'Single combined English sentence without split.',
      },
    ]);
  });
});
