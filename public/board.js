const $ = (id) => document.getElementById(id);
const config = await (await fetch('/api/config')).json();
$('title').textContent = config.title;
document.documentElement.style.setProperty('--accent', config.accent);

function draw({ top, latest }) {
  $('rows').replaceChildren(...top.map((r, i) => {
    const li = document.createElement('li');
    if (r.id === latest?.id) li.className = 'new';
    for (const [tag, text] of [['span', i + 1], ['b', r.name], ['span', r.medianMs == null ? '' : `${r.medianMs} ms`], ['em', r.score]]) {
      li.append(Object.assign(document.createElement(tag), { textContent: text }));
    }
    return li;
  }));
  if (!top.length) $('note').textContent = 'No runs yet today. First place is open.';
  else if (latest) $('note').textContent = `Last run: ${latest.name}, ${latest.score}`;
  else if ($('note').textContent.startsWith('No runs')) $('note').textContent = '';
}
// EventSource reconnects by itself after the server restarts.
new EventSource('/api/stream').onmessage = (e) => draw(JSON.parse(e.data));
