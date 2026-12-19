// ─────────────────────────────────────────────────────────────
// >>> CONFIG: Google Sheet published as CSV <<<
// In the sheet: File → Share → Publish to web → "Events" → CSV → Publish.
// Paste that link between the quotes. The page fetches it every time it
// loads, so edits in the sheet appear without rebuilding.
// Empty = no events are shown.
export const SHEET_CSV_URL = '';
// ─────────────────────────────────────────────────────────────

export type EventRow = {
  nameEn: string; nameRu: string;
  descEn: string; descRu: string;
  type: 'Daily' | 'Weekly' | 'One-time';
  days: string;   // Weekly: "Tue, Fri"
  date: string;   // One-time: DD/MM/YYYY
  start: string;  // 17:00
  end: string;    // 18:30 (optional)
  place: string;
  maps: string;
  active: boolean;
};

// Column headers expected in the sheet (row 1), in any order
const COLS: Record<string, keyof EventRow> = {
  'name en': 'nameEn', 'name ru': 'nameRu',
  'description en': 'descEn', 'description ru': 'descRu',
  'type': 'type', 'days': 'days', 'date': 'date',
  'start': 'start', 'end': 'end', 'place': 'place',
  'maps link': 'maps', 'active': 'active',
};

function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}

export function rowsFromCsv(text: string): EventRow[] {
  const [head, ...body] = parseCsv(text);
  const keys = head.map(h => COLS[h.trim().toLowerCase()]);
  return body.map(cells => {
    const r: Record<string, string> = {};
    keys.forEach((k, i) => { if (k) r[k] = (cells[i] ?? '').trim(); });
    const t = (r.type || '').toLowerCase();
    return {
      nameEn: r.nameEn || '', nameRu: r.nameRu || '',
      descEn: r.descEn || '', descRu: r.descRu || '',
      type: t.startsWith('d') ? 'Daily' : t.startsWith('o') ? 'One-time' : 'Weekly',
      days: r.days || '', date: r.date || '', start: r.start || '', end: r.end || '',
      place: r.place || '', maps: /^https:\/\//.test(r.maps || '') ? r.maps : '',
      active: !/^(no|false|0|n)$/i.test(r.active || 'yes'),
    } as EventRow;
  }).filter(e => e.active && e.nameEn);
}

export async function loadEvents(): Promise<{rows: EventRow[]; isSample: boolean}> {
  if (SHEET_CSV_URL) {
    try {
      const res = await fetch(SHEET_CSV_URL, {cache: 'no-store'});
      if (res.ok) return {rows: rowsFromCsv(await res.text()), isSample: false};
    } catch { /* fall back to sample */ }
  }
  return {rows: rowsFromCsv(SAMPLE_CSV), isSample: false};
}

// Empty until the real programme is added to the Google Sheet (row 1 = the column names above)
export const SAMPLE_CSV = `Name EN,Name RU,Description EN,Description RU,Type,Days,Date,Start,End,Place,Maps link,Active
`;
