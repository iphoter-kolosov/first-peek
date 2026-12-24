import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const pad = (n) => String(n).padStart(2, '0');
export const localDay = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

function validRow(row) {
  return typeof row?.id === 'string' && row.id.length > 0 && Number.isFinite(row.ts)
    && typeof row.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.day)
    && (row.kind === 'abandoned' || (row.kind === 'run' && Number.isFinite(row.score)
      && (row.medianMs == null || Number.isFinite(row.medianMs))));
}

// Append-only log, one JSON object per line.
export class Store {
  constructor(dir) {
    mkdirSync(dir, { recursive: true });
    this.file = join(dir, 'runs.jsonl');
    this.rows = [];
    this.ids = new Set();
    this.skipped = 0;
    if (!existsSync(this.file)) return;
    const text = readFileSync(this.file, 'utf8');
    for (const line of text.split('\n')) {
      if (!line) continue;
      let row;
      try { row = JSON.parse(line); } catch { this.skipped++; continue; }
      if (validRow(row)) this.#keep(row);
      else this.skipped++;
    }
    if (text && !text.endsWith('\n')) appendFileSync(this.file, '\n');
  }

  #keep(row) { this.rows.push(row); this.ids.add(row.id); }

  add(row) {
    if (this.ids.has(row.id)) return false;
    appendFileSync(this.file, JSON.stringify(row) + '\n');
    this.#keep(row);
    return true;
  }

  top(day, n = 10) {
    return this.rows.filter((r) => r.kind === 'run' && r.day === day)
      .sort((a, b) => b.score - a.score || a.ts - b.ts).slice(0, n);
  }

  rank(row) {
    return 1 + this.rows.filter((r) => r.kind === 'run' && r.day === row.day && r.score > row.score).length;
  }

  report() {
    const days = {};
    for (const r of this.rows) {
      const d = (days[r.day] ??= { finished: 0, abandoned: 0, byHour: {}, medians: [], topScore: 0 });
      if (r.kind === 'abandoned') { d.abandoned++; continue; }
      d.finished++;
      const h = pad(new Date(r.ts).getHours());
      d.byHour[h] = (d.byHour[h] ?? 0) + 1;
      if (r.medianMs != null) d.medians.push(r.medianMs);
      d.topScore = Math.max(d.topScore, r.score);
    }
    return Object.entries(days).map(([day, { medians, ...d }]) => {
      medians.sort((a, b) => a - b);
      return { day, ...d, typicalReactionMs: medians[medians.length >> 1] ?? null };
    });
  }
}
