// ─────────────────────────────────────────────────────────────
// >>> CONFIG: Google Sheet published as CSV <<<
// In the sheet: File → Share → Publish to web → "Events" → CSV → Publish.
// Paste that link between the quotes. The page fetches it every time it
// loads, so edits in the sheet appear without rebuilding.
// Empty = no events are shown.
export const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQdePvvk5RTAmFZRabEQccMj1-CPf-Bu4RJ8QgoHq20OrcL2MVpuCRy810kQMzoeddxST2AknQw3rvb/pub?gid=0&single=true&output=csv';
// ─────────────────────────────────────────────────────────────

export type EventRow = {
  nameEn: string; nameRu: string;
  descEn: string; descRu: string;
  type: 'Daily' | 'Weekly' | 'One-time';
  days: string;   // Weekly: "Tue, Fri"
  date: string;   // DD/MM/YYYY. One-time: the day; Daily: first day (optional)
  start: string;  // 17:00
  end: string;    // 18:30 (optional)
  place: string;
  maps: string;
  active: boolean;
  lang: '' | 'en' | 'ru'; // shown only in this version of the page; '' = both
  // not from the sheet: one programme held once per language (see joinLanguages in events.ts)
  sessions?: {start: string; end: string; lang: 'en' | 'ru'}[];
};

// Column headers expected in the sheet (row 1), in any order
const COLS: Record<string, keyof EventRow> = {
  'name en': 'nameEn', 'name ru': 'nameRu',
  'description en': 'descEn', 'description ru': 'descRu',
  'type': 'type', 'days': 'days', 'date': 'date',
  'start': 'start', 'end': 'end', 'place': 'place',
  'maps link': 'maps', 'active': 'active', 'language': 'lang',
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

// Sheet formula errors / pending translations count as empty (the page then falls back to English)
const clean = (v: string) => {
  const t = (v ?? '').trim();
  return /^#[A-Z/!?0-9]+[!?]?$/.test(t) || /^(loading\.\.\.|caricamento.*)$/i.test(t) ? '' : t;
};
// "9:00" / "17:00:00" → "09:00" / "17:00", so times sort and read the same
const hhmm = (v: string) => {
  const m = v.match(/^(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?$/);
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : v;
};

// Titles look the same however they are typed in the sheet: "🌺BHAKTI YOGA    PROGRAM 🌺" → "🌺 Bhakti Yoga Program".
// One emoji at the start is kept, all others go. English gets Title Case; Russian, which doesn't
// use it, gets a capital first letter and loses ALL CAPS.
const EMOJI = /(?:\p{RI}{2}|\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]*(?:\u200D\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]*)*)/gu;
const SMALL_WORDS = /^(a|an|and|at|by|for|from|in|of|on|or|the|to|with)$/;
const capital = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
export function tidyTitle(raw: string, l: 'en' | 'ru'): string {
  const first = raw.match(EMOJI)?.[0] ?? '';
  const emoji = first && raw.trimStart().startsWith(first) ? first : '';
  const text = raw.replace(EMOJI, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return raw;
  const upper = text.match(/\p{Lu}/gu)?.length ?? 0, lower = text.match(/\p{Ll}/gu)?.length ?? 0;
  const shouted = upper > lower;
  const base = shouted ? text.toLowerCase() : text;
  let i = 0;
  const title = l === 'ru'
    ? base.replace(/\p{L}/u, c => c.toUpperCase())
    : base.replace(/[\p{L}\p{M}\p{N}'’]+/gu, (w, at: number) => {
        const small = SMALL_WORDS.test(w.toLowerCase()) && base[at - 1] !== '&'; // "Q&A"
        return i++ > 0 && small ? w.toLowerCase() : capital(w);
      });
  return emoji ? `${emoji} ${title}` : title;
}

export function rowsFromCsv(text: string): EventRow[] {
  const [head = [], ...body] = parseCsv(text.replace(/^\uFEFF/, ''));
  const keys = head.map(h => COLS[h.trim().toLowerCase()]);
  return body.map(cells => {
    const r: Record<string, string> = {};
    keys.forEach((k, i) => { if (k) r[k] = clean(cells[i]); });
    r.start = hhmm(r.start || ''); r.end = hhmm(r.end || '');
    const t = (r.type || '').toLowerCase();
    const l = (r.lang || '').toLowerCase();
    return {
      nameEn: tidyTitle(r.nameEn || '', 'en'), nameRu: tidyTitle(r.nameRu || '', 'ru'),
      descEn: r.descEn || '', descRu: r.descRu || '',
      type: t.startsWith('d') ? 'Daily' : t.startsWith('o') ? 'One-time' : 'Weekly',
      days: r.days || '', date: r.date || '', start: r.start || '', end: r.end || '',
      place: r.place || '', maps: /^https:\/\//.test(r.maps || '') ? r.maps : '',
      active: !/^(no|false|0|n)$/i.test(r.active || 'yes'),
      lang: /^(en|english)\b/.test(l) ? 'en' : /^(ru|russian)\b/.test(l) ? 'ru' : '',
    } as EventRow;
  }).filter(e => e.active && e.nameEn);
}

// ok = false when the sheet could not be reached: the page must then not claim that there are no meetings
export async function loadEvents(): Promise<{rows: EventRow[]; isSample: boolean; ok: boolean}> {
  if (SHEET_CSV_URL) {
    try {
      // A fresh query string on every load skips any cached copy (browser, proxy or Google's)
      const url = new URL(SHEET_CSV_URL);
      url.searchParams.set('_', String(Date.now()));
      const res = await fetch(url, {cache: 'no-store'});
      if (res.ok) return {rows: rowsFromCsv(await res.text()), isSample: false, ok: true};
    } catch { /* offline or blocked */ }
    return {rows: [], isSample: false, ok: false};
  }
  return {rows: rowsFromCsv(SAMPLE_CSV), isSample: false, ok: true};
}

// Empty until the real programme is added to the Google Sheet (row 1 = the column names above)
export const SAMPLE_CSV = `Name EN,Name RU,Description EN,Description RU,Type,Days,Date,Start,End,Place,Maps link,Active,Language
`;
