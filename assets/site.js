/* Header state, publication filters, Better Daily tabs, lite YouTube embeds. */
(function () {
  const head = document.querySelector('.site-head');
  if (head) { const f = () => head.classList.toggle('scrolled', scrollY > 8); f(); addEventListener('scroll', f, { passive: true }); }

  // ---------- publications ----------
  const list = document.getElementById('pub-list');
  if (list) {
    const q = document.getElementById('pub-q'), type = document.getElementById('pub-type'), topic = document.getElementById('pub-topic');
    const out = document.getElementById('pub-count'), empty = document.getElementById('pub-empty');
    const roleBtns = [...document.querySelectorAll('[data-role-filter]')];
    let role = 'all';
    const items = [...list.querySelectorAll('li[data-year]')].map(li => ({ li, text: li.textContent.toLowerCase(), role: li.dataset.role, type: li.dataset.type, topics: li.dataset.topics.split('|') }));
    function apply() {
      const s = q.value.trim().toLowerCase(); let n = 0;
      for (const it of items) {
        const ok = (!s || it.text.includes(s)) && (role === 'all' || it.role === role) && (!type.value || it.type === type.value) && (!topic.value || it.topics.includes(topic.value));
        it.li.hidden = !ok; if (ok) n++;
      }
      list.querySelectorAll('.year-group').forEach(g => { g.hidden = !g.querySelector('li[data-year]:not([hidden])'); });
      out.textContent = n === items.length ? `All ${n} papers, newest first` : `Showing ${n} of ${items.length} papers`;
      empty.hidden = n !== 0;
    }
    q.addEventListener('input', apply); type.addEventListener('change', apply); topic.addEventListener('change', apply);
    roleBtns.forEach(b => b.addEventListener('click', () => { role = b.dataset.roleFilter; roleBtns.forEach(x => x.setAttribute('aria-pressed', String(x === b))); apply(); }));
    document.querySelectorAll('[data-topic-link]').forEach(a => a.addEventListener('click', () => { topic.value = a.dataset.topicLink; q.value = ''; apply(); }));
    document.getElementById('pub-reset')?.addEventListener('click', () => { q.value = ''; type.value = ''; topic.value = ''; roleBtns[0].click(); });
    apply();
  }

  // ---------- tabs (Better Daily) ----------
  const tabs = [...document.querySelectorAll('[role=tab]')];
  if (tabs.length) {
    const show = (id, focus) => {
      tabs.forEach(t => { const on = t.id === 'tab-' + id; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
      document.querySelectorAll('[role=tabpanel]').forEach(p => p.hidden = p.id !== id);
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => { const id = t.getAttribute('aria-controls'); show(id); history.replaceState(null, '', '#' + id); });
      t.addEventListener('keydown', e => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
        const n = tabs[(i + d + tabs.length) % tabs.length]; show(n.getAttribute('aria-controls'), true); e.preventDefault();
      });
    });
    const start = location.hash.slice(1);
    show(tabs.some(t => t.getAttribute('aria-controls') === start) ? start : tabs[0].getAttribute('aria-controls'));
  }

  // ---------- lite YouTube ----------
  document.querySelectorAll('.vid button[data-id]').forEach(b => b.addEventListener('click', () => {
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.id}?autoplay=1&rel=0`;
    f.title = b.dataset.title; f.allow = 'autoplay; encrypted-media; picture-in-picture'; f.allowFullscreen = true;
    b.replaceWith(f);
  }));
})();
