/* BUILDPATH — feature pages, router, boot */
'use strict';
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '#';
const VER = { 'Officially Verified': 'b-ok', 'Partner Verified': 'b-ok', 'BuildPath Admin Reviewed': 'b-info', 'Community Submitted': 'b-warn', 'Unverified': 'b-mute', 'Expired': 'b-bad', 'Source Unavailable': 'b-bad' };
const ELIG = { likely: ['b-ok', 'Appears eligible'], incomplete: ['b-warn', 'Info missing'], not_eligible: ['b-bad', 'Not eligible'], unknown: ['b-mute', 'Check criteria'] };
const COST = { check: ['b-mute', 'Check cost on provider site'], free_free_cert: ['b-ok', 'Free · free certificate'], free_paid_cert: ['b-info', 'Free learning · paid certificate'], free_no_cert: ['b-info', 'Free · no certificate'], trial: ['b-warn', 'Free trial'], paid: ['b-mute', 'Paid'] };
const KIND_LABEL = { scholarship: 'Scholarship', career: 'Opportunity', event: 'Event', course: 'Course' };

function oppCard(o) {
  const d = o.data || {}; const dl = daysLeft(o.deadline); const [ec, el] = ELIG[o.eligibility.verdict];
  const inCmp = S.compare.includes(o.id);
  const meta = {
    scholarship: [['Award', d.amount], ['Level', d.level], ['Deadline', o.deadline ? fmtDate(o.deadline) : 'Not specified'], ['Location', o.state || 'All India']],
    career: [['Type', d.type || o.category], ['Stipend / pay', d.stipend], ['Location', `${o.location || '—'}${o.mode && o.mode.toLowerCase() !== (o.location || '').toLowerCase() ? ' · ' + o.mode : ''}`], ['Deadline', o.deadline ? fmtDate(o.deadline) : 'Rolling']],
    event: [['Date', d.date ? fmtDate(d.date) : '—'], ['Where', o.mode === 'online' ? 'Online' : `${o.location || '—'}${o.distance != null ? ` · ${o.distance} km` : ''}`], ['Fee', d.fee || 'Not specified'], ['Register by', o.deadline ? fmtDate(o.deadline) : '—']],
    course: [['Provider', d.provider || o.org], ['Duration', d.duration], ['Level', d.difficulty], ['Language', d.language]],
  }[o.kind] || [];
  return `<article class="card opp" aria-label="${esc(o.title)}" data-card="${o.id}"><div class="head"><span class="org-logo" aria-hidden="true">${esc(initials(o.org || o.title))}</span><div class="grow" style="min-width:0">
  <h3><a href="#/opp/${o.id}">${esc(o.title)}</a></h3><div class="small muted">${esc(o.org || '')}</div></div></div>
  <div class="row" style="gap:6px"><span class="badge ${VER[o.verification] || 'b-mute'}" title="Verification status">${o.verification === 'Officially Verified' ? I('check', 12) : ''}${esc(o.verification)}</span>${o.kind !== 'course' ? `<span class="badge ${ec}">${el}</span>` : `<span class="badge ${(COST[d.cost] || ['b-mute'])[0]}">${esc((COST[d.cost] || [, 'Check cost'])[1])}</span>`}
  ${dl != null && dl >= 0 && dl <= 7 ? `<span class="badge b-bad">${dl === 0 ? 'Due today' : dl + ' days left'}</span>` : ''}${o.myStatus ? `<span class="badge b-info">${esc(o.myStatus)}</span>` : ''}</div>
  <div class="meta">${meta.filter(m => m[1]).map(([k, v]) => `<div>${k}<br><b>${esc(v)}</b></div>`).join('')}</div>
  ${o.match.reasons.length ? `<div class="why"><span class="match">${o.match.score}% match</span> · ${esc(o.match.reasons.slice(0, 2).join(' · '))}</div>` : ''}
  <div class="tiny muted">Source: ${esc(o.source_name || '—')} · ${o.last_verified ? 'verified ' + fmtDate(o.last_verified) : 'updated ' + fmtDate(o.fetched_at)} · ${esc(o.freshness)}</div>
  <div class="actions">${applyButton(o, 'btn sm')}<a class="btn sec sm" href="#/opp/${o.id}">Details</a>
  <button class="btn ghost sm" onclick="saveOpp(${o.id},this)" ${o.myStatus ? 'disabled' : ''}>${I('bookmark', 14)} ${o.myStatus ? esc(o.myStatus) : 'Save'}</button>
  ${o.kind !== 'course' ? `<button class="btn ghost sm" aria-pressed="${inCmp}" onclick="toggleCmp(${o.id},this.getAttribute('aria-pressed')!=='true');this.setAttribute('aria-pressed',S.compare.includes(${o.id}))">${inCmp ? 'In comparison' : 'Compare'}</button>` : ''}</div></article>`;
}
// Clicking a card (not a button or link inside it) opens its detail view.
document.addEventListener('click', e => { const card = e.target.closest('[data-card]'); if (!card || e.target.closest('a,button,input,label,select,summary')) return; location.hash = '#/opp/' + card.dataset.card; });
async function saveOpp(id, btn) { await busy(btn, async () => { await api('/api/applications', { method: 'POST', body: { opportunity_id: id, status: 'Saved' } }); ok('Saved to My Applications'); }); btn.disabled = true; btn.innerHTML = 'Saved'; }
function toggleCmp(id, on) { S.compare = on ? [...new Set([...S.compare, id])].slice(-4) : S.compare.filter(x => x !== id); sessionStorage.setItem('cmp', JSON.stringify(S.compare)); const b = $('#cmpBar'); if (b) b.innerHTML = cmpBar(); }
const cmpBar = () => S.compare.length ? `<div class="alert info row between">${S.compare.length} selected for comparison <span class="row"><a class="btn sm" href="#/compare">Compare now</a><button class="btn sm sec" onclick="S.compare=[];sessionStorage.removeItem('cmp');this.closest('#cmpBar').innerHTML=''">Clear</button></span></div>` : '';

// ---------- dashboard ----------
async function pageDashboard() {
  const c = layout(''); const d = await api('/api/dashboard');
  const section = (title, link, items, emptyMsg) => `<div class="section"><h2>${title}</h2><a href="${link}">See all →</a></div>${items.length ? `<div class="grid">${items.map(oppCard).join('')}</div>` : `<div class="empty small">${emptyMsg}</div>`}`;
  const SUB = ['Applied', 'Registered', 'Enrolled', 'In progress', 'Completed', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Offer received', 'Selected', 'Not selected', 'Rejected'];
  const submitted = SUB.reduce((s, k) => s + (d.appCounts[k] || 0), 0);
  const tracked = Object.values(d.appCounts).reduce((a, b) => a + b, 0);
  const cards = [['Scholarships', d.totals.scholarship, '#/scholarships', 'cap'], ['Career Opportunities', d.totals.career, '#/careers', 'brief'], ['Events', d.totals.event, '#/events', 'trophy'], ['Courses', d.totals.course, '#/skills', 'book'], ['Applications Tracked', tracked, '#/applications', 'list'], ['Applications Submitted', submitted, '#/applications/list', 'check']];
  c.innerHTML = `${!S.me.fullyVerified ? `<div class="alert warn row between"><span>${I('shield', 16)} <b>Complete your verification.</b> ${S.me.emailVerified ? 'Email ✓' : 'Email not verified'} · ${S.me.phoneVerified ? 'Mobile ✓' : 'Mobile not verified'} · ${S.me.onboardingDone ? 'Profile ✓' : 'Profile incomplete'}</span><a class="btn sm" href="#/profile/verification">Verify now</a></div>` : ''}
  <div class="hero"><div><div class="small" style="opacity:.8">${t('welcome')},</div><h1 style="margin:2px 0 6px;color:#fff">${esc(d.name || 'Student')}</h1><p style="opacity:.85;margin:0">${d.completion < 70 ? 'Complete your profile to unlock accurate eligibility checks.' : 'Here are opportunities picked for you.'}</p></div>
  <div class="row"><div class="ring" style="--p:${d.completion}"><b>${d.completion}%</b></div><div><div class="small" style="opacity:.85">Profile complete</div><a class="btn gold sm" href="${S.me.onboardingDone ? '#/profile' : '#/onboarding'}" style="margin-top:6px">${d.completion < 100 ? 'Complete profile' : 'View profile'}</a></div></div></div>
  <div class="summary" role="list">${cards.map(([l, n, h, ic]) => `<a class="sum-card" role="listitem" href="${h}" aria-label="${l}: ${n}"><span class="ic">${I(ic)}</span><b>${n}</b><span>${l}</span></a>`).join('')}</div>
  <div class="grid-2" style="margin-top:22px"><div class="card"><h3>Upcoming deadlines</h3>${d.deadlines.length ? `<ul class="checklist">${d.deadlines.map(a => `<li><span class="badge ${daysLeft(a.deadline) <= 3 ? 'b-bad' : 'b-warn'}">${daysLeft(a.deadline)}d</span><div class="grow"><b>${esc(a.title)}</b><div class="tiny muted">${esc(a.org || '')} · ${fmtDate(a.deadline)} · ${esc(a.status)}</div></div></li>`).join('')}</ul>` : '<p class="muted small">Save opportunities to track their deadlines here.</p>'}</div>
  <div class="card"><div class="row between"><h3 style="margin:0">My Applications</h3><a class="btn sec sm" href="#/applications">Open tracker</a></div><p class="small muted">${tracked} tracked · ${submitted} confirmed submitted by you</p>${d.recent.length ? `<ul class="checklist">${d.recent.map(a => `<li><div class="grow"><b>${esc(a.title)}</b><div class="tiny muted">${esc(a.org || '')}</div></div><span class="badge b-info">${esc(a.status)}</span></li>`).join('')}</ul>` : '<p class="muted small">Nothing tracked yet.</p>'}</div></div>
  ${section('Scholarships for you', '#/scholarships', d.scholarships, 'No matching scholarships yet.')}
  ${section('Internships & placements', '#/careers', d.careers, 'No matching career opportunities yet.')}
  ${section('Upcoming competitions', '#/events', d.events, 'No upcoming events yet.')}
  ${section('Free courses', '#/skills', d.courses, 'No courses listed yet.')}
  <div class="grid-2" style="margin-top:22px"><div class="card"><h3>Suggested mentors</h3>${d.mentors.length ? d.mentors.map(m => `<div class="row" style="margin:8px 0">${avatar(m.photo, m.name)}<div class="grow"><b>${esc(m.name)}</b><div class="tiny muted">${esc(m.designation || '')} ${m.company ? '@ ' + esc(m.company) : ''}</div></div><a class="btn sm sec" href="#/mentor/${m.id}">View</a></div>`).join('') : '<p class="muted small">Verified mentors will appear here.</p>'}<a class="small" href="#/connect/mentors">All mentors →</a></div>
  <div class="card"><h3>Suggested connections</h3>${d.people.length ? d.people.map(p => `<div class="row" style="margin:8px 0">${avatar(p.photo, p.name)}<div class="grow"><b>${esc(p.name)}</b><div class="tiny muted">${esc(p.reasons.join(' · ') || p.headline)}</div></div></div>`).join('') : '<p class="muted small">As more students join, people from your college and field will appear here.</p>'}<a class="small" href="#/connect">Connect People →</a></div></div>
  <p class="center small muted" style="margin-top:28px"><a href="#/about">About BuildPath</a> · <a href="#/privacy">Privacy</a> · <a href="#/notifications">Notifications</a></p>`;
  maybeFeedback(); setTimeout(maybeAskPush, 1200);
}

// ---------- opportunity listing pages ----------
const OFFICIAL = {
  scholarship: [['National Scholarship Portal', 'https://scholarships.gov.in/'], ['AICTE Scholarships', 'https://www.aicte-india.org/schemes/students-development-schemes'], ['Buddy4Study (private aggregator)', 'https://www.buddy4study.com/']],
  career: [['AICTE Internship Portal', 'https://internship.aicte-india.org/'], ['National Career Service', 'https://www.ncs.gov.in/'], ['PM Internship Scheme', 'https://pminternship.mca.gov.in/']],
  course: [['SWAYAM', 'https://swayam.gov.in/'], ['NPTEL', 'https://nptel.ac.in/courses'], ['IBM SkillsBuild', 'https://skillsbuild.org/'], ['Cisco Networking Academy', 'https://www.netacad.com/'], ['Scaler Topics', 'https://www.scaler.com/topics/']],
  event: [['Unstop (competitions)', 'https://unstop.com/competitions'], ['Smart India Hackathon', 'https://www.sih.gov.in/'], ['MLH Hackathons', 'https://mlh.io/']],
};
let sessionLoc = null; // device location used for this session when the user chose not to save it
async function pageList(kind, opts = {}) {
  const active = { scholarship: 'scholarships', career: 'careers', event: 'events', course: 'skills' }[kind];
  const view = 'all';
  const c = layout(active);
  const p = (await loadProfile()).data;
  const titles = { scholarship: ['Scholarships', 'Genuine scholarships from official sources, matched to you one at a time.'], career: ['Career Opportunities', 'Internships, jobs, fellowships and more — the best fit first.'], event: ['Competitions', 'Hackathons, competitions and events that suit you.'], course: ['Build Skills', 'Your next best course or learning step — free learning first.'] }[kind];
  c.innerHTML = `<div class="row between"><div><h1>${titles[0]}</h1><p class="muted">${titles[1]}</p></div><div class="row">${kind === 'course' ? '<a class="btn sec" href="#/roadmap">Career roadmap & skill gaps</a>' : ''}</div></div>
  <div id="liveBox"></div><div id="viewBox"></div><div id="platBox"></div>`;
  platformsSection($('#platBox'), kind);
  if (kind === 'career' && !p.careerPrefs?.types?.length) return careerPrefsPrompt($('#viewBox'));
  const box = $('#viewBox');
  const sel = (name, label, options, val = '') => `<label class="flt"><span>${label}</span><select name="${name}">${options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  let controls = '';
  if (kind === 'scholarship') controls = `<div class="filter-row">${sel('level', 'Education Level', [['', 'All Levels'], ...Object.entries(LEVELS)])}${sel('state', 'Location / State', [['', 'All States'], ...STATES.map(s => [s, s])])}${sel('provider', 'Provider Type', [['', 'All'], ['government', 'Government'], ['private', 'Private']])}<div class="flt"><span id="eligLbl">Eligibility</span><label class="flt-check"><input type="checkbox" name="eligible" value="1" aria-describedby="eligLbl"><span>Eligible Only</span></label></div></div>`;
  else if (kind === 'career') { const types = p.careerPrefs.types || []; controls = `<div class="row between" style="margin-bottom:10px"><div class="chips" role="group" aria-label="Category" id="catNav"><button type="button" class="chip" aria-pressed="true" data-cat="">All</button>${types.map(t_ => `<button type="button" class="chip" aria-pressed="false" data-cat="${esc(t_.replace(/s$/, '').replace(/ opportunitie$/, '').split(' ')[0])}">${esc(t_)}</button>`).join('')}</div><button type="button" class="btn ghost sm" id="chgPrefs">Change preferences</button></div><input type="hidden" name="category" value="">`; }
  else if (kind === 'event') controls = `<div class="filter-row">${sel('category', 'Category', [['', 'All categories'], ...EVENT_TYPES.map(s => [s.replace(/s$/, ''), s])])}${sel('sort', 'Sort by', [['', 'Best match'], ['distance', 'Nearest first'], ['deadline', 'Deadline']])}</div>`;
  else controls = `<div class="filter-row">${sel('category', 'Topic', [['', 'All topics'], ...LEARN.map(s => [s, s])])}${sel('cost', 'Cost', [['', 'Any cost'], ...Object.entries(COST).map(([k, v]) => [k, v[1]])])}</div>`;
  box.innerHTML = `${kind === 'event' ? '<div id="locBox" style="margin-bottom:14px"></div><div id="mapWrap" hidden style="margin-bottom:14px"><div id="map" style="height:380px;border-radius:var(--radius);border:1px solid var(--border)"></div><p class="tiny muted" id="mapNote">Only events with organizer-provided coordinates are plotted.</p></div>' : ''}
  <form id="flt" role="search" class="flt-form"><label class="flt flt-search"><span class="sr">Search</span><input name="q" placeholder="Search ${titles[0].toLowerCase()}…" value="${esc(opts.q || '')}"></label>${controls}</form>
  <div id="cmpBar">${kind !== 'course' ? cmpBar() : ''}</div><div id="listMeta" class="small muted" style="margin-bottom:10px" aria-live="polite"></div><div id="list">${skelGrid()}</div>
  <div class="fetch-more" id="moreBox"></div><div id="srcBox"></div>`;
  const ids = new Set(); let cursor = 0, expand = false, items = [];
  const myLoc = () => sessionLoc || (p.personal?.lat != null ? { lat: p.personal.lat, lng: p.personal.lng } : null);
  const query = () => {
    const fd = readForm($('#flt')); const qs = new URLSearchParams({ kind, limit: 50 });
    for (const [k, v] of Object.entries(fd)) if (v && v !== 'any') qs.set(k, v === true ? '1' : v);
    const l = myLoc(); if (kind === 'event' && l) { qs.set('lat', l.lat); qs.set('lng', l.lng); if (!fd.sort) qs.set('sort', 'distance'); }
    if (expand) qs.set('expand', '1');
    return qs;
  };
  const load = async (reset = true) => {
    if (reset) { cursor = 0; ids.clear(); items = []; $('#list').innerHTML = skelGrid(3); }
    const btn = $('#fetchMoreBtn'); if (btn) { btn.disabled = true; btn.textContent = 'Fetching…'; }
    try {
      const qs = query(); qs.set('cursor', cursor);
      const r = await api('/api/opps?' + qs);
      const fresh = r.items.filter(o => !ids.has(o.id)); fresh.forEach(o => ids.add(o.id)); items.push(...fresh);
      if (reset) $('#list').innerHTML = items.length ? `<div class="grid" id="cards"></div>` : emptyState('No listings match', 'Try changing your filters. BuildPath only shows opportunities from traceable sources — it never fills the page with made-up listings.');
      if (fresh.length) $('#cards').insertAdjacentHTML('beforeend', fresh.map(oppCard).join(''));
      cursor = r.nextCursor ?? cursor + r.items.length;
      $('#listMeta').innerHTML = r.total ? `Showing <b>${items.length}</b> of <b>${r.total}</b> matching ${r.total === 1 ? 'record' : 'records'}${r.total < 50 && !r.nextCursor ? ` — only ${r.total} matching ${r.total === 1 ? 'opportunity was' : 'opportunities were'} found in BuildPath's verified sources` : ''}${r.lastUpdate ? ' · last updated ' + fmtDate(r.lastUpdate) : ''}` : '';
      $('#moreBox').innerHTML = r.nextCursor != null ? `<button class="btn gold" id="fetchMoreBtn">Fetch More</button><span class="tiny muted">Loads the next ${Math.min(50, r.total - items.length)} of ${r.total - items.length} remaining</span>`
        : items.length ? `<span class="small muted">You've reached the end — no more matching records right now.</span>${!expand && kind === 'scholarship' ? '<button class="btn sec sm" id="expandBtn">Expand search to all states</button>' : ''}` : '';
      $('#fetchMoreBtn') && ($('#fetchMoreBtn').onclick = () => load(false));
      $('#expandBtn') && ($('#expandBtn').onclick = () => { expand = true; toast('Showing matches from all states'); load(true); });
      srcStatus(r.sources);
      if (kind === 'event' && !$('#mapWrap').hidden) drawMap(items, r.location);
      window._lastItems = items; window._lastLoc = r.location;
    } catch (e) { if (reset) $('#list').innerHTML = `<div class="alert bad">${esc(e.message)} <button class="btn sm sec" onclick="router()">Retry</button></div>`; else err(e); const b = $('#fetchMoreBtn'); if (b) { b.disabled = false; b.textContent = 'Fetch More'; } }
  };
  const LIVE = ['codeforces', 'greenhouse', 'lever', 'coursera', 'adzuna', 'devpost', 'youtube', 'json_feed', 'rss'];
  const srcStatus = sources => {
    if (!sources?.length) return;
    const live = sources.filter(s => LIVE.includes(s.adapter));
    let snap = null; try { snap = DEMO && localStorage.getItem('buildpath-demo-snapshot'); } catch {}
    const fetched = live.filter(s => !/Missing|Disabled|Needs feed/.test(s.status));
    if (snap && fetched.length) { $('#liveBox').innerHTML = `<div class="alert info small">${I('info', 15)} Real listings fetched from ${fetched.map(s => `<b>${esc(s.name)}</b>`).join(', ')} on ${fmtDate(snap)}. Apply opens each listing's own page on that site. The full BuildPath app refreshes these automatically every 12 hours.</div>`; return; }
    const ok = live.filter(s => /Healthy/.test(s.status));
    $('#liveBox').innerHTML = ok.length ? `<div class="alert ok small">${I('check', 15)} Live from ${ok.map(s => `<b>${esc(s.name)}</b>${s.last_success ? ` (updated ${fmtDate(s.last_success)})` : ''}`).join(', ')}. Apply buttons open each listing's own page on that site.${live.length > ok.length ? ` Not available right now: ${live.filter(s => !/Healthy/.test(s.status)).map(s => `${esc(s.name)} — ${esc(s.last_error || s.status)}`).join('; ')}.` : ''}</div>`
      : live.length ? `<div class="alert warn small">Live fetching is not available right now: ${live.map(s => `${esc(s.name)} — ${esc(s.last_error || s.status)}`).join('; ')}. Showing listings already saved in BuildPath.</div>`
      : `<div class="alert warn small"><b>Live fetching is not available for ${esc(titles[0].toLowerCase())}.</b> The official portals (${sources.slice(0, 3).map(s => esc(s.name)).join(', ')}) don't offer a public data feed that BuildPath may use, so listings here are added by BuildPath admins from those official sites. Use the official portals linked below to see everything they publish.</div>`;
    $('#srcBox').innerHTML = `<details class="card flat" style="margin-top:8px"><summary class="small"><b>Data sources for this page</b> — ${sources.filter(s => /Healthy|Ready/.test(s.status)).length} connected automatically, ${sources.filter(s => /Manual/.test(s.status)).length} admin-reviewed imports, ${sources.filter(s => !/Healthy|Ready|Manual/.test(s.status)).length} unavailable</summary>
      <div class="table-wrap" style="margin-top:8px"><table><thead><tr><th>Source</th><th>Status</th><th>Latest successful update</th></tr></thead><tbody>${sources.map(s => `<tr><td>${esc(s.name)}</td><td><span class="badge ${/Healthy|Ready/.test(s.status) ? 'b-ok' : /Manual/.test(s.status) ? 'b-mute' : 'b-warn'}">${esc(s.status)}</span>${s.last_error ? `<div class="tiny st-not_met">Latest refresh failed: ${esc(s.last_error)}</div>` : ''}</td><td>${s.last_success ? fmtDate(s.last_success) : '—'}</td></tr>`).join('')}</tbody></table></div></details>`;
  };
  let tmr; const reload = () => { clearTimeout(tmr); tmr = setTimeout(() => load(true), 300); };
  $('#flt').addEventListener('input', reload); $('#flt').addEventListener('change', reload); $('#flt').onsubmit = e => { e.preventDefault(); load(true); };
  if (kind === 'career') {
    $('#catNav').onclick = e => { const b = e.target.closest('[data-cat]'); if (!b) return; $$('#catNav .chip').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#flt [name=category]').value = b.dataset.cat; load(true); };
    $('#chgPrefs').onclick = () => careerPrefsPrompt($('#viewBox'));
  }
  if (kind === 'event') {
    const drawLoc = () => {
      const l = myLoc(); const pp = S.profile.data.personal || {};
      $('#locBox').innerHTML = l ? `<div class="loc-card row between"><div><b>${I('pin', 16)} ${esc([pp.city, pp.state].filter(Boolean).join(', ') || 'Your location')}</b><div class="tiny muted">${sessionLoc ? 'Using your device location for this session (not saved)' : pp.locationSource === 'device' && pp.precise ? 'Precise device location saved to your profile' : 'Events are sorted nearest first from this location'}</div></div>
          <div class="row"><button class="btn sec sm" id="chgLoc">Change location</button>${pp.precise ? '<button class="btn ghost sm" id="rmLoc">Remove precise location</button>' : ''}<button class="btn ghost sm" id="mapToggle">Show map</button></div></div>`
        : `<div class="loc-card"><h3 style="margin:0 0 10px">${I('pin')} Discover competitions and events near you.</h3>
          ${locDenied() ? '<div class="alert warn small">Location access was denied earlier, so we won\'t ask again automatically.</div>' : ''}
          <div class="row"><button class="btn" id="allowLoc">Allow Current Location</button><button class="btn sec" id="manLoc">Enter Location Manually</button></div></div>`;
      const after = async loc => { if (loc.source === 'device' && !loc.savePrecise) sessionLoc = { lat: loc.lat, lng: loc.lng }; await loadProfile(); Object.assign(p, S.profile.data); drawLoc(); load(true); };
      $('#allowLoc') && ($('#allowLoc').onclick = () => useDeviceLocation(after));
      $('#manLoc') && ($('#manLoc').onclick = () => manualLocation(after));
      $('#chgLoc') && ($('#chgLoc').onclick = () => { const m = modal(`<h3>Change location</h3><div class="row"><button class="btn" id="cl1">Allow Current Location</button><button class="btn sec" id="cl2">Enter Location Manually</button></div>`); $('#cl1', m.el).onclick = () => { m.close(); useDeviceLocation(after); }; $('#cl2', m.el).onclick = () => { m.close(); manualLocation(after); }; });
      $('#rmLoc') && ($('#rmLoc').onclick = async () => { if (!await confirmBox('Remove your saved precise location? Your city and state stay saved.')) return; await api('/api/profile/location', { method: 'DELETE' }); sessionLoc = null; await loadProfile(); Object.assign(p, S.profile.data); ok('Precise location removed'); drawLoc(); load(true); });
      $('#mapToggle') && ($('#mapToggle').onclick = async () => { const w = $('#mapWrap'); w.hidden = !w.hidden; $('#mapToggle').textContent = w.hidden ? 'Show map' : 'Hide map'; if (!w.hidden) drawMap(window._lastItems || [], window._lastLoc); });
    };
    drawLoc();
  }
  load(true);
}
// Event map: real organiser coordinates only; the user's position is marked separately as "You".
function drawMap(items, loc) {
  const pts = items.filter(o => o.lat != null && o.lng != null).map(o => ({ lat: o.lat, lng: o.lng, label: `${o.title.replace('[DEMO] ', '')}${o.distance != null ? ` · ${o.distance} km` : ''}` }));
  if (loc) pts.push({ lat: loc.lat, lng: loc.lng, label: 'You' });
  $('#mapNote').textContent = `${items.filter(o => o.lat != null).length} of ${items.length} events have organizer-provided coordinates and are shown.`;
  renderMap($('#map'), pts, 10);
}

function careerPrefsPrompt(c, step = 1, draft = null) {
  const cp = draft || { types: S.profile.data.careerPrefs?.types || [], sectors: S.profile.data.careerPrefs?.sectors || S.profile.data.goals?.sectors || [] };
  c.innerHTML = `<div class="card" style="max-width:900px;margin:0 auto"><div class="tiny muted" style="text-transform:uppercase;letter-spacing:.08em">Step ${step} of 2</div>
    <h2>${step === 1 ? 'What type of career opportunity are you looking for?' : 'Which sectors are you interested in?'}</h2><p class="muted">Choose as many as you like. We'll remember this for next time.</p>
    <form id="cp">${step === 1 ? choiceCards('types', CAREER_TYPES, cp.types, { multi: true, cols: 180 }) : choiceCards('sectors', CAREER_SECTORS, cp.sectors, { multi: true, cols: 180 })}
    <div class="row between" style="margin-top:16px">${step === 2 ? '<button type="button" class="btn sec" id="cpBack">← Back</button>' : '<span></span>'}<button class="btn">${step === 1 ? 'Next →' : 'Show my opportunities'}</button></div></form></div>`;
  $('#cpBack') && ($('#cpBack').onclick = () => careerPrefsPrompt(c, 1, cp));
  $('#cp').onsubmit = e => { e.preventDefault(); const d = readForm(e.target);
    if (step === 1) { if (!d.types.length) return err('Choose at least one type of opportunity.'); return careerPrefsPrompt(c, 2, { ...cp, types: d.types }); }
    if (!d.sectors.length) return err('Choose at least one sector, or "Other".');
    busy(e.submitter, async () => { await api('/api/profile', { method: 'PUT', body: { data: { careerPrefs: { types: cp.types, sectors: d.sectors }, goals: { sectors: d.sectors } } } }); await loadProfile(); router(); }); };
}
function learnPrefsPrompt(c) {
  c.innerHTML = `<div class="card" style="max-width:820px;margin:0 auto"><h1>What do you want to learn?</h1><form id="lp"><div class="field"><label>Skills / sectors</label>${chips('learnInterests', LEARN, [])}</div><div class="form-grid">
  ${F('learnPrefs.level', 'Current skill level', { type: 'select', options: ['Beginner', 'Intermediate', 'Advanced'], val: 'Beginner' })}${F('learnPrefs.format', 'Preferred format', { type: 'select', options: ['Video', 'Text / reading', 'Interactive', 'Live classes', 'Any'], val: 'Any' })}
  ${F('learnPrefs.duration', 'Time available', { type: 'select', options: ['< 5 hours', '1–4 weeks', '1–3 months', '3+ months'], val: '1–4 weeks' })}${F('learnPrefs.objective', 'Career objective', { opt: true, val: '' })}</div>${F('learnPrefs.freeOnly', 'Show free options only', { type: 'checkbox', val: true })}<button class="btn">Find courses</button></form></div>`;
  $('#lp').onsubmit = e => { e.preventDefault(); busy(e.submitter, async () => { await api('/api/profile', { method: 'PUT', body: { data: readForm(e.target) } }); pageList('course'); }); };
}
function submitOppModal(kind) {
  const m = modal(`<h3>Submit a ${KIND_LABEL[kind].toLowerCase()}</h3><p class="small muted">Community submissions are labelled "Community Submitted" until a BuildPath admin verifies them against the official source. Please link the official page.</p>
  <form id="so"><div class="form-grid">${F('title', 'Title', { val: '', req: true })}${F('org', 'Organisation / provider', { val: '', req: true })}${F('url', 'Official URL', { type: 'url', val: '', req: true })}${F('deadline', kind === 'course' ? 'Enrolment deadline' : 'Deadline', { type: 'date', val: '', opt: true })}${F('location', 'City / location', { val: '', opt: true })}${F('mode', 'Mode', { type: 'select', options: ['online', 'onsite', 'hybrid', 'remote'], val: '' })}${F('category', 'Category', { val: '', opt: true })}</div>${F('description', 'Description', { type: 'textarea', val: '' })}
  <div class="row" style="justify-content:flex-end"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn">Submit</button></div></form>`);
  $('#so', m.el).onsubmit = e => { e.preventDefault(); busy(e.submitter, async () => { const r = await api('/api/opps/submit', { method: 'POST', body: { ...readForm(e.target), kind } }); m.close(); ok(r.duplicates ? 'This listing already exists — thanks!' : 'Submitted for review. Thank you!'); }); };
}

// ---------- opportunity detail + apply assistance ----------
async function pageOpp(id) {
  const c = layout(''); const o = await api('/api/opps/' + id); const d = o.data;
  const active = { scholarship: 'scholarships', career: 'careers', event: 'events', course: 'skills' }[o.kind]; $$('#side nav a').forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#/' + active));
  const rows = {
    scholarship: [['Provider', o.org], ['Award / assistance', d.amount], ['Education level', d.level], ['Family income limit', d.income], ['Academic requirement', d.academic], ['Location eligibility', o.state || 'All India'], ['Opens', o.opens_at && fmtDate(o.opens_at)], ['Closes', o.deadline && fmtDate(o.deadline)], ['Required documents', (d.documents || []).join(', ')]],
    career: [['Organisation', o.org], ['Category', d.type || o.category], ['Required skills', (o.tags || []).join(', ')], ['Education', d.education], ['Experience', d.experience], ['Location', o.location], ['Mode', o.mode], ['Stipend / salary', d.stipend], ['Duration', d.duration], ['Start date', d.start && fmtDate(d.start)], ['Deadline', o.deadline && fmtDate(o.deadline)]],
    event: [['Organizer', o.org], ['Date', d.date && fmtDate(d.date)], ['Venue', d.venue], ['Full address', d.address], ['City', o.location], ['Distance', o.distance != null ? o.distance + ' km' : null], ['Format', o.mode], ['Fee', d.fee], ['Requirements', d.requirements], ['Registration deadline', o.deadline && fmtDate(o.deadline)], ['Official event website', d.website], ['Registration URL', o.application_url || 'Currently unavailable']],
    course: [['Provider', d.provider || o.org], ['What you will learn', d.learn], ['Skills', (o.tags || []).join(', ')], ['Difficulty', d.difficulty], ['Duration', d.duration], ['Language', d.language], ['Cost', (COST[d.cost] || [, 'Verify on provider site'])[1]], ['Certificate', d.certificate], ['Certificate cost', d.certCost]],
  }[o.kind].filter(r => r[1]);
  const stIcon = { met: '✔', not_met: '✘', missing: '?', manual: '!' }; const stTxt = { met: 'Meets requirement', not_met: 'Does not meet', missing: 'Information missing', manual: 'Needs manual verification' };
  const btnLabel = { scholarship: t('apply'), career: t('apply'), event: 'Join here', course: d.provider === 'YouTube' ? 'Watch on YouTube' : 'Visit course website' }[o.kind];
  c.innerHTML = `<a href="#/${active}" class="small">← Back</a><div class="grid-2" style="margin-top:10px;grid-template-columns:minmax(0,2fr) minmax(280px,1fr)">
  <div class="stack"><div class="card"><div class="row" style="gap:6px;margin-bottom:8px"><span class="badge b-info">${KIND_LABEL[o.kind]}</span><span class="badge ${VER[o.verification]}">${esc(o.verification)}</span><span class="badge b-mute">${esc(o.freshness)}</span></div>
  <h1>${esc(o.title)}</h1><div class="muted">${esc(o.org || '')}</div>${d.image ? `<img src="${esc(safeUrl(d.image))}" alt="" loading="lazy" style="max-width:100%;border-radius:12px;margin-top:12px">` : ''}
  <p style="margin-top:14px;white-space:pre-wrap">${esc(o.description || 'No description provided — see the official page.')}</p>
  <table><tbody>${rows.map(([k, v]) => `<tr><th style="width:38%">${k}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>
  <p class="tiny muted" style="margin-top:12px">Source: ${esc(o.source_name || '—')} · Official link: <a href="${esc(safeUrl(o.url))}" target="_blank" rel="noopener">${esc(o.url)}</a> · Last fetched ${fmtDate(o.fetched_at)}${o.last_verified ? ` · Last verified ${fmtDate(o.last_verified)}` : ' · Not yet verified by BuildPath'}</p>
  ${o.reports >= 2 ? `<div class="alert warn">⚠ ${o.reports} users reported concerns about this listing. Never pay fees to unofficial sites; verify on the official domain.</div>` : ''}
  ${/fee|pay|₹/i.test(d.fee || '') && o.verification !== 'Officially Verified' ? '<div class="alert warn small">This listing mentions a fee. Genuine scholarships never charge application fees. Confirm on the official website before paying.</div>' : ''}</div>
  ${o.kind !== 'course' ? `<div class="card"><h2>Eligibility check</h2><div class="alert ${{ likely: 'ok', not_eligible: 'bad', incomplete: 'warn', unknown: 'info' }[o.eligibility.verdict]}">${esc(o.eligibility.summary)}</div>
  ${o.eligibility.checks.length ? `<ul class="checklist">${o.eligibility.checks.map(ch => `<li><b class="st-${ch.status}" aria-hidden="true">${stIcon[ch.status]}</b><div><b>${esc(ch.label)}</b> — <span class="st-${ch.status}">${stTxt[ch.status]}</span><div class="small muted">${esc(ch.why)}</div></div></li>`).join('')}</ul>` : ''}
  <p class="tiny muted">Eligibility is computed by BuildPath's rule engine from listed criteria and your saved profile. It is not a guarantee — the provider makes the final decision.</p></div>` : ''}</div>
  <div class="stack"><div class="card" style="position:sticky;top:76px"><h3>${o.application ? 'Your status: ' + esc(o.application.status) : 'Ready to proceed?'}</h3>
  ${o.match.reasons.length ? `<div class="why" style="margin-bottom:10px"><span class="match">${o.match.score}% relevance</span><br>${o.match.reasons.map(esc).join('<br>')}<div class="tiny" style="margin-top:4px">Relevance ≠ eligibility or selection chance.</div></div>` : ''}
  <div class="stack apply-box" id="applyBox">${applyButton(o, 'btn', { note: true })}</div>
  ${o.kind === 'event' && o.mode !== 'online' ? `<button class="btn sec" style="width:100%;margin-top:8px" id="mapBtn">${I('pin', 16)} View Location on Map</button>` : ''}
  ${o.kind !== 'course' ? '<button class="btn sec" style="width:100%;margin-top:8px" id="assistBtn">Apply assistance & checklist</button>' : ''}
  <button class="btn sec" style="width:100%;margin-top:8px" id="saveBtn" ${o.application ? 'disabled' : ''}>${I('bookmark', 16)} ${o.application ? 'In My Applications' : 'Save'}</button>
  ${o.application?.started_at && !o.application.applied_at ? `<button class="btn ok" style="width:100%;margin-top:8px" id="doneBtn">${o.kind === 'event' ? 'Record that I registered' : o.kind === 'course' ? 'Record that I enrolled' : 'Record that I submitted my application'}</button>` : o.application?.applied_at ? `<p class="small st-met" style="margin-top:8px">${I('check', 14)} You recorded this as ${esc(o.application.status)} on ${fmtDate(o.application.applied_at)}.</p>` : ''}
  ${o.kind === 'course' && o.application ? `<div class="field" style="margin-top:12px"><label for="prog">My progress: <span id="progv">${o.application.progress}%</span></label><input type="range" id="prog" min="0" max="100" step="10" value="${o.application.progress}"></div><button class="btn ghost sm" onclick="location.hash='#/profile/documents'">Upload completion certificate</button>` : ''}
  <p class="tiny muted" style="margin-top:10px">Applications are completed on the provider's official website. BuildPath never asks for your portal passwords or OTPs.</p>
  <button class="btn ghost sm" id="reportBtn" style="color:var(--bad)">${I('flag', 14)} Report suspicious listing</button></div></div></div>`;
  const track = (status) => api('/api/applications', { method: 'POST', body: { opportunity_id: o.id, status } });
  $('#saveBtn').onclick = e => busy(e.currentTarget, async () => { await track('Saved'); ok('Saved'); pageOpp(id); });
  $('#doneBtn') && ($('#doneBtn').onclick = () => confirmAppModal(o.application.id, o.kind, o.title, done => { if (done) S.justSubmitted = true; pageOpp(id); }));
  $('#mapBtn') && ($('#mapBtn').onclick = () => eventMapModal(o));
  $('#assistBtn') && ($('#assistBtn').onclick = () => assistModal(o));
  $('#reportBtn').onclick = () => { const m = modal(`<h3>Report this listing</h3><form id="rp">${F('reason', 'Reason', { type: 'select', val: '', req: true, options: ['Fake or fraudulent', 'Asks for payment / misleading fees', 'Broken or fake application link', 'Expired', 'Incorrect information', 'Other'] })}${F('details', 'Details', { type: 'textarea', val: '', opt: true })}<div class="row" style="justify-content:flex-end"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn danger">Report</button></div></form>`); $('#rp', m.el).onsubmit = e => { e.preventDefault(); busy(e.submitter, async () => { await api(`/api/opps/${o.id}/report`, { method: 'POST', body: readForm(e.target) }); m.close(); ok('Thanks — our team will review it.'); }); }; };
  $('#prog') && ($('#prog').oninput = e => { $('#progv').textContent = e.target.value + '%'; }, $('#prog').onchange = e => api('/api/applications/' + o.application.id, { method: 'PATCH', body: { progress: +e.target.value } }).then(() => ok('Progress saved')));
  if (S.justSubmitted) { S.justSubmitted = false; maybeFeedback(true); }
}
async function assistModal(o) {
  const a = await api(`/api/opps/${o.id}/assist`);
  const text = a.fields.filter(f => f.value).map(f => `${f.label}: ${f.value}`).join('\n');
  const m = modal(`<div class="row between"><h2>Application assistance</h2><button class="icon-btn" data-close aria-label="Close">${I('x')}</button></div><p class="small muted">Use your saved BuildPath details while filling the official form. Nothing is sent to the provider automatically.</p>
  <h3>Your checklist</h3><ul class="checklist">${a.checklist.map(c => `<li><input type="checkbox" ${c.done ? 'checked' : ''} aria-label="done"> <span>${esc(c.text)}</span></li>`).join('')}</ul>
  <h3 style="margin-top:16px">Field-by-field details</h3><div class="table-wrap"><table><tbody>${a.fields.map(f => `<tr><th style="width:35%">${esc(f.label)}</th><td>${f.value ? esc(f.value) : '<span class="st-missing">Not in profile</span>'}</td><td>${f.value ? `<button class="btn ghost sm" data-copy="${esc(f.value)}">Copy</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
  <h3 style="margin-top:16px">Documents that may be relevant</h3>${a.docs.length ? a.docs.map(d => `<div class="row small" style="margin:6px 0">${d.have ? '<span class="st-met">✔</span>' : '<span class="st-missing">?</span>'} <b>${esc(d.required)}</b> ${d.have ? `— you have "${esc(d.have.name)}" <button class="btn ghost sm" data-doc="${d.have.id}">Open</button>` : '— <a href="#/profile/documents">upload</a>'}</div>`).join('') : `<p class="small muted">No document list recorded for this listing. Your vault: ${a.allDocs.map(d => esc(d.name)).join(', ') || 'empty'}.</p>`}
  <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn sec" id="cpAll">Copy all details</button>${DEMO ? '' : '<button class="btn sec" id="exp">Export (.txt)</button>'}<a class="btn" href="${esc(safeUrl(a.url))}" target="_blank" rel="noopener">Open official form ${I('ext', 16)}</a></div>`, { wide: true });
  m.el.addEventListener('click', async e => { const c = e.target.closest('[data-copy]'); if (c) { await navigator.clipboard.writeText(c.dataset.copy); ok('Copied'); } const d = e.target.closest('[data-doc]'); if (d) { const r = await api(`/api/documents/${d.dataset.doc}/url`); openDoc(r.url); } });
  $('#cpAll', m.el).onclick = async () => { await navigator.clipboard.writeText(text); ok('All details copied'); };
  if ($('#exp', m.el)) $('#exp', m.el).onclick = () => { const b = new Blob([`${o.title} — ${o.org}\n${o.url}\n\n${text}`], { type: 'text/plain' }); const u = URL.createObjectURL(b); const l = document.createElement('a'); l.href = u; l.download = 'buildpath-application-details.txt'; l.click(); URL.revokeObjectURL(u); };
}

// ---------- compare ----------
async function pageCompare() {
  const c = layout('');
  if (!S.compare.length) { c.innerHTML = emptyState('Nothing to compare', 'Tick "Compare" on up to 4 opportunity cards.', '<a class="btn" href="#/careers">Browse opportunities</a>'); return; }
  const items = await Promise.all(S.compare.map(id => api('/api/opps/' + id).catch(() => null))); const L = items.filter(Boolean);
  const row = (k, f) => `<tr><th>${k}</th>${L.map(o => `<td>${f(o) ?? '—'}</td>`).join('')}</tr>`;
  c.innerHTML = `<h1>Compare opportunities</h1><div class="card table-wrap"><table class="cmp"><thead><tr><th></th>${L.map(o => `<th><a href="#/opp/${o.id}">${esc(o.title)}</a><div class="tiny muted">${esc(o.org)}</div></th>`).join('')}</tr></thead><tbody>
  ${row('Type', o => KIND_LABEL[o.kind])}${row('Eligibility', o => `<span class="badge ${ELIG[o.eligibility.verdict][0]}">${ELIG[o.eligibility.verdict][1]}</span>`)}${row('Relevance', o => o.match.score + '%')}
  ${row('Benefit', o => esc(o.data.amount || o.data.stipend || o.data.fee))}${row('Duration', o => esc(o.data.duration))}${row('Deadline', o => o.deadline ? fmtDate(o.deadline) : null)}${row('Location', o => esc([o.location, o.mode].filter(Boolean).join(' · ')))}${row('Verification', o => esc(o.verification))}
  ${row('', o => `<a class="btn sm" href="#/opp/${o.id}">Open</a>`)}</tbody></table></div><button class="btn sec" style="margin-top:12px" onclick="S.compare=[];sessionStorage.removeItem('cmp');pageCompare()">Clear comparison</button>`;
}

// ---------- roadmap ----------
async function pageRoadmap(role) {
  const c = layout('skills'); const r = await api('/api/roadmap' + (role ? '?role=' + encodeURIComponent(role) : ''));
  c.innerHTML = `<a href="#/skills" class="small">← Build Skills</a><h1>Career roadmap & missing-skill detector</h1><div class="card row"><label for="rsel" style="margin:0">Target role</label><select id="rsel" style="max-width:320px"><option value="">Choose a role…</option>${r.roles.map(x => `<option ${x === r.target ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div id="rm"></div>`;
  $('#rsel').onchange = e => location.hash = '#/roadmap/' + encodeURIComponent(e.target.value);
  if (!r.target) { $('#rm').innerHTML = '<p class="muted" style="margin-top:12px">Pick a target role to see your skill gaps and a step-by-step plan.</p>'; return; }
  $('#rm').innerHTML = `<div class="grid-2" style="margin-top:16px"><div class="card"><h3>Readiness for ${esc(r.target)}</h3><div class="progress"><i style="width:${r.readiness}%"></i></div><p class="small" style="margin-top:6px">${r.readiness}% of core skills</p><p><b>You have:</b> ${r.have.map(s => `<span class="tag" style="background:var(--ok-50);color:var(--ok)">${esc(s)}</span>`).join(' ') || '—'}</p><p><b>Missing:</b> ${r.missing.map(s => `<span class="tag" style="background:var(--bad-50);color:var(--bad)">${esc(s)}</span>`).join(' ') || 'None 🎉'}</p></div>
  <div class="card"><h3>Your plan</h3><ol style="padding-left:18px">${r.steps.map(s => `<li style="margin-bottom:12px"><span class="tag">${esc(s.phase)}</span> ${esc(s.action)}${s.courses.length ? `<div class="small">${s.courses.map(c_ => `→ <a href="#/opp/${c_.id}">${esc(c_.title)}</a> <span class="muted">(${esc(c_.org)})</span>`).join('<br>')}</div>` : s.skill ? '<div class="tiny muted">No sourced course yet — try SWAYAM/NPTEL search.</div>' : ''}</li>`).join('')}</ol></div></div>`;
}

// ---------- connect people (includes mentors) ----------
const personCard = p => `<div class="card"><div class="row">${avatar(p.photo, p.name)}<div class="grow" style="min-width:0"><b>${esc(p.name)}</b><div class="small muted">${esc(p.headline)}</div></div></div>
  ${p.reasons?.length ? `<div class="why" style="margin-top:10px">${esc(p.reasons.join(' · '))}</div>` : ''}<div class="small" style="margin-top:8px">${p.college ? `${I('cap', 14)} ${esc(p.college)}${p.gradYear ? ' · ' + p.gradYear : ''}<br>` : ''}${p.company ? `${I('brief', 14)} ${esc(p.company)}<br>` : ''}${p.expertise ? `Expertise: ${esc(p.expertise)}` : ''}</div>
  <div style="margin-top:6px">${p.skills.map(s => `<span class="tag">${esc(s)}</span>`).join(' ')}</div><div class="row" style="margin-top:12px">${connBtn(p)}${p.linkedin ? `<a class="btn ghost sm" href="${esc(safeUrl(p.linkedin))}" target="_blank" rel="noopener">LinkedIn</a>` : ''}${p.website ? `<a class="btn ghost sm" href="${esc(safeUrl(p.website))}" target="_blank" rel="noopener">Website</a>` : ''}${p.instagram ? `<a class="btn ghost sm" href="${esc(safeUrl(p.instagram))}" target="_blank" rel="noopener">Instagram</a>` : ''}${p.email ? `<span class="tiny muted" style="user-select:all">${esc(p.email)}</span>` : ''}</div></div>`;
const mentorCard = m => `<div class="card"><div class="row">${avatar(m.photo, m.name)}<div class="grow"><b>${esc(m.name)}</b><div class="small muted">${esc(m.designation || '')}${m.company ? ' @ ' + esc(m.company) : ''}</div></div></div>
  <div class="row" style="gap:6px;margin-top:8px"><span class="badge ${m.status === 'Verified mentor' ? 'b-ok' : m.status.startsWith('Rejected') ? 'b-bad' : 'b-warn'}">${esc(m.status)}</span><span class="badge ${m.free ? 'b-gold' : 'b-mute'}">${m.free ? 'Free mentorship' : 'Paid' + (m.price ? ' · ' + esc(m.price) : '')}</span>${m.mine ? '<span class="badge b-info">You</span>' : ''}</div>
  <p class="small" style="margin-top:8px">${esc((m.bio || '').slice(0, 140))}${(m.bio || '').length > 140 ? '…' : ''}</p><div class="small"><b>Expertise:</b> ${esc(m.expertise || '')}</div><div class="small muted">${esc(m.availability || '')}</div>
  <div class="row" style="margin-top:10px"><a class="btn sec sm" href="#/mentor/${m.id}">View Profile</a>${!m.mine && S.me.role === 'student' ? `<a class="btn sm" href="#/mentor/${m.id}">Request Mentorship</a>` : ''}${m.connection ? connBtn({ id: m.userId, connection: m.connection }) : ''}${m.linkedin && /^https:\/\/www\.linkedin\.com\/in\//.test(m.linkedin) ? `<a class="btn ghost sm" href="${esc(m.linkedin)}" target="_blank" rel="noopener noreferrer" aria-label="Visit ${esc(m.name)}'s LinkedIn profile (opens in a new tab)">Visit LinkedIn Profile ${I('ext', 13)}</a>` : ''}</div></div>`;
// Generic paginated list with search + Fetch More (people & mentors)
function pagedList(box, { url, render, empty, placeholder }) {
  box.innerHTML = `<form class="filters" onsubmit="return false"><input id="plq" placeholder="${esc(placeholder)}" aria-label="Search"></form><div id="plMeta" class="small muted" style="margin-bottom:10px"></div><div id="plList"></div><div class="fetch-more" id="plMore"></div>`;
  let cursor = 0, q = '', ids = new Set();
  const load = async (reset = true) => {
    if (reset) { cursor = 0; ids = new Set(); $('#plList').innerHTML = skelGrid(3); }
    const r = await api(`${url}?limit=50&cursor=${cursor}&q=${encodeURIComponent(q)}`);
    const fresh = r.items.filter(x => !ids.has(x.id)); fresh.forEach(x => ids.add(x.id));
    if (reset) $('#plList').innerHTML = fresh.length ? '<div class="grid" id="plCards"></div>' : emptyState(...empty);
    if (fresh.length) $('#plCards').insertAdjacentHTML('beforeend', fresh.map(render).join(''));
    cursor = r.nextCursor ?? cursor; $('#plMeta').innerHTML = r.total ? `Showing <b>${ids.size}</b> of <b>${r.total}</b> registered members` : '';
    $('#plMore').innerHTML = r.nextCursor != null ? '<button class="btn gold" id="plMoreBtn">Fetch More</button>' : ids.size ? '<span class="small muted">No more members to show.</span>' : '';
    $('#plMoreBtn') && ($('#plMoreBtn').onclick = e => busy(e.currentTarget, () => load(false)));
  };
  let tm; $('#plq').oninput = e => { clearTimeout(tm); tm = setTimeout(() => { q = e.target.value; load(true); }, 300); };
  load(true);
}
async function pageConnect(tab = 'discover') {
  const c = layout('connect');
  const tabs = [['discover', 'Discover people'], ['mentors', 'Mentors'], ['requests', 'Connection requests'], ['mine', 'My connections'], ['mentorship', 'My mentor requests']];
  c.innerHTML = `<div class="row between"><div><h1>Connect People</h1><p class="muted">Connect with seniors, alumni, professionals and verified mentors. You control what others see in <a href="#/profile/portfolio">privacy settings</a>.</p></div>${S.me.role === 'student' ? `<button class="btn gold" id="becomeBtn">${I('plus', 18)} Become a Mentor</button>` : S.me.role === 'mentor' ? '<a class="btn" href="#/mentor-dashboard">Mentor dashboard</a>' : ''}</div>
  <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${k === tab}" onclick="location.hash='#/connect/${k}'">${l}</button>`).join('')}</div><div id="ct">${skelGrid(3)}</div><div id="platBox"></div>`;
  $('#becomeBtn') && ($('#becomeBtn').onclick = mentorApply);
  const ct = $('#ct');
  if (tab === 'discover') pagedList(ct, { url: '/api/people', render: personCard, placeholder: 'Search by name, college, company, skill…', empty: ['No people found yet', 'As more students and alumni join BuildPath, suggestions from your college and field appear here. Users under 18 are not shown for safety.'] });
  else if (tab === 'mentors') pagedList(ct, { url: '/api/mentors', render: mentorCard, placeholder: 'Search expertise, company, skill…', empty: ['No verified mentors yet', 'Mentors appear here after BuildPath admins verify their professional details.'] });
  else if (tab === 'mentorship') {
    const r = await api('/api/mentor-requests');
    ct.innerHTML = r.sent.length ? `<div class="stack">${r.sent.map(x => `<div class="card"><div class="row between"><b><a href="#/mentor/${x.mentor.id}">${esc(x.mentor.name)}</a></b><span class="badge b-info">${esc(x.status)}</span></div><div class="small muted">${esc(x.data.area)} · sent ${fmtDate(x.created_at)}</div>${x.response ? `<p class="small"><b>Mentor's reply:</b> ${esc(x.response)}</p>` : ''}
      ${x.sessions.length ? `<div class="small"><b>Sessions:</b> ${x.sessions.map(s => `${new Date(s.scheduled_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST · ${esc(s.mode || '')} · ${esc(s.status)}${s.link ? ` · <a href="${esc(safeUrl(s.link))}" target="_blank" rel="noopener">Join link</a>` : ''}`).join('<br>')}</div>` : ''}
      <div class="tiny muted" style="margin-top:6px">Shared with mentor: ${Object.keys(x.data.shared || {}).filter(k => k !== 'name').join(', ') || 'only your name and request'}</div></div>`).join('')}</div>` : emptyState('No mentor requests yet', '', '<a class="btn" href="#/connect/mentors">Find a mentor</a>');
  } else {
    const cs = await api('/api/connections');
    const list = tab === 'requests' ? cs.filter(x => x.status === 'pending') : cs.filter(x => x.status === 'accepted');
    ct.innerHTML = list.length ? `<div class="grid">${list.map(x => personCard({ ...x.other, connection: { id: x.id, status: x.status === 'accepted' ? 'connected' : x.direction } })).join('')}</div>` : emptyState(tab === 'requests' ? 'No pending requests' : 'No connections yet', '', '<a class="btn" href="#/connect/discover">Discover people</a>');
  }
  platformsSection($('#platBox'), 'connect');
}
function connBtn(p) {
  const s = p.connection;
  if (S.me.role === 'admin') return '';
  if (s.status === 'none') return `<button class="btn sm" onclick="connAct('send',${p.id},this)">Send Connection Request</button>`;
  if (s.status === 'sent') return `<button class="btn sec sm" onclick="connAct('remove',${s.id},this)">Cancel request</button>`;
  if (s.status === 'received') return `<button class="btn ok sm" onclick="connAct('accept',${s.id},this)">Accept</button><button class="btn sec sm" onclick="connAct('reject',${s.id},this)">Reject</button>`;
  return `<span class="badge b-ok">Connected</span><button class="btn ghost sm" onclick="connAct('remove',${s.id},this)">Remove</button>`;
}
async function connAct(a, id, btn) {
  if (a === 'remove' && !await confirmBox('Remove this connection?')) return;
  await busy(btn, async () => {
    if (a === 'send') await api('/api/connections', { method: 'POST', body: { user_id: id } });
    if (a === 'accept' || a === 'reject') await api('/api/connections/' + id, { method: 'PATCH', body: { action: a } });
    if (a === 'remove') await api('/api/connections/' + id, { method: 'DELETE' });
    ok({ send: 'Request sent', accept: 'Connected!', reject: 'Request declined', remove: 'Removed' }[a]); router();
  });
}
async function pageMentor(id) {
  const c = layout('connect'); const m = await api('/api/mentors/' + id);
  c.innerHTML = `<a href="#/connect/mentors" class="small">← Mentors</a><div class="grid-2" style="margin-top:10px;grid-template-columns:minmax(0,2fr) minmax(280px,1fr)"><div class="card"><div class="row">${avatar(m.photo, m.name, 'lg')}<div><h1 style="margin:0">${esc(m.name)}</h1><div class="muted">${esc(m.designation || '')}${m.company ? ' @ ' + esc(m.company) : ''}</div><div class="row" style="gap:6px;margin-top:6px"><span class="badge ${m.status === 'Verified mentor' ? 'b-ok' : 'b-warn'}">${esc(m.status)}</span><span class="badge ${m.free ? 'b-gold' : 'b-mute'}">${m.free ? 'Free' : 'Paid · ' + esc(m.price || 'see details')}</span></div></div></div>
  <p style="margin-top:14px;white-space:pre-wrap">${esc(m.bio || '')}</p><table><tbody>${[['Experience', m.experience], ['Education', m.education], ['Expertise', m.expertise], ['Skills', m.skills], ['Areas of mentorship', m.areas], ['Availability', m.availability], ['Preferred communication', m.method], ['Format', m.format], ['Preferred students', m.studentCategory]].filter(r => r[1]).map(([k, v]) => `<tr><th style="width:35%">${k}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table></div>
  <div class="card" style="align-self:start">${m.mine ? '<p>This is your mentor profile.</p>' : m.myRequest ? `<h3>Your request: ${esc(m.myRequest.status)}</h3><p class="small">${esc(m.myRequest.response || '')}</p>` : '<h3>Request mentorship</h3><p class="small muted">Tell the mentor about yourself and what you need help with.</p>'}
  ${!m.mine && S.me.role === 'student' && (!m.myRequest || m.myRequest.status !== 'pending') && m.status === 'Verified mentor' ? '<button class="btn" style="width:100%" id="reqBtn">Request Mentorship</button>' : ''}
  ${m.linkedin ? `<a class="btn sec" style="width:100%;margin-top:8px" href="${esc(safeUrl(m.linkedin))}" target="_blank" rel="noopener noreferrer">Visit LinkedIn Profile ${I('ext', 14)}</a><p class="tiny muted">Opens LinkedIn in a new tab. BuildPath can't send LinkedIn messages or connection requests for you.</p>` : ''}${m.email ? `<p class="small" style="margin-top:8px">Email: <span style="user-select:all">${esc(m.email)}</span></p>` : ''}
  <p class="tiny muted" style="margin-top:10px">Safety: keep conversations professional. Never share passwords, OTPs or pay unofficial fees. Report concerns to support.</p></div></div>`;
  $('#reqBtn') && ($('#reqBtn').onclick = () => {
    const md_ = modal(`<h3>Request mentorship from ${esc(m.name)}</h3><form id="mr" novalidate>${F('intro', 'Introduce yourself', { type: 'textarea', val: '', req: true })}${F('objective', 'Career objective', { val: S.profile?.data?.goals?.shortTerm || '' })}${F('area', 'Area of guidance needed', { val: '', req: true })}${F('reason', 'Why this mentor?', { type: 'textarea', val: '' })}<div class="form-grid">${F('method', 'Preferred meeting method', { type: 'select', val: 'Video call', options: ['Video call', 'Chat', 'Email', 'Phone', 'In person (public place)'] })}${F('availability', 'Your availability', { val: '', ph: 'e.g. weekends after 5pm' })}</div>
    <div class="field"><label>What may this mentor see from your profile?</label><p class="tiny muted" style="margin:0 0 6px">Your documents, finances and contact details are never shared.</p>${choiceCards('shareList', [['education', 'Education'], ['skills', 'Skills'], ['goals', 'Career goals'], ['city', 'City & state']], ['skills', 'goals'], { multi: true, cols: 140 })}</div>
    <div class="row" style="justify-content:flex-end"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn">Send request</button></div></form>`, { wide: true });
    $('#mr', md_.el).onsubmit = e => { e.preventDefault(); if (!validate(e.target, [['intro', v => v.length > 10, 'Write a short introduction (at least a sentence).'], ['area', v => v.length > 2, 'Say what you need help with.']])) return; const v = readForm(e.target); v.share = Object.fromEntries(v.shareList.map(k => [k, true])); delete v.shareList;
      busy(e.submitter, async () => { await api(`/api/mentors/${m.id}/request`, { method: 'POST', body: v }); md_.close(); ok('Request sent!'); pageMentor(id); }); };
  });
}
// Client-side mirror of the server's LinkedIn rule (the server re-checks and normalises).
function normLinkedIn(v) {
  let s = String(v || '').trim(); if (!s) return null; if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  try { const u = new URL(s); if (!/^([a-z]{2,3}\.|www\.|m\.)?linkedin\.com$/i.test(u.hostname)) return null; const m = u.pathname.match(/^\/in\/([A-Za-z0-9\-_%.]{3,100})\/?$/); return m ? `https://www.linkedin.com/in/${decodeURIComponent(m[1])}/` : null; } catch { return null; }
}
async function mentorApply() {
  const ex = await api('/api/mentors/me'); const d = ex?.data || {}; const docs = await api('/api/documents');
  const f = (n, l, o = {}) => F(n, l, { ...o, val: d[n] ?? o.val ?? '' });
  const m = modal(`<h2>Become a Mentor</h2>${ex ? `<div class="alert info">Current status: <b>${esc(ex.status)}</b>${ex.review_note ? ' — ' + esc(ex.review_note) : ''}. Resubmitting resets status to pending review.</div>` : ''}<p class="small muted">Applications are reviewed by BuildPath admins. A verified badge is only granted after manual review. Once approved, sign in with the Mentor sign-in.</p>
  <form id="ma" novalidate><div class="form-grid">${f('fullName', 'Full name', { req: true, val: S.me.name })}${f('email', 'Professional email', { type: 'email', req: true })}${f('linkedin', 'LinkedIn Profile URL', { type: 'url', req: true, ph: 'https://www.linkedin.com/in/your-name/', hint: 'Your personal profile link (linkedin.com/in/…). Company pages and posts are not accepted.' })}${f('company', 'Current company', { req: true })}${f('designation', 'Current designation', { req: true })}${f('yearsExperience', 'Years of experience', { type: 'number', req: true, attrs: 'min="0" max="60" step="0.5"' })}${f('experience', 'Experience summary', { opt: true })}${f('education', 'Education', { req: true })}${f('skills', 'Skills', { opt: true })}${f('expertise', 'Areas of expertise', { req: true })}${f('areas', 'Mentorship interests', { req: true, ph: 'e.g. career guidance, resume reviews, interviews' })}${f('availability', 'Availability', { req: true, ph: 'e.g. 2 hrs/week, weekends' })}${f('studentCategory', 'Preferred student category', { ph: 'e.g. first-year engineering' })}${f('format', 'Mentorship format', { type: 'select', options: ['1:1 video', 'Group sessions', 'Chat / async', 'Mixed'] })}${f('method', 'Preferred communication', { type: 'select', options: ['LinkedIn', 'Email', 'Video call'] })}</div>${f('bio', 'Short professional biography', { type: 'textarea', req: true })}
  <div class="form-grid"><div class="field"><label class="check"><input type="checkbox" name="free" ${d.free === false ? '' : 'checked'}> I offer free (volunteer) mentorship</label></div>${f('price', 'If paid: pricing', { opt: true, ph: '₹/session' })}</div>${F('emailAllowed', 'Students may contact me by email', { type: 'checkbox', val: !!d.emailAllowed })}
  <div class="field"><label>Supporting evidence from your vault <span class="opt">(shared only with BuildPath admins for verification)</span></label>${docs.length ? docs.map(x => `<label class="check small"><input type="checkbox" name="doc_${x.id}" ${(d.doc_ids || []).includes(x.id) ? 'checked' : ''}> ${esc(x.name)} (${esc(x.doc_type)})</label>`).join('') : '<p class="small muted">Upload an experience letter or ID in <a href="#/profile/documents">your vault</a> first (optional).</p>'}</div>
  <div class="row" style="justify-content:flex-end"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn">Submit application</button></div></form>`, { wide: true });
  $('#ma', m.el).onsubmit = e => { e.preventDefault();
    if (!validate(e.target, [['fullName', v => v.length > 1, 'Enter your name.'], ['email', v => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), 'Enter a valid email.'], ['linkedin', v => !!normLinkedIn(v), 'Enter your LinkedIn profile URL, like https://www.linkedin.com/in/your-name/'], ['company', v => v.length > 1, 'Enter your current company.'], ['designation', v => v.length > 1, 'Enter your designation.'], ['yearsExperience', v => v !== '' && +v >= 0 && +v <= 60, 'Enter your years of experience (0–60).'], ['education', v => v.length > 1, 'Enter your education.'], ['areas', v => v.length > 2, 'Enter your mentorship interests.'], ['availability', v => v.length > 1, 'Enter your availability.'], ['expertise', v => v.length > 2, 'Describe your expertise.'], ['bio', v => v.length > 10, 'Write a short biography.']])) return;
    const v = readForm(e.target); v.doc_ids = Object.keys(v).filter(k => k.startsWith('doc_') && v[k]).map(k => +k.slice(4)); Object.keys(v).filter(k => k.startsWith('doc_')).forEach(k => delete v[k]);
    busy(e.submitter, async () => { await api('/api/mentors', { method: 'POST', body: v }); m.close(); ok('Application submitted — pending verification.'); }); };
}

// ---------- mentor dashboard (approved mentors only; enforced by the server) ----------
async function pageMentorDashboard(tab = 'requests') {
  const c = layout('');
  let d; try { d = await api('/api/mentor/dashboard'); } catch (e) { c.innerHTML = emptyState('Mentor dashboard unavailable', esc(e.message), '<a class="btn" href="#/connect/mentors">Back</a>'); return; }
  const p = d.profile;
  c.innerHTML = `<div class="hero"><div><div class="small" style="opacity:.8">Mentor dashboard</div><h1 style="margin:2px 0;color:#fff">${esc(p.fullName)}</h1><p style="margin:0;opacity:.85">${esc(p.designation || '')}${p.company ? ' @ ' + esc(p.company) : ''} · <span class="badge b-gold">${esc(p.status)}</span></p></div>
    <div class="row">${[['Pending', d.stats.pending], ['Active', d.stats.accepted], ['Completed', d.stats.completed], ['Sessions', d.stats.sessions]].map(([l, n]) => `<div style="text-align:center;min-width:70px"><b style="font-size:1.6rem;font-family:var(--display)">${n}</b><div class="tiny" style="opacity:.8">${l}</div></div>`).join('')}</div></div>
    <div class="tabs" style="margin-top:16px">${[['requests', 'Mentorship requests'], ['sessions', 'Sessions'], ['profile', 'Profile & availability']].map(([k, l]) => `<button aria-selected="${k === tab}" onclick="location.hash='#/mentor-dashboard/${k}'">${l}</button>`).join('')}</div><div id="mdt"></div>`;
  const el = $('#mdt');
  const shared = s => `<div class="small" style="background:var(--surface-2);border-radius:10px;padding:10px;margin-top:8px"><b>Shared by the student:</b> ${esc(s.name)}${s.location ? ` · ${esc(s.location)}` : ''}${s.education ? `<br>Education: ${s.education.map(e => esc([e.course || LEVELS[e.level], e.institution].filter(Boolean).join(', '))).join('; ')}` : ''}${s.skills ? `<br>Skills: ${esc(s.skills.join(', '))}` : ''}${s.goals ? `<br>Goals: ${esc([...(s.goals.roles || []), s.goals.shortTerm].filter(Boolean).join(' · '))}` : ''}</div>`;
  if (tab === 'requests') {
    el.innerHTML = d.requests.length ? `<div class="grid">${d.requests.map(x => `<div class="card"><div class="row between"><b>${esc(x.shared.name)}</b><span class="badge b-info">${esc(x.status)}</span></div>${x.data.minor ? '<span class="badge b-warn">Under 18 — group or guardian-present sessions only</span>' : ''}
      <p class="small"><b>Intro:</b> ${esc(x.data.intro)}</p><p class="small"><b>Goal:</b> ${esc(x.data.objective || '')}<br><b>Guidance needed:</b> ${esc(x.data.area)}<br><b>Why you:</b> ${esc(x.data.reason || '')}<br><b>Meeting:</b> ${esc(x.data.method || '')} · ${esc(x.data.availability || '')}</p>${shared(x.shared)}
      ${x.status === 'pending' ? `<div class="row" style="margin-top:10px"><button class="btn ok sm" onclick="mReq(${x.id},'accept')">Accept</button><button class="btn sec sm" onclick="mReq(${x.id},'reject')">Reject</button></div>` : x.status === 'accepted' ? `<div class="row" style="margin-top:10px"><button class="btn sm" onclick="schedModal(${x.id})">Schedule session</button><button class="btn sec sm" onclick="mReq(${x.id},'complete')">Mark mentorship completed</button></div>` : ''}</div>`).join('')}</div>` : emptyState('No requests yet', 'Students can find you under Connect People → Mentors.');
  } else if (tab === 'sessions') {
    const all = d.requests.flatMap(r => r.sessions.map(s => ({ ...s, who: r.shared.name })));
    el.innerHTML = all.length ? `<div class="card table-wrap"><table><thead><tr><th>When (IST)</th><th>Student</th><th>Mode</th><th>Status</th><th></th></tr></thead><tbody>${all.map(s => `<tr><td>${new Date(s.scheduled_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })}</td><td>${esc(s.who)}</td><td>${esc(s.mode || '')}${s.link ? ` · <a href="${esc(safeUrl(s.link))}" target="_blank" rel="noopener">link</a>` : ''}</td><td><span class="badge b-info">${esc(s.status)}</span></td><td>${s.status === 'scheduled' ? `<button class="btn ok sm" onclick="sesAct(${s.id},'completed')">Completed</button> <button class="btn ghost sm" onclick="sesAct(${s.id},'cancelled')">Cancel</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : emptyState('No sessions scheduled', 'Accept a request, then schedule a session.');
  } else {
    el.innerHTML = `<form class="card" id="mpF"><div class="form-grid">${['company', 'designation', 'experience', 'education', 'skills', 'expertise', 'areas', 'availability', 'studentCategory', 'price'].map(k => F(k, { company: 'Company', designation: 'Designation', experience: 'Experience', education: 'Education', skills: 'Skills', expertise: 'Expertise', areas: 'Areas of mentorship', availability: 'Availability', studentCategory: 'Preferred students', price: 'Pricing (if paid)' }[k], { val: p[k] || '' })).join('')}</div>${F('bio', 'Biography', { type: 'textarea', val: p.bio || '' })}
      <div class="form-grid">${F('free', 'I offer free mentorship', { type: 'checkbox', val: p.free })}${F('accepting', 'Accepting new requests', { type: 'checkbox', val: p.accepting !== false })}${F('emailAllowed', 'Students may see my email', { type: 'checkbox', val: !!p.emailAllowed })}</div><button class="btn">Save</button></form>`;
    $('#mpF').onsubmit = e => { e.preventDefault(); busy(e.submitter, async () => { await api('/api/mentor/profile', { method: 'PATCH', body: readForm(e.target) }); ok('Saved'); }); };
  }
}
async function mReq(id, action) { const response = await promptBox(action === 'accept' ? 'Message to the student (how to reach you, time slot)' : 'Optional message to the student'); if (response === null) return; try { await api('/api/mentor-requests/' + id, { method: 'PATCH', body: { action, response } }); ok('Updated'); router(); } catch (e) { err(e); } }
function schedModal(rid) {
  const m = modal(`<h3>Schedule a session</h3><form id="sF" novalidate>${F('scheduled_at', 'Date & time', { type: 'datetime-local', val: '', req: true })}${F('mode', 'Mode', { type: 'select', val: 'Video call', options: ['Video call', 'Phone', 'Chat', 'In person (public place)', 'Group session'] })}${F('link', 'Meeting link', { type: 'url', val: '', opt: true, ph: 'https://…' })}${F('notes', 'Agenda / notes', { type: 'textarea', val: '', opt: true })}<div class="row" style="justify-content:flex-end"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn">Schedule</button></div></form>`);
  $('#sF', m.el).onsubmit = e => { e.preventDefault(); if (!validate(e.target, [['scheduled_at', v => v && new Date(v) > new Date(), 'Choose a future date and time.'], ['link', v => !v || /^https:\/\//.test(v), 'Link must start with https://']])) return; const v = readForm(e.target); v.scheduled_at = new Date(v.scheduled_at).toISOString(); busy(e.submitter, async () => { await api('/api/mentor/sessions', { method: 'POST', body: { ...v, request_id: rid } }); m.close(); ok('Session scheduled — the student has been notified.'); router(); }); };
}
async function sesAct(id, status) { try { await api('/api/mentor/sessions/' + id, { method: 'PATCH', body: { status } }); ok('Updated'); router(); } catch (e) { err(e); } }

// ---------- applications ----------
async function pageApplications(view = 'board', itemId) {
  if (view === 'item') { await pageApplications('list'); if (itemId) appModal(+itemId); return; }
  const c = layout(''); const { statuses, items } = await api('/api/applications');
  const groups = [['Interested', ['Saved', 'Interested', 'Planning to apply', 'Preparing', 'Documents Required', 'Ready to Apply']], ['Started', ['Application Started', 'Registration Started', 'Enrolment Started', 'Redirected to Provider']], ['Applied / registered', ['Applied', 'Registered', 'Enrolled', 'In progress', 'Under Review']], ['In progress', ['Shortlisted', 'Interview Scheduled']], ['Outcome', ['Offer received', 'Selected', 'Completed', 'Not selected', 'Rejected', 'Withdrawn', 'Closed', 'Expired']]];
  c.innerHTML = `<div class="row between"><div><h1>My Applications</h1><p class="muted">Your whole opportunity journey in one place. Statuses change only when you confirm them.</p></div><button class="btn" onclick="appModal()">${I('plus', 16)} Add external application</button></div>
  <div class="grid-4" style="margin-bottom:16px">${groups.map(([g, ss]) => `<div class="card stat"><b>${items.filter(a => ss.includes(a.status)).length}</b><span>${g}</span></div>`).join('')}</div>
  <div class="row between"><form class="filters grow" id="af2" style="margin:0"><input name="q" placeholder="Search applications…" aria-label="Search"><select name="cat" aria-label="Category"><option value="">All categories</option>${['scholarship', 'career', 'event', 'course', 'other'].map(k => `<option value="${k}">${KIND_LABEL[k] || 'Other'}</option>`).join('')}</select><select name="st" aria-label="Status"><option value="">All statuses</option>${statuses.map(s => `<option>${s}</option>`).join('')}</select></form>
  <div class="tabs" style="margin:0;border:0"><button aria-selected="${view === 'board'}" onclick="location.hash='#/applications/board'">Board</button><button aria-selected="${view === 'list'}" onclick="location.hash='#/applications/list'">List</button></div></div><div id="apl" style="margin-top:12px"></div>`;
  const render = () => {
    const f = readForm($('#af2')); const L = items.filter(a => (!f.q || (a.title + a.org + a.notes).toLowerCase().includes(f.q.toLowerCase())) && (!f.cat || (a.kind || a.category) === f.cat) && (!f.st || a.status === f.st));
    if (!items.length) return $('#apl').innerHTML = emptyState('No applications yet', 'Save or apply to opportunities and they will appear here automatically.', '<a class="btn" href="#/scholarships">Find scholarships</a>');
    const item = a => `<div class="app-item"><div class="row between"><b><a href="${a.opportunity_id ? '#/opp/' + a.opportunity_id : esc(safeUrl(a.url))}">${esc(a.title)}</a></b><span class="tag">${esc(KIND_LABEL[a.kind || a.category] || 'Other')}</span></div><div class="small muted">${esc(a.org || '')}${a.deadline ? ` · due ${fmtDate(a.deadline)}` : ''}</div>
    <select aria-label="Status for ${esc(a.title)}" data-st="${a.id}" style="margin-top:8px;min-height:34px;padding:5px 8px">${statuses.map(s => `<option ${s === a.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
    ${a.next_action ? `<div class="tiny" style="margin-top:6px">Next: ${esc(a.next_action)}</div>` : ''}<div class="row" style="margin-top:6px"><button class="btn ghost sm" onclick="appModal(${a.id})">Notes & details</button>${a.url ? `<a class="btn ghost sm" href="${esc(safeUrl(a.url))}" target="_blank" rel="noopener">Official site</a>` : ''}</div></div>`;
    $('#apl').innerHTML = view === 'board' ? `<div class="kanban">${groups.map(([g, ss]) => { const gi = L.filter(a => ss.includes(a.status)); return `<div class="col"><h4>${g}<span>${gi.length}</span></h4>${gi.map(item).join('') || '<p class="tiny muted">Empty</p>'}</div>`; }).join('')}</div>`
      : `<div class="card table-wrap"><table><thead><tr><th>Opportunity</th><th>Category</th><th>Status</th><th>Deadline</th><th>Applied</th><th>Updated</th><th></th></tr></thead><tbody>${L.map(a => `<tr><td><b>${esc(a.title)}</b><div class="tiny muted">${esc(a.org || '')} · ${esc(a.source || '')}</div></td><td>${esc(KIND_LABEL[a.kind || a.category] || 'Other')}</td><td><select data-st="${a.id}" aria-label="Status">${statuses.map(s => `<option ${s === a.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td><td>${fmtDate(a.deadline)}</td><td>${fmtDate(a.applied_at)}</td><td>${fmtDate(a.updated_at)}</td><td><button class="btn ghost sm" onclick="appModal(${a.id})">Edit</button></td></tr>`).join('')}</tbody></table></div>`;
  };
  $('#af2').oninput = render; $('#af2').onsubmit = e => e.preventDefault();
  $('#apl').onchange = async e => { const id = e.target.dataset.st; if (!id) return; try { await api('/api/applications/' + id, { method: 'PATCH', body: { status: e.target.value } }); ok('Status updated'); items.find(a => a.id == id).status = e.target.value; render(); if (e.target.value === 'Applied') maybeFeedback(true); } catch (x) { err(x); } };
  window._apps = items; render();
}
async function appModal(id) {
  const a = (window._apps || []).find(x => x.id === id) || {}; const docs = await api('/api/documents');
  const m = modal(`<h3>${id ? esc(a.title) : 'Add an external application'}</h3>${id ? `<p class="small muted">${esc(a.org || '')} · Status: <b>${esc(a.status)}</b>${a.started_at ? ` · started ${fmtDate(a.started_at)}` : ''}${a.applied_at ? ` · recorded ${fmtDate(a.applied_at)}` : ''}</p><div class="row" style="margin-bottom:10px">${a.url && /^https:\/\//.test(a.url) ? `<a class="btn sec sm" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">Open application page ${I('ext', 13)}</a>` : ''}${a.started_at && !a.applied_at ? '<button type="button" class="btn ok sm" id="amConfirm">Record that I applied</button>' : ''}</div>` : ''}<form id="am">${!id ? `<div class="form-grid">${F('title', 'Opportunity name', { val: '', req: true })}${F('org', 'Organisation', { val: '' })}${F('url', 'Official URL', { type: 'url', val: '' })}${F('category', 'Category', { type: 'select', val: 'career', options: [['scholarship', 'Scholarship'], ['career', 'Internship / job / fellowship'], ['event', 'Competition / event'], ['course', 'Course / programme'], ['other', 'Other']] })}${F('status', 'Status', { type: 'select', val: 'Preparing', options: ['Saved', 'Interested', 'Preparing', 'Documents Required', 'Ready to Apply', 'Applied'] })}</div>` : ''}
  <div class="form-grid">${F('deadline', 'Deadline', { type: 'date', val: a.deadline || '' })}${F('next_action', 'Next action', { val: a.next_action || '', ph: 'e.g. get income certificate attested' })}</div>${F('notes', 'Notes', { type: 'textarea', val: a.notes || '' })}
  ${id && docs.length ? `<div class="field"><label>Supporting documents (for your reference — not shared)</label>${docs.map(d => `<label class="check small"><input type="checkbox" name="d_${d.id}" ${(a.doc_ids || []).includes(d.id) ? 'checked' : ''}> ${esc(d.name)}</label>`).join('')}</div>` : ''}
  <div class="row between">${id ? '<button type="button" class="btn ghost" id="delApp" style="color:var(--bad)">Delete</button>' : '<span></span>'}<div class="row"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn">Save</button></div></div></form>`);
  $('#amConfirm', m.el) && ($('#amConfirm', m.el).onclick = () => { m.close(); confirmAppModal(id, a.kind || a.category, a.title, () => pageApplications()); });
  $('#am', m.el).onsubmit = e => { e.preventDefault(); const v = readForm(e.target); const doc_ids = Object.keys(v).filter(k => k.startsWith('d_') && v[k]).map(k => +k.slice(2)); Object.keys(v).filter(k => k.startsWith('d_')).forEach(k => delete v[k]);
    busy(e.submitter, async () => { id ? await api('/api/applications/' + id, { method: 'PATCH', body: { ...v, doc_ids } }) : await api('/api/applications', { method: 'POST', body: v }); m.close(); ok('Saved'); pageApplications(); }); };
  $('#delApp', m.el) && ($('#delApp', m.el).onclick = async () => { if (await confirmBox('Remove this application from your tracker?')) { await api('/api/applications/' + id, { method: 'DELETE' }); m.close(); pageApplications(); } });
}

// ---------- notifications ----------
async function pageNotifications() {
  const c = layout(''); const ns = await api('/api/notifications');
  c.innerHTML = `<div class="row between"><h1>Notifications</h1><div class="row"><button class="btn sec sm" id="readAll">Mark all read</button><a class="btn ghost sm" href="#/settings">Preferences</a></div></div>
  ${ns.length ? `<div class="card" style="padding:0">${ns.map(n => `<div class="row" style="padding:14px 18px;border-bottom:1px solid var(--border);${n.read ? '' : 'background:var(--primary-50)'}"><span class="badge ${n.type === 'deadline' ? 'b-bad' : n.type === 'match' ? 'b-ok' : 'b-info'}">${esc(n.type)}</span><div class="grow"><a href="${esc(n.link || '#/notifications')}" data-nid="${n.id}"><b>${esc(n.title)}</b></a><div class="small muted">${esc(n.body || '')}</div><div class="tiny muted">${fmtDate(n.created_at)}</div></div><button class="icon-btn" data-del="${n.id}" aria-label="Delete notification">${I('x', 16)}</button></div>`).join('')}</div>` : emptyState('You\'re all caught up', 'New matches, deadline reminders and responses will appear here.')}`;
  $('#readAll').onclick = async () => { await api('/api/notifications/all', { method: 'PATCH' }); await loadMe(); pageNotifications(); };
  c.onclick = async e => { const a = e.target.closest('[data-nid]'); if (a) api('/api/notifications/' + a.dataset.nid, { method: 'PATCH' }); const d = e.target.closest('[data-del]'); if (d) { await api('/api/notifications/' + d.dataset.del, { method: 'DELETE' }); pageNotifications(); } };
  if (ns.some(n => !n.read)) { await api('/api/notifications/all', { method: 'PATCH' }); S.me.unread = 0; }
}

// ---------- about / privacy ----------
function pageAbout() {
  const c = layout('');
  c.innerHTML = `<div class="hero"><div><h1>About BUILDPATH</h1><p style="opacity:.9;max-width:640px;margin:0">Opportunity Access for Every Student. BuildPath helps students from smaller towns, low-income backgrounds and limited professional networks discover scholarships, internships, competitions, mentors and free skill-building — and apply with confidence.</p></div></div>
  <div class="grid-2" style="margin-top:18px">
  <div class="card"><h3>Why BuildPath exists</h3><p>Opportunity information is scattered across hundreds of portals, eligibility rules are confusing, and application processes can be intimidating. Students without networks miss out — not because they aren't capable, but because they never hear about the opportunity or aren't sure they qualify.</p></div>
  <div class="card"><h3>How it works</h3><ol style="padding-left:18px"><li>Create one profile (education, skills, goals, private financial info).</li><li>BuildPath gathers opportunities from official and verified sources.</li><li>A rule-based engine checks each listed criterion against your profile.</li><li>You apply on the official site with BuildPath's checklist and track everything.</li></ol></div>
  <div class="card"><h3>How AI matching works</h3><p><b>Eligibility</b> comes from a transparent rule engine — each requirement is shown as met, not met, missing, or needs manual verification. AI is <b>never</b> allowed to decide official eligibility.</p><p><b>Relevance</b> (the % match) is a separate score based on your skills, interests, goals and location. It is not an eligibility guarantee or a selection probability.</p></div>
  <div class="card"><h3>Where opportunities come from & verification</h3><p>Official APIs and permitted feeds where available; otherwise admin-reviewed imports from official portals (NSP, AICTE, NCS, SWAYAM, NPTEL…). BuildPath never bypasses logins, CAPTCHAs or OTPs, and never fabricates listings.</p><p>Badges: <span class="badge b-ok">Officially Verified</span> <span class="badge b-ok">Partner Verified</span> <span class="badge b-info">BuildPath Admin Reviewed</span> <span class="badge b-warn">Community Submitted</span> <span class="badge b-mute">Unverified</span></p></div>
  <div class="card"><h3>Accessibility</h3><p>Keyboard navigation, screen-reader labels, high-contrast readable mode (Settings → Accessibility), low-bandwidth design with no heavy media, and English/Hindi/Marathi interface with more Indian languages coming.</p></div>
  <div class="card"><h3>Privacy & security</h3><p>Designed with India's DPDP Act 2023 and DPDP Rules 2025 in mind: consent at signup, minimal and optional sensitive fields, private document vault with expiring links, guardian consent for minors, data export and account deletion in Settings. <a href="#/privacy">Read the privacy notice</a>.</p></div>
  <div class="card"><h3>Important</h3><p>BuildPath is an opportunity-discovery and assistance platform. It <b>does not guarantee</b> selection, employment or scholarship awards. Always confirm details on the provider's official website.</p></div>
  <div class="card"><h3>Contact & feedback</h3><p>Support: use the feedback form below or report a listing from its page.</p><button class="btn" onclick="feedbackModal()">Give feedback</button></div></div>`;
}
function pagePrivacy() {
  const body = `<h1>Privacy notice</h1><p class="muted">Last updated ${fmtDate(new Date().toISOString().slice(0, 10))}</p>
  <h3>What we collect</h3><p>Account details, profile information you choose to provide (education, skills, goals), optional sensitive information (family income range, category, disability) used only for eligibility checks, documents you upload, and your application tracking data.</p>
  <h3>Why</h3><p>Solely to recommend opportunities, check eligibility, assist applications and send reminders you've enabled. We do not sell data. Aggregated, anonymised statistics may be used to measure impact.</p>
  <h3>Your rights (DPDP Act 2023)</h3><p>Access and export your data, correct or erase it, withdraw consent (delete your account), and nominate a representative. Use Settings → Privacy & data.</p>
  <h3>Children</h3><p>Users under 18 require verifiable parent/guardian consent. Minors are hidden from people discovery, cannot send connection requests, and mentor sessions are flagged for group or guardian-present settings.</p>
  <h3>Security</h3><p>Passwords are hashed (scrypt). Documents are stored privately and opened only via signed links that expire after 5 minutes. Financial details and documents are never shown to other users or in analytics.</p>
  <h3>Grievances</h3><p>Contact the BuildPath grievance officer through the feedback form; we aim to respond within the timelines set by the DPDP Rules.</p>`;
  if (S.me) { layout('').innerHTML = `<div class="card">${body}</div>`; } else $('#root').innerHTML = `<div class="content"><div class="card">${body}<a class="btn" href="#/register">Back</a></div></div>`;
}

// ---------- feedback ----------
function maybeFeedback(force) {
  const last = S.profile?.data?.feedbackGivenAt; const asked = localStorage.getItem('fbAsked-' + S.me.id);
  if (last && Date.now() - new Date(last.replace(' ', 'T') + 'Z') < 30 * 864e5) return;
  if (asked && Date.now() - Number(asked) < 7 * 864e5) return;
  if (!force) return;
  try { localStorage.setItem('fbAsked-' + S.me.id, Date.now()); } catch {}
  setTimeout(feedbackModal, 600);
}
function feedbackModal() {
  const q = [['overall', 'Overall rating'], ['ux', 'User experience'], ['finding', 'Ease of finding opportunities'], ['recommendations', 'Quality of recommendations'], ['accuracy', 'Accuracy of eligibility information']];
  const m = modal(`<h2>How is BuildPath working for you?</h2><form id="fb">${q.map(([k, l]) => `<div class="field"><label>${l}</label><div class="stars" data-k="${k}" role="radiogroup" aria-label="${l}">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-n="${n}" aria-label="${n} star">★</button>`).join('')}</div></div>`).join('')}
  ${F('suggestions', 'Suggestions for improvement', { type: 'textarea', val: '', opt: true })}<div class="row" style="justify-content:flex-end"><button type="button" class="btn sec" data-close>Maybe later</button><button class="btn">Submit</button></div></form>`);
  const r = {}; m.el.querySelectorAll('.stars').forEach(s => s.onclick = e => { const n = +e.target.dataset.n; if (!n) return; r[s.dataset.k] = n; $$('button', s).forEach(b => b.classList.toggle('on', +b.dataset.n <= n)); });
  $('#fb', m.el).onsubmit = e => { e.preventDefault(); busy(e.submitter, async () => { await api('/api/feedback', { method: 'POST', body: { ratings: r, text: readForm(e.target).suggestions } }); m.close(); ok('Thank you for your feedback!'); if (S.profile) S.profile.data.feedbackGivenAt = new Date().toISOString().slice(0, 19).replace('T', ' '); }); };
}

// ---------- settings ----------
async function pageSettings() {
  const c = layout(''); await loadProfile(); const d = S.profile.data; const np = d.notifyPrefs || {};
  c.innerHTML = `<h1>Settings</h1><div class="grid-2">
  <form class="card" id="s0"><h3>Theme</h3><p class="small muted">Choose your BuildPath palette.</p>${choiceCards('palette', [['royal', 'Royal Navy', 'Navy with gold'], ['imperial', 'Imperial Purple', 'Purple with gold'], ['emerald', 'Emerald Crown', 'Emerald with gold'], ['ruby', 'Ruby Velvet', 'Ruby with gold']], d.palette || 'royal', { cols: 150 })}<button class="btn" style="margin-top:12px">Save theme</button></form>
  <div class="card"><h3>Location</h3><p class="small">${d.personal?.city ? `Saved: <b>${esc([d.personal.city, d.personal.state].filter(Boolean).join(', '))}</b> (${d.personal.precise ? 'precise device location saved' : d.personal.locationSource === 'device' ? 'city from your device' : 'chosen manually'})` : 'No location saved.'}</p><div class="row"><button class="btn sec" id="setLocDev">Use my current location</button><button class="btn sec" id="setLocMan">Enter manually</button>${d.personal?.precise ? '<button class="btn ghost" id="setLocRm" style="color:var(--bad)">Remove precise location</button>' : ''}</div></div>
  <form class="card" id="s1"><h3>Language & accessibility</h3>${F('personal.language', 'Interface language', { type: 'select', options: [['en', 'English'], ['hi', 'हिन्दी (Hindi)'], ['mr', 'मराठी (Marathi)']] })}${F('a11y.mode', 'Accessibility mode (larger text, higher contrast, simplified spacing)', { type: 'checkbox', val: !!d.a11y?.mode })}<button class="btn">Save</button></form>
  <div class="card" id="s2" style="grid-column:1/-1"></div>
  <form class="card" id="s3"><h3>Change password</h3>${F('current', 'Current password', { type: 'password', val: '', req: true })}${F('password', 'New password', { type: 'password', val: '', req: true })}<button class="btn">Update password</button></form>
  ${DEMO ? '<div class="card"><h3>Demo data</h3><p class="small">This demo stores its data only in this browser.</p><button class="btn sec" onclick="resetDemo()">Reset demo</button></div>' : ''}
  <div class="card"><h3>Privacy & data</h3><p class="small">Download everything BuildPath stores about you, or permanently delete your account and documents.</p><div class="row"><button class="btn sec" id="expData">Export my data</button><a class="btn sec" href="#/profile/portfolio">Privacy controls</a><button class="btn danger" id="delAcc">Delete account</button></div></div></div>`;
  const save = id => $(id).onsubmit = e => { e.preventDefault(); busy(e.submitter, async () => { await api('/api/profile', { method: 'PUT', body: { data: readForm(e.target) } }); await loadMe(); ok('Saved'); layout(''); pageSettings(); }); };
  save('#s0'); save('#s1'); notificationSettings($('#s2'));
  $('#s0').addEventListener('change', () => { document.documentElement.dataset.palette = readForm($('#s0')).palette; });
  $('#setLocDev').onclick = () => useDeviceLocation(() => pageSettings());
  $('#setLocMan').onclick = () => manualLocation(() => pageSettings());
  $('#setLocRm') && ($('#setLocRm').onclick = async () => { if (!await confirmBox('Remove your saved precise location?')) return; await api('/api/profile/location', { method: 'DELETE' }); ok('Precise location removed'); pageSettings(); });
  $('#s3').onsubmit = e => { e.preventDefault(); busy(e.submitter, async () => { await api('/api/auth/change-password', { method: 'POST', body: readForm(e.target) }); ok('Password changed'); e.target.reset(); }); };
  $('#expData').onclick = async () => { if (!DEMO) { location.href = '/api/export'; return; } const d = await api('/api/export'); const txt = JSON.stringify(d, null, 2); const m = modal(`<div class="row between"><h3>Your data</h3><button class="icon-btn" data-close aria-label="Close">${I('x')}</button></div><p class="small muted">Everything BuildPath stores about you. Copy it to keep a copy.</p><textarea id="expTxt" readonly style="min-height:320px;font-family:monospace;font-size:.78rem">${esc(txt)}</textarea><button class="btn" id="expCopy">Copy all</button>`, { wide: true }); $('#expCopy', m.el).onclick = () => navigator.clipboard.writeText(txt).then(() => ok('Copied'), () => { $('#expTxt', m.el).select(); }); };
  $('#delAcc').onclick = () => { const m = modal(`<h3>Delete your account?</h3><p>This permanently deletes your profile, documents, applications and connections. This cannot be undone.</p><form id="da">${F('password', 'Confirm with your password', { type: 'password', val: '', req: true })}<div class="row" style="justify-content:flex-end"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn danger">Delete permanently</button></div></form>`); $('#da', m.el).onsubmit = e => { e.preventDefault(); busy(e.submitter, async () => { await api('/api/account', { method: 'DELETE', body: readForm(e.target) }); m.close(); S.me = null; location.hash = '#/login'; toast('Account deleted'); }); }; };
}

// ---------- search ----------
async function pageSearch(q) {
  const c = layout(''); const r = await api('/api/opps?q=' + encodeURIComponent(q));
  c.innerHTML = `<h1>Results for "${esc(q)}"</h1>${r.items.length ? `<div class="grid">${r.items.map(oppCard).join('')}</div>` : emptyState('No results', 'Try other keywords or browse categories.')}`;
}

// ---------- AI assistant ----------
const chatHist = [];
function toggleChat() {
  const ex = $('#chat'); if (ex) return ex.remove();
  const el = document.createElement('section'); el.className = 'chat'; el.id = 'chat'; el.setAttribute('aria-label', 'BuildPath AI assistant');
  el.innerHTML = `<header><div><b>BuildPath AI</b><div class="tiny" style="opacity:.8">${S.config.ai ? 'AI-assisted · uses only sourced data' : 'Smart assistant · sourced data only'}</div></div><button class="icon-btn" aria-label="Close assistant" id="chatX">${I('x')}</button></header>
  <div class="msgs" id="msgs">${chatHist.length ? chatHist.map(m => `<div class="msg ${m.role === 'user' ? 'user' : 'bot'}">${m.role === 'user' ? esc(m.content) : md(m.content)}</div>`).join('') : `<div class="msg bot">Hi ${esc(S.me.name?.split(' ')[0] || '')}! Ask me things like:<br>• Which scholarships can I apply for?<br>• Find free certifications in Python<br>• Which competitions are near my city?<br>• Help me write an application statement</div>`}</div>
  <form id="chatF"><label class="sr" for="chatIn">Message</label><input id="chatIn" placeholder="Ask anything…" autocomplete="off"><button class="btn" aria-label="Send">➤</button></form>`;
  document.body.append(el); $('#chatIn').focus(); $('#chatX').onclick = () => el.remove();
  $('#chatF').onsubmit = async e => { e.preventDefault(); const v = $('#chatIn').value.trim(); if (!v) return; $('#chatIn').value = '';
    const box = $('#msgs'); box.insertAdjacentHTML('beforeend', `<div class="msg user">${esc(v)}</div><div class="msg bot" id="typing">Thinking…</div>`); box.scrollTop = box.scrollHeight;
    try { const r = await api('/api/assistant', { method: 'POST', body: { message: v, history: chatHist } }); chatHist.push({ role: 'user', content: v }, { role: 'assistant', content: r.reply }); $('#typing').outerHTML = `<div class="msg bot">${md(r.reply)}</div>`; }
    catch (x) { $('#typing').outerHTML = `<div class="msg bot">${esc(x.message)}</div>`; } box.scrollTop = box.scrollHeight; };
}

function resetDemo() { const m = modal(`<h3>Reset the demo?</h3><p>This clears every account, upload and change made in this browser and restores the sample data.</p><div class="row" style="justify-content:flex-end"><button class="btn sec" data-close>Cancel</button><button class="btn danger" id="rsY">Reset</button></div>`); $('#rsY', m.el).onclick = () => { try { for (const k of ['buildpath-demo-db', 'buildpath-demo-fs', 'buildpath-demo-cookie']) localStorage.setItem(k, ''); } catch {} location.hash = ''; location.reload(); }; }
