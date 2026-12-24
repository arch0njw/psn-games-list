import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { GameRecord } from '@psn-library/shared';

export interface LibraryPdfFilters {
  platforms: string[];
  purchaseDateFrom: string;
  purchaseDateTo: string;
  search: string;
}

export interface LibraryPdfOptions {
  /** Notes can be long and personal — off by default; the caller opts in. */
  includeNotes?: boolean;
}

/** Describes the active filters for the PDF header, or "All games" when none
 * are active — so the exported file still makes sense if printed later, away
 * from the app's own filter UI. */
export function describeFilters(filters: LibraryPdfFilters): string {
  const parts: string[] = [];
  if (filters.platforms.length > 0) {
    parts.push(`Platform: ${filters.platforms.join(', ')}`);
  }
  if (filters.purchaseDateFrom || filters.purchaseDateTo) {
    parts.push(`Purchased: ${filters.purchaseDateFrom || 'any'} to ${filters.purchaseDateTo || 'any'}`);
  }
  if (filters.search) {
    parts.push(`Search: "${filters.search}"`);
  }
  return parts.length > 0 ? parts.join('  |  ') : 'All games';
}

/** Builds a black-and-white, print-friendly PDF of the given (already
 * filtered/sorted) records. Deliberately leaves out cover art: this is a
 * list to print, not a gallery, and images would be the only thing on the
 * page not black-on-white. Split out from `exportLibraryPdf` so tests can
 * inspect the built document without also triggering `doc.save()`'s
 * browser-download side effect (which, under Node/jsdom, falls back to
 * writing a real file to disk). */
export function buildLibraryPdfDocument(
  records: GameRecord[],
  filters: LibraryPdfFilters,
  options: LibraryPdfOptions = {},
): jsPDF {
  const { includeNotes = false } = options;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt' });

  doc.setTextColor(0, 0, 0);
  doc.setFontSize(16);
  doc.text('PSN Game Library', 40, 40);

  doc.setFontSize(10);
  doc.text(describeFilters(filters), 40, 58);
  doc.text(`Generated ${new Date().toLocaleDateString()} — ${records.length} game${records.length === 1 ? '' : 's'}`, 40, 72);

  autoTable(doc, {
    startY: 90,
    head: [['Name', 'Purchase date', 'Played', ...(includeNotes ? ['Notes'] : [])]],
    body: records.map((record) => [
      record.name,
      record.purchaseDate ? new Date(record.purchaseDate).toLocaleDateString() : '—',
      record.played ? 'Yes' : 'No',
      ...(includeNotes ? [record.notes || '—'] : []),
    ]),
    theme: 'plain',
    styles: {
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.5,
    },
    headStyles: {
      textColor: [0, 0, 0],
      fillColor: [255, 255, 255],
      fontStyle: 'bold',
      lineWidth: 0.5,
    },
    // No alternating row shading — stays printer-friendly on a plain white
    // page instead of burning ink/toner on a background color.
    alternateRowStyles: { fillColor: [255, 255, 255] },
  });

  return doc;
}

/** Builds the PDF and triggers a browser download. */
export function exportLibraryPdf(records: GameRecord[], filters: LibraryPdfFilters, options?: LibraryPdfOptions): void {
  const doc = buildLibraryPdfDocument(records, filters, options);
  doc.save(`psn-game-library-${new Date().toISOString().slice(0, 10)}.pdf`);
}
