// js/script.js : navigation behaviour (smooth scroll + scroll-spy)
document.addEventListener('DOMContentLoaded', () => {
  const links = Array.from(document.querySelectorAll('.topnav a'));
  const topbar = document.querySelector('.topbar');
  const getOffset = () => (topbar ? topbar.getBoundingClientRect().height : 64);

  // Smooth scroll for in-page anchors (links to other pages behave normally)
  links.forEach(link => {
    link.addEventListener('click', e => {
      const href = link.getAttribute('href') || '';
      if (!href.startsWith('#')) return;
      const target = document.getElementById(href.slice(1));
      if (!target) return;
      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - getOffset() + 6;
      window.scrollTo({ top, behavior: 'smooth' });
    });
  });

  // Scroll-spy: mark the nav link of the section currently under the header.
  // Content is rendered by projects.js after fetch(), so sections are queried on every update.
  function updateActiveLink() {
    const sections = Array.from(document.querySelectorAll('main section[id]'));
    if (!sections.length) return;
    const fromTop = window.scrollY + getOffset() + 10;
    let current = sections[0];
    for (const s of sections) if (s.offsetTop <= fromTop) current = s;
    links.forEach(l => l.classList.toggle('active', l.getAttribute('href') === `#${current.id}`));
  }

  function throttle(fn, wait) {
    let last = 0;
    return (...args) => {
      const now = Date.now();
      if (now - last >= wait) { last = now; fn(...args); }
    };
  }

  updateActiveLink();
  window.addEventListener('scroll', throttle(updateActiveLink, 100), { passive: true });
  window.addEventListener('resize', throttle(updateActiveLink, 250));
  window.addEventListener('projects:rendered', updateActiveLink);
});
