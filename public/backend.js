const QUEUE = 'first-peek-unsent';

// A result is kept in the browser until the server has confirmed it, so a server restart loses nothing.
const unsent = () => { try { return JSON.parse(localStorage.getItem(QUEUE)) ?? []; } catch { return []; } };
const keep = (list) => localStorage.setItem(QUEUE, JSON.stringify(list.slice(-200)));
async function deliver({ path, body }) {
  const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(4000) });
  if (res.status >= 500) throw new Error('server');
  const value = res.ok ? await res.json() : null; // 4xx will never succeed, so it is not retried
  keep(unsent().filter((i) => i.body.id !== body.id));
  return value;
}
async function send(path, body) {
  keep([...unsent(), { path, body }]);
  try { return await deliver({ path, body }); } catch { return null; }
}
export function startRetries() {
  setInterval(async () => {
    for (const item of unsent()) try { await deliver(item); } catch { return; }
  }, 5000);
}

export const pending = () => unsent().length;
export const loadConfig = async () => (await fetch('/api/config')).json();
export const abandonRun = (id) => send('/api/abandoned', { id });
export const saveRun = ({ id, name, run }) => send('/api/runs', { id, name, seed: run.seed, clicks: run.clicks });

export function watchBoard(draw) {
  // EventSource reconnects by itself after the server restarts.
  new EventSource('/api/stream').onmessage = (e) => draw(JSON.parse(e.data));
}
