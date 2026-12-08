// js/content.js : fills every <div data-content="NAME"> from data/NAME.json
// (publications, seminars, conferences, background).
// Load AFTER js/projects.js: it reuses the el() helper defined there.
// DOM nodes / textContent only (no innerHTML), same convention as projects.js.
//
// JSON shape, either a flat list or named groups:
//   { "entries": [ ... ] }  or  { "groups": [ { "heading": "...", "entries": [ ... ] } ] }
// Entry fields (all optional except title):
//   date, title, text, authors[], venue, badges[] (string or { label, url }), featured (bool)
// A top-level "highlightAuthor" is shown in bold wherever it appears in authors[].

// A badge is a plain string, or { label, url } to make it a link (https only).
function badge(b) {
  if (typeof b === 'string') return el('span', { class: 'pill', text: b });
  return /^https:\/\//.test(b.url)
    ? el('a', { class: 'pill', href: b.url, target: '_blank', rel: 'noopener noreferrer', text: b.label })
    : el('span', { class: 'pill', text: b.label });
}

function renderEntry(e, me) {
  const body = [el('strong', { text: e.title })];

  if (e.authors && e.authors.length) {
    const authors = el('p', { class: 'authors' });
    e.authors.forEach((name, i) => {
      authors.append(name === me ? el('b', { text: name }) : document.createTextNode(name));
      if (i < e.authors.length - 1) authors.append(document.createTextNode(', '));
    });
    body.push(authors);
  }

  const line = e.venue || e.text;
  if (line || (e.badges && e.badges.length)) {
    const p = el('p', { class: e.venue ? 'venue' : '' });
    if (line) p.append(document.createTextNode(line));
    (e.badges || []).forEach(b => p.append(badge(b)));
    body.push(p);
  }

  return el('li', { class: 'entry' + (e.featured ? ' entry--featured' : '') }, [
    el('span', { class: 'entry-date', text: e.date || '' }),
    el('div', { class: 'entry-body' }, body)
  ]);
}

function renderEntryList(entries, me) {
  return el('ul', { class: 'entries' }, entries.map(e => renderEntry(e, me)));
}

function renderContent(root, data) {
  const me = data.highlightAuthor || null;
  const nodes = data.groups
    ? data.groups.flatMap(g => [el('h3', { class: 'sub', text: g.heading }), renderEntryList(g.entries, me)])
    : [renderEntryList(data.entries, me)];
  root.replaceChildren(...nodes);
}

document.addEventListener('DOMContentLoaded', async () => {
  const roots = document.querySelectorAll('[data-content]');
  await Promise.all([...roots].map(async root => {
    const url = `data/${root.dataset.content}.json`;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url} returned HTTP ${res.status}`);
      renderContent(root, await res.json());
    } catch (err) {
      console.error(err);
      root.textContent = `Could not load ${root.dataset.content}: ${err.message}`;
    }
  }));
  // script.js listens for this to recompute section positions for the scroll-spy
  window.dispatchEvent(new Event('projects:rendered'));
});
