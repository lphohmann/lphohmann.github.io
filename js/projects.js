// js/projects.js : renders the language/library filter + project tiles (index.html)
// and project detail pages (project.html) from data/projects.json.
// DOM nodes / textContent only (no innerHTML), except the README, which is sanitized first.

const GITHUB = 'https://github.com/';
const RAW = 'https://raw.githubusercontent.com/';

let DATA = null;
const skillColor = new Map();   // skill name -> colour
const selected = new Set();     // skills currently used as a filter

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v);
  }
  (Array.isArray(children) ? children : [children]).forEach(c => c && node.append(c));
  return node;
}

async function loadData() {
  const url = 'data/projects.json';
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} returned HTTP ${res.status}. Is the data/ folder in the site root?`);
  const data = await res.json();
  data.skills.forEach(s => skillColor.set(s.name, s.color));
  return data;
}

const projectsUsing = skill => DATA.projects.filter(p => p.tags.includes(skill));

// ---------- skill tags (filter) ----------
function tag(name, count = null) {
  const color = skillColor.get(name) || '#7f8c8d';
  const node = el('button', {
    class: 'tag', type: 'button', style: `--c:${color}`,
    'data-skill': name, 'aria-pressed': 'false'
  }, [document.createTextNode(name)]);
  if (count !== null) node.append(el('span', { class: 'count', text: String(count) }));
  if (count === 0) { node.setAttribute('disabled', ''); node.classList.add('tag--empty'); }
  return node;
}

function applyFilter() {
  // reflect the selection on every tag button (filter row and tiles)
  document.querySelectorAll('button.tag[data-skill]').forEach(b =>
    b.setAttribute('aria-pressed', String(selected.has(b.dataset.skill))));

  // highlight projects that use ALL selected skills (AND), dim the rest
  let matches = 0;
  document.querySelectorAll('.project[data-tags]').forEach(card => {
    const tags = card.dataset.tags.split('|');
    // every() on an empty selection is true, so only count a hit when something is selected
    const hit = selected.size > 0 && [...selected].every(s => tags.includes(s));
    card.classList.toggle('match', hit);
    card.classList.toggle('dim', selected.size > 0 && !hit);
    if (hit) matches++;
  });

  const status = document.getElementById('filter-status');
  const clear = document.getElementById('filter-clear');
  if (status) {
    const names = [...selected].join(' + ');
    status.textContent = !selected.size ? ''
      : matches === 0 ? `No project uses ${names} together`
      : `${matches} project${matches === 1 ? '' : 's'} use${matches === 1 ? 's' : ''} ${names}`;
  }
  if (clear) clear.hidden = selected.size === 0;
}

// ---------- index.html ----------
function renderSkills(root) {
  root.replaceChildren(...DATA.skills.map(s => tag(s.name, projectsUsing(s.name).length)));
}

// Collapsed: title + a "click" cue. Open: summary, tags, links.
// Click anywhere on the tile to open/close it (links and tags keep their own behaviour).
function projectCard(p) {
  const detail = `project.html?id=${encodeURIComponent(p.id)}`;
  const panelId = `details-${p.id}`;
  return el('article', { class: 'project', 'data-tags': p.tags.join('|'), style: `--tile:${p.color}` },
    el('div', { class: 'project-inner' }, [
      el('h4', {},
        el('button', { class: 'tile-toggle', type: 'button', 'aria-expanded': 'false', 'aria-controls': panelId, text: p.title })
      ),
      el('div', { class: 'details', id: panelId },
        el('div', { class: 'details-inner' }, [
          el('p', { class: 'summary', text: p.summary }),
          p.tags.length ? el('div', { class: 'tag-list' }, p.tags.map(t => tag(t))) : null,
          el('p', { class: 'card-links' }, [
            el('a', { href: GITHUB + p.repo, target: '_blank', rel: 'noopener noreferrer', text: 'Code on GitHub ↗' }),
            el('a', { href: detail, text: 'Project page' })
          ])
        ])
      ),
      el('span', { class: 'tile-cue', 'aria-hidden': 'true' })
    ])
  );
}

function renderProjects(root) {
  root.replaceChildren(el('div', { class: 'grid' }, DATA.projects.map(projectCard)));
  applyFilter();
}

function setTileOpen(card, open) {
  card.classList.toggle('open', open);
  card.querySelector('.tile-toggle').setAttribute('aria-expanded', String(open));
}
function closeAllTiles() {
  document.querySelectorAll('.project.open').forEach(c => setTileOpen(c, false));
}

// One delegated click handler for everything on the index page.
document.addEventListener('click', e => {
  // 1) skill tag (in the filter row or inside a tile): toggle the filter
  const tagBtn = e.target.closest('button.tag[data-skill]');
  if (tagBtn) {
    const s = tagBtn.dataset.skill;
    selected.has(s) ? selected.delete(s) : selected.add(s);
    applyFilter();
    return;
  }
  if (e.target.closest('#filter-clear')) { selected.clear(); applyFilter(); return; }

  // 2) real links keep their normal behaviour (GitHub, project page)
  if (e.target.closest('a')) return;

  // 3) click outside any tile closes the open one
  const card = e.target.closest('.project');
  if (!card) { closeAllTiles(); return; }

  // 4) otherwise a click anywhere on the tile toggles it (unless the visitor is selecting text)
  if (String(window.getSelection()).length > 0) return;
  const willOpen = !card.classList.contains('open');
  closeAllTiles();
  setTileOpen(card, willOpen);
});

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const open = document.querySelector('.project.open');
  if (!open) return;
  setTileOpen(open, false);
  open.querySelector('.tile-toggle').focus();
});

// ---------- project.html: detail page ----------
async function fetchReadme(repo) {
  // HEAD resolves to the default branch, so main vs master does not matter
  const res = await fetch(`${RAW}${repo}/HEAD/README.md`);
  return res.ok ? { md: await res.text(), repo } : null;
}

function renderReadme(container, { md, repo }) {
  const rawBase = `${RAW}${repo}/HEAD/`;
  const blobBase = `${GITHUB}${repo}/blob/HEAD/`;
  const tpl = document.createElement('template');
  tpl.innerHTML = DOMPurify.sanitize(marked.parse(md));
  tpl.content.querySelectorAll('img[src]').forEach(img => {
    const src = img.getAttribute('src');
    if (!/^(https?:|data:)/.test(src)) img.setAttribute('src', new URL(src, rawBase).href);
  });
  tpl.content.querySelectorAll('a[href]').forEach(a => {
    const href = a.getAttribute('href');
    if (!href.startsWith('#')) {
      if (!/^(https?:|mailto:)/.test(href)) a.setAttribute('href', new URL(href, blobBase).href);
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
    }
  });
  container.replaceChildren(tpl.content);
  if (window.hljs) container.querySelectorAll('pre code').forEach(b => hljs.highlightElement(b));
}

async function renderDetail(root) {
  const id = new URLSearchParams(location.search).get('id');
  const p = DATA.projects.find(x => x.id === id);
  if (!p) {
    root.replaceChildren(el('p', { text: 'Project not found.' }), el('a', { href: 'index.html#projects', text: '← Back to projects' }));
    return;
  }
  document.title = `${p.title} | Lennart Hohmann`;
  root.style.setProperty('--tile', p.color);

  const snippets = (p.snippets || []).map(s =>
    el('figure', { class: 'snippet' }, [
      el('figcaption', { text: s.title }),
      el('pre', {}, el('code', { class: `language-${s.language}`, text: s.code }))
    ])
  );
  const readmeBox = el('div', { class: 'readme markdown', text: 'Loading README from GitHub…' });

  root.replaceChildren(...[
    el('a', { class: 'back', href: 'index.html#projects', text: '← All projects' }),
    el('h1', { text: p.title }),
    el('p', { class: 'lead', text: p.summary }),
    el('p', {}, el('a', { class: 'button', href: GITHUB + p.repo, target: '_blank', rel: 'noopener noreferrer', text: 'View repository on GitHub ↗' })),
    snippets.length ? el('h2', { text: 'Key code' }) : null,
    ...snippets,
    el('h2', { text: 'README' }),
    readmeBox
  ].filter(Boolean));

  if (window.hljs) root.querySelectorAll('.snippet code').forEach(b => hljs.highlightElement(b));

  try {
    const readme = await fetchReadme(p.repo);
    if (readme) renderReadme(readmeBox, readme);
    else readmeBox.textContent = 'No README found in this repository.';
  } catch {
    readmeBox.textContent = 'Could not load the README. See the repository on GitHub instead.';
  }
}

// ---------- bootstrap ----------
document.addEventListener('DOMContentLoaded', async () => {
  const skillsRoot = document.getElementById('skills-root');
  const listRoot = document.getElementById('projects-root');
  const detailRoot = document.getElementById('project-detail');
  if (!listRoot && !detailRoot) return;
  try {
    DATA = await loadData();
    if (skillsRoot) renderSkills(skillsRoot);
    if (listRoot) renderProjects(listRoot);
    if (detailRoot) await renderDetail(detailRoot);
    window.dispatchEvent(new Event('projects:rendered'));
  } catch (err) {
    console.error(err);
    (listRoot || detailRoot).textContent = `Could not load projects: ${err.message}`;
  }
});
