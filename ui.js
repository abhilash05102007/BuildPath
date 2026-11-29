/* BuildPath — interactive components: combobox, tags, choice cards, location, verification, document vault, top-bar menus */
'use strict';

// ---------- choice cards (single or multi select) ----------
function choiceCards(name, options, selected, { multi = false, cols, variant = '' } = {}) {
  const sel = multi ? (selected ?? get(S.profile?.data || {}, name) ?? []) : (selected ?? get(S.profile?.data || {}, name) ?? '');
  const isOn = v => multi ? sel.includes(v) : String(sel) === String(v);
  const vCls = variant === 'pill' ? ' pills' : variant === 'segment' ? ' segments' : '';
  return `<div class="choices${vCls}" data-choices="${name}" data-multi="${multi ? 1 : 0}" role="${multi ? 'group' : 'radiogroup'}" ${!vCls && cols ? `style="grid-template-columns:repeat(auto-fill,minmax(${cols}px,1fr))"` : ''}>${options.map(o => {
    const [v, l, d] = Array.isArray(o) ? o : [o, o];
    return `<button type="button" class="choice" ${multi ? `aria-pressed="${isOn(v)}"` : `role="radio" aria-checked="${isOn(v)}"`} data-v="${esc(v)}"><span class="tick" aria-hidden="true">${I('check', 13)}</span><span>${esc(l)}${d ? `<small>${esc(d)}</small>` : ''}</span></button>`;
  }).join('')}</div><input type="hidden" name="${name}" ${multi ? 'data-json' : ''} value='${esc(multi ? JSON.stringify(sel) : sel)}'>`;
}
document.addEventListener('click', e => {
  const c = e.target.closest('[data-choices] .choice'); if (!c) return;
  const wrap = c.parentElement; const multi = wrap.dataset.multi === '1'; const inp = wrap.nextElementSibling;
  if (multi) { c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true'); inp.value = JSON.stringify($$('.choice[aria-pressed=true]', wrap).map(x => x.dataset.v)); }
  else { $$('.choice', wrap).forEach(x => x.setAttribute('aria-checked', x === c)); inp.value = c.dataset.v; }
  inp.dispatchEvent(new Event('change', { bubbles: true }));
});

// ---------- searchable combobox ----------
// options: [{value, label, sub, group}]; allowOther: label for a trailing "other" option; allowFree: keep typed text
let comboSeq = 0;
function combo(el, { name, options, value = '', placeholder = 'Search…', allowOther, allowFree = false, onSelect, required = false, label = '' }) {
  const id = 'cb' + (++comboSeq);
  const cur = options.find(o => o.value === value);
  el.classList.add('combo');
  el.innerHTML = `<input type="text" id="${id}" role="combobox" aria-expanded="false" aria-controls="${id}-list" aria-autocomplete="list" autocomplete="off" placeholder="${esc(placeholder)}" value="${esc(cur ? cur.label : value === '__other' ? allowOther || '' : value)}" ${required ? 'required' : ''} ${label ? `aria-label="${esc(label)}"` : ''}><span class="caret" aria-hidden="true">▾</span>
    ${name ? `<input type="hidden" name="${name}" value="${esc(value)}">` : ''}<div class="combo-list" id="${id}-list" role="listbox" hidden></div>`;
  const input = $('input[type=text]', el), list = $('.combo-list', el), hidden = name ? $('input[type=hidden]', el) : null;
  let active = -1, shown = [];
  const set = (v, lbl) => { if (hidden) hidden.value = v; input.value = lbl; close(); onSelect && onSelect(v, options.find(o => o.value === v)); el.dispatchEvent(new CustomEvent('combo-change', { detail: v, bubbles: true })); };
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); };
  const render = () => {
    const q = input.value.trim().toLowerCase();
    shown = options.filter(o => !q || (o.label + ' ' + (o.sub || '') + ' ' + (o.group || '')).toLowerCase().includes(q)).slice(0, 120);
    let html = '', g = null;
    shown.forEach((o, i) => { if (o.group && o.group !== g) { g = o.group; html += `<div class="grp">${esc(g)}</div>`; } html += `<div role="option" id="${id}-o${i}" data-i="${i}" aria-selected="${i === active}"><span>${esc(o.label)}</span>${o.sub ? `<span class="tiny muted">${esc(o.sub)}</span>` : ''}</div>`; });
    if (!shown.length && !allowOther) html += `<div class="grp">${allowFree ? 'Press Enter to use what you typed' : 'No matches'}</div>`;
    if (allowOther) html += `<div role="option" class="other" data-other="1" id="${id}-other" aria-selected="${active === shown.length}">${esc(allowOther)}</div>`;
    list.innerHTML = html; list.hidden = false; input.setAttribute('aria-expanded', 'true');
    input.setAttribute('aria-activedescendant', active >= 0 ? (active === shown.length ? `${id}-other` : `${id}-o${active}`) : '');
  };
  input.addEventListener('focus', () => { active = -1; render(); });
  input.addEventListener('input', () => { active = -1; if (hidden && allowFree) hidden.value = input.value; else if (hidden) hidden.value = ''; render(); });
  input.addEventListener('keydown', e => {
    const max = shown.length + (allowOther ? 1 : 0) - 1;
    if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(max, active + 1); render(); $(`[aria-selected=true]`, list)?.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); render(); }
    else if (e.key === 'Enter') { if (!list.hidden) { e.preventDefault(); if (active === shown.length && allowOther) set('__other', allowOther); else if (shown[active]) set(shown[active].value, shown[active].label); else if (allowFree && input.value.trim()) set(input.value.trim(), input.value.trim()); } }
    else if (e.key === 'Escape') close();
  });
  list.addEventListener('mousedown', e => { e.preventDefault(); const o = e.target.closest('[role=option]'); if (!o) return; if (o.dataset.other) set('__other', allowOther); else { const x = shown[+o.dataset.i]; set(x.value, x.label); } });
  input.addEventListener('blur', () => setTimeout(() => {
    close();
    if (hidden && !hidden.value && input.value && !allowFree) { const m = options.find(o => o.label.toLowerCase() === input.value.trim().toLowerCase()); if (m) set(m.value, m.label); else { input.value = ''; } }
  }, 120));
  return { set, get value() { return hidden ? hidden.value : input.value; } };
}

// ---------- tags input (multi-select with search + custom) ----------
function tagsInput(el, { name, values = [], suggestions = [], placeholder = 'Type and press Enter' }) {
  let vals = [...values]; const id = 'tg' + (++comboSeq);
  el.innerHTML = `<div class="tags-box"><span class="tg-list"></span><input id="${id}" list="${id}-dl" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}"></div><datalist id="${id}-dl">${suggestions.map(s => `<option value="${esc(s)}">`).join('')}</datalist><input type="hidden" name="${name}" data-json>`;
  const inp = $(`#${id}`, el), hid = $('input[type=hidden]', el);
  const draw = () => { $('.tg-list', el).innerHTML = vals.map((v, i) => `<span class="tg">${esc(v)}<button type="button" data-rm="${i}" aria-label="Remove ${esc(v)}">×</button></span>`).join(''); hid.value = JSON.stringify(vals); };
  const add = v => { v = v.trim().replace(/,$/, ''); if (v && !vals.some(x => x.toLowerCase() === v.toLowerCase())) vals.push(v.slice(0, 80)); inp.value = ''; draw(); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(inp.value); } else if (e.key === 'Backspace' && !inp.value && vals.length) { vals.pop(); draw(); } });
  inp.addEventListener('change', () => { if (suggestions.includes(inp.value)) add(inp.value); });
  inp.addEventListener('blur', () => inp.value && add(inp.value));
  el.addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) { vals.splice(+b.dataset.rm, 1); draw(); } });
  draw();
}

// ---------- field validation ----------
function validate(form, rules) {
  $$('.field.invalid', form).forEach(f => { f.classList.remove('invalid'); f.querySelector('.err-msg')?.remove(); });
  let first = null;
  for (const [name, test, msg] of rules) {
    const el = form.querySelector(`[name="${name}"]`); if (!el) continue;
    if (!test(el.value.trim(), el)) {
      const f = el.closest('.field') || el.parentElement; f.classList.add('invalid'); f.insertAdjacentHTML('beforeend', `<div class="err-msg" role="alert">${esc(msg)}</div>`);
      first = first || (el.type === 'hidden' ? f.querySelector('input:not([type=hidden]),button') : el);
    }
  }
  if (first) { first.focus(); first.scrollIntoView({ block: 'center', behavior: 'smooth' }); return false; }
  return true;
}
const isUrl = v => !v || /^https?:\/\/[^\s]+\.[^\s]+/.test(v);

// ---------- location ----------
// Returns {lat,lng,accuracy} from the browser after explicit user consent, or throws a friendly error.
async function getDeviceLocation() {
  if (!('geolocation' in navigator)) throw new Error('Your browser does not support location access. Please enter your location manually.');
  if (!window.isSecureContext) throw new Error('Location needs a secure connection (HTTPS). Open BuildPath over https:// (or localhost during development), or enter your location manually.');
  try { const st = await navigator.permissions?.query({ name: 'geolocation' }); if (st?.state === 'denied') { const e = new Error('Location permission is blocked for this site. You can allow it from your browser\'s site settings, or enter your location manually.'); e.denied = true; throw e; } } catch (e) { if (e.denied) throw e; }
  return new Promise((ok, no) => navigator.geolocation.getCurrentPosition(
    p => ok({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5), accuracy: Math.round(p.coords.accuracy) }),
    e => { const m = { 1: 'You denied location access. No problem — enter your location manually.', 2: 'Your location could not be determined. Location services may be turned off on your device, or no signal is available. Please enter your location manually.', 3: 'Finding your location took too long. Please try again or enter it manually.' }[e.code] || 'Location is unavailable on this device. Please enter it manually.'; const x = new Error(m); x.denied = e.code === 1; no(x); },
    { enableHighAccuracy: false, timeout: 15000, maximumAge: 5 * 60e3 }));
}
const LOC_DENIED_KEY = 'buildpath-loc-denied';
const locDenied = () => { try { return localStorage.getItem(LOC_DENIED_KEY) === '1'; } catch { return false; } };
const setLocDenied = v => { try { v ? localStorage.setItem(LOC_DENIED_KEY, '1') : localStorage.removeItem(LOC_DENIED_KEY); } catch {} };

// Full flow: browser permission -> coordinates -> reverse geocode -> save per privacy preference. Calls onDone(location).
async function useDeviceLocation(onDone, { savePreciseDefault = false } = {}) {
  const m = modal(`<h3>${I('pin')} Allow location access?</h3><p>Allow BuildPath to use your current location to find competitions and events near you. Your browser will ask for permission. Your exact location is never shown to other users.</p>
    <label class="check small" style="font-weight:500"><input type="checkbox" id="savePrecise" ${savePreciseDefault ? 'checked' : ''}> Save my precise location to my profile (otherwise only city and state are saved)</label>
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn sec" data-close>Cancel</button><button class="btn" id="locGo">Allow Current Location</button></div>`);
  $('#locGo', m.el).onclick = async () => {
    const savePrecise = $('#savePrecise', m.el).checked; const btn = $('#locGo', m.el); btn.disabled = true; btn.textContent = 'Waiting for your browser…';
    try {
      const pos = await getDeviceLocation(); setLocDenied(false);
      btn.textContent = 'Finding your city…';
      let place = {};
      try { place = await api(`/api/geo/reverse?lat=${pos.lat}&lng=${pos.lng}`); } catch (e) { place = { warning: 'Could not look up your city: ' + e.message }; }
      const loc = { lat: pos.lat, lng: pos.lng, accuracy: pos.accuracy, city: place.city || null, district: place.district || null, state: place.state || null, country: place.country || null, source: 'device', savePrecise, approximate: !!place.approximate };
      await api('/api/profile/location', { method: 'POST', body: loc });
      m.close();
      if (place.warning) toast(place.warning);
      ok(loc.city ? `Location set: ${[loc.city, loc.state].filter(Boolean).join(', ')}` : 'Location captured');
      onDone && onDone(loc);
    } catch (e) {
      m.close(); if (e.denied) setLocDenied(true); err(e);
      manualLocation(onDone);
    }
  };
}
// Manual location entry lives in apply.js (single search field with confirmation).

// ---------- email & mobile verification ----------
async function renderVerification(el) {
  const st = await api('/api/verify/status');
  const row = (ch, title, d) => `<div class="section-card"><div class="row between"><div><h3 style="margin:0">${ch === 'email' ? I('chat') : I('bell')} ${title}</h3>
    <div class="small muted">${d.destination ? `Sending to <b>${esc(d.destination)}</b>` : 'No mobile number added yet'}</div></div>
    <span class="vbadge ${d.verified ? 'on' : 'off'}">${d.verified ? I('check', 14) + ' Verified' : 'Not verified'}</span></div>
    ${!d.providerConfigured && !d.verified ? `<div class="alert warn small" style="margin-top:10px">${ch === 'email' ? 'Email' : 'SMS'} service is not configured on this server yet, so codes cannot be sent. An administrator must add ${ch === 'email' ? 'an email provider key (Resend or SendGrid)' : 'Twilio SMS credentials'}. Verification will not be marked complete until a real code is confirmed.</div>` : ''}
    <div class="row" style="margin-top:12px">${!d.verified ? (ch === 'phone' && !d.hasNumber ? '' : `<button class="btn" data-send="${ch}">Send Verification Code</button>`) : ''}
    <button class="btn ghost sm" data-change="${ch}">${ch === 'phone' && !d.hasNumber ? 'Add mobile number' : `Change ${ch === 'email' ? 'email' : 'mobile number'}`}</button></div></div>`;
  el.innerHTML = `<div class="section-card" style="background:var(--primary-50)"><div class="row between"><div><h2 style="margin:0">Verification status</h2><p class="small muted" style="margin:4px 0 0">Your profile is marked verified only after your email, mobile number and profile are all complete.</p></div>
    <div class="row">${[['Email Verified', st.email.verified], ['Mobile Verified', st.phone.verified], ['Profile Completed', st.profileCompleted]].map(([l, on]) => `<span class="vbadge ${on ? 'on' : 'off'}">${on ? I('check', 14) : '○'} ${l}</span>`).join('')}</div></div>
    ${st.fullyVerified ? `<div class="alert ok" style="margin:12px 0 0">${I('shield', 16)} Your BuildPath profile is fully verified.</div>` : ''}</div>
    ${row('email', 'Verify your email address.', st.email)}${row('phone', 'Verify your mobile number.', st.phone)}`;
  el.onclick = e => {
    const s = e.target.closest('[data-send]'); if (s) sendCode(s.dataset.send, s, () => renderVerification(el));
    const c = e.target.closest('[data-change]'); if (c) changeContact(c.dataset.change, () => renderVerification(el));
  };
}
async function sendCode(ch, btn, refresh) {
  let r;
  try { r = await busy(btn, () => api('/api/verify/send', { method: 'POST', body: { channel: ch } })); } catch {}
  if (!r) return;
  codeModal(ch, r, refresh);
}
function codeModal(ch, info, refresh) {
  const m = modal(`<div class="center"><h2>${ch === 'email' ? 'Check your email' : 'Check your phone'}</h2>
    <p class="muted">We sent a 6-character code to <b>${esc(info.destination)}</b>. Enter it below.</p>
    <form id="codeF" autocomplete="one-time-code"><div class="code-boxes" role="group" aria-label="Verification code">${[0, 1, 2, 3, 4, 5].map(i => `<input maxlength="1" inputmode="text" aria-label="Character ${i + 1}" data-i="${i}" autocapitalize="characters">`).join('')}</div>
    <div id="codeMsg" role="alert" class="small" style="min-height:1.4em"></div>
    <p class="tiny muted">Code expires in <b id="cdExp">10:00</b> · <span id="attLeft">${info.attemptsLeft} attempts left</span></p>
    <div class="row" style="justify-content:center"><button type="submit" class="btn" id="codeVerify">Verify</button><button type="button" class="btn sec" id="codeResend" disabled>Resend code (<span id="cdRes">60</span>s)</button><button type="button" class="btn ghost" data-close>Close</button></div></form></div>`, { static: true });
  const boxes = $$('.code-boxes input', m.el);
  boxes[0].focus();
  boxes.forEach((b, i) => {
    b.addEventListener('input', () => { b.value = b.value.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(-1); if (b.value && boxes[i + 1]) boxes[i + 1].focus(); });
    b.addEventListener('keydown', e => { if (e.key === 'Backspace' && !b.value && boxes[i - 1]) boxes[i - 1].focus(); });
    b.addEventListener('paste', e => { const t = (e.clipboardData.getData('text') || '').replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 6); if (t.length) { e.preventDefault(); t.split('').forEach((c, j) => boxes[j] && (boxes[j].value = c)); boxes[Math.min(5, t.length)]?.focus(); } });
  });
  let exp = info.expiresIn, res = info.resendIn;
  const tick = setInterval(() => {
    if (!document.body.contains(m.el)) return clearInterval(tick);
    exp = Math.max(0, exp - 1); res = Math.max(0, res - 1);
    $('#cdExp', m.el).textContent = `${Math.floor(exp / 60)}:${String(exp % 60).padStart(2, '0')}`;
    $('#cdRes', m.el).textContent = res; $('#codeResend', m.el).disabled = res > 0;
    if (res === 0) $('#codeResend', m.el).textContent = 'Resend code';
    if (exp === 0) $('#codeMsg', m.el).innerHTML = '<span class="st-not_met">This code has expired. Please request a new one.</span>';
  }, 1000);
  $('#codeF', m.el).onsubmit = async e => {
    e.preventDefault(); const code = boxes.map(b => b.value).join(''); const msg = $('#codeMsg', m.el);
    if (code.length !== 6) { msg.innerHTML = '<span class="st-not_met">Enter all 6 characters.</span>'; return; }
    const btn = $('#codeVerify', m.el); btn.disabled = true; btn.textContent = 'Checking…';
    try {
      const r = await api('/api/verify/check', { method: 'POST', body: { channel: ch, code } });
      clearInterval(tick); m.close(); ok(r.message); await loadMe(); refresh && refresh();
    } catch (x) {
      msg.innerHTML = `<span class="st-not_met">${esc(x.message)}</span>`; boxes.forEach(b => b.value = ''); boxes[0].focus();
    } finally { btn.disabled = false; btn.textContent = 'Verify'; }
  };
  $('#codeResend', m.el).onclick = async () => {
    try { const r = await api('/api/verify/send', { method: 'POST', body: { channel: ch } }); exp = r.expiresIn; res = r.resendIn; $('#attLeft', m.el).textContent = `${r.attemptsLeft} attempts left`; $('#codeMsg', m.el).innerHTML = '<span class="st-met">A new code has been sent.</span>'; boxes.forEach(b => b.value = ''); boxes[0].focus(); }
    catch (x) { $('#codeMsg', m.el).innerHTML = `<span class="st-not_met">${esc(x.message)}</span>`; }
  };
}
function changeContact(ch, refresh) {
  const m = modal(`<h3>${ch === 'email' ? 'Change email address' : 'Mobile number'}</h3><p class="small muted">You will need to verify the new ${ch === 'email' ? 'email' : 'number'} again.</p>
    <form id="ccF">${F('value', ch === 'email' ? 'New email address' : 'Mobile number', { type: ch === 'email' ? 'email' : 'tel', val: '', req: true, ph: ch === 'phone' ? '9876543210 or +919876543210' : '' })}${F('password', 'Confirm with your password', { type: 'password', val: '', req: true })}
    <div class="row" style="justify-content:flex-end"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn">Save</button></div></form>`);
  $('#ccF', m.el).onsubmit = e => { e.preventDefault(); busy(e.submitter, async () => { await api('/api/verify/change', { method: 'POST', body: { channel: ch, ...readForm(e.target) } }); m.close(); ok('Saved. Now verify it.'); await loadMe(); refresh && refresh(); }); };
}

// ---------- document vault ----------
const FMT_OF = name => { const n = String(name).toLowerCase(); return n.endsWith('.pdf') ? 'pdf' : /\.jpe?g$/.test(n) ? 'jpg' : n.endsWith('.png') ? 'png' : n.endsWith('.docx') ? 'docx' : n.endsWith('.doc') ? 'doc' : null; };
const FMT_LABEL = { pdf: 'PDF', jpg: 'JPG', png: 'PNG', doc: 'DOC', docx: 'DOCX' };
const fmtSize = b => b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
function checkFile(f) {
  const fmt = FMT_OF(f.name); const allowed = S.config.allowedFormats || ['pdf', 'jpg', 'png', 'doc', 'docx'];
  if (!fmt || !allowed.includes(fmt)) return `This file type is not supported. Allowed formats: ${allowed.map(k => FMT_LABEL[k]).join(', ')}.`;
  const lim = (S.config.uploadLimits || {})[fmt] || 5;
  if (f.size > lim * 1048576) return `Your selected ${FMT_LABEL[fmt]} exceeds the ${lim} MB limit. Please upload a smaller file.`;
  return null;
}
async function previewDoc(id) {
  try {
    const r = await api(`/api/documents/${id}/url`); const d = r.document;
    let body;
    if (d.mime.startsWith('image/')) { const src = DEMO ? URL.createObjectURL(await (await fetch(r.url)).blob()) : r.url; body = `<img src="${esc(src)}" alt="${esc(d.name)}" style="max-width:100%;border-radius:12px;display:block;margin:0 auto">`; }
    else if (d.mime === 'application/pdf') {
      if (DEMO) { const blob = await (await fetch(r.url)).blob(); body = `<object data="${URL.createObjectURL(blob)}" type="application/pdf" class="doc-viewer"><p>Your browser can't show PDFs inline here.</p></object>`; }
      else body = `<iframe src="${esc(r.url)}" class="doc-viewer" title="Preview of ${esc(d.name)}"></iframe>`;
    } else body = `<div class="empty">${I('file', 42)}<h3>No in-app preview for ${esc(FMT_LABEL[d.format] || 'this format')} files</h3><p>For your privacy, BuildPath does not send documents to outside viewers. Download the file to open it.</p></div>`;
    const m = modal(`<div class="row between"><div><h3 style="margin:0">${esc(d.name)}</h3><div class="tiny muted">${esc(d.doc_type)} · ${FMT_LABEL[d.format] || d.mime} · ${fmtSize(d.size)} · uploaded ${fmtDate(d.created_at)}${d.updated_at ? ' · replaced ' + fmtDate(d.updated_at) : ''}</div></div><div class="row"><button class="btn sec sm" id="pvDl">Download</button><button class="icon-btn" data-close aria-label="Close">${I('x')}</button></div></div><div style="margin-top:12px">${body}</div>`, { wide: true });
    $('#pvDl', m.el).onclick = () => downloadDoc(id);
  } catch (e) { err(e); }
}
async function downloadDoc(id) {
  try {
    const r = await api(`/api/documents/${id}/url?dl=1`);
    if (DEMO) { const blob = await (await fetch(r.url)).blob(); const u = URL.createObjectURL(blob); modal(`<h3>Download</h3><p class="small muted">Downloads can't start automatically on this demo page. Open the file and save it from your browser.</p><a class="btn" href="${u}" target="_blank" rel="noopener">Open ${esc(r.document.name)}</a> <button class="btn sec" data-close>Close</button>`); return; }
    const a = document.createElement('a'); a.href = r.url; a.download = r.document.name; document.body.append(a); a.click(); a.remove();
  } catch (e) { err(e); }
}
async function renderVault(el, { compact = false } = {}) {
  const lim = S.config.uploadLimits || {};
  el.innerHTML = `<div class="alert info small">${I('shield', 16)} Documents are stored privately in your own folder. Only you can open them, through secure links that expire after 5 minutes. Nothing is shared unless you choose to share it. Limits: PDF ${lim.pdf || 10} MB · JPG/PNG ${lim.jpg || 5} MB · DOC/DOCX ${lim.docx || 10} MB.</div>
  <form id="upf" class="section-card"><h3 style="margin-top:0">${I('plus')} Upload a document</h3><div class="form-grid">${F('doc_type', 'Document type', { type: 'select', options: DOC_TYPES, val: 'Resume/CV', req: true })}${F('name', 'Display name', { val: '', opt: true, ph: 'e.g. Semester 6 Marksheet' })}
  <div class="field" style="grid-column:1/-1"><label for="fileIn">Choose file</label><input type="file" id="fileIn" name="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" required></div></div>
  <div id="fileInfo" class="small"></div><div class="progress" id="upProg" hidden><i style="width:0"></i></div><button class="btn" style="margin-top:10px">Upload securely</button></form>
  <div id="docList">${skelGrid(2)}</div>`;
  const fileIn = $('#fileIn', el);
  fileIn.onchange = () => { const f = fileIn.files[0]; const e = f && checkFile(f); $('#fileInfo', el).innerHTML = !f ? '' : e ? `<span class="st-not_met">${esc(e)}</span>` : `<span class="st-met">${I('check', 14)} ${esc(f.name)} · ${FMT_LABEL[FMT_OF(f.name)]} · ${fmtSize(f.size)} — ready to upload</span>`; };
  $('#upf', el).onsubmit = e => {
    e.preventDefault(); const f = fileIn.files[0]; if (!f) return err('Choose a file to upload.');
    const bad = checkFile(f); if (bad) return err(bad);
    const fd = new FormData(e.target); const pr = $('#upProg', el); pr.hidden = false;
    busy(e.submitter, async () => { await api('/api/documents', { method: 'POST', form: fd, onProgress: p => pr.firstChild.style.width = p + '%' }); ok('Uploaded successfully'); e.target.reset(); $('#fileInfo', el).innerHTML = ''; pr.hidden = true; listDocs(); }).finally(() => { pr.hidden = true; });
  };
  const listDocs = async () => {
    const docs = await api('/api/documents');
    $('#docList', el).innerHTML = docs.length ? `<div class="stack">${docs.map(d => `<div class="doc-card"><span class="fi ${d.format}">${FMT_LABEL[d.format] || 'FILE'}</span>
      <div class="grow" style="min-width:0"><b style="word-break:break-word">${esc(d.name)}</b><div class="tiny muted">${esc(d.doc_type)} · ${FMT_LABEL[d.format] || ''} · ${fmtSize(d.size)} · uploaded ${fmtDate(d.created_at)}${d.updated_at ? ' · updated ' + fmtDate(d.updated_at) : ''}</div><span class="badge b-ok" style="margin-top:4px">${I('check', 12)} ${esc(d.status)}</span></div>
      <div class="row" style="justify-content:flex-end"><button class="btn sec sm" data-act="view" data-id="${d.id}">${d.previewable ? 'Preview' : 'Details'}</button><button class="btn sec sm" data-act="dl" data-id="${d.id}">Download</button><button class="btn ghost sm" data-act="rep" data-id="${d.id}">Edit / Replace</button><button class="btn ghost sm" data-act="del" data-id="${d.id}" style="color:var(--bad)">Delete</button></div></div>`).join('')}</div>`
      : emptyState('No documents yet', 'Upload your resume and marksheets to speed up applications.');
    window._docs = docs;
  };
  el.onclick = async e => {
    const b = e.target.closest('button[data-act]'); if (!b) return; const id = +b.dataset.id; const d = (window._docs || []).find(x => x.id === id);
    if (b.dataset.act === 'view') previewDoc(id);
    if (b.dataset.act === 'dl') downloadDoc(id);
    if (b.dataset.act === 'rep') replaceDoc(d, listDocs);
    if (b.dataset.act === 'del' && await confirmBox(`Permanently delete "${d.name}"? This cannot be undone.`)) { try { await api('/api/documents/' + id, { method: 'DELETE' }); ok('Deleted'); listDocs(); } catch (x) { err(x); } }
  };
  listDocs();
}
function replaceDoc(d, done) {
  const m = modal(`<h3>Edit / replace document</h3><p class="small muted">Current file: <b>${esc(d.name)}</b> (${fmtSize(d.size)}). Your existing file stays until the new one has uploaded successfully.</p>
    <form id="rpF"><div class="form-grid">${F('name', 'Display name', { val: d.name })}${F('doc_type', 'Document type', { type: 'select', options: DOC_TYPES, val: d.doc_type })}</div>
    <div class="field"><label for="rpFile">New file <span class="opt">(optional — leave empty to only rename)</span></label><input type="file" id="rpFile" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"></div><div id="rpInfo" class="small"></div>
    <div class="progress" id="rpProg" hidden><i style="width:0"></i></div>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn" id="rpGo">Save changes</button></div></form>`);
  const fi = $('#rpFile', m.el); let confirmStep = false;
  fi.onchange = () => { confirmStep = false; $('#rpGo', m.el).textContent = 'Save changes'; const f = fi.files[0]; const e = f && checkFile(f); $('#rpInfo', m.el).innerHTML = !f ? '' : e ? `<span class="st-not_met">${esc(e)}</span>` : `New file: <b>${esc(f.name)}</b> · ${FMT_LABEL[FMT_OF(f.name)]} · ${fmtSize(f.size)}`; };
  $('#rpF', m.el).onsubmit = e => {
    e.preventDefault(); const v = readForm(e.target); const f = fi.files[0];
    if (f) { const bad = checkFile(f); if (bad) return err(bad); if (!confirmStep) { confirmStep = true; $('#rpInfo', m.el).innerHTML += `<div class="alert warn" style="margin-top:8px">Replace <b>${esc(d.name)}</b> with <b>${esc(f.name)}</b>? Click <b>Confirm replace</b> to continue.</div>`; $('#rpGo', m.el).textContent = 'Confirm replace'; return; } }
    busy($('#rpGo', m.el), async () => {
      const newName = f && (!v.name || v.name === d.name) ? f.name : v.name;
      if (f) { const fd = new FormData(); fd.append('file', f); fd.append('name', newName); const pr = $('#rpProg', m.el); pr.hidden = false; await api('/api/documents/' + d.id, { method: 'PUT', form: fd, onProgress: p => pr.firstChild.style.width = p + '%' }); }
      await api('/api/documents/' + d.id, { method: 'PATCH', body: { name: newName, doc_type: v.doc_type } });
      m.close(); ok(f ? 'Document replaced' : 'Document updated'); done();
    });
  };
}

// ---------- top bar: notifications & profile menu ----------
function closePops(except) { $$('.menu-pop').forEach(p => { if (p !== except) p.remove(); }); $$('[aria-expanded="true"][data-pop]').forEach(b => { if (!except || !b.parentElement.contains(except)) b.setAttribute('aria-expanded', 'false'); }); }
document.addEventListener('click', e => { if (!e.target.closest('.pop-wrap')) closePops(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePops(); });
async function toggleNotifPanel(btn) {
  if ($('.notif-pop')) return closePops();
  closePops();
  const pop = document.createElement('div'); pop.className = 'menu-pop notif-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Notifications');
  btn.parentElement.append(pop); btn.setAttribute('aria-expanded', 'true');
  pop.innerHTML = `<header><b>Notifications</b><button class="btn ghost sm" id="npAll">Mark all as read</button></header><div class="list"><div class="skel" style="height:80px;margin:10px"></div></div><footer><a href="#/notifications">View all notifications</a></footer>`;
  const draw = async () => {
    const ns = (await api('/api/notifications')).slice(0, 12);
    $('.list', pop).innerHTML = ns.length ? ns.map(n => `<div class="notif-item ${n.read ? '' : 'unread'}"><span class="badge ${n.type === 'deadline' ? 'b-bad' : n.type === 'match' ? 'b-ok' : n.type === 'account' ? 'b-gold' : 'b-info'}">${esc(n.type)}</span>
      <div class="grow" style="min-width:0"><a class="t" href="${esc(n.link || '#/notifications')}" data-nid="${n.id}">${esc(n.title)}</a><div class="tiny muted">${esc(n.body || '')}</div><div class="tiny muted">${fmtDate(n.created_at)}</div></div>
      <div class="row" style="flex-direction:column;gap:2px">${n.read ? '' : `<button class="icon-btn" data-read="${n.id}" title="Mark as read" aria-label="Mark as read">${I('check', 15)}</button>`}<button class="icon-btn" data-del="${n.id}" title="Delete" aria-label="Delete notification">${I('x', 15)}</button></div></div>`).join('')
      : `<div class="empty small" style="border:0">You're all caught up.</div>`;
  };
  pop.onclick = async e => {
    e.stopPropagation();
    const a = e.target.closest('[data-nid]'); if (a) { api('/api/notifications/' + a.dataset.nid, { method: 'PATCH' }).then(refreshUnread); closePops(); return; }
    const r = e.target.closest('[data-read]'); if (r) { await api('/api/notifications/' + r.dataset.read, { method: 'PATCH' }); await draw(); refreshUnread(); }
    const d = e.target.closest('[data-del]'); if (d) { await api('/api/notifications/' + d.dataset.del, { method: 'DELETE' }); await draw(); refreshUnread(); }
    if (e.target.id === 'npAll') { await api('/api/notifications/all', { method: 'PATCH' }); await draw(); refreshUnread(); }
    if (e.target.closest('footer a')) closePops();
  };
  draw();
}
async function refreshUnread() { try { await loadMe(); const d = $('#topUnread'); if (d) { d.hidden = !S.me.unread; d.textContent = S.me.unread > 99 ? '99+' : S.me.unread; } } catch {} }
function toggleProfileMenu(btn) {
  if ($('.profile-pop')) return closePops();
  closePops();
  const me = S.me; const pop = document.createElement('div'); pop.className = 'menu-pop profile-pop'; pop.setAttribute('role', 'menu');
  const item = (href, ic, label) => `<a role="menuitem" href="${href}">${I(ic, 18)} ${label}</a>`;
  pop.innerHTML = `<div class="head">${avatar(me.photo, me.name)}<div style="min-width:0"><b>${esc(me.name || me.email)}</b><div class="tiny muted">${esc({ student: 'Student', mentor: 'Mentor', admin: 'Administrator' }[me.role])} · ${me.fullyVerified ? 'Verified' : 'Not fully verified'}</div></div></div><div class="sep"></div>
    ${item('#/dashboard', 'home', 'Dashboard')}${item('#/profile', 'user', 'View Profile')}${item('#/profile/edit', 'gear', 'Edit Profile')}${item('#/applications', 'list', 'My Applications')}${item('#/profile/documents', 'file', 'Document Vault')}${item('#/profile/verification', 'shield', 'Verification')}
    ${me.role === 'mentor' ? item('#/mentor-dashboard', 'star', 'Mentor Dashboard') : ''}${me.role === 'admin' ? item('#/admin', 'shield', 'Admin Dashboard') : ''}
    <div class="sep"></div>${item('#/settings', 'gear', 'Settings')}${item('#/about', 'info', 'About BuildPath')}<button class="item" role="menuitem" id="pmLogout">${I('x', 18)} Logout</button>`;
  btn.parentElement.append(pop); btn.setAttribute('aria-expanded', 'true');
  pop.onclick = e => { if (e.target.closest('#pmLogout')) { closePops(); confirmLogout(); } else if (e.target.closest('a')) closePops(); };
  $('a', pop)?.focus();
}
function confirmLogout() {
  const m = modal(`<h2 style="margin-top:0">Are you sure you want to log out?</h2><p class="muted">You will be signed out of your BuildPath account.</p>
    <div class="row" style="justify-content:flex-end"><button class="btn sec" data-close id="loCancel">Cancel</button><button class="btn danger" id="loGo">Confirm Logout</button></div>`, { static: true });
  $('#loGo', m.el).onclick = () => busy($('#loGo', m.el), async () => {
    await api('/api/auth/logout', { method: 'POST' });
    S.me = null; S.profile = null; try { sessionStorage.clear(); } catch {}
    m.close(); $('#shell')?.remove(); $('#fab')?.remove(); $('#chat')?.remove(); location.hash = '#/login'; toast('You have been logged out.');
  });
}

// ---------- trusted external platforms ----------
async function platformsSection(el, module) {
  const ps = await api('/api/platforms?module=' + module).catch(() => []);
  if (!ps.length) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="section"><div><h2 style="margin:0">Explore More Trusted Platforms</h2><p class="small muted" style="margin:2px 0 0">Official and established external websites. These are separate sites, not BuildPath partners or integrations.</p></div></div>
  <div class="grid">${ps.map(p => `<div class="card plat"><div class="row"><span class="mono" aria-hidden="true">${esc(initials(p.name))}</span><div class="grow" style="min-width:0"><b>${esc(p.name)}</b><div class="tiny muted">${esc(p.category || '')}</div></div></div>
    <p class="small" style="margin:0">${esc(p.description || '')}</p>
    <div class="tiny muted">${p.last_checked ? `Link checked ${fmtDate(p.last_checked)} · <span class="${p.status === 'Reachable' ? 'st-met' : 'st-missing'}">${esc(p.status)}</span>` : 'Link not yet checked by BuildPath'} · External site</div>
    <a class="btn sec sm" href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener noreferrer" style="align-self:flex-start">Visit official website ${I('ext', 14)}</a></div>`).join('')}</div>`;
}
