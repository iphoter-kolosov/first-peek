const key = 'first-peek-demo-v1';
export const loadConfig = async () => (await fetch('./booth.json')).json();
export function startRetries() {}
export const pending = () => 0;
export function abandonRun() {}

function today() {
  const day = new Date().toDateString();
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (data?.day === day && Array.isArray(data.rows)) return data;
  } catch { /* Missing access or corrupt data. */ }
  return { day, rows: [] };
}

export function saveRun({ id, name }, { score, medianMs }) {
  const data = today();
  data.rows.push({ id, name, score, medianMs });
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    return { error: 'Could not save this score in this browser.' };
  }
  return { rank: 1 + data.rows.filter(row => row.score > score).length };
}

export function watchBoard(draw) {
  function refresh() {
    const { rows } = today();
    const latest = rows.at(-1);
    const top = rows.sort((a, b) => b.score - a.score).slice(0, 10);
    draw({ top, latest });
  }
  addEventListener('storage', event => {
    if (event.key === key || event.key === null) refresh();
  });
  addEventListener('pageshow', refresh);
  refresh();
}
