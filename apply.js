/* BuildPath — Apply flow, maps, one-at-a-time recommendations, push notifications & PWA */
'use strict';

// ---------- Apply buttons: always the record's own HTTPS destination ----------
const isHttps = u => { try { const x = new URL(u); return x.protocol === 'https:' && x.hostname.includes('.'); } catch { return false; } };
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
function applyLabel(o) {
  if (o.kind === 'event') return 'Register Now';
  if (o.kind === 'course') return /youtube\.com|youtu\.be/.test(o.application_url || '') ? 'Watch on YouTube' : 'Enroll Now';
  return 'Apply Now';
}
function applyButton(o, cls = 'btn sm', { note = false } = {}) {
  if (!o.application_url || !isHttps(o.application_url)) {
    return `<span class="link-na" role="note">${I('info', 14)} Application Link Currently Unavailable</span>${o.source_page && isHttps(o.source_page) ? `<a class="btn ghost sm" href="${esc(o.source_page)}" target="_blank" rel="noopener noreferrer">View official source page ${I('ext', 13)}</a>` : ''}`;
  }
  const host = hostOf(o.application_url);
  return `<a class="${cls}" href="${esc(o.application_url)}" target="_blank" rel="noopener noreferrer" data-apply="${o.id}" data-kind="${esc(o.kind)}" data-title="${esc(o.title)}" aria-label="${esc(applyLabel(o))} — opens ${esc(host)} in a new tab">${applyLabel(o)} ${I('ext', 14)}</a>${note ? `<span class="tiny muted">Opens <b>${esc(host)}</b> in a new tab — you will leave BuildPath.</span>` : ''}`;
}
const PENDING_KEY = 'bp-pending-apply';
const getPending = () => { try { return JSON.parse(sessionStorage.getItem(PENDING_KEY) || 'null'); } catch { return null; } };
const setPending = v => { try { v ? sessionStorage.setItem(PENDING_KEY, JSON.stringify(v)) : sessionStorage.removeItem(PENDING_KEY); } catch {} };
// Capture phase: record the start without blocking the browser's own navigation to the link.
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-apply]'); if (!a) return;
  e.stopPropagation();
  const p = { oppId: +a.dataset.apply, kind: a.dataset.kind, title: a.dataset.title, at: Date.now(), appId: null };
  setPending(p);
  fetch('/api/applications/start', { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ opportunity_id: p.oppId }) })
    .then(r => r.json().then(d => ({ ok: r.ok, d })))
    .then(({ ok: good, d }) => { if (!good) { setPending(null); return err(d.error || 'Could not record the application.'); } p.appId = d.id; p.status = d.status; setPending(p); toast(`${p.kind === 'event' ? 'Registration' : p.kind === 'course' ? 'Enrolment' : 'Application'} started — tracked in My Applications.`); refreshUnread(); })
    .catch(() => {});
}, true);
// When the student comes back to BuildPath, ask whether they finished.
function checkPendingReturn() {
  const p = getPending(); if (!p || !p.appId || Date.now() - p.at < 1500 || document.visibilityState !== 'visible' || $('#confirmApp') || !S.me) return;
  setPending(null); confirmAppModal(p.appId, p.kind, p.title);
}
document.addEventListener('visibilitychange', checkPendingReturn);
window.addEventListener('focus', () => setTimeout(checkPendingReturn, 300));
function confirmAppModal(appId, kind, title, onDone) {
  const q = kind === 'event' ? ['Have you completed your registration?', 'Yes, Registration Completed', 'registered'] : kind === 'course' ? ['Have you enrolled in this course?', 'Yes, I Enrolled', 'enrolled'] : ['Have you completed and submitted this application?', 'Yes, Application Submitted', 'applied'];
  const m = modal(`<div id="confirmApp"><h2 style="margin-top:0">${q[0]}</h2><p class="muted"><b>${esc(title)}</b></p>
    <div class="field"><label for="appliedOn">Date you ${q[2]}</label><input type="date" id="appliedOn" value="${new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10)}" max="${new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10)}"></div>
    <p class="tiny muted">BuildPath records what you tell us. It can't see the provider's system, so it never marks an application as submitted on its own.</p>
    <div class="row" style="justify-content:flex-end"><button class="btn sec" id="caLater">Not Yet</button><button class="btn ok" id="caYes">${q[1]}</button></div></div>`, { static: true });
  $('#caLater', m.el).onclick = () => { m.close(); toast('No problem — it stays as "started" in My Applications.'); onDone && onDone(false); };
  $('#caYes', m.el).onclick = () => busy($('#caYes', m.el), async () => {
    const r = await api(`/api/applications/${appId}/confirm`, { method: 'POST', body: { applied_on: $('#appliedOn', m.el).value } });
    m.close(); ok(`Recorded as "${r.status}". You can update the outcome later in My Applications.`); refreshUnread(); onDone && onDone(true);
  });
}

// ---------- maps (real coordinates only) ----------
function loadMapLib() {
  if (window.L) return Promise.resolve(true);
  if (DEMO) return Promise.resolve(false);
  return new Promise(res => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.append(l);
    const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'; s.onload = () => res(true); s.onerror = () => res(false); document.head.append(s);
    setTimeout(() => res(!!window.L), 6000); // offline or blocked: fall back to the coordinate plot
  });
}
// points: [{lat,lng,label,primary}]
async function renderMap(el, points, zoom = 14) {
  const pts = points.filter(p => isFinite(p.lat) && isFinite(p.lng));
  if (!pts.length) { el.innerHTML = '<div class="empty small">No location to show.</div>'; return; }
  if (await loadMapLib()) {
    el.innerHTML = ''; const map = L.map(el).setView([pts[0].lat, pts[0].lng], zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors' }).addTo(map);
    pts.forEach(p => L.marker([p.lat, p.lng]).addTo(map).bindPopup(esc(p.label || '')).openPopup());
    if (pts.length > 1) map.fitBounds(pts.map(p => [p.lat, p.lng]), { padding: [30, 30] });
    setTimeout(() => map.invalidateSize(), 150); return;
  }
  // Fallback when map tiles can't load: plot the same coordinates.
  const la = pts.map(p => p.lat), lo = pts.map(p => p.lng); const pad = pts.length > 1 ? 0.02 : 0.01;
  const [y0, y1, x0, x1] = [Math.min(...la) - pad, Math.max(...la) + pad, Math.min(...lo) - pad, Math.max(...lo) + pad];
  const W = 600, H = 300, X = v => 40 + (v - x0) / (x1 - x0) * (W - 80), Y = v => H - 40 - (v - y0) / (y1 - y0) * (H - 80);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" role="img" aria-label="Location plotted from coordinates" style="background:var(--surface-2);border-radius:12px">${pts.map(p => `<circle cx="${X(p.lng)}" cy="${Y(p.lat)}" r="9" fill="var(--primary)" stroke="var(--gold)" stroke-width="3"/><text x="${X(p.lng) + 14}" y="${Y(p.lat) + 4}" font-size="13" fill="var(--text)">${esc((p.label || '').slice(0, 40))}</text>`).join('')}<text x="12" y="${H - 12}" font-size="11" fill="var(--muted)">${pts[0].lat.toFixed(4)}, ${pts[0].lng.toFixed(4)} · map tiles unavailable here</text></svg>`;
}
const directionsLinks = (lat, lng) => `<a class="btn sm" href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}" target="_blank" rel="noopener noreferrer">Directions (Google Maps) ${I('ext', 13)}</a><a class="btn sec sm" href="https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}" target="_blank" rel="noopener noreferrer">Open in OpenStreetMap ${I('ext', 13)}</a>`;
// Event venue map: uses the organiser's coordinates, or searches the venue address. Never the user's location.
async function eventMapModal(o) {
  const d = o.data || {}; const address = [d.venue, d.address, o.location, o.state].filter(Boolean).join(', ');
  const m = modal(`<div class="row between"><h2 style="margin:0">${esc(o.title)}</h2><button class="icon-btn" data-close aria-label="Close">${I('x')}</button></div>
    <p class="small"><b>Venue:</b> ${esc(address || 'Not provided by the organiser')}</p><div id="evMap" style="height:360px;border-radius:12px;border:1px solid var(--border)"><div class="skel" style="height:100%"></div></div><p class="tiny muted" id="evMapNote"></p><div class="row" id="evDir"></div>`, { wide: true });
  let lat = o.lat, lng = o.lng, note = 'Location from the organiser\'s listed coordinates.';
  if (lat == null && address) { try { const r = await api('/api/geo/search?q=' + encodeURIComponent(address)); if (r[0]) { lat = r[0].lat; lng = r[0].lng; note = `Found by searching the listed address (${r[0].source}) — may be approximate. Confirm with the organiser.`; } } catch {} }
  if (lat == null) { $('#evMap', m.el).innerHTML = '<div class="empty">The organiser has not provided a mappable venue for this event.</div>'; return; }
  $('#evMapNote', m.el).textContent = note; $('#evDir', m.el).innerHTML = directionsLinks(lat, lng);
  renderMap($('#evMap', m.el), [{ lat, lng, label: d.venue || o.location || o.title }], 16);
}

// ---------- single-field manual location ----------
function manualLocation(onDone) {
  const m = modal(`<div class="row between"><h2 style="margin:0">Enter your location</h2><button class="icon-btn" data-close aria-label="Close">${I('x')}</button></div>
    <form id="mlF" role="search"><div class="field"><label for="mlQ">Enter your city, area or location.</label><input id="mlQ" autocomplete="off" placeholder="e.g. Pune, Andheri Mumbai, your college name"></div></form>
    <div id="mlRes" aria-live="polite"></div><div id="mlConfirm" hidden><div id="mlMap" style="height:240px;border-radius:12px;border:1px solid var(--border);margin:8px 0"></div><p id="mlName" class="small"></p>
    <div class="row" style="justify-content:flex-end"><button class="btn sec" id="mlAgain">Search again</button><button class="btn" id="mlUse">Use this location</button></div></div>`);
  let t, picked = null; const q = $('#mlQ', m.el);
  const search = async () => {
    const v = q.value.trim(); if (v.length < 2) { $('#mlRes', m.el).innerHTML = ''; return; }
    $('#mlRes', m.el).innerHTML = '<p class="small muted">Searching…</p>';
    try {
      const r = await api('/api/geo/search?q=' + encodeURIComponent(v));
      $('#mlRes', m.el).innerHTML = r.length ? `<div class="combo-list" style="position:static;box-shadow:none" role="listbox">${r.map((x, i) => `<div role="option" tabindex="0" data-i="${i}"><span>${esc([x.city, x.district].filter(Boolean).join(', '))}</span><span class="tiny muted">${esc([x.state, x.country].filter(Boolean).join(', '))}</span></div>`).join('')}</div><p class="tiny muted">Results from ${esc([...new Set(r.map(x => x.source))].join(' and '))}.</p>` : '<p class="small">No match found. Try a nearby town or add the state name.</p>';
      $$('#mlRes [role=option]', m.el).forEach(o => { const pick = () => choose(r[+o.dataset.i]); o.onclick = pick; o.onkeydown = e => e.key === 'Enter' && pick(); });
    } catch (e) { $('#mlRes', m.el).innerHTML = `<div class="alert warn small">${esc(e.message)}</div>`; }
  };
  const choose = x => { picked = x; $('#mlRes', m.el).innerHTML = ''; $('#mlConfirm', m.el).hidden = false; $('#mlName', m.el).innerHTML = `Resolved to <b>${esc([x.city, x.district, x.state, x.country].filter(Boolean).join(', '))}</b>. Is this right?`; renderMap($('#mlMap', m.el), [{ lat: x.lat, lng: x.lng, label: x.city }], 12); };
  q.oninput = () => { clearTimeout(t); t = setTimeout(search, 350); };
  $('#mlF', m.el).onsubmit = e => { e.preventDefault(); search(); };
  $('#mlAgain', m.el).onclick = () => { $('#mlConfirm', m.el).hidden = true; picked = null; q.focus(); };
  $('#mlUse', m.el).onclick = () => busy($('#mlUse', m.el), async () => {
    const loc = { lat: picked.lat, lng: picked.lng, city: picked.city, district: picked.district || null, state: picked.state || null, country: picked.country || 'India', source: 'manual' };
    await api('/api/profile/location', { method: 'POST', body: loc }); m.close(); ok(`Location set: ${loc.city}`); onDone && onDone(loc);
  });
  setTimeout(() => q.focus(), 50);
}

// ---------- one-at-a-time recommendations ----------
const REC_SECTIONS = { scholarship: 'scholarships', career: 'careers', event: 'events', course: 'skills' };
const REC_COPY = {
  scholarships: { noun: 'scholarship', intro: 'Answer a few questions and we\'ll show the best-fit scholarship first.' },
  careers: { noun: 'opportunity', intro: 'Tell us what you\'re looking for and we\'ll show the best-fit role first.' },
  events: { noun: 'competition', intro: 'Tell us what you enjoy and we\'ll show the best-fit competition first.' },
  skills: { noun: 'learning step', intro: 'Tell us your goal and we\'ll suggest the best next course or resource.' },
  connect: { noun: 'person or community', intro: 'Tell us who you want to meet and we\'ll suggest one at a time.' },
};
const CAREER_TYPES = ['Internships', 'Full-time placements', 'Part-time jobs', 'Fellowships', 'Government jobs', 'NGO opportunities', 'Apprenticeships', 'Research opportunities', 'Remote opportunities', 'Graduate programmes'];
const CAREER_SECTORS = ['Information Technology', 'Artificial Intelligence', 'Data Science', 'Software Development', 'Finance', 'Marketing', 'Healthcare', 'Engineering', 'Management', 'Education', 'Social Work', 'Research', 'Other'];
function recQuestions(section, a) {
  const lv = [['', 'Select…'], ...Object.entries(LEVELS)];
  const sel = (name, label, opts, v) => F('ans.' + name, label, { type: 'select', options: opts.filter(o => (Array.isArray(o) ? o[0] : o) !== ''), val: v ?? '' });
  if (section === 'scholarships') return `<div class="field"><label>Where do you want to study?</label>${choiceCards('ans.destination', [['India', 'In India'], ['Abroad', 'Abroad'], ['Any', 'Either']], a.destination || '', { cols: 140 })}</div>
    <div class="form-grid">${sel('level', 'Education level', lv, a.level)}${F('ans.field', 'Intended programme or field', { val: a.field || '', ph: 'e.g. B.Tech Computer Science' })}${F('ans.percentage', 'Latest academic result (%)', { type: 'number', val: a.percentage ?? '', opt: true, attrs: 'min="0" max="100" step="0.1"' })}${sel('residency', 'State of residence (domicile)', STATES, a.residency)}</div>
    <div class="field"><label>Nationality</label>${choiceCards('ans.nationality', [['Indian', 'Indian citizen'], ['Other', 'Other']], a.nationality || '', { cols: 150 })}</div>
    <div class="field"><label>Annual family income <span class="opt">(optional, private — used only for need-based eligibility)</span></label>${choiceCards('ans.incomeRange', S.config.incomeRanges.map(r => [r.key, r.label]), a.incomeRange || '', { cols: 150 })}</div>
    <div class="field"><label>Do you need financial support?</label>${choiceCards('ans.need', [['yes', 'Yes'], ['no', 'No']], a.need || '', { cols: 110 })}</div>`;
  if (section === 'careers') return `<div class="field"><label>What type of career opportunity are you looking for?</label>${choiceCards('ans.workTypes', CAREER_TYPES, [].concat(a.workTypes || a.workType || []), { multi: true, cols: 170 })}</div>
    <div class="field"><label>Which sectors interest you?</label>${choiceCards('ans.interests', CAREER_SECTORS, [].concat(a.interests || []), { multi: true, cols: 170 })}</div>
    <div class="form-grid">${F('ans.role', 'Desired role', { val: a.role || '', ph: 'e.g. Data Analyst intern' })}${F('ans.location', 'Preferred location', { val: a.location || '', ph: 'e.g. Pune or Remote' })}${sel('level', 'Your education level', lv, a.level)}</div>
    <div class="field"><label>Your skills</label><div id="tgAnsSkills"></div></div>`;
  if (section === 'events') return `<div class="field"><label>Preferred competition type</label>${choiceCards('ans.type', EVENT_TYPES, a.type || '', { cols: 170 })}</div>
    <div class="form-grid">${F('ans.field', 'Your field', { val: a.field || '', ph: 'e.g. AI, robotics, business' })}${F('ans.location', 'Your city or region', { val: a.location || '', ph: 'e.g. Pune' })}${sel('level', 'Education level', lv, a.level)}</div><div class="field"><label>Your skills</label><div id="tgAnsSkills"></div></div>`;
  if (section === 'skills') return `<div class="form-grid">${F('ans.goal', 'What is your goal?', { val: a.goal || '', ph: 'e.g. become a Data Analyst' })}${F('ans.hours', 'Hours per week you can study', { type: 'number', val: a.hours ?? 5, attrs: 'min="1" max="60"' })}</div>
    <div class="field"><label>Current level</label>${choiceCards('ans.level', ['Beginner', 'Intermediate', 'Advanced'], a.level || 'Beginner', { cols: 140 })}</div><div class="field"><label>Interests</label>${choiceCards('ans.interests', LEARN, [].concat(a.interests || []), { multi: true, cols: 160 })}</div>`;
  return `<div class="field"><label>Who would you like to connect with?</label>${choiceCards('ans.want', [['mentor', 'A mentor', 'Verified professionals who guide students'], ['peer', 'A peer', 'Students like you'], ['collaborator', 'A collaborator', 'Someone to build a project with'], ['professional', 'A professional contact', 'People working in your field']], a.want || 'mentor', { cols: 190 })}</div>
    <div class="form-grid">${F('ans.field', 'Your field', { val: a.field || '', ph: 'e.g. Data science' })}</div><div class="field"><label>Interests</label><div id="tgAnsInterests"></div></div>`;
}
async function pageRecs(section, el) {
  const copy = REC_COPY[section]; let st;
  el.innerHTML = skelGrid(1);
  const load = async () => { st = await api(`/api/recs/${section}`); };
  try { await load(); } catch (e) { el.innerHTML = `<div class="alert bad">${esc(e.message)} <button class="btn sm sec" id="recRetry">Try again</button></div>`; $('#recRetry').onclick = () => pageRecs(section, el); return; }
  let pos = st.history.length ? st.history.length : 0;
  const ask = () => {
    el.innerHTML = `<form class="card" id="recQ" novalidate><div class="row between"><div><h2 style="margin:0">${st.saved ? 'Review your answers' : 'A few questions first'}</h2><p class="muted" style="margin:4px 0 0">${copy.intro} We filled in what we already know from your profile — check and edit anything.</p></div></div><div style="margin-top:16px">${recQuestions(section, st.answers)}</div>
      <div class="row" style="justify-content:flex-end;margin-top:12px">${st.saved && st.history.length ? '<button type="button" class="btn sec" id="recCancel">Back to my recommendations</button>' : ''}<button class="btn">Find my best match</button></div></form>`;
    if ($('#tgAnsSkills', el)) tagsInput($('#tgAnsSkills', el), { name: 'ans.skills', values: [].concat(st.answers.skills || []), suggestions: SKILLS, placeholder: 'Add a skill' });
    if ($('#tgAnsInterests', el)) tagsInput($('#tgAnsInterests', el), { name: 'ans.interests', values: [].concat(st.answers.interests || []), suggestions: [...SECTORS, ...SKILLS], placeholder: 'Add an interest' });
    $('#recCancel', el) && ($('#recCancel', el).onclick = () => show());
    $('#recQ', el).onsubmit = e => { e.preventDefault(); const a = readForm(e.target).ans || {};
      if (section === 'careers' && !(a.workTypes || []).length) return err('Choose at least one type of opportunity.');
      busy(e.submitter, async () => {
        await api(`/api/recs/${section}/answers`, { method: 'PUT', body: { answers: a } });
        if (section === 'careers') await api('/api/profile', { method: 'PUT', body: { data: { careerPrefs: { types: a.workTypes, sectors: a.interests || [] } } } });
        await load(); pos = 0; next();
      }); };
  };
  const next = async () => {
    el.innerHTML = `<div class="card center" style="padding:40px"><div class="skel" style="height:14px;max-width:320px;margin:0 auto 12px"></div><p class="muted">Finding the next best ${copy.noun}…</p></div>`;
    try {
      const r = await api(`/api/recs/${section}/next`, { method: 'POST' });
      await load();
      if (r.done) { pos = st.history.length + 1; return show(); }
      pos = r.position; show();
    } catch (e) { el.innerHTML = `<div class="alert bad">${esc(e.message)} <button class="btn sm sec" id="recRetry">Try again</button></div>`; $('#recRetry').onclick = next; }
  };
  const show = () => {
    const h = st.history; const cur = h.find(x => x.position === pos);
    const nav = `<div class="row between rec-nav"><button class="btn ghost sm" id="recBack" ${pos <= 1 ? 'disabled' : ''}>← Back</button><span class="small muted">${cur ? `Recommendation ${pos} of ${h.length} viewed` : ''}</span><div class="row"><button class="btn ghost sm" id="recEdit">Edit my answers</button>${pos < h.length ? '<button class="btn ghost sm" id="recFwd">Forward →</button>' : ''}</div></div>`;
    if (!cur) {
      el.innerHTML = `${nav}<div class="empty"><h3>No more suitable matches right now</h3><p>You've seen all ${h.length} ${copy.noun === 'opportunity' ? 'opportunities' : copy.noun + 's'} that match your answers in BuildPath's verified sources. Try changing your answers, browse everything, or check back after new listings are added.</p><div class="row" style="justify-content:center"><button class="btn" id="recEdit2">Change my answers</button>${section !== 'connect' ? `<a class="btn sec" href="#/${section === 'skills' ? 'skills' : section}/all">Browse all</a>` : ''}</div></div>`;
    } else el.innerHTML = `${nav}${recCard(section, cur)}`;
    $('#recBack', el) && ($('#recBack', el).onclick = () => { pos--; show(); });
    $('#recFwd', el) && ($('#recFwd', el).onclick = () => { pos++; show(); });
    $('#recEdit', el).onclick = ask; $('#recEdit2', el) && ($('#recEdit2', el).onclick = ask);
    $('#recYes', el) && ($('#recYes', el).onclick = e => busy(e.currentTarget, async () => { await api(`/api/recs/${section}/decision`, { method: 'POST', body: { position: pos, decision: 'interested' } }); await load(); show(); }));
    $('#recNo', el) && ($('#recNo', el).onclick = e => busy(e.currentTarget, async () => { if (!cur.decision) await api(`/api/recs/${section}/decision`, { method: 'POST', body: { position: pos, decision: 'skipped' } }); if (pos < st.history.length) { await load(); pos = st.history.length; } next(); }));
    $('#recStatus', el) && ($('#recStatus', el).onchange = async e => { try { await api('/api/applications/' + e.target.dataset.app, { method: 'PATCH', body: { status: e.target.value } }); ok(`Status updated to "${e.target.value}"`); await load(); } catch (x) { err(x); } });
    $('#recConfirm', el) && ($('#recConfirm', el).onclick = e => confirmAppModal(+e.currentTarget.dataset.app, e.currentTarget.dataset.kind, e.currentTarget.dataset.title, async () => { await load(); show(); }));
    $('#recProg', el) && ($('#recProg', el).onchange = async e => { await api('/api/applications/' + e.target.dataset.app, { method: 'PATCH', body: { progress: +e.target.value } }); ok('Progress saved'); await load(); });
  };
  if (!st.saved) ask(); else if (!st.history.length) next(); else show();
  // refresh after returning from an external Apply
  el.addEventListener('rec-refresh', async () => { await load(); show(); });
}
window.addEventListener('focus', () => setTimeout(() => $('#recBox')?.dispatchEvent(new Event('rec-refresh')), 800));
const TRACK = {
  scholarship: ['Interested', 'Planning to apply', 'Application Started', 'Applied', 'Offer received', 'Not selected', 'Closed'],
  career: ['Interested', 'Planning to apply', 'Application Started', 'Applied', 'Interview Scheduled', 'Offer received', 'Not selected', 'Closed'],
  event: ['Interested', 'Planning to apply', 'Registration Started', 'Registered', 'Completed', 'Not selected', 'Closed'],
  course: ['Interested', 'Planning to apply', 'Enrolment Started', 'Enrolled', 'In progress', 'Completed', 'Closed'],
};
function recCard(section, cur) {
  const it = cur.item; const decided = cur.decision;
  const reasons = `<div class="why"><b>Why this matches you</b><ul style="margin:6px 0 0;padding-left:18px">${cur.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul><div class="tiny" style="margin-top:4px">Match score ${cur.score}/100 — a guide to relevance, not a guarantee of eligibility or selection.</div></div>`;
  const askBox = decided === 'interested' ? '' : `<div class="rec-ask"><b>Is this something you're interested in?</b><div class="row"><button class="btn" id="recYes">Yes, I'm interested</button><button class="btn sec" id="recNo">Show me another</button></div></div>`;
  if (it.unavailable) return `<div class="card"><div class="alert warn">This recommendation is no longer available (it may have closed or been removed).</div><div class="row"><button class="btn sec" id="recNo">Show me another</button></div></div>`;
  if (it.kind === 'opportunity') {
    const o = it.opportunity, d = o.data || {}, a = it.application;
    const dates = [['Opens', o.opens_at], ['Event date', d.date], ['Deadline', o.deadline]].filter(x => x[1]).map(([k, v]) => `<div><span class="tiny muted">${k}</span><br><b>${fmtDate(v)}</b>${k === 'Deadline' && daysLeft(v) <= 7 ? ` <span class="badge b-bad">${daysLeft(v)} days left</span>` : ''}</div>`).join('') || '<div class="small muted">No dates listed by the source.</div>';
    const st = { likely: 'st-met', incomplete: 'st-missing', unknown: 'st-manual' };
    const tracker = a ? `<div class="section-card" style="margin:0"><div class="row between"><b>Tracking in My Applications</b><a class="small" href="#/applications/item/${a.id}">Open record</a></div>
      <div class="form-grid" style="margin-top:8px"><div class="field"><label for="recStatus">Status</label><select id="recStatus" data-app="${a.id}">${[...new Set([...TRACK[o.kind], a.status])].map(s => `<option ${s === a.status ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
      ${o.kind === 'course' ? `<div class="field"><label for="recProg">Learning progress: ${a.progress || 0}%</label><input type="range" id="recProg" data-app="${a.id}" min="0" max="100" step="10" value="${a.progress || 0}"></div>` : ''}</div>
      ${a.started_at && !a.applied_at ? `<button class="btn ok sm" id="recConfirm" data-app="${a.id}" data-kind="${o.kind}" data-title="${esc(o.title)}">Record that I ${o.kind === 'event' ? 'registered' : o.kind === 'course' ? 'enrolled' : 'applied'}</button>` : a.applied_at ? `<p class="small st-met" style="margin:0">${I('check', 14)} You recorded this on ${fmtDate(a.applied_at)}.</p>` : ''}</div>` : '';
    return `<article class="card rec-card" aria-live="polite"><div class="row between"><div class="row"><span class="org-logo">${esc(initials(o.org || o.title))}</span><div><span class="badge b-gold">Best match #${cur.position}</span><h2 style="margin:6px 0 2px">${esc(o.title)}</h2><div class="muted">${esc(o.org || '')}</div></div></div><span class="badge ${VER[o.verification] || 'b-mute'}">${esc(o.verification)}</span></div>
      <div class="rec-grid"><div>${reasons}<h3 style="margin-top:16px">Key requirements</h3>${it.requirements.length ? `<ul class="checklist">${it.requirements.map(r => `<li><b class="st-${r.status}">${{ met: '✔', not_met: '✘', missing: '?', manual: '!' }[r.status] || '•'}</b><div><b>${esc(r.label)}</b><div class="tiny muted">${esc(r.why)}</div></div></li>`).join('')}</ul>` : '<p class="small muted">No structured requirements recorded — read the official page before applying.</p>'}
        <p class="small ${st[o.eligibility.verdict] || ''}">${esc(o.eligibility.summary)}</p></div>
      <div><div class="section-card" style="margin:0 0 12px"><h3 style="margin-top:0">Dates</h3><div class="grid-2" style="grid-template-columns:repeat(auto-fit,minmax(110px,1fr))">${dates}</div></div>
        <div class="section-card" style="margin:0 0 12px"><h3 style="margin-top:0">Official source</h3><p class="small" style="margin:0">${esc(o.source_name || '—')}${o.last_verified ? ` · verified ${fmtDate(o.last_verified)}` : ' · not yet verified by BuildPath'}</p>${o.source_page && isHttps(o.source_page) ? `<a class="small" href="${esc(o.source_page)}" target="_blank" rel="noopener noreferrer">Official page ${I('ext', 12)}</a>` : ''}</div>
        ${decided === 'interested' ? `<div class="section-card apply-box" style="margin:0 0 12px"><h3 style="margin-top:0">Next step</h3><div class="stack">${applyButton(o, 'btn gold', { note: true })}</div>${o.application_url ? '<p class="tiny muted" style="margin:8px 0 0">Applying happens on the official website. When you come back, we\'ll ask whether you finished, so your status stays accurate.</p>' : '<p class="tiny muted">This source does not provide a direct application page yet. We\'ve flagged it for our team.</p>'}</div>${tracker}` : ''}
        <a class="small" href="#/opp/${o.id}">See full details →</a></div></div>${askBox}${decided === 'interested' ? '<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn sec" id="recNo">Show me another</button></div>' : ''}</article>`;
  }
  if (it.kind === 'mentor') {
    const m = it.mentor;
    return `<article class="card rec-card"><div class="row">${avatar(null, m.name, 'lg')}<div><span class="badge b-gold">Suggested mentor #${cur.position}</span><h2 style="margin:6px 0 2px">${esc(m.name)}</h2><div class="muted">${esc(m.designation || '')}${m.company ? ' @ ' + esc(m.company) : ''}${m.yearsExperience != null ? ` · ${m.yearsExperience} yrs experience` : ''}</div></div></div>
      <div class="rec-grid"><div>${reasons}<p class="small" style="margin-top:12px">${esc(m.bio || '')}</p><p class="small"><b>Expertise:</b> ${esc(m.expertise || '')}<br><b>Availability:</b> ${esc(m.availability || '—')}<br><b>Mentorship:</b> ${m.free ? 'Free' : 'Paid · ' + esc(m.price || 'see profile')}</p></div>
      <div>${decided === 'interested' ? `<div class="section-card apply-box" style="margin:0"><h3 style="margin-top:0">Next step</h3><div class="stack"><a class="btn gold" href="#/mentor/${m.id}">${it.request ? 'View request (' + esc(it.request.status) + ')' : 'Request Mentorship'}</a>${connBtn({ id: m.userId, connection: it.connection })}${m.linkedin ? `<a class="btn sec sm" href="${esc(safeUrl(m.linkedin))}" target="_blank" rel="noopener noreferrer">Visit LinkedIn Profile ${I('ext', 13)}</a><span class="tiny muted">LinkedIn opens in a new tab. BuildPath can't send LinkedIn messages for you.</span>` : ''}</div></div>` : ''}</div></div>${askBox}${decided === 'interested' ? '<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn sec" id="recNo">Show me another</button></div>' : ''}</article>`;
  }
  if (it.kind === 'user') {
    const p = it.person;
    return `<article class="card rec-card"><div class="row">${avatar(null, p.name, 'lg')}<div><span class="badge b-gold">Suggested connection #${cur.position}</span><h2 style="margin:6px 0 2px">${esc(p.name)}</h2><div class="muted">${esc(p.headline)}</div></div></div>
      <div class="rec-grid"><div>${reasons}<div style="margin-top:10px">${p.skills.map(s => `<span class="tag">${esc(s)}</span>`).join(' ')}</div></div><div>${decided === 'interested' ? `<div class="section-card apply-box" style="margin:0"><h3 style="margin-top:0">Next step</h3><div class="stack">${connBtn(p)}<span class="tiny muted">A connection request is pending until they accept. Contact details are shared only if they choose to.</span>${p.linkedin ? `<a class="btn sec sm" href="${esc(safeUrl(p.linkedin))}" target="_blank" rel="noopener noreferrer">Visit LinkedIn Profile ${I('ext', 13)}</a>` : ''}</div></div>` : ''}</div></div>${askBox}${decided === 'interested' ? '<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn sec" id="recNo">Show me another</button></div>' : ''}</article>`;
  }
  const c = it.community;
  return `<article class="card rec-card"><div class="row"><span class="mono plat" style="width:56px;height:56px;border-radius:14px;display:grid;place-items:center;background:linear-gradient(135deg,var(--primary),var(--side-bg));color:var(--gold-2);font-weight:800">${esc(initials(c.name))}</span><div><span class="badge b-gold">Suggested community #${cur.position}</span><h2 style="margin:6px 0 2px">${esc(c.name)}</h2><div class="muted">${esc(c.category)} · external website</div></div></div>
    <div class="rec-grid"><div>${reasons}</div><div>${decided === 'interested' ? `<div class="section-card apply-box" style="margin:0"><h3 style="margin-top:0">Next step</h3><a class="btn gold" href="${esc(safeUrl(c.url))}" target="_blank" rel="noopener noreferrer">Visit ${esc(c.name)} ${I('ext', 14)}</a><p class="tiny muted">Opens ${esc(hostOf(c.url))} in a new tab. It's a separate site — BuildPath can't join or connect for you there.</p></div>` : ''}</div></div>${askBox}${decided === 'interested' ? '<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn sec" id="recNo">Show me another</button></div>' : ''}</article>`;
}

// ---------- push notifications & installable app ----------
const urlB64 = b => { const p = '='.repeat((4 - b.length % 4) % 4); const r = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function deviceLabel() {
  const ua = navigator.userAgent; const b = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const o = /Android/.test(ua) ? 'Android' : isIOS() ? (/iPad/.test(ua) ? 'iPad' : 'iPhone') : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'device';
  return `${b} on ${o}${isStandalone() ? ' (installed app)' : ''}`;
}
// Returns null when push can work here, otherwise a plain explanation.
function pushBlocker() {
  if (DEMO) return 'Push notifications are not available on this demo page. They work in the installed BuildPath app and in normal browser tabs.';
  if (!S.config?.push?.enabled) return 'Push notifications are not configured on this server (missing VAPID keys).';
  if (!window.isSecureContext) return 'Push notifications need HTTPS (or localhost during development).';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return isIOS() && !isStandalone() ? 'On iPhone and iPad, first add BuildPath to your Home Screen (Share → Add to Home Screen, iOS 16.4 or later), then open it from there to enable notifications.' : 'This browser does not support push notifications.';
  if (Notification.permission === 'denied') return 'Notifications are blocked for BuildPath in your browser settings. Allow them for this site, then try again.';
  return null;
}
let swReg = null;
async function registerSW() { if (DEMO || !('serviceWorker' in navigator) || !window.isSecureContext) return null; try { swReg = await navigator.serviceWorker.register('/sw.js', { scope: '/' }); return swReg; } catch (e) { console.warn('Service worker registration failed', e); return null; } }
async function currentSub() { try { const r = swReg || await navigator.serviceWorker?.getRegistration('/'); return r ? await r.pushManager.getSubscription() : null; } catch { return null; } }
async function enablePush() {
  const b = pushBlocker(); if (b) throw new Error(b);
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error(perm === 'denied' ? 'You blocked notifications. You can allow them later in your browser\'s site settings.' : 'Notification permission was not granted.');
  const reg = swReg || await registerSW() || await navigator.serviceWorker.ready;
  const cfg = await api('/api/push/config');
  let sub;
  try { sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64(cfg.publicKey) }); }
  catch (e) { throw new Error(`Your browser could not register for push (${e.message}). In-app notifications still work.`); }
  await api('/api/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON(), label: deviceLabel() } });
  return true;
}
async function disablePush() { const s = await currentSub(); if (s) { await api('/api/push/unsubscribe', { method: 'POST', body: { endpoint: s.endpoint } }); await s.unsubscribe(); } }
function maybeAskPush() {
  if (pushBlocker() || Notification.permission !== 'default') return;
  try { const d = +localStorage.getItem('bp-push-asked') || 0; if (Date.now() - d < 14 * 864e5) return; localStorage.setItem('bp-push-asked', Date.now()); } catch {}
  const m = modal(`<h2 style="margin-top:0">${I('bell')} Stay on top of your applications</h2><p>Would you like BuildPath to notify you about your applications, deadlines and opportunity updates?</p><p class="tiny muted">You can choose which updates you get, or turn this off, in Settings.</p>
    <div class="row" style="justify-content:flex-end"><button class="btn sec" data-close>Not Now</button><button class="btn" id="pushYes">Enable Notifications</button></div>`);
  $('#pushYes', m.el).onclick = () => busy($('#pushYes', m.el), async () => { try { await enablePush(); m.close(); ok('Notifications enabled on this device.'); } catch (e) { m.close(); err(e); } });
}
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
async function installApp() { if (installEvt) { installEvt.prompt(); const r = await installEvt.userChoice; installEvt = null; return r.outcome; } return null; }
async function notificationSettings(el) {
  const [cfg, devices] = await Promise.all([api('/api/push/config').catch(() => ({ enabled: false })), api('/api/push/devices').catch(() => [])]);
  const prefs = S.profile.data.notifyPrefs || {}; const cats = S.config.notifyCategories || {};
  const blocker = pushBlocker(); const sub = blocker ? null : await currentSub();
  const emailOk = S.config.email?.configured;
  el.innerHTML = `<h3>Notifications</h3><div class="table-wrap"><table><thead><tr><th>Update</th><th>In BuildPath</th><th>Device push</th><th>Email</th></tr></thead><tbody>${Object.entries(cats).map(([k, label]) => { const c = prefs.categories?.[k] || {}; return `<tr><td>${esc(label)}</td><td><input type="checkbox" data-np="${k}.inapp" aria-label="${esc(label)} in BuildPath" ${c.inapp !== false ? 'checked' : ''}></td><td><input type="checkbox" data-np="${k}.push" aria-label="${esc(label)} push" ${c.push !== false ? 'checked' : ''}></td><td><input type="checkbox" data-np="${k}.email" aria-label="${esc(label)} email" ${c.email ? 'checked' : ''} ${emailOk ? '' : 'disabled'}></td></tr>`; }).join('')}</tbody></table></div>
    <label class="check small" style="margin-top:8px"><input type="checkbox" id="emailConsent" ${prefs.emailConsent ? 'checked' : ''} ${emailOk ? '' : 'disabled'}> I agree to receive the selected updates by email${emailOk ? '' : ' (email service not configured on this server yet)'}</label>
    <div class="row" style="margin-top:10px"><button class="btn" id="npSave">Save notification preferences</button></div>
    <h3 style="margin-top:22px">This device</h3>${blocker ? `<div class="alert warn small">${esc(blocker)} In-app notifications still work.</div>` : `<p class="small">${sub ? `${I('check', 14)} Push notifications are on for this device (${esc(deviceLabel())}).` : 'Push notifications are off on this device.'}</p><div class="row">${sub ? '<button class="btn sec" id="pushOff">Turn off on this device</button><button class="btn sec" id="pushTest">Send a test notification</button>' : '<button class="btn" id="pushOn">Enable notifications on this device</button>'}</div>`}
    ${!DEMO ? `<div class="section-card" style="margin-top:12px"><b>Get BuildPath on your phone</b><p class="small" style="margin:4px 0 8px">${isIOS() ? 'On iPhone/iPad: open BuildPath in Safari, tap Share → Add to Home Screen, then open the app and enable notifications (iOS 16.4+).' : 'On Android (Chrome): open BuildPath, then use "Install app" (or menu → Install app). Then enable notifications in the app.'}</p>${installEvt ? '<button class="btn sec sm" id="installBtn">Install app</button>' : isStandalone() ? '<span class="badge b-ok">Running as installed app</span>' : ''}</div>` : ''}
    <h3 style="margin-top:22px">Registered devices (${devices.length})</h3>${devices.length ? `<div class="stack">${devices.map(d => `<div class="doc-card"><span class="fi pdf" style="background:var(--primary)">${I('bell', 18)}</span><div class="grow"><b>${esc(d.device_label || 'Device')}</b><div class="tiny muted">Added ${fmtDate(d.created_at)} · ${d.last_success ? 'last delivered ' + fmtDate(d.last_success) : 'no deliveries yet'}${d.failures ? ` · ${d.failures} failed deliveries` : ''}</div></div><button class="btn ghost sm" data-rmdev="${d.id}" style="color:var(--bad)">Remove</button></div>`).join('')}</div>` : '<p class="small muted">No devices registered for push yet.</p>'}`;
  $('#npSave', el).onclick = e => busy(e.currentTarget, async () => {
    const categories = {}; $$('[data-np]', el).forEach(i => { const [k, ch] = i.dataset.np.split('.'); (categories[k] ||= {})[ch] = i.checked; });
    await api('/api/profile', { method: 'PUT', body: { data: { notifyPrefs: { categories, emailConsent: $('#emailConsent', el).checked } } } }); await loadProfile(); ok('Notification preferences saved');
  });
  $('#pushOn', el) && ($('#pushOn', el).onclick = e => busy(e.currentTarget, async () => { await enablePush(); ok('Notifications enabled on this device.'); notificationSettings(el); }));
  $('#pushOff', el) && ($('#pushOff', el).onclick = e => busy(e.currentTarget, async () => { await disablePush(); ok('Push notifications turned off on this device.'); notificationSettings(el); }));
  $('#pushTest', el) && ($('#pushTest', el).onclick = e => busy(e.currentTarget, async () => { const r = await api('/api/push/test', { method: 'POST' }); r.sent ? ok(`Test sent to ${r.sent} device${r.sent > 1 ? 's' : ''}.`) : err('No device accepted the test. Try turning notifications off and on again.'); notificationSettings(el); }));
  $('#installBtn', el) && ($('#installBtn', el).onclick = async () => { await installApp(); notificationSettings(el); });
  el.onclick = async e => { const b = e.target.closest('[data-rmdev]'); if (b && await confirmBox('Stop sending notifications to this device?')) { await api('/api/push/devices/' + b.dataset.rmdev, { method: 'DELETE' }); notificationSettings(el); } };
}
registerSW();
