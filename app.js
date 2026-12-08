(function () {
  const S = window.SESSIONS, DAYS = window.DAYS;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ids
  S.forEach(s => {
    s.slot = `${s.date}-${s.start}`;
    s.id = `${s.date}_${s.start}_${s.room}`;
    s.text = [s.title, s.chair, s.panel, s.panelAbstract, ...s.papers.map(p => p.title + ' ' + p.presenters + ' ' + p.abstract)].join(' ').toLowerCase();
  });
  const byId = Object.fromEntries(S.map(s => [s.id, s]));

  // ---------- picks storage ----------
  const KEY = 'csaa2026picks';
  let picks = {};
  try { picks = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { picks = {}; }
  const save = () => { localStorage.setItem(KEY, JSON.stringify(picks)); renderPickCount(); };
  const isPicked = s => picks[s.slot] === s.id;
  function togglePick(id) {
    const s = byId[id];
    if (isPicked(s)) delete picks[s.slot]; else picks[s.slot] = id;
    save(); refreshPickState(); renderPicks();
  }

  // ---------- Sydney time ----------
  function sydneyNow() {
    const f = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Sydney', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
    const o = Object.fromEntries(f.formatToParts(new Date()).map(p => [p.type, p.value]));
    return { y: +o.year, m: +o.month, d: +o.day, min: (+o.hour) * 60 + (+o.minute) };
  }
  const now = sydneyNow();
  const todayDate = (now.y === 2026 && now.m === 12 && now.d >= 7 && now.d <= 10) ? now.d : null;
  const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };

  // ---------- search ----------
  const CHIPS = ['AI', 'queer', 'China', 'platform', 'gender', 'feminis', 'Indigenous', 'climate', 'archive', 'film', 'labour', 'migra', 'fandom', 'Palestin', 'universit', 'Japan', 'Hong Kong', 'game', 'music', 'race'];
  let query = '';
  const chipsEl = $('#chips');
  chipsEl.innerHTML = CHIPS.map(c => `<button class="chip" data-c="${esc(c)}">${esc(c.replace(/(feminis|migra|Palestin|universit)$/, m => m + '…'))}</button>`).join('');
  chipsEl.addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    const c = b.dataset.c;
    query = (query.toLowerCase() === c.toLowerCase()) ? '' : c;
    $('#q').value = query; applySearch();
  });
  $('#q').addEventListener('input', e => { query = e.target.value; applySearch(); });

  function matches(s) {
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    if (q.length <= 3) return new RegExp('\\b' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(s.text);
    return s.text.includes(q);
  }
  function hl(text) {
    const t = esc(text);
    const q = query.trim();
    if (!q) return t;
    const re = new RegExp('(' + esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
    return t.replace(re, '<mark>$1</mark>');
  }
  function applySearch() {
    document.querySelectorAll('.chip').forEach(b => b.classList.toggle('on', b.dataset.c.toLowerCase() === query.trim().toLowerCase()));
    const hits = S.filter(matches);
    $('#hits').textContent = query.trim() ? `${hits.length} of ${S.length} panels match — dimmed ones don’t` : `${S.length} panels · ${S.reduce((a, s) => a + s.papers.length, 0)} papers`;
    // per-day counts on tabs
    DAYS.forEach(d => {
      const tab = document.querySelector(`.daytab[data-d="${d.date}"] .cnt`);
      if (tab) tab.textContent = query.trim() ? ` · ${hits.filter(s => s.date === d.date).length} hits` : '';
    });
    renderDay();
  }

  // ---------- day tabs ----------
  let curDay = todayDate && todayDate >= 8 ? todayDate : (todayDate || 8);
  const tabs = $('#daytabs');
  tabs.innerHTML = DAYS.map(d => `<button class="daytab" role="tab" data-d="${d.date}">${esc(d.label)}${d.date === todayDate ? '<span class="today">TODAY</span>' : ''}<small>${esc(d.name)}<span class="cnt"></span></small></button>`).join('');
  tabs.addEventListener('click', e => { const b = e.target.closest('.daytab'); if (!b) return; curDay = +b.dataset.d; renderDay(); });

  function sessCard(s) {
    const picked = isPicked(s);
    return `<div class="sess ${picked ? 'picked' : ''} ${matches(s) ? '' : 'dim'}" data-id="${s.id}">
      <div class="meta"><span>Room ${s.room}</span><span>${esc(s.venue)}</span></div>
      <h4>${hl(s.title)}</h4>
      ${s.panel && s.panel.toLowerCase() !== s.title.toLowerCase() ? `<div class="panelname">Panel: ${hl(s.panel)}</div>` : ''}
      <div class="chair">Chair: ${hl(s.chair)}</div>
      <ol>${s.papers.map(p => `<li>${hl(p.title)}<span class="pr">${hl(p.presenters)}</span></li>`).join('')}</ol>
      <div class="acts">
        <button class="btn pick ${picked ? 'on' : ''}" data-pick="${s.id}">${picked ? '★ Picked' : '☆ Pick'}</button>
        <button class="btn ghost" data-open="${s.id}">Read abstracts</button>
      </div>
    </div>`;
  }

  function renderDay() {
    document.querySelectorAll('.daytab').forEach(b => b.classList.toggle('on', +b.dataset.d === curDay));
    const d = DAYS.find(x => x.date === curDay);
    const isToday = curDay === todayDate;
    let html = '<div class="tl">';
    if (d.venue) html += `<div class="row break"><div class="t">Venue</div><div class="what"><b>${esc(d.venue)}</b> — Pre-fix day for postgraduate &amp; early-career researchers</div></div>`;
    d.items.forEach(it => {
      const [a, b] = it.t.split('–');
      const nowCls = isToday && b && now.min >= toMin(a) && now.min < toMin(b) ? ' now' : '';
      if (it.type === 'parallel') {
        const list = S.filter(s => s.date === curDay && s.start === it.slot).sort((x, y) => x.room - y.room);
        const pid = picks[`${curDay}-${it.slot}`];
        const chosen = pid ? `<span class="chosen">★ ${esc(byId[pid].title)} · Room ${byId[pid].room}</span>` : '<span class="chosen none">No pick yet</span>';
        html += `<div class="row parallel${nowCls}"><div class="slot" data-slot="${curDay}-${it.slot}">
          <div class="slothead"><h3>${esc(it.t)} · Parallel Sessions (${list.length} rooms)${nowCls ? ' · <span style="color:var(--lime)">● NOW</span>' : ''}</h3>${chosen}</div>
          <div class="grid">${list.map(sessCard).join('')}</div></div></div>`;
      } else {
        const link = it.link ? ` <a href="#${it.link}">details →</a>` : '';
        html += `<div class="row ${it.type}${nowCls}"><div class="t">${esc(it.t)}</div><div class="what">${esc(it.label)}${it.where ? ` <small>${esc(it.where)}</small>` : ''}${it.detail ? `<small>${esc(it.detail)}</small>` : ''}${link}</div></div>`;
      }
    });
    html += '</div>';
    $('#day').innerHTML = html;
  }

  function refreshPickState() { renderDay(); if (!$('#modal').hidden && $('#modal').dataset.id) openSession($('#modal').dataset.id); }

  // ---------- modal ----------
  function openSession(id) {
    const s = byId[id], picked = isPicked(s);
    const day = DAYS.find(d => d.date === s.date);
    $('#modalBody').innerHTML = `
      <div class="m-meta">${esc(day.label)} · ${esc(s.start)}–${esc(s.end)} · Parallel Room ${s.room}: ${esc(s.venue)}</div>
      <h2>${hl(s.title)}</h2>
      <div class="m-meta">Chair: ${esc(s.chair)}</div>
      ${s.panel ? `<div class="panelbox"><b>Panel: ${hl(s.panel)}</b>${s.panelAbstract ? `<p>${hl(s.panelAbstract)}</p>` : ''}</div>` : ''}
      ${s.papers.map((p, i) => `<article><h3>${i + 1}. ${hl(p.title)}</h3><div class="pr">${hl(p.presenters)}</div>
        ${p.abstract ? `<p>${hl(p.abstract)}</p>` : '<p class="noabs">No abstract in the abstract booklet.</p>'}</article>`).join('')}
      <div class="acts"><button class="btn pick ${picked ? 'on' : ''}" data-pick="${s.id}">${picked ? '★ Picked for this slot' : '☆ Pick this panel'}</button></div>`;
    const m = $('#modal'); m.dataset.id = id; m.hidden = false; document.body.style.overflow = 'hidden';
  }
  function closeModal() { const m = $('#modal'); m.hidden = true; m.dataset.id = ''; document.body.style.overflow = ''; }
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.closest('.x')) closeModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

  document.addEventListener('click', e => {
    const p = e.target.closest('[data-pick]'); if (p) { togglePick(p.dataset.pick); return; }
    const o = e.target.closest('[data-open]'); if (o) { openSession(o.dataset.open); return; }
    const g = e.target.closest('[data-goto]');
    if (g) { const s = byId[g.dataset.goto]; curDay = s.date; renderDay(); closeModal(); setTimeout(() => { const el = document.querySelector(`.sess[data-id="${s.id}"]`); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 30); }
  });

  // ---------- keynotes / plenaries ----------
  $('#keynoteList').innerHTML = window.KEYNOTES.map(k => `<div class="card kn" id="${k.id}">
    <div><h3>${esc(k.name)}</h3><div class="ch">${esc(k.chair)}</div>
      <p class="ttl">${esc(k.title)}</p>${k.abstract.map(p => `<p>${esc(p)}</p>`).join('')}
      <details><summary>About the speaker</summary>${k.bio.map(p => `<p class="bio">${esc(p)}</p>`).join('')}</details></div>
    <div class="side">${esc(k.when)}<span>${esc(k.where)}</span></div></div>`).join('');
  $('#plenaryList').innerHTML = window.PLENARIES.map(k => `<div class="card kn" id="${k.id}">
    <div><h3>${esc(k.name)}</h3><div class="ch">${esc(k.people)}</div>
      ${k.abstract.map(p => `<p>${esc(p)}</p>`).join('')}
      <details open><summary>Speakers</summary><dl>${k.speakers.map(([n, d]) => `<dt>${esc(n)}</dt><dd>${esc(d)}</dd>`).join('')}</dl></details></div>
    <div class="side">${esc(k.when)}<span>${esc(k.where)}</span></div></div>`).join('');

  // ---------- picks view ----------
  function renderPickCount() { $('#pickCount').textContent = Object.keys(picks).length; }
  function pickRows(map, withRemove) {
    const ids = Object.values(map).filter(id => byId[id]);
    if (!ids.length) return '';
    return DAYS.filter(d => ids.some(id => byId[id].date === d.date)).map(d => `<div class="pickday"><h3>${esc(d.label)}</h3>
      ${ids.map(id => byId[id]).filter(s => s.date === d.date).sort((a, b) => toMin12(a.start) - toMin12(b.start)).map(s => `<div class="pk">
        <div class="t">${esc(s.start)}–${esc(s.end)}</div>
        <div><a href="#schedule" data-goto="${s.id}">${esc(s.title)}</a><div class="r">Room ${s.room} · ${esc(s.venue)} · Chair: ${esc(s.chair)}</div></div>
        <div>${withRemove ? `<button class="btn ghost" data-pick="${s.id}">Remove</button>` : `<button class="btn ghost" data-open="${s.id}">Abstracts</button>`}</div></div>`).join('')}</div>`).join('');
  }
  function toMin12(t) { const m = t.match(/(\d+):(\d+)(am|pm)/); let h = +m[1] % 12; if (m[3] === 'pm') h += 12; return h * 60 + +m[2]; }
  function renderPicks() {
    const html = pickRows(picks, true);
    $('#pickList').innerHTML = html || '<p class="empty">No picks yet. Go to the schedule and tap <b>☆ Pick</b> on a panel.</p>';
  }
  $('#clearBtn').addEventListener('click', () => { if (confirm('Clear all your picks?')) { picks = {}; save(); refreshPickState(); renderPicks(); } });
  $('#shareBtn').addEventListener('click', async () => {
    const ids = Object.values(picks);
    if (!ids.length) { $('#shareMsg').textContent = 'Pick some panels first.'; return; }
    const url = location.origin + location.pathname + '?picks=' + encodeURIComponent(ids.join(',')) + '#mypicks';
    try { await navigator.clipboard.writeText(url); $('#shareMsg').textContent = 'Link copied — paste it to your friends!'; }
    catch (e) { prompt('Copy this link:', url); }
    if (navigator.share) { try { await navigator.share({ title: 'My CSAA 2026 picks', url }); } catch (e) { } }
  });

  // shared picks from URL
  const shared = new URLSearchParams(location.search).get('picks');
  if (shared) {
    const map = {};
    shared.split(',').filter(id => byId[id]).forEach(id => { map[byId[id].slot] = id; });
    if (Object.keys(map).length) {
      const b = $('#sharedBanner'); b.hidden = false;
      b.innerHTML = `<b>A friend shared ${Object.keys(map).length} picks with you:</b>${pickRows(map, false)}
        <div class="pickbtns"><button class="btn" id="importBtn">Add these to my picks</button><button class="btn ghost" id="dismissBtn">Dismiss</button></div>`;
      $('#importBtn').addEventListener('click', () => { Object.assign(picks, map); save(); refreshPickState(); renderPicks(); b.hidden = true; history.replaceState(null, '', location.pathname + '#mypicks'); });
      $('#dismissBtn').addEventListener('click', () => { b.hidden = true; history.replaceState(null, '', location.pathname + '#mypicks'); });
    }
  }

  renderPickCount(); renderPicks(); applySearch();
})();
