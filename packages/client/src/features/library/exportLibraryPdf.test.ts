import { describe, expect, it } from 'vitest';
import type { GameRecord } from '@psn-library/shared';
import { buildLibraryPdfDocument, describeFilters } from './exportLibraryPdf';

function game(overrides: Partial<GameRecord> & { titleId: string }): GameRecord {
  return {
    name: overrides.titleId,
    imageUrl: null,
    category: null,
    platform: 'PS4',
    purchaseDate: null,
    price: null,
    currency: null,
    played: false,
    notes: '',
    ...overrides,
  };
}

describe('describeFilters', () => {
  it('reports "All games" when nothing is active', () => {
    expect(describeFilters({ platforms: [], purchaseDateFrom: '', purchaseDateTo: '', search: '' })).toBe(
      'All games',
    );
  });

  it('lists each active filter', () => {
    const summary = describeFilters({
      platforms: ['PS4', 'PS5'],
      purchaseDateFrom: '2024-01-01',
      purchaseDateTo: '',
      search: 'mario',
    });
    expect(summary).toContain('Platform: PS4, PS5');
    expect(summary).toContain('Purchased: 2024-01-01 to any');
    expect(summary).toContain('Search: "mario"');
  });
});

describe('buildLibraryPdfDocument', () => {
  it('builds a black-and-white PDF without throwing', () => {
    const records = [
      game({ titleId: 'A', name: 'Game A', platform: 'PS5', purchaseDate: '2024-01-01T00:00:00.000Z', played: true }),
      game({ titleId: 'B', name: 'Game B', platform: null, purchaseDate: null, played: false }),
    ];

    const doc = buildLibraryPdfDocument(records, { platforms: [], purchaseDateFrom: '', purchaseDateTo: '', search: '' });
    expect(doc.getNumberOfPages()).toBeGreaterThan(0);
  });

  it('handles an empty result set', () => {
    const doc = buildLibraryPdfDocument([], { platforms: ['PS4'], purchaseDateFrom: '', purchaseDateTo: '', search: '' });
    expect(doc.getNumberOfPages()).toBeGreaterThan(0);
  });

  it('omits notes by default, and includes them when asked', () => {
    const records = [game({ titleId: 'A', notes: 'A private note' })];
    const filters = { platforms: [], purchaseDateFrom: '', purchaseDateTo: '', search: '' };

    const withoutNotes = buildLibraryPdfDocument(records, filters).output();
    expect(withoutNotes).not.toContain('private note');

    const withNotes = buildLibraryPdfDocument(records, filters, { includeNotes: true }).output();
    expect(withNotes).toContain('private note');
  });
});
