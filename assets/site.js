/* Header state, publication filters, Better Daily tabs, lite YouTube embeds. */
(function () {
  const head = document.querySelector('.site-head');
  if (head) {
    const hero = document.querySelector('.dark-top .hero');
    const f = () => { head.classList.toggle('scrolled', scrollY > 8); if (hero) head.classList.toggle('over', scrollY < hero.offsetHeight - 70); };
    f(); addEventListener('scroll', f, { passive: true }); addEventListener('resize', f);
  }

  // ---------- publications ----------
  const list = document.getElementById('pub-list');
  if (list) {
    const q = document.getElementById('pub-q'), type = document.getElementById('pub-type'), topic = document.getElementById('pub-topic');
    const out = document.getElementById('pub-count'), empty = document.getElementById('pub-empty');
    const roleBtns = [...document.querySelectorAll('[data-role-filter]')];
    let role = 'all';
    const items = [...list.querySelectorAll('li[data-year]')].map(li => ({ li, text: li.textContent.toLowerCase(), role: li.dataset.role, type: li.dataset.type, topics: li.dataset.topics.split('|') }));
    const moreP = document.getElementById('pub-more'), yearBtns = [...document.querySelectorAll('.yearbars button')];
    let year = '', expanded = false; const CLIP = 12;
    function apply() {
      const s = q.value.trim().toLowerCase(); let n = 0, shown = 0;
      const filtered = !!(s || role !== 'all' || type.value || topic.value || year);
      const limit = filtered || expanded ? Infinity : CLIP;
      for (const it of items) {
        const ok = (!s || it.text.includes(s)) && (role === 'all' || it.role === role) && (!type.value || it.type === type.value) && (!topic.value || it.topics.includes(topic.value)) && (!year || it.li.dataset.year === year);
        if (ok) n++;
        const vis = ok && shown < limit; if (vis) shown++;
        it.li.hidden = !vis;
      }
      list.querySelectorAll('.year-group').forEach(g => { g.hidden = !g.querySelector('li[data-year]:not([hidden])'); });
      out.textContent = !filtered ? (expanded ? `All ${n} papers, newest first` : `The ${shown} most recent of ${n} papers`) : `${n} of ${items.length} papers` + (year ? ` from ${year}` : '');
      empty.hidden = n !== 0;
      if (moreP) moreP.hidden = filtered || expanded;
    }
    moreP?.querySelector('button').addEventListener('click', () => { expanded = true; apply(); });
    yearBtns.forEach(b => b.addEventListener('click', () => {
      year = year === b.dataset.year ? '' : b.dataset.year;
      yearBtns.forEach(x => x.setAttribute('aria-pressed', String(x.dataset.year === year))); apply();
    }));
    q.addEventListener('input', apply); type.addEventListener('change', apply); topic.addEventListener('change', apply);
    roleBtns.forEach(b => b.addEventListener('click', () => { role = b.dataset.roleFilter; roleBtns.forEach(x => x.setAttribute('aria-pressed', String(x === b))); apply(); }));
    document.getElementById('pub-reset')?.addEventListener('click', () => { q.value = ''; type.value = ''; topic.value = ''; year = ''; yearBtns.forEach(x => x.setAttribute('aria-pressed', 'false')); roleBtns[0].click(); });
    apply();
  }

  // ---------- tabs (research areas, Better Daily) ----------
  document.querySelectorAll('[role=tablist]').forEach(tl => {
    const tabs = [...tl.querySelectorAll('[role=tab]')], useHash = !tl.hasAttribute('data-nohash');
    const show = (id, focus) => {
      tabs.forEach(t => { const on = t.getAttribute('aria-controls') === id; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); if (on && tl.scrollWidth > tl.clientWidth) t.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); });
      tabs.forEach(t => { const p = document.getElementById(t.getAttribute('aria-controls')); if (p) p.hidden = p.id !== id; });
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => { const id = t.getAttribute('aria-controls'); show(id); if (useHash) history.replaceState(null, '', '#' + id); });
      t.addEventListener('keydown', e => {
        const d = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 0; if (!d) return;
        const n = tabs[(i + d + tabs.length) % tabs.length]; show(n.getAttribute('aria-controls'), true); e.preventDefault();
      });
    });
    const start = location.hash.slice(1);
    if (useHash) show(tabs.some(t => t.getAttribute('aria-controls') === start) ? start : tabs[0].getAttribute('aria-controls'));
  });
  document.querySelectorAll('.rx-more').forEach(b => b.addEventListener('click', () => {
    const p = b.closest('[role=tabpanel]'), open = p.classList.toggle('open');
    b.textContent = open ? 'Show fewer' : `Show all ${b.dataset.n} papers`;
  }));
  // long reference lists: first few, then the rest on request
  document.querySelectorAll('ul.clip').forEach(ul => {
    const n = +ul.dataset.clip || 5, lis = [...ul.children]; if (lis.length <= n + 1) return;
    lis.slice(n).forEach(li => li.classList.add('clipped'));
    const b = document.createElement('button'); b.type = 'button'; b.className = 'clip-more'; b.textContent = `Show ${lis.length - n} more`;
    b.addEventListener('click', () => { lis.forEach(li => li.classList.remove('clipped')); b.remove(); });
    ul.after(b);
  });

  // ---------- lite YouTube ----------
  document.querySelectorAll('.vid button[data-id]').forEach(b => b.addEventListener('click', () => {
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.id}?autoplay=1&rel=0`;
    f.title = b.dataset.title; f.allow = 'autoplay; encrypted-media; picture-in-picture'; f.allowFullscreen = true;
    b.replaceWith(f);
  }));
})();
