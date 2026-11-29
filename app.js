/* BuildPath — core: helpers, auth, layout, onboarding, profile */
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DEMO = !!window.BUILDPATH_DEMO;
const S = { me: null, config: null, profile: null, compare: (() => { try { return JSON.parse(sessionStorage.getItem('cmp') || '[]'); } catch { return []; } })() };
const t = k => (I18N[S.me?.language] || I18N.en)[k] || I18N.en[k] || k;
const fmtDate = d => d ? new Date(d.length <= 10 ? d + 'T00:00:00' : d.replace(' ', 'T') + 'Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '—';
const daysLeft = d => d ? Math.ceil((new Date(d + 'T23:59:59+05:30') - Date.now()) / 864e5) : null;
const initials = n => (n || '?').split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();

async function api(path, { method = 'GET', body, form, onProgress } = {}) {
  if (form && onProgress && !DEMO) {
    return new Promise((res, rej) => {
      const x = new XMLHttpRequest(); x.open(method, path); x.upload.onprogress = e => e.lengthComputable && onProgress(Math.round(100 * e.loaded / e.total));
      x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch {} x.status < 400 ? res(d) : rej(new Error(d.error || 'Upload failed')); };
      x.onerror = () => rej(new Error('Network error — check your connection.')); x.send(form);
    });
  }
  let r;
  try { r = await fetch(path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: form || (body ? JSON.stringify(body) : undefined), credentials: 'same-origin' }); }
  catch { throw new Error('Network error — check your connection.'); }
  const d = r.headers.get('content-type')?.includes('json') ? await r.json() : {};
  if (r.status === 401 && !path.startsWith('/api/auth')) { S.me = null; if (!location.hash.startsWith('#/reset') && !location.hash.startsWith('#/verify')) location.hash = '#/login'; }
  if (!r.ok) throw new Error(d.error || `Request failed (${r.status})`);
  return d;
}
function toast(msg, type = '') { const el = document.createElement('div'); el.className = `toast ${type}`; el.textContent = msg; $('#toasts').append(el); setTimeout(() => el.remove(), 4200); }
const ok = m => toast(m, 'ok'), err = e => toast(e.message || e, 'err');
function modal(html, { wide, static: isStatic } = {}) {
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  const prev = document.activeElement;
  const close = () => { bg.remove(); prev?.focus?.(); };
  // Static dialogs (logout, verification) close only through their own buttons, never by clicking outside.
  bg.addEventListener('click', e => { if ((!isStatic && e.target === bg) || e.target.closest('[data-close]')) close(); });
  bg.addEventListener('keydown', e => { if (e.key === 'Escape' && !isStatic) close(); });
  document.body.append(bg); setTimeout(() => (bg.querySelector('input,select,textarea,button:not([data-close])') || bg.querySelector('button'))?.focus(), 30);
  return { el: bg, close };
}
function confirmBox(msg) { return new Promise(r => { const m = modal(`<h3>Please confirm</h3><p>${esc(msg)}</p><div class="row" style="justify-content:flex-end"><button class="btn sec" data-close>Cancel</button><button class="btn danger" id="cfy">Confirm</button></div>`); $('#cfy', m.el).onclick = () => { m.close(); r(true); }; m.el.addEventListener('remove', () => r(false)); }); }
function promptBox(title, value = '') { return new Promise(r => { const m = modal(`<h3>${esc(title)}</h3><form id="pbx"><div class="field"><label class="sr" for="pbxIn">${esc(title)}</label><input id="pbxIn" value="${esc(value)}"></div><div class="row" style="justify-content:flex-end"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn">OK</button></div></form>`); let done = false; $('#pbx', m.el).onsubmit = e => { e.preventDefault(); done = true; const v = $('#pbxIn', m.el).value; m.close(); r(v); }; new MutationObserver((_, o) => { if (!document.body.contains(m.el)) { o.disconnect(); if (!done) r(null); } }).observe(document.body, { childList: true }); }); }
async function openDoc(url, name = 'Document') {
  if (!DEMO) { const w = window.open(url, '_blank', 'noopener'); if (w !== null) return; }
  const r = await fetch(url); if (!r.ok) return err('Could not open the document.');
  const blob = await r.blob(); const u = URL.createObjectURL(blob);
  modal(`<div class="row between"><h3>${esc(name)}</h3><button class="icon-btn" data-close aria-label="Close">${I('x')}</button></div>${blob.type.startsWith('image/') ? `<img src="${u}" alt="${esc(name)}" style="max-width:100%;border-radius:10px">` : `<p>PDF document (${(blob.size / 1024).toFixed(0)} KB).</p><a class="btn" href="${u}" target="_blank" rel="noopener">Open PDF in a new tab</a>`}`, { wide: true });
}
async function busy(btn, fn) { const t0 = btn?.innerHTML; if (btn) { btn.disabled = true; btn.innerHTML = 'Please wait…'; } try { return await fn(); } catch (e) { err(e); } finally { if (btn) { btn.disabled = false; btn.innerHTML = t0; } } }
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((#\/[^)\s]+|https:\/\/[^)\s]+)\)/g, (m, a, h) => `<a href="${h}" ${h.startsWith('http') ? 'target="_blank" rel="noopener"' : ''}>${a}</a>`);
const _demoAvatarMap = new Map();
let _hydratingAvatars = false;
async function hydrateAvatars(root = document) {
  if (!DEMO || _hydratingAvatars) return;
  const pending = $$('[data-demo-avatar]', root);
  if (!pending.length) return;
  _hydratingAvatars = true;
  try {
    const urls = [...new Set(pending.map(el => el.dataset.demoAvatar).filter(Boolean))];
    await Promise.all(urls.map(async u => {
      if (_demoAvatarMap.has(u)) return;
      try {
        const r = await fetch(u, { credentials: 'same-origin' });
        if (!r.ok) return;
        const blob = await r.blob();
        if (blob.type.startsWith('image/')) _demoAvatarMap.set(u, URL.createObjectURL(blob));
      } catch {}
    }));
    $$('[data-demo-avatar]', root).forEach(el => {
      const obj = _demoAvatarMap.get(el.dataset.demoAvatar);
      if (!obj) return;
      const img = document.createElement('img');
      img.className = el.className;
      img.src = obj;
      img.alt = '';
      img.loading = 'lazy';
      el.replaceWith(img);
    });
  } finally { _hydratingAvatars = false; }
}
const avatar = (url, name, cls = '') => {
  if (!url) return `<span class="avatar ${cls}" aria-hidden="true">${esc(initials(name))}</span>`;
  if (DEMO && url.startsWith('/files/')) {
    const cached = _demoAvatarMap.get(url);
    if (cached) return `<img class="avatar ${cls}" src="${esc(cached)}" alt="" loading="lazy">`;
    setTimeout(() => hydrateAvatars(), 0);
    return `<span class="avatar ${cls}" data-demo-avatar="${esc(url)}" aria-hidden="true">${esc(initials(name))}</span>`;
  }
  return `<img class="avatar ${cls}" src="${esc(url)}" alt="" loading="lazy">`;
};

const P = {
  home: 'M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z', cap: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5', brief: 'M3 8h18v12H3zM8 8V5h8v3', users: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 100-6M22 20c0-3-2-5-5-5',
  trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3', book: 'M4 4h7a3 3 0 013 3v13a2 2 0 00-2-2H4zM20 4h-5a3 3 0 00-3 3', star: 'M12 3l2.7 5.6 6.3.9-4.5 4.4 1 6.1-5.5-2.9-5.5 2.9 1-6.1L3 9.5l6.3-.9z',
  list: 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01', user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6', bell: 'M6 8a6 6 0 0112 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 004 0', info: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 16v-4M12 8h.01',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.6 1.6 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.6 1.6 0 00-2.7 1.1V21a2 2 0 01-4 0v-.1a1.6 1.6 0 00-2.7-1.1l-.1.1a2 2 0 11-2.8-2.8l.1-.1A1.6 1.6 0 003 15H3a2 2 0 010-4h.1a1.6 1.6 0 001.1-2.7l-.1-.1a2 2 0 112.8-2.8l.1.1A1.6 1.6 0 009 4.6V3a2 2 0 014 0v.1a1.6 1.6 0 002.7 1.1l.1-.1a2 2 0 112.8 2.8l-.1.1a1.6 1.6 0 001.1 2.7H21a2 2 0 010 4h-.1a1.6 1.6 0 00-1.5 1.3z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', search: 'M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3', menu: 'M3 6h18M3 12h18M3 18h18', chat: 'M21 12a8 8 0 01-11.6 7.1L3 21l1.9-6.4A8 8 0 1121 12z', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18',
  ext: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5', pin: 'M12 22s7-6.1 7-12a7 7 0 10-14 0c0 5.9 7 12 7 12zM12 12a2 2 0 100-4 2 2 0 000 4z', file: 'M14 3H6a1 1 0 00-1 1v16a1 1 0 001 1h12a1 1 0 001-1V8zM14 3v5h5', bookmark: 'M6 3h12v18l-6-4-6 4z', check: 'M5 12l5 5 9-10', flag: 'M5 21V4h11l-2 4 2 4H5', clock: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 6v6l4 2',
};
const I = (n, s = 20) => `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;

const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'];
const SKILLS = ['Python', 'Java', 'C++', 'JavaScript', 'React', 'SQL', 'Data Science', 'Machine Learning', 'Deep Learning', 'Data Analytics', 'Excel', 'Power BI', 'Statistics', 'Cybersecurity', 'Networking', 'Linux', 'Cloud Computing', 'Docker', 'UI/UX', 'Figma', 'Digital Marketing', 'SEO', 'Content Writing', 'Finance', 'Accounting', 'Management', 'Communication', 'Leadership', 'Research', 'Entrepreneurship', 'Public Speaking', 'Git', 'HTML', 'CSS', 'Android', 'AutoCAD', 'Embedded Systems'];
const SECTORS = ['Information Technology', 'Software Development', 'AI and Machine Learning', 'Data Science', 'Finance', 'Banking', 'Healthcare', 'Marketing', 'Management', 'Civil Engineering', 'Mechanical Engineering', 'Electronics', 'Education', 'Research', 'Social Work', 'Environment', 'Entrepreneurship', 'Government', 'Other'];
const GOALS = ['Internships', 'Full-time placements', 'Part-time jobs', 'Remote jobs', 'Government jobs', 'Fellowships', 'NGO opportunities', 'Research opportunities', 'Entrepreneurship', 'Social-impact programmes', 'Scholarships', 'Higher education', 'International opportunities', 'Volunteering'];
const EVENT_TYPES = ['Hackathons', 'Coding competitions', 'Robotics', 'AI competitions', 'Business competitions', 'Startup challenges', 'Research competitions', 'Science exhibitions', 'Debates', 'Case-study competitions', 'Innovation challenges', 'Cultural events', 'Social-impact competitions', 'Technology events', 'University events'];
const LEARN = ['Artificial Intelligence', 'Machine Learning', 'Data Science', 'Python', 'Web Development', 'App Development', 'Cybersecurity', 'Cloud Computing', 'Data Analytics', 'UI/UX', 'Communication', 'Leadership', 'Finance', 'Business', 'Digital Marketing', 'Entrepreneurship', 'Research', 'Other'];
const OPP_TYPES = ['Internships', 'Full-time placements', 'Part-time jobs', 'Remote internships', 'Government opportunities', 'Fellowships', 'NGO opportunities', 'Research positions', 'Apprenticeships', 'Graduate programmes', 'Entry-level jobs', 'International opportunities'];
const DOC_TYPES = ['Resume/CV', 'Class 10 marksheet', 'Class 12 marksheet', 'College ID', 'College marksheet', 'Degree certificate', 'Income certificate', 'Caste certificate', 'Disability certificate', 'Bonafide certificate', 'Experience letter', 'Internship certificate', 'Skill certificate', 'Portfolio document', 'Other'];
const LEVELS = { class10: 'Class 10', class12: 'Class 12', diploma: 'Diploma', ug: 'Undergraduate (UG)', pg: 'Postgraduate (PG)', phd: 'PhD' };

// ---------- form helpers ----------
const get = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
function F(name, label, o = {}) {
  const v = o.val !== undefined ? o.val : get(S.profile?.data || {}, name) ?? '';
  const id = 'f_' + name.replace(/\W/g, '_');
  const lab = `<label for="${id}">${esc(label)}${o.opt ? ' <span class="opt">(optional)</span>' : ''}</label>`;
  let input;
  if (o.type === 'select') input = `<select id="${id}" name="${name}" ${o.req ? 'required' : ''}><option value="">Select…</option>${o.options.map(x => { const [val, txt] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(val)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(txt)}</option>`; }).join('')}</select>`;
  else if (o.type === 'textarea') input = `<textarea id="${id}" name="${name}" placeholder="${esc(o.ph || '')}" ${o.req ? 'required' : ''}>${esc(v)}</textarea>`;
  else if (o.type === 'checkbox') return `<div class="field"><label class="check"><input type="checkbox" name="${name}" ${v ? 'checked' : ''}> ${esc(label)}</label></div>`;
  else input = `<input id="${id}" name="${name}" type="${o.type || 'text'}" value="${esc(v)}" placeholder="${esc(o.ph || '')}" ${o.req ? 'required' : ''} ${o.ro ? 'readonly' : ''} ${o.attrs || ''}>`;
  return `<div class="field" ${o.full ? 'style="grid-column:1/-1"' : ''}>${lab}${input}${o.hint ? `<div class="tiny muted" style="margin-top:4px">${o.hint}</div>` : ''}</div>`;
}
function chips(name, options, selected = null) {
  const sel = selected ?? get(S.profile?.data || {}, name) ?? [];
  return `<div class="chips" data-chips="${name}" role="group">${options.map(o => `<button type="button" class="chip" aria-pressed="${sel.includes(o)}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div><input type="hidden" name="${name}" data-json value='${esc(JSON.stringify(sel))}'>`;
}
document.addEventListener('click', e => {
  const c = e.target.closest('[data-chips] .chip'); if (!c) return;
  c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true');
  const wrap = c.parentElement; const inp = wrap.nextElementSibling;
  inp.value = JSON.stringify($$('.chip[aria-pressed=true]', wrap).map(x => x.dataset.v));
});
function readForm(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    let v = el.type === 'checkbox' ? el.checked : el.dataset.json !== undefined ? JSON.parse(el.value || '[]') : el.value.trim();
    if (el.type === 'number' && v !== '') v = Number(v);
    const ks = el.name.split('.'); let o = out; ks.slice(0, -1).forEach(k => o = o[k] ??= {}); o[ks.at(-1)] = v;
  }
  return out;
}
const skelGrid = (n = 6) => `<div class="grid">${'<div class="skel"></div>'.repeat(n)}</div>`;
const emptyState = (title, body = '', action = '') => `<div class="empty">${I('search', 42)}<h3 style="margin-top:10px">${esc(title)}</h3><p>${body}</p>${action}</div>`;

// ---------- auth pages ----------
const AUTH_FEATURES = {
  support: {
    icon: 'book',
    title: 'Visit our Support Center',
    sub: 'Get guidance from our Support team.',
    points: ['Comprehensive guidance for scholarships, eligibility criteria & application forms', 'Step-by-step assistance with documents, appeals and status tracking', 'Direct contact with support counselors and student mentors'],
  },
  roadmap: {
    icon: 'clock',
    title: 'View our Product Roadmap',
    sub: 'Browse and vote on what’s next.',
    points: ['Automated scholarship matching & AI eligibility scans', 'Live competitive coding and hackathon calendar synchronization', '1:1 audio & video career mentoring sessions across India'],
  },
  releases: {
    icon: 'book',
    title: 'Check out the latest releases',
    sub: 'See new features and updates.',
    points: ['Minimalist & neumorphic UI redesign with soft tactile interactions', 'Strict future-date opportunity filtering with 50-item Fetch More pagination', 'Curated YouTube playlist fallbacks and multi-source skill courses'],
  },
  community: {
    icon: 'users',
    title: 'Join our Slack Community',
    sub: 'Discuss with hundreds of Corellium users.',
    points: ['Collaborate with ambitious students and top university scholars', 'Exclusive hackathon teaming channels and project reviews', 'Direct mentorship from alumni at Google, Microsoft, ISRO & Razorpay'],
  },
};
const AUTH_ARROW = '<svg class="auth-glass-arr" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
function authShell(inner) {
  return `<div class="auth">
    <div class="auth-left">
      <div class="auth-box">
        <a class="auth-brand" href="#/login" aria-label="BuildPath home">
          <span class="auth-brand-word">Template</span>
        </a>
        ${inner}
      </div>
    </div>
    <aside class="auth-right" aria-label="BuildPath highlights">
      <div class="auth-cards">
        ${Object.entries(AUTH_FEATURES).map(([k, f]) => `<button type="button" class="auth-glass-card" data-auth-feat="${k}">
          <span class="auth-glass-ico">${I(f.icon, 20)}</span>
          <span class="auth-glass-body"><b>${esc(f.title)}</b><span>${esc(f.sub)}</span></span>
          ${AUTH_ARROW}
        </button>`).join('')}
      </div>
      <div class="auth-right-foot">
        <span>Opportunity Access for Every Student</span>
        <a href="#/privacy">Privacy notice</a>
      </div>
    </aside>
  </div>`;
}
function wireAuthShowcase(after) {
  $$('[data-auth-feat]').forEach(btn => {
    btn.onclick = () => {
      const f = AUTH_FEATURES[btn.dataset.authFeat]; if (!f) return;
      const m = modal(`<div class="row between" style="margin-bottom:8px"><div class="row"><span class="org-logo">${I(f.icon, 20)}</span><div><h2 style="margin:0">${esc(f.title)}</h2><div class="small muted">${esc(f.sub)}</div></div></div><button class="icon-btn" data-close aria-label="Close">${I('x')}</button></div>
        <ul class="checklist" style="margin:12px 0 18px">${f.points.map(pt => `<li><span class="st-met">${I('check', 16)}</span><span>${esc(pt)}</span></li>`).join('')}</ul>
        <div class="row" style="justify-content:flex-end">${S.config?.demoMode ? '<button type="button" class="btn sec" id="featDemo">Try with Student Demo</button>' : ''}<a class="btn" href="#/register" data-close>Create free account</a></div>`);
      $('#featDemo', m.el)?.addEventListener('click', () => busy($('#featDemo', m.el), async () => {
        await api('/api/auth/demo-login', { method: 'POST', body: { role: 'student' } });
        m.close(); await after();
      }));
    };
  });
}
function wirePasswordToggles(root = document) {
  $$('[data-pw-toggle]', root).forEach(btn => {
    btn.onclick = () => {
      const inp = btn.previousElementSibling; if (!inp) return;
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      btn.setAttribute('aria-pressed', String(show));
      btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      btn.innerHTML = show
        ? '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M17.94 17.94A10.94 10.94 0 0112 20c-7 0-11-8-11-8a21.8 21.8 0 015.06-6.94M9.9 4.24A10.9 10.9 0 0112 4c7 0 11 8 11 8a21.8 21.8 0 01-3.16 4.19M1 1l22 22"/></svg>'
        : '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
    };
  });
}
const pwField = (name, label, opts = {}) => `<div class="field"><label for="f_${name}">${esc(label)}</label><div class="auth-pass-wrap"><input id="f_${name}" name="${name}" type="password" placeholder="${esc(opts.ph || '••••••••')}" required autocomplete="${opts.auto || 'current-password'}" minlength="8"><button type="button" class="auth-eye" data-pw-toggle aria-label="Show password" aria-pressed="false"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg></button></div>${opts.hint ? `<div class="tiny muted" style="margin-top:4px">${esc(opts.hint)}</div>` : ''}</div>`;
const PORTAL_INFO = { student: ['Welcome back', 'Please enter your details.'], mentor: ['Mentor sign in', 'Access mentorship requests and sessions.'], admin: ['Admin sign in', 'Sign in with an administrator account.'] };
const REMEMBER_KEY = 'buildpath-remember';
function pageLogin(mode = 'login', portal = 'student') {
  const reg = mode === 'register'; if (!PORTAL_INFO[portal]) portal = 'student';
  let remembered = null; try { remembered = JSON.parse(localStorage.getItem(REMEMBER_KEY) || 'null'); } catch {}
  const preEmail = !reg && remembered?.email && (!remembered.portal || remembered.portal === portal) ? remembered.email : '';
  const tabs = reg ? '' : `<div class="auth-portal" role="tablist" aria-label="Account type">${Object.entries({ student: 'Student', mentor: 'Mentor', admin: 'Admin' }).map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === portal}" data-portal="${k}">${l}</button>`).join('')}</div>`;
  $('#root').innerHTML = authShell(`
    <div class="auth-head">
      <h1>${reg ? 'Create an account' : PORTAL_INFO[portal][0]}</h1>
      <p>${reg ? 'Free for every student. Start building your profile.' : PORTAL_INFO[portal][1]}</p>
    </div>
    ${tabs}
    <form id="af" novalidate>
      ${reg ? F('name', 'Full name', { val: '', req: true, ph: 'Asha Patil', attrs: 'autocomplete="name"' }) : ''}
      ${F('email', 'Email', { type: 'email', val: preEmail, req: true, ph: 'johndoe@email.com', attrs: 'autocomplete="email"' })}
      ${pwField('password', 'Password', { auto: reg ? 'new-password' : 'current-password', ph: 'johndoe@email.com', hint: reg ? 'At least 8 characters including letters and numbers.' : '' })}
      ${reg
        ? `<div class="field" style="margin:6px 0 18px"><label class="auth-check" style="align-items:flex-start"><input type="checkbox" name="consent" style="margin-top:2px"> <span>I agree to BuildPath processing my profile to match opportunities per the <a href="#/privacy" target="_blank" class="auth-under">privacy notice</a> (DPDP Act 2023).</span></label></div>`
        : `<div class="auth-meta-row"><label class="auth-check"><input type="checkbox" id="rememberMe" name="remember" ${preEmail ? 'checked' : ''}> <span>Remember me</span></label><a href="#/forgot" class="auth-under">Forgot password</a></div>`}
      <button type="submit" class="auth-submit">${reg ? 'Create account' : 'Submit'}</button>
    </form>
    <div class="auth-switch">
      ${reg ? 'Already have an account? <a href="#/login">Sign in</a>' : `Don't have an account? <a href="#/register">Request a free trial</a>`}
    </div>
    ${S.config?.demoMode && !reg ? `<div class="auth-demo"><div class="auth-demo-lbl">Instant demo accounts</div><div class="auth-demo-btns"><button type="button" class="auth-demo-btn" data-demo="student">Student Demo</button><button type="button" class="auth-demo-btn" data-demo="mentor">Mentor Demo</button><button type="button" class="auth-demo-btn" data-demo="admin">Admin Demo</button></div></div>` : ''}`);
  const after = async () => { await loadMe(); location.hash = S.me.role === 'admin' ? '#/admin' : S.me.role === 'mentor' ? '#/mentor-dashboard' : S.me.onboardingDone ? '#/dashboard' : '#/onboarding'; };
  $$('[data-portal]').forEach(b => b.onclick = () => { location.hash = `#/login/${b.dataset.portal}`; });
  $$('[data-demo]').forEach(b => b.onclick = () => busy(b, async () => { await api('/api/auth/demo-login', { method: 'POST', body: { role: b.dataset.demo } }); await after(); }));
  wirePasswordToggles($('#root'));
  wireAuthShowcase(after);
  $('#af').onsubmit = e => {
    e.preventDefault();
    const d = readForm(e.target);
    const rules = [
      ['email', v => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), 'Enter a valid email address.'],
      ['password', v => reg ? (v.length >= 8 && /\d/.test(v) && /[a-zA-Z]/.test(v)) : v.length >= 8, reg ? 'Password must be at least 8 characters with letters and numbers.' : 'Password must be at least 8 characters.'],
      ...(reg ? [['name', v => v.length > 1, 'Enter your full name.'], ['consent', (_v, el) => el.checked, 'Please accept the privacy notice to continue.']] : []),
    ];
    if (!validate(e.target, rules)) return;
    if (!reg) {
      try {
        if ($('#rememberMe')?.checked) localStorage.setItem(REMEMBER_KEY, JSON.stringify({ email: d.email, portal }));
        else localStorage.removeItem(REMEMBER_KEY);
      } catch {}
    }
    busy(e.submitter, async () => {
      await api(`/api/auth/${reg ? 'register' : 'login'}`, { method: 'POST', body: reg ? d : { email: d.email, password: d.password, portal } });
      await after();
    });
  };
}
function pageForgot() {
  const after = async () => { await loadMe(); location.hash = '#/dashboard'; };
  $('#root').innerHTML = authShell(`
    <div class="auth-head"><h1>Reset password</h1><p>Enter your registered email and we'll help you recover access.</p></div>
    <form id="ff" novalidate>${F('email', 'Registered email', { type: 'email', val: '', req: true, ph: 'johndoe@email.com' })}<button class="auth-submit" style="margin-top:6px">Send reset link</button></form>
    <div id="fmsg" style="margin-top:14px"></div>
    <div class="auth-switch"><a href="#/login">Back to sign in</a></div>`);
  wireAuthShowcase(after);
  $('#ff').onsubmit = e => { e.preventDefault(); if (!validate(e.target, [['email', v => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), 'Enter a valid email address.']])) return;
    const b = e.submitter; b.disabled = true;
    api('/api/auth/forgot', { method: 'POST', body: readForm(e.target) }).then(r => { $('#fmsg').innerHTML = `<div class="alert ok">${esc(r.message)}</div>`; }, x => { $('#fmsg').innerHTML = `<div class="alert warn">${esc(x.message)}</div>`; }).finally(() => { b.disabled = false; }); };
}
function pageReset(token) {
  const after = async () => { await loadMe(); location.hash = '#/dashboard'; };
  $('#root').innerHTML = authShell(`
    <div class="auth-head"><h1>Choose new password</h1><p>Set a strong password with letters and numbers.</p></div>
    <form id="rf" novalidate>${pwField('password', 'New password', { auto: 'new-password' })}<button class="auth-submit" style="margin-top:6px">Update password</button></form>
    <div class="auth-switch"><a href="#/login">Back to sign in</a></div>`);
  wirePasswordToggles($('#root'));
  wireAuthShowcase(after);
  $('#rf').onsubmit = e => { e.preventDefault(); if (!validate(e.target, [['password', v => v.length >= 8 && /\d/.test(v) && /[a-zA-Z]/.test(v), 'Password must be at least 8 characters with letters and numbers.']])) return;
    busy(e.submitter, async () => { await api('/api/auth/reset', { method: 'POST', body: { token, password: readForm(e.target).password } }); ok('Password updated. Please sign in.'); location.hash = '#/login'; }); };
}

// ---------- layout ----------
const NAV = [['scholarships', 'cap', 'Scholarships'], ['careers', 'brief', 'Career Opportunities'], ['connect', 'users', 'Connect People'], ['events', 'trophy', 'Competitions'], ['skills', 'book', 'Build Skills']];
function layout(active) {
  const me = S.me;
  if (!$('#shell')) {
    $('#root').innerHTML = `<div class="app" id="shell"><aside class="side" id="side" aria-label="Main navigation"></aside><div class="scrim" id="scrim"></div>
    <div class="main"><header class="top"><button class="icon-btn menu-btn" id="menuBtn" aria-label="Open menu">${I('menu')}</button>
    <form class="search" id="gsearch" role="search"><label class="sr" for="gq">Search</label>${I('search', 18)}<input id="gq" placeholder="${t('search')}"></form><span class="spacer"></span>
    <div class="pop-wrap"><button class="icon-btn" id="bellBtn" data-pop aria-haspopup="dialog" aria-expanded="false" aria-label="Notifications">${I('bell')}<span class="dot" id="topUnread" hidden></span></button></div>
    <div class="pop-wrap"><button class="icon-btn" id="avatarBtn" data-pop aria-haspopup="menu" aria-expanded="false" aria-label="Profile menu" style="padding:2px"></button></div></header>
    <main class="content" id="content" tabindex="-1"></main></div>
    <nav class="bottom" id="bottom" aria-label="Quick navigation"></nav></div>
    <button class="fab" id="fab" aria-label="Open BuildPath AI assistant">${I('chat', 26)}</button>`;
    $('#menuBtn').onclick = () => { $('#side').classList.add('open'); $('#scrim').classList.add('open'); };
    $('#scrim').onclick = closeSide;
    $('#gsearch').onsubmit = e => { e.preventDefault(); location.hash = '#/search/' + encodeURIComponent($('#gq').value); };
    $('#fab').onclick = toggleChat;
    $('#bellBtn').onclick = e => { e.stopPropagation(); toggleNotifPanel(e.currentTarget); };
    $('#avatarBtn').onclick = e => { e.stopPropagation(); toggleProfileMenu(e.currentTarget); };
  }
  $('#side').innerHTML = `<a class="brand" href="#/dashboard" aria-label="BuildPath dashboard"><span class="logo">B</span><span class="wm">Build<b>Path</b></span></a>
  <a class="me" href="#/profile" style="text-decoration:none">${avatar(me.photo, me.name)}<div class="grow" style="min-width:0"><div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(me.name || me.email)}</div><div class="tiny" style="opacity:.8">Profile ${me.completion}% complete</div><div class="bar"><i style="width:${me.completion}%"></i></div></div></a>
  <nav>${NAV.map(([k, ic, label]) => `<a href="#/${k}" class="${active === k ? 'active' : ''}" ${active === k ? 'aria-current="page"' : ''}>${I(ic)}<span>${t(k)}</span></a>`).join('')}</nav>
  <div class="foot"><a href="#/about">About BuildPath</a> · <a href="#/privacy">Privacy</a><div style="margin-top:4px">© ${new Date().getFullYear()} BuildPath</div></div>`;
  $$('#side a').forEach(a => a.addEventListener('click', closeSide));
  $('#bottom').innerHTML = NAV.map(([k, ic, label]) => `<a href="#/${k}" class="${active === k ? 'active' : ''}" ${active === k ? 'aria-current="page"' : ''}>${I(ic)}<span>${{ careers: 'Careers', connect: 'Connect', skills: 'Skills' }[k] || label}</span></a>`).join('');
  $('#topUnread').hidden = !me.unread; $('#topUnread').textContent = me.unread > 99 ? '99+' : me.unread;
  $('#avatarBtn').innerHTML = avatar(me.photo, me.name);
  closePops();
  const c = $('#content'); c.innerHTML = skelGrid(); window.scrollTo(0, 0);
  return c;
}
function closeSide() { $('#side')?.classList.remove('open'); $('#scrim')?.classList.remove('open'); }
async function loadMe() {
  S.me = await api('/api/me'); const r = document.documentElement;
  r.lang = S.me.language || 'en'; r.dataset.a11y = S.me.a11y?.mode ? '1' : '0'; r.dataset.palette = S.me.palette || 'royal';
  try { localStorage.setItem('buildpath-palette', S.me.palette || 'royal'); } catch {}
  return S.me;
}
async function loadProfile() { S.profile = await api('/api/profile'); return S.profile; }

// ---------- onboarding: professional multi-step profile ----------
const STEPS = [
  ['personal', 'Personal details', 'Your name, photo, contact details and location.'],
  ['family', 'Family background', 'Private information used only to check scholarship eligibility.'],
  ['education', 'Education', 'Add Class 10, Class 12 and every qualification since.'],
  ['college', 'College / University', 'Where you study now.'],
  ['experience', 'Employment & experience', 'Jobs, internships, volunteering and projects.'],
  ['skills', 'Skills', 'What you can do, how well, and your proof.'],
  ['goals', 'Career goals', 'What you want to achieve next.'],
  ['interests', 'Interests', 'Sectors and topics you care about.'],
  ['competitions', 'Competitions', 'Events you want us to find near you.'],
  ['achievements', 'Achievements & certifications', 'Awards, honours and certificates.'],
  ['links', 'Social & professional links', 'Where people can see your work.'],
  ['documents', 'Documents', 'Your private document vault.'],
];
function syncShellAvatars() {
  if (!S.me) return;
  const sideMe = $('.side .me .avatar');
  if (sideMe) sideMe.outerHTML = avatar(S.me.photo, S.me.name);
  const topBtn = $('#avatarBtn');
  if (topBtn) topBtn.innerHTML = avatar(S.me.photo, S.me.name);
}
async function uploadProfilePhoto(file, onUpdated) {
  if (!file) return;
  const bad = checkFile(file) || (!/\.(jpe?g|png)$/i.test(file.name) && 'Profile photo must be a JPG or PNG image.');
  if (bad) return err(bad);
  const fd = new FormData();
  fd.append('file', file);
  fd.append('doc_type', 'Profile photo');
  await api('/api/documents', { method: 'POST', form: fd });
  await Promise.all([loadProfile(), loadMe()]);
  syncShellAvatars();
  ok('Profile photo updated');
  onUpdated && onUpdated();
}

async function pageOnboarding(stepArg) {
  await loadProfile();
  const n = Math.min(STEPS.length, Math.max(1, Number(stepArg) || Math.min(S.profile.step || 1, STEPS.length)));
  const reached = Math.max(S.profile.step || 1, n);
  const [key, title, desc] = STEPS[n - 1];
  const isEditing = !!S.profile.done;
  const pct = Math.round(100 * n / STEPS.length);
  const c = layout('');
  c.innerHTML = `<div class="wizard">
    <nav class="card stepper" aria-label="Profile sections">${STEPS.map(([, l], i) => `<a href="#/onboarding/${i + 1}" class="${i + 1 < n || i + 1 < reached ? 'done' : ''} ${i + 1 === n ? 'cur' : ''}" ${i + 1 === n ? 'aria-current="step"' : ''}><span class="n">${i + 1 < reached && i + 1 !== n ? '✓' : i + 1}</span><span class="lbl">${l}</span></a>`).join('')}</nav>
    <section class="card wizard-panel">
      <div class="row between step-head">
        <div>
          <span class="step-kicker">${isEditing ? 'Edit Profile' : 'Profile Setup'} · Step ${n} of ${STEPS.length}</span>
          <h1>${title}</h1>
          <p>${desc}</p>
        </div>
        <div class="ring" style="--p:${pct}" aria-label="${pct}% of sections"><b>${pct}%</b></div>
      </div>
      <div class="progress" style="margin:16px 0 24px"><i style="width:${pct}%"></i></div>
      <div id="stepBody"></div>
    </section>
  </div>`;
  const body = $('#stepBody');
  const nav = () => `<div class="step-footer">
    ${isEditing ? `<a class="btn sec" href="#/profile/edit">← Back to Profile</a>` : (n > 1 ? `<a class="btn sec" href="#/onboarding/${n - 1}">← Previous</a>` : '<span></span>')}
    <div class="step-footer-actions">
      ${isEditing
        ? `<button type="button" class="btn sec" id="saveBackBtn">Save & view profile</button><button type="submit" class="btn" id="nextBtn">${n === STEPS.length ? 'Save & finish' : 'Save & next →'}</button>`
        : `<button type="button" class="btn ghost" id="laterBtn">Save & continue later</button><button type="submit" class="btn" id="nextBtn">${n === STEPS.length ? 'Finish profile' : 'Save & next →'}</button>`}
    </div>
  </div>`;
  const save = async (data = {}, mode = 'next') => {
    const goNext = mode === 'next';
    await api('/api/profile', { method: 'PUT', body: { data, step: isEditing ? Math.max(S.profile.step || 1, n) : (goNext ? n + 1 : n), done: isEditing || (goNext && n === STEPS.length) } });
    await Promise.all([loadMe(), loadProfile()]);
    if (mode === 'later') { ok('Progress saved. You can continue anytime.'); location.hash = '#/dashboard'; return; }
    if (mode === 'profile') { ok('Changes saved.'); location.hash = '#/profile'; return; }
    if (n === STEPS.length) {
      ok(isEditing ? 'Profile updated!' : 'Profile complete! Next, verify your email and mobile number.');
      location.hash = isEditing ? '#/profile' : '#/profile/verification';
    } else location.hash = `#/onboarding/${n + 1}`;
  };
  STEP_RENDER[key](body, nav, save);
  $('#laterBtn')?.addEventListener('click', () => {
    const f = $('#stepBody form');
    if (f && key === 'personal' && !validate(f, [['personal.phone', v => !v || /^(\+?\d[\d\s-]{8,15})$/.test(v), 'Enter a valid mobile number.']])) return;
    busy($('#laterBtn'), () => save(f ? collect(f) : {}, 'later'));
  });
  $('#saveBackBtn')?.addEventListener('click', () => {
    const f = $('#stepBody form');
    busy($('#saveBackBtn'), () => save(f ? collect(f) : {}, 'profile'));
  });
}
let collect = f => readForm(f);
const formStep = (html, wire, opts = {}) => (body, nav, save) => {
  body.innerHTML = `<form id="sf" novalidate>${html()}${nav()}</form>`;
  const f = $('#sf'); collect = opts.collect || (x => readForm(x)); wire && wire(f);
  f.onsubmit = e => { e.preventDefault(); if (opts.rules && !validate(f, opts.rules(f))) return; busy($('#nextBtn'), () => save(collect(f), 'next')); };
};
const STEP_RENDER = {
  personal: formStep(personalForm, wirePersonal, { rules: () => [['personal.fullName', v => v.length > 1, 'Enter your full name.'], ['personal.phone', v => !v || /^(\+?\d[\d\s-]{8,15})$/.test(v), 'Enter a valid mobile number.'], ['personal.dob', v => !v || new Date(v) < new Date(), 'Date of birth must be in the past.']], collect: f => { const d = readForm(f); delete d.personal.email; return d; } }),
  family: formStep(financialForm),
  education: (body, nav, save) => {
    body.innerHTML = `<div class="alert info small" style="margin-bottom:16px">${I('info', 16)} Add <b>Class 10</b>, <b>Class 12</b> and your current course. Choose your board from the list, or pick <b>Other / Not Listed</b>.</div>
      <div class="prof-sec"><div class="prof-sec-head"><div><h3>${I('cap', 18)} Education records</h3><p>Add marks or CGPA to power automatic scholarship and job eligibility checks.</p></div><button type="button" class="btn sec sm" onclick="eduModal()">${I('plus', 16)} Add education</button></div>
      <div id="eduList">${eduList()}</div></div>${nav()}`;
    $('#nextBtn').onclick = () => busy($('#nextBtn'), () => save({}, 'next')); collect = () => ({});
  },
  college: formStep(professionalForm, wireProfessional, { rules: () => [['professional.collegeWebsite', isUrl, 'Enter a full website address starting with https://']] }),
  experience: (body, nav, save) => {
    body.innerHTML = `<div class="prof-sec"><div class="prof-sec-head"><div><h3>${I('brief', 18)} Experience & projects</h3><p>Include internships, jobs, volunteering, or college projects.</p></div><button type="button" class="btn sec sm" onclick="expModal()">${I('plus', 16)} Add experience</button></div>
      <div id="expList">${expList()}</div></div>${nav()}`;
    $('#nextBtn').onclick = () => busy($('#nextBtn'), () => save({}, 'next')); collect = () => ({});
  },
  skills: formStep(() => skillsEditor(), f => { skillDraft = structuredClone(S.profile.data.skills || []); wireSkills(f); }, { collect: () => ({ skills: skillDraft }) }),
  goals: formStep(goalsForm, wireGoals, { collect: f => fixRoles(readForm(f)) }),
  interests: formStep(interestsForm, wireInterests),
  competitions: formStep(competitionsPrefForm, wireCompetitionsPref),
  achievements: (body, nav, save) => { body.innerHTML = `${recordsSection('achievements')}${recordsSection('certifications')}${nav()}`; wireRecords(body); $('#nextBtn').onclick = () => busy($('#nextBtn'), () => save({}, 'next')); collect = () => ({}); },
  links: formStep(linksForm, null, { rules: () => [['personal.linkedin', v => !v || /^https:\/\/(www\.|[a-z]{2}\.)?linkedin\.com\//.test(v), 'LinkedIn URL must start with https://linkedin.com/'], ['personal.github', isUrl, 'Enter a full URL starting with https://'], ['personal.portfolio', isUrl, 'Enter a full URL starting with https://'], ['personal.instagram', isUrl, 'Enter a full URL starting with https://'], ['personal.website', isUrl, 'Enter a full URL starting with https://']] }),
  documents: (body, nav, save) => { body.innerHTML = `<div id="vault"></div>${nav()}`; renderVault($('#vault')); $('#nextBtn').onclick = () => busy($('#nextBtn'), () => save({}, 'next')); collect = () => ({}); },
};

const COUNTRIES = ['India', 'Nepal', 'Bangladesh', 'Sri Lanka', 'Bhutan', 'United Arab Emirates', 'United States', 'United Kingdom', 'Canada', 'Australia', 'Singapore', 'Other'];
function personalForm() {
  const d = S.profile.data, p = d.personal || {};
  return `<div class="prof-sec">
    <div class="prof-photo-bar">
      <div id="photoPreviewWrap">${avatar(S.profile.photo, p.fullName, 'lg')}</div>
      <div class="prof-photo-meta">
        <b>Profile photograph</b>
        <span>Clear headshot (JPG or PNG, up to 5 MB). Shown on your profile icon and to connections.</span>
      </div>
      <div>
        <input type="file" id="photoIn" accept="image/jpeg,image/png" hidden aria-label="Upload profile photo">
        <button type="button" class="btn sec sm" id="photoPickBtn">${S.profile.photo ? 'Change photo' : 'Upload photo'}</button>
      </div>
    </div>
    <div class="prof-sec-head"><div><h3>${I('user', 18)} Basic details</h3><p>Reused across your applications and resume builder.</p></div></div>
    <div class="form-grid">
      ${F('personal.fullName', 'Full name', { req: true, attrs: 'autocomplete="name"' })}
      ${F('personal.email', 'Email address', { type: 'email', ro: true, hint: 'Change it from Profile → Verification.' })}
      ${F('personal.phone', 'Mobile number', { type: 'tel', opt: true, ph: '9876543210', hint: 'Needed for mobile verification. Kept private.' })}
      ${F('personal.dob', 'Date of birth', { type: 'date', attrs: `max="${new Date().toISOString().slice(0, 10)}"` })}
    </div>
    <div class="form-grid" style="margin-top:16px">
      <div class="field"><label>Gender <span class="opt">(optional)</span></label>${choiceCards('personal.gender', ['Female', 'Male', 'Non-binary', 'Prefer not to say'], null, { variant: 'pill' })}</div>
      <div class="field"><label>Preferred language</label>${choiceCards('personal.language', [['en', 'English'], ['hi', 'हिन्दी'], ['mr', 'मराठी']], p.language || 'en', { variant: 'segment' })}</div>
    </div>
  </div>
  <div class="prof-sec">
    <div class="prof-sec-head"><div><h3>${I('pin', 18)} Location</h3><p>Used to match state scholarships and nearby competitions.</p></div></div>
    <div class="form-grid">
      <div class="field"><label>Country</label><div id="cbCountry"></div></div>
      <div class="field"><label>State / UT</label><div id="cbState"></div></div>
      ${F('personal.district', 'District', { opt: true })}
      <div class="field"><label>City / Town</label><div id="cbCity"></div></div>
    </div>
    <div class="prof-loc-bar">
      <div>
        <b class="small">Device location</b>
        <span class="small muted" id="locTxt" style="margin-left:6px">${p.locationSource === 'device' ? (p.precise ? 'Precise location saved' : 'City saved from your device') : p.lat ? 'City centre selected' : 'Not shared'}</span>
        <div class="tiny muted">Optional — helps rank competitions by distance without exposing your exact address.</div>
      </div>
      <button type="button" class="btn sec sm" id="locBtn">${I('pin', 15)} Use my current location</button>
    </div>
  </div>
  <div id="guardian" ${minorDob(p.dob) ? '' : 'hidden'} class="alert warn" style="margin-top:8px">
    ${F('personal.guardianConsent', 'My parent/guardian has reviewed BuildPath and consents to me creating this profile (required for users under 18).', { type: 'checkbox' })}
    ${F('personal.guardianEmail', 'Parent/guardian email', { type: 'email', opt: true })}
  </div>`;
}
const minorDob = dob => dob && (Date.now() - new Date(dob)) / 31557600000 < 18;
function wirePersonal(root) {
  const p = S.profile.data.personal || {};
  $('#photoPickBtn', root).onclick = () => $('#photoIn', root).click();
  $('#photoIn', root).onchange = async e => {
    const f = e.target.files[0]; e.target.value = '';
    try { await uploadProfilePhoto(f, () => { $('#photoPreviewWrap', root).innerHTML = avatar(S.profile.photo, p.fullName, 'lg'); $('#photoPickBtn', root).textContent = 'Change photo'; }); } catch (x) { err(x); }
  };
  $('#f_personal_dob', root).onchange = e => { $('#guardian', root).hidden = !minorDob(e.target.value); };
  combo($('#cbCountry', root), { name: 'personal.country', options: COUNTRIES.map(c => ({ value: c, label: c })), value: p.country || 'India', label: 'Country', allowFree: true });
  let cities = [];
  const drawCity = st => combo($('#cbCity', root), { name: 'personal.city', options: cities.filter(c => !st || c.state === st).map(c => ({ value: c.city, label: c.city, sub: c.state })), value: p.city || '', placeholder: 'Search or type your city', label: 'City', allowFree: true });
  combo($('#cbState', root), { name: 'personal.state', options: STATES.map(s => ({ value: s, label: s })), value: p.state || '', placeholder: 'Search state', label: 'State', onSelect: v => drawCity(v) });
  api('/api/geo/cities').then(c => { cities = c; drawCity(p.state); }).catch(() => drawCity(p.state));
  $('#locBtn', root).onclick = () => useDeviceLocation(loc => { $('#locTxt', root).textContent = `${[loc.city, loc.state].filter(Boolean).join(', ') || 'Captured'} ${loc.savePrecise ? '(precise saved)' : '(city only)'}`; if (loc.state) $('#cbState input[type=text]', root).value = loc.state, $('#cbState input[type=hidden]', root).value = loc.state; if (loc.city) $('#cbCity input[type=text]', root).value = loc.city, $('#cbCity input[type=hidden]', root).value = loc.city; if (loc.district) root.querySelector('[name="personal.district"]').value = loc.district; });
}
function financialForm() {
  const ranges = S.config?.incomeRanges || [];
  return `<div class="alert info small" style="margin-bottom:8px">${I('shield', 16)} <b>Private & optional:</b> Never shown on your public profile, to other users, or to mentors. Used solely to check scholarship income/category criteria.</div>
  <div class="prof-sec">
    <div class="prof-sec-head"><div><h3>Annual family income</h3><p>Select the bracket that best reflects total household income.</p></div></div>
    <div class="field" style="margin-bottom:0">${choiceCards('financial.incomeRange', ranges.map(r => [r.key, r.label]), null, { variant: 'pill' })}</div>
  </div>
  <div class="prof-sec">
    <div class="prof-sec-head"><div><h3>Background & eligibility</h3><p>Only fill what you want matched for reserved or targeted schemes.</p></div></div>
    <div class="form-grid">
      ${F('financial.category', 'Category (for reserved scholarships)', { type: 'select', options: ['General', 'EWS', 'OBC', 'SC', 'ST', 'Minority', 'Prefer not to say'], opt: true })}
      ${F('financial.disability', 'Person with disability', { type: 'select', options: ['No', 'Yes', 'Prefer not to say'], opt: true })}
    </div>
    <div class="field" style="margin-top:16px"><label>First-generation college student?</label>${choiceCards('financial.firstGen', ['Yes', 'No'], null, { variant: 'segment' })}</div>
    <div class="field"><label>Financial support needed for <span class="opt">(optional)</span></label>${chips('financial.needs', ['Tuition fees', 'Hostel / accommodation', 'Books & materials', 'Laptop / device', 'Exam fees', 'Travel', 'Coaching'])}</div>
    ${F('financial.notes', 'Additional context for scholarships', { type: 'textarea', opt: true, ph: 'e.g. single-parent household, rural schooling…' })}
  </div>`;
}

// ---- Education with board picker & grading ----
let BOARDS = null;
async function boards() { if (!BOARDS) BOARDS = await api('/api/meta/boards'); return BOARDS; }
const GRADING = [['Percentage', 'Percentage'], ['CGPA', 'CGPA'], ['GPA', 'GPA'], ['Marks', 'Marks obtained / total'], ['Letter grade', 'Letter grade'], ['Grade points', 'Grade points'], ['Pass/Fail', 'Pass / Fail'], ['Other', 'Other system']];
const eduPct = e => e.percentage != null ? `<span class="tag">≈ ${(+e.percentage).toFixed(1)}%</span>` : '';
const scoreText = e => ({ 'Percentage': `${e.score}%`, 'Marks': `${e.score} / ${e.max_score}`, 'CGPA': `CGPA ${e.score}${e.max_score ? ' / ' + e.max_score : ''}`, 'GPA': `GPA ${e.score}${e.max_score ? ' / ' + e.max_score : ''}`, 'Grade points': `${e.score}${e.max_score ? ' / ' + e.max_score : ''} grade points`, 'Pass/Fail': e.grade, 'Letter grade': `Grade ${e.grade || ''}` }[e.grading_system] || e.grade || (e.score != null ? e.score : ''));
function eduList() {
  const list = S.profile.education;
  return list.length ? list.map(e => `<div class="record"><span class="ri">${esc({ class10: '10', class12: '12', diploma: 'Dip', ug: 'UG', pg: 'PG', phd: 'PhD' }[e.level] || '?')}</span><div class="grow" style="min-width:0"><b>${esc(LEVELS[e.level])}</b> · ${esc(e.institution || '')}<div class="small muted">${esc([e.board, e.stream, e.course, e.branch].filter(Boolean).join(' · '))}${e.end_year ? ' · ' + e.end_year : ''}${e.status ? ' · ' + esc(e.status) : ''}</div>
  <div class="small">${esc(scoreText(e) || '')} ${eduPct(e)}</div></div><div class="row"><button type="button" class="btn sec sm" onclick="eduModal(${e.id})">Edit</button><button type="button" class="btn ghost sm" onclick="delEdu(${e.id})">Delete</button></div></div>`).join('') : `<div class="empty small">No education records yet. Click <b>Add education</b> above to add your details.</div>`;
}
async function eduModal(id) {
  const e = S.profile.education.find(x => x.id === id) || { level: 'class10', details: {} };
  const det = e.details || {}; const bl = await boards();
  const f = (n, l, o = {}) => F(n, l, { ...o, val: e[n] ?? '' });
  const m = modal(`<div class="row between" style="margin-bottom:14px"><h2 style="margin:0">${id ? 'Edit' : 'Add'} education</h2><button class="icon-btn" data-close aria-label="Close">${I('x')}</button></div>
  <form id="ef" novalidate><div class="field"><label>Level</label>${choiceCards('level', Object.entries(LEVELS), e.level, { variant: 'pill' })}</div>
  <div class="form-grid">${f('institution', 'School / college / university', { req: true })}${f('status', 'Status', { type: 'select', options: ['Completed', 'Currently studying', 'Recently graduated', 'Postgraduate', 'Diploma student', 'Working professional', 'Other'] })}</div>
  <div class="lv lv-class10 lv-class12 lv-diploma" style="margin-top:16px"><div class="field"><label>Education board <span class="opt" id="boardOpt"></span></label><div id="cbBoard"></div><div class="tiny muted" style="margin-top:4px">Search by name, abbreviation or state. ${bl.length} boards listed.</div></div>
   <div id="otherBoard" class="section-card" hidden style="background:var(--surface-2)"><h3 style="margin-top:0">Add your board</h3><div class="form-grid">
   ${F('ob.name', 'Board name', { val: det.board_other?.name || '', req: true })}${F('ob.abbr', 'Abbreviation', { val: det.board_other?.abbr || '', opt: true })}${F('ob.country', 'Country', { val: det.board_other?.country || 'India' })}${F('ob.state', 'State / region', { val: det.board_other?.state || '', opt: true })}
   ${F('ob.authority', 'Board authority', { val: det.board_other?.authority || '', opt: true, ph: 'e.g. State Department of Education' })}${F('ob.grading', 'Board\'s grading system', { val: det.board_other?.grading || '', opt: true, ph: 'e.g. 10-point CGPA' })}${F('ob.website', 'Official website', { type: 'url', val: det.board_other?.website || '', opt: true, full: true })}</div></div></div>
  <div class="lv lv-class12" style="margin-top:16px"><div class="field"><label>Stream</label>${choiceCards('stream', ['Science', 'Commerce', 'Arts', 'Vocational', 'Other'], e.stream || '', { variant: 'pill' })}</div><div class="field"><label>Subjects</label><div id="tgSubjects"></div></div></div>
  <div class="lv lv-diploma lv-ug lv-pg lv-phd form-grid" style="margin-top:16px">${f('course', 'Degree / course', { ph: 'e.g. B.Tech, B.Com, Diploma in Civil' })}${f('branch', 'Branch / specialisation', { opt: true })}${f('current_year', 'Current academic year', { type: 'select', options: ['1st', '2nd', '3rd', '4th', '5th', 'Completed'] })}${f('semester', 'Semester', { opt: true })}</div>
  <div class="form-grid" style="margin-top:16px">${f('start_year', 'Enrollment year', { type: 'number', opt: true, attrs: 'min="1980" max="2040"' })}${f('end_year', 'Passing / expected year', { type: 'number', attrs: 'min="1980" max="2040"' })}</div>
  <div class="prof-sec" style="margin-top:18px;padding-bottom:8px"><h3 style="margin:0 0 12px">Result</h3><div class="field"><label>Grading system</label>${choiceCards('grading_system', GRADING, e.grading_system || 'Percentage', { variant: 'pill' })}</div>
   <div class="form-grid" id="gradeFields"></div><div id="pctOut" class="small" style="margin-top:8px"></div></div>
  <div class="lv lv-diploma lv-ug lv-pg lv-phd form-grid" style="margin-bottom:14px">${F('details.backlogs', 'Active backlogs', { val: det.backlogs ?? '', type: 'number', opt: true, attrs: 'min="0"' })}${F('details.achievements', 'Academic achievements', { val: det.achievements || '', opt: true })}</div>
  <div class="row" style="justify-content:flex-end;margin-top:14px"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn">Save education</button></div></form>`, { wide: true });
  const form = $('#ef', m.el);
  let boardId = det.board_id || (e.board ? (bl.find(b => b.name === e.board)?.id || (det.board_other ? '__other' : '')) : '');
  const lvl = () => form.querySelector('[name=level]').value;
  const drawBoard = () => {
    const L = lvl() === 'class10' ? '10' : lvl() === 'class12' ? '12' : null;
    const opts = bl.filter(b => !L || b.levels.includes(L)).map(b => ({ value: b.id, label: `${b.abbr} — ${b.name}`, sub: b.state || b.type, group: b.type.startsWith('International') ? 'International' : b.type.startsWith('National') ? 'National boards' : 'State & UT boards' }))
      .sort((a, b) => ['National boards', 'State & UT boards', 'International'].indexOf(a.group) - ['National boards', 'State & UT boards', 'International'].indexOf(b.group));
    $('#boardOpt', m.el).textContent = lvl() === 'diploma' ? '(optional)' : '';
    combo($('#cbBoard', m.el), { options: opts, value: boardId, placeholder: 'Search boards, e.g. CBSE, Maharashtra, IB', allowOther: 'Other / Not Listed', label: 'Education board', onSelect: v => { boardId = v; $('#otherBoard', m.el).hidden = v !== '__other'; } });
    $('#otherBoard', m.el).hidden = boardId !== '__other';
  };
  tagsInput($('#tgSubjects', m.el), { name: 'details.subjects', values: Array.isArray(det.subjects) ? det.subjects : (det.subjects ? String(det.subjects).split(',').map(s => s.trim()) : []), suggestions: ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Computer Science', 'English', 'Hindi', 'Accountancy', 'Economics', 'Business Studies', 'History', 'Geography', 'Political Science', 'Psychology'], placeholder: 'Add subjects' });
  const conv = det.conversion || {};
  const drawGrade = () => {
    const g = form.querySelector('[name=grading_system]').value; const gf = $('#gradeFields', m.el);
    const sc = (l, o = {}) => F('score', l, { type: 'number', val: e.score ?? '', attrs: 'step="any" min="0"', ...o });
    const mx = (l, d) => F('max_score', l, { type: 'number', val: e.max_score ?? d ?? '', attrs: 'step="any" min="0"' });
    const eq = F('details.equivalentPercentage', 'Equivalent percentage (from your marksheet)', { type: 'number', val: det.equivalentPercentage ?? '', opt: true, attrs: 'step="any" min="0" max="100"', hint: 'Only if your marksheet states one. Used for eligibility checks.' });
    gf.innerHTML = {
      'Percentage': sc('Percentage scored', { attrs: 'step="any" min="0" max="100"' }),
      'Marks': sc('Marks obtained') + mx('Out of (total marks)'),
      'CGPA': sc('CGPA') + mx('CGPA scale (maximum)', 10) + convFields(conv),
      'GPA': sc('GPA') + mx('GPA scale (maximum)', 4) + convFields(conv),
      'Grade points': sc('Grade points') + mx('Maximum grade points', 10) + convFields(conv),
      'Letter grade': F('grade', 'Letter grade', { val: e.grade || '', ph: 'e.g. A1, B+, O' }) + eq,
      'Pass/Fail': `<div class="field" style="grid-column:1/-1"><label>Result</label>${choiceCards('grade', ['Pass', 'Fail', 'Awaiting result'], e.grade || '', { variant: 'segment' })}</div>`,
      'Other': F('details.gradingOther', 'Describe the grading system', { val: det.gradingOther || '', ph: 'e.g. 7-point scale' }) + F('grade', 'Your result', { val: e.grade || '' }) + eq,
    }[g] || '';
    calc();
  };
  const calc = () => {
    const v = readForm(form); const s = Number(v.score), mxv = Number(v.max_score), g = v.grading_system; let p = null, why = '';
    if (v.details?.equivalentPercentage) p = Number(v.details.equivalentPercentage);
    else if (g === 'Percentage' && v.score !== '') p = s;
    else if (g === 'Marks' && mxv > 0 && v.score !== '') p = s / mxv * 100;
    else if (['CGPA', 'GPA', 'Grade points'].includes(g) && v.score !== '') { const c = v.conv || {}; if (c.method === 'factor' && Number(c.factor) > 0) p = s * Number(c.factor); else if (c.method === 'proportional' && mxv > 0) p = s / mxv * 100; else why = 'Not converted — choose how your institution converts this grade, or leave it unconverted.'; }
    else if (['Letter grade', 'Other'].includes(g)) why = 'No automatic conversion. Add an equivalent percentage only if your marksheet states one.';
    $('#pctOut', m.el).innerHTML = p != null && isFinite(p) ? (p > 100 ? `<span class="st-not_met">Calculated value is above 100% — check your entries.</span>` : `<span class="st-met">${I('check', 14)} Percentage used for eligibility: <b>${p.toFixed(1)}%</b></span>`) : why ? `<span class="muted">${why}</span>` : '';
  };
  const sync = () => { const lv = lvl(); $$('.lv', m.el).forEach(x => x.hidden = !x.classList.contains('lv-' + lv)); drawBoard(); };
  form.addEventListener('change', ev => { if (ev.target.name === 'level') sync(); if (ev.target.name === 'grading_system') drawGrade(); else calc(); });
  form.addEventListener('input', calc);
  sync(); drawGrade();
  form.onsubmit = ev => { ev.preventDefault();
    const v = readForm(form); const lv = v.level;
    const needBoard = ['class10', 'class12'].includes(lv);
    const rules = [['institution', x => x.length > 1, 'Enter the institution name.'], ['end_year', x => !x || (x >= 1980 && x <= 2040), 'Enter a valid year.']];
    if (v.grading_system === 'Percentage') rules.push(['score', x => x === '' || (x >= 0 && x <= 100), 'Percentage must be between 0 and 100.']);
    if (v.grading_system === 'Marks') rules.push(['max_score', x => x === '' || Number(x) > 0, 'Enter the total marks.'], ['score', x => x === '' || Number(x) <= Number(form.querySelector('[name=max_score]').value || Infinity), 'Marks obtained cannot exceed the total.']);
    if (boardId === '__other') rules.push(['ob.name', x => x.length > 1, 'Enter the board name.'], ['ob.website', isUrl, 'Enter a full URL starting with https://']);
    if (!validate(form, rules)) return;
    if (needBoard && !boardId) { err('Choose your education board, or select "Other / Not Listed".'); $('#cbBoard input', m.el).focus(); return; }
    const b = bl.find(x => x.id === boardId);
    const details = { ...(det || {}), ...v.details, board_id: boardId && boardId !== '__other' ? boardId : null, board_other: boardId === '__other' ? v.ob : null, conversion: v.conv || null };
    const lvShown = $$('.lv:not([hidden]) [name]', m.el).map(x => x.name);
    const payload = { id: id || undefined, level: lv, institution: v.institution, status: v.status, start_year: v.start_year, end_year: v.end_year, grading_system: v.grading_system, score: v.score ?? null, max_score: v.max_score ?? null, grade: v.grade ?? null,
      board: boardId === '__other' ? v.ob.name : b ? b.name : null, stream: lvShown.includes('stream') ? v.stream : null, course: lvShown.includes('course') ? v.course : null, branch: lvShown.includes('branch') ? v.branch : null, current_year: lvShown.includes('current_year') ? v.current_year : null, semester: lvShown.includes('semester') ? v.semester : null, details };
    busy(ev.submitter, async () => { await api('/api/education', { method: 'POST', body: payload }); m.close(); await loadProfile(); const l = $('#eduList'); if (l) l.innerHTML = eduList(); ok('Education saved'); if (location.hash.startsWith('#/profile')) router(); });
  };
}
function convFields(c) {
  return `<div class="field" style="grid-column:1/-1"><label>Convert to percentage?</label>${choiceCards('conv.method', [['none', 'Don\'t convert', 'Keep the grade as it is'], ['factor', 'Use my institution\'s formula', 'Percentage = grade × factor'], ['proportional', 'Proportional', 'Grade ÷ scale × 100']], c.method || 'none', { cols: 190 })}</div>
  <div class="field" style="grid-column:1/-1"><label for="f_conv_factor">Conversion factor <span class="opt">(only for "institution's formula")</span></label><input id="f_conv_factor" name="conv.factor" type="number" step="any" min="0" value="${esc(c.factor ?? '')}" placeholder="e.g. 9.5" style="max-width:240px"><div class="tiny muted" style="margin-top:4px">Use the factor printed on your marksheet or published by your board/university (e.g. 9.5).</div></div>`;
}
async function delEdu(id) { if (!await confirmBox('Delete this education record?')) return; await api('/api/education/' + id, { method: 'DELETE' }); await loadProfile(); const l = $('#eduList'); if (l) l.innerHTML = eduList(); if (location.hash.startsWith('#/profile')) router(); }

// ---- Experience ----
const EXP_TYPES = [['Internship', 'Internship'], ['Job', 'Job / employment'], ['Volunteer', 'Volunteering'], ['Project', 'Project'], ['Previous institution', 'Previous institution']];
function expList() {
  const l = S.profile.experiences;
  return l.length ? l.map(x => `<div class="record"><span class="ri">${I(x.type === 'Project' ? 'file' : x.type === 'Volunteer' ? 'users' : 'brief')}</span><div class="grow" style="min-width:0"><span class="tag">${esc(x.type)}</span> <b>${esc(x.title || '')}</b> ${x.org ? '· ' + esc(x.org) : ''}<div class="small muted">${esc(x.start || '')} – ${esc(x.end || 'Present')}</div><div class="small">${esc(x.description || '')}</div></div><div class="row"><button type="button" class="btn sec sm" onclick="expModal(${x.id})">Edit</button><button type="button" class="btn ghost sm" onclick="delExp(${x.id})">Delete</button></div></div>`).join('') : '<div class="empty small">No experience or projects yet. Projects from college count too.</div>';
}
function expModal(id) {
  const x = S.profile.experiences.find(e => e.id === id) || { type: 'Internship' };
  const f = (n, l, o = {}) => F(n, l, { ...o, val: x[n] ?? '' });
  const m = modal(`<div class="row between" style="margin-bottom:14px"><h2 style="margin:0">${id ? 'Edit' : 'Add'} experience</h2><button class="icon-btn" data-close aria-label="Close">${I('x')}</button></div><form id="xf" novalidate><div class="field"><label>Type</label>${choiceCards('type', EXP_TYPES, x.type, { variant: 'pill' })}</div>
  <div class="form-grid">${f('title', 'Role / project title', { req: true })}${f('org', 'Organisation / institution')}${f('start', 'Start', { type: 'month' })}${f('end', 'End (leave blank if ongoing)', { type: 'month', opt: true })}${f('url', 'Link (project, certificate)', { type: 'url', opt: true, full: true })}</div>
  <div style="margin-top:16px">${f('description', 'What did you do? What was the result?', { type: 'textarea' })}</div>
  <div class="row" style="justify-content:flex-end;margin-top:12px"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn">Save</button></div></form>`, { wide: true });
  $('#xf', m.el).onsubmit = ev => { ev.preventDefault(); const form = ev.target;
    if (!validate(form, [['title', v => v.length > 1, 'Enter a title.'], ['url', isUrl, 'Enter a full URL starting with https://'], ['end', v => !v || !form.start.value || v >= form.start.value, 'End must be after start.']])) return;
    busy(ev.submitter, async () => { await api('/api/experiences', { method: 'POST', body: { ...readForm(form), id: id || undefined } }); m.close(); await loadProfile(); const l = $('#expList'); if (l) l.innerHTML = expList(); ok('Saved'); if (location.hash.startsWith('#/profile')) router(); }); };
}
async function delExp(id) { if (!await confirmBox('Delete this entry?')) return; await api('/api/experiences/' + id, { method: 'DELETE' }); await loadProfile(); const l = $('#expList'); if (l) l.innerHTML = expList(); if (location.hash.startsWith('#/profile')) router(); }
function professionalForm() {
  return `<div class="prof-sec">
    <div class="prof-sec-head"><div><h3>${I('cap', 18)} Current institution</h3><p>Helps connect you with alumni and campus-relevant opportunities.</p></div></div>
    <div class="form-grid">
      ${F('professional.college', 'College / university', { opt: true })}
      ${F('professional.department', 'Department', { opt: true })}
      ${F('professional.course', 'Course / programme', { opt: true })}
      ${F('professional.collegeWebsite', 'College website', { type: 'url', opt: true, ph: 'https://…' })}
      <div class="field" style="grid-column:1/-1"><label>College location</label><div id="cbColLoc"></div></div>
    </div>
    <div class="field" style="margin-top:16px"><label>Academic year</label>${choiceCards('professional.year', ['1st year', '2nd year', '3rd year', '4th year', '5th year', 'Graduated'], null, { variant: 'pill' })}</div>
    <div class="field" style="margin-bottom:0"><label>Previous institutions <span class="opt">(optional)</span></label><div id="tgPrev"></div></div>
  </div>
  <div class="prof-sec">
    <div class="prof-sec-head"><div><h3>${I('brief', 18)} Current work <span class="opt">(optional)</span></h3><p>Only if you are currently working or interning.</p></div></div>
    <div class="form-grid">
      ${F('professional.company', 'Current company', { opt: true })}
      ${F('professional.designation', 'Current designation', { opt: true })}
      ${F('professional.expertise', 'Areas of expertise (shown to connections)', { opt: true, full: true, ph: 'e.g. Python, data analytics, UI design' })}
    </div>
  </div>`;
}
function wireProfessional(root) {
  const p = S.profile.data.professional || {};
  const initLocCombo = (cs = []) => combo($('#cbColLoc', root), { name: 'professional.collegeLocation', options: cs.map(c => ({ value: `${c.city}, ${c.state}`, label: c.city, sub: c.state })), value: p.collegeLocation || '', allowFree: true, placeholder: 'Search or enter city', label: 'College location' });
  api('/api/geo/cities').then(cs => initLocCombo(cs)).catch(() => initLocCombo([]));
  tagsInput($('#tgPrev', root), { name: 'professional.previous', values: p.previous || [], placeholder: 'Add a previous school or college' });
}
let skillDraft = [];
function skillsEditor() {
  return `<div class="prof-sec">
    <div class="prof-sec-head"><div><h3>${I('star', 18)} Add skills</h3><p>Pick quick skills below or type any skill and press Add.</p></div></div>
    <div class="row" style="align-items:stretch">
      <div id="cbSkill" style="flex:1;min-width:220px"></div>
      <button type="button" class="btn sec" id="addSkill" style="height:44px">Add skill</button>
    </div>
    <div class="chips" style="margin-top:12px">${SKILLS.slice(0, 18).map(s => `<button type="button" class="chip" data-addskill="${s}">+ ${s}</button>`).join('')}</div>
  </div>
  <div class="prof-sec" style="padding-bottom:0"><div id="skillRows"></div></div>`;
}
function renderSkillRows() {
  $('#skillRows').innerHTML = skillDraft.length ? `<div class="stack">${skillDraft.map((s, i) => `<div class="record" data-i="${i}"><span class="ri">${esc(initials(s.name))}</span><div class="grow" style="min-width:0">
  <div class="row between" style="margin-bottom:8px"><b>${esc(s.name)}</b><button type="button" class="icon-btn" data-rm="${i}" aria-label="Remove ${esc(s.name)}">${I('x', 16)}</button></div>
  <div class="choices segments" role="radiogroup" aria-label="Level for ${esc(s.name)}">${['Beginner', 'Intermediate', 'Advanced'].map(l => `<button type="button" class="choice" role="radio" aria-checked="${s.level === l}" data-lvl="${l}">${l}</button>`).join('')}</div>
  <div class="skills-meta-grid">
    <div class="field"><label>Years</label><input data-k="years" type="number" min="0" step="0.5" value="${esc(s.years || '')}" placeholder="0.5"></div>
    <div class="field"><label>Project or proof</label><input data-k="proof" value="${esc(s.proof || '')}" placeholder="Link or short note"></div>
    <div class="field"><label>Certification</label><input data-k="cert" value="${esc(s.cert || '')}" placeholder="Optional"></div>
  </div></div></div>`).join('')}</div>` : '<div class="empty small">No skills added yet. Choose one above or type your own.</div>';
}
function wireSkills(root) {
  const add = n => { n = (n || '').trim(); if (!n) return; if (skillDraft.some(s => s.name.toLowerCase() === n.toLowerCase())) { toast(`${n} is already in your skills.`); return; } skillDraft.push({ name: n.slice(0, 60), level: 'Beginner' }); renderSkillRows(); };
  const cb = combo($('#cbSkill', root), { options: SKILLS.map(s => ({ value: s, label: s })), allowFree: true, placeholder: 'Search or type a skill (e.g. Python, Excel)', label: 'Skill', onSelect: v => { add(v); setTimeout(() => { $('#cbSkill input[type=text]').value = ''; }, 0); } });
  $('#addSkill', root).onclick = () => { const inp = $('#cbSkill input[type=text]', root); add(inp.value); inp.value = ''; inp.focus(); };
  root.addEventListener('click', e => { const a = e.target.closest('[data-addskill]'); if (a) add(a.dataset.addskill); const r = e.target.closest('[data-rm]'); if (r) { skillDraft.splice(+r.dataset.rm, 1); renderSkillRows(); } const l = e.target.closest('[data-lvl]'); if (l) { skillDraft[+l.closest('.record').dataset.i].level = l.dataset.lvl; renderSkillRows(); } });
  root.addEventListener('input', e => { const k = e.target.dataset.k; if (k) skillDraft[+e.target.closest('.record').dataset.i][k] = e.target.value; });
  void cb; renderSkillRows();
}
const ROLE_SUGGEST = ['Software Developer', 'Data Scientist', 'Data Analyst', 'AI/ML Engineer', 'Cybersecurity Analyst', 'Cloud Engineer', 'UI/UX Designer', 'Digital Marketer', 'Financial Analyst', 'Product Manager', 'Researcher', 'Entrepreneur', 'Teacher', 'Civil Engineer', 'Mechanical Engineer'];
function goalsForm() {
  return `<div class="prof-sec">
    <div class="prof-sec-head"><div><h3>Target opportunities</h3><p>Choose everything you want BuildPath to surface for you.</p></div></div>
    <div class="field"><label>What do you want to achieve?</label>${choiceCards('goals.types', GOALS, null, { multi: true, variant: 'pill' })}</div>
    <div class="field" style="margin-bottom:0"><label>Preferred industries</label>${chips('goals.sectors', SECTORS)}</div>
  </div>
  <div class="prof-sec">
    <div class="prof-sec-head"><div><h3>Roles, location & preferences</h3></div></div>
    <div class="form-grid">
      <div class="field"><label>Preferred job roles</label><div id="tgRoles"></div></div>
      <div class="field"><label>Preferred locations</label><div id="tgLocs"></div></div>
      ${F('goals.salary', 'Expected salary / stipend', { opt: true, ph: 'e.g. ₹15,000/month' })}
      <div class="field"><label>Working arrangement</label>${choiceCards('goals.arrangement', ['Remote', 'Hybrid', 'Onsite', 'Any'], null, { variant: 'segment' })}</div>
    </div>
    <div class="form-grid" style="margin-top:16px">
      ${F('goals.shortTerm', 'Short-term goal (next 1 year)', { type: 'textarea', opt: true, ph: 'e.g. Complete a summer internship in data analytics' })}
      ${F('goals.longTerm', 'Long-term goal (3–5 years)', { type: 'textarea', opt: true, ph: 'e.g. Become a machine learning engineer solving public-health problems' })}
    </div>
  </div>`;
}
function wireGoals(root) {
  const g = S.profile.data.goals || {};
  tagsInput($('#tgRoles', root), { name: 'goals.roles', values: g.roles || [], suggestions: ROLE_SUGGEST, placeholder: 'Add a role' });
  tagsInput($('#tgLocs', root), { name: 'goals.locationsList', values: g.locationsList || (g.locations ? String(g.locations).split(',').map(s => s.trim()).filter(Boolean) : []), suggestions: ['Remote', 'Pune', 'Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Anywhere in India', 'Abroad'], placeholder: 'Add a location' });
}
const fixRoles = d => { if (d.goals?.roles) d.goals.rolesText = d.goals.roles.join(', '); if (d.goals?.locationsList) d.goals.locations = d.goals.locationsList.join(', '); return d; };
function interestsForm() {
  const d = S.profile.data || {};
  return `<div class="prof-sec">
    <div class="prof-sec-head"><div><h3>Sectors that interest you</h3><p>Used to personalize recommendations and LinkedIn connections.</p></div><span class="badge b-info" id="cntSectors">${(d.interests || []).length} selected</span></div>
    <div class="field" style="margin-bottom:0">${chips('interests', SECTORS)}</div>
  </div>
  <div class="prof-sec" style="padding-bottom:0">
    <div class="prof-sec-head"><div><h3>Topics you want to learn</h3><p>Used to recommend free courses and skill-building paths.</p></div><span class="badge b-info" id="cntLearn">${(d.learnInterests || []).length} selected</span></div>
    <div class="field" style="margin-bottom:0">${chips('learnInterests', LEARN)}</div>
  </div>`;
}
function wireInterests(root) {
  root.addEventListener('click', () => {
    setTimeout(() => {
      $('#cntSectors', root) && ($('#cntSectors', root).textContent = `${$$('[data-chips="interests"] .chip[aria-pressed=true]', root).length} selected`);
      $('#cntLearn', root) && ($('#cntLearn', root).textContent = `${$$('[data-chips="learnInterests"] .chip[aria-pressed=true]', root).length} selected`);
    }, 0);
  });
}
function competitionsPrefForm() {
  return `<div class="prof-sec" style="padding-bottom:0">
    <div class="prof-sec-head">
      <div><h3>Preferred event & competition formats</h3><p>We pair these preferences with your location to highlight nearby hackathons and events.</p></div>
      <div class="row"><button type="button" class="btn ghost sm" id="evAll">Select all</button><button type="button" class="btn ghost sm" id="evClear">Clear</button></div>
    </div>
    ${choiceCards('eventInterests', EVENT_TYPES.map(x => [x, x]), null, { multi: true, variant: 'pill' })}
  </div>`;
}
function wireCompetitionsPref(root) {
  const sync = on => {
    $$('[data-choices="eventInterests"] .choice', root).forEach(b => b.setAttribute('aria-pressed', String(on)));
    const inp = $('[name="eventInterests"]', root);
    if (inp) inp.value = JSON.stringify(on ? [...EVENT_TYPES] : []);
  };
  $('#evAll', root).onclick = () => sync(true);
  $('#evClear', root).onclick = () => sync(false);
}
function linksForm() {
  return `<div class="prof-sec" style="padding-bottom:0">
    <div class="prof-sec-head"><div><h3>Public links & portfolios</h3><p>Control who can see these anytime in Privacy settings.</p></div></div>
    <div class="form-grid">
      ${F('personal.linkedin', 'LinkedIn profile', { type: 'url', opt: true, ph: 'https://www.linkedin.com/in/your-name' })}
      ${F('personal.github', 'GitHub profile', { type: 'url', opt: true, ph: 'https://github.com/username' })}
      ${F('personal.portfolio', 'Portfolio website', { type: 'url', opt: true, ph: 'https://yourportfolio.com' })}
      ${F('personal.website', 'Other website / blog', { type: 'url', opt: true, ph: 'https://…' })}
      ${F('personal.instagram', 'Instagram', { type: 'url', opt: true, ph: 'https://instagram.com/…', full: true })}
    </div>
  </div>`;
}

// ---- Achievements & certifications (stored in the profile; Add More) ----
const RECORD_DEF = {
  achievements: { title: 'Achievements', icon: 'trophy', add: 'Add achievement', fields: [['title', 'Achievement / award', { req: true }], ['issuer', 'Awarded by / organisation'], ['date', 'Date', { type: 'month' }], ['level', 'Level', { type: 'select', options: ['School', 'College', 'District', 'State', 'National', 'International'] }], ['url', 'Link (optional)', { type: 'url', opt: true }], ['description', 'Description', { type: 'textarea', opt: true }]], line: x => [x.issuer, x.level, x.date].filter(Boolean).join(' · ') },
  certifications: { title: 'Certifications', icon: 'shield', add: 'Add certification', fields: [['name', 'Certificate name', { req: true }], ['issuer', 'Issuing organisation', { req: true }], ['issued', 'Issue date', { type: 'month' }], ['expires', 'Expiry date (if any)', { type: 'month', opt: true }], ['credentialId', 'Credential ID', { opt: true }], ['url', 'Credential URL', { type: 'url', opt: true }]], line: x => [x.issuer, x.issued, x.credentialId && 'ID ' + x.credentialId].filter(Boolean).join(' · ') },
};
function recordsSection(kind) {
  const d = RECORD_DEF[kind]; const list = S.profile.data[kind] || [];
  return `<div class="prof-sec" id="rec-${kind}">
    <div class="prof-sec-head"><div><h3>${I(d.icon, 18)} ${d.title}</h3></div><button type="button" class="btn sec sm" data-rec-add="${kind}">${I('plus', 16)} ${d.add}</button></div>
    ${list.length ? list.map((x, i) => `<div class="record"><span class="ri">${I(d.icon, 18)}</span><div class="grow" style="min-width:0"><b>${esc(x.title || x.name)}</b><div class="small muted">${esc(d.line(x))}</div>${x.description ? `<div class="small">${esc(x.description)}</div>` : ''}${x.url ? `<a class="small" href="${esc(safeUrl(x.url))}" target="_blank" rel="noopener">View ${I('ext', 12)}</a>` : ''}</div><div class="row"><button type="button" class="btn sec sm" data-rec-edit="${kind}:${i}">Edit</button><button type="button" class="btn ghost sm" data-rec-del="${kind}:${i}">Delete</button></div></div>`).join('') : `<div class="empty small">None added yet.</div>`}
  </div>`;
}
function wireRecords(root) {
  root.addEventListener('click', async e => {
    const a = e.target.closest('[data-rec-add],[data-rec-edit],[data-rec-del]'); if (!a) return;
    const [kind, idx] = (a.dataset.recAdd || a.dataset.recEdit || a.dataset.recDel).split(':'); const list = [...(S.profile.data[kind] || [])];
    const saveList = async l => { await api('/api/profile', { method: 'PUT', body: { data: { [kind]: l } } }); await loadProfile(); $(`#rec-${kind}`).outerHTML = recordsSection(kind); };
    if (a.dataset.recDel) { if (await confirmBox('Delete this entry?')) { list.splice(+idx, 1); await saveList(list); ok('Deleted'); } return; }
    const cur = idx != null ? list[+idx] : {}; const def = RECORD_DEF[kind];
    const m = modal(`<h2 style="margin-top:0">${idx != null ? 'Edit' : 'Add'} ${def.title.toLowerCase().replace(/s$/, '')}</h2><form id="rcF" novalidate><div class="form-grid">${def.fields.map(([n, l, o = {}]) => F('r.' + n, l, { ...o, val: cur[n] ?? '', full: o.type === 'textarea' })).join('')}</div><div class="row" style="justify-content:flex-end"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn">Save</button></div></form>`, { wide: true });
    $('#rcF', m.el).onsubmit = ev => { ev.preventDefault(); const f = ev.target;
      const rules = def.fields.filter(([, , o = {}]) => o.req).map(([n, l]) => ['r.' + n, v => v.length > 0, `${l} is required.`]); rules.push(['r.url', isUrl, 'Enter a full URL starting with https://']);
      if (!validate(f, rules)) return; const v = readForm(f).r;
      busy(ev.submitter, async () => { if (idx != null) list[+idx] = v; else list.push(v); await saveList(list); m.close(); ok('Saved'); if (location.hash.startsWith('#/profile')) router(); }); };
  });
}

function profileSectionStatus(k) {
  const d = S.profile.data || {}, p = d.personal || {}, f = d.financial || {}, pr = d.professional || {}, g = d.goals || {};
  const map = {
    personal: () => p.fullName && p.city && p.state ? 'Completed' : p.fullName ? 'Needs location' : 'Incomplete',
    family: () => f.incomeRange || f.category ? 'Saved (private)' : 'Optional',
    education: () => S.profile.education.length ? `${S.profile.education.length} added` : 'Not added',
    college: () => pr.college ? 'Saved' : 'Optional',
    experience: () => S.profile.experiences.length ? `${S.profile.experiences.length} added` : 'Optional',
    skills: () => (d.skills || []).length ? `${d.skills.length} skills` : 'Not added',
    goals: () => (g.types || []).length || g.shortTerm ? 'Saved' : 'Not added',
    interests: () => ((d.interests || []).length + (d.learnInterests || []).length) ? `${(d.interests || []).length + (d.learnInterests || []).length} selected` : 'Not added',
    competitions: () => (d.eventInterests || []).length ? `${d.eventInterests.length} selected` : 'Optional',
    achievements: () => ((d.achievements || []).length + (d.certifications || []).length) ? `${(d.achievements || []).length + (d.certifications || []).length} added` : 'Optional',
    links: () => ['linkedin', 'github', 'portfolio', 'website', 'instagram'].filter(x => p[x]).length ? `${['linkedin', 'github', 'portfolio', 'website', 'instagram'].filter(x => p[x]).length} links` : 'Optional',
    documents: () => 'Manage vault',
  };
  const label = (map[k] || (() => 'Edit'))();
  const filled = !/^(Not added|Incomplete|Needs location)$/.test(label);
  return { label, filled };
}
// ---------- profile ----------
async function pageProfile(tab = 'view') {
  const c = layout(''); await loadProfile(); const d = S.profile.data, p = d.personal || {};
  const tabs = [['view', 'Profile'], ['edit', 'Edit profile'], ['verification', 'Verification'], ['documents', 'Document vault'], ['resume', 'Resume builder'], ['portfolio', 'Privacy & portfolio']];
  if (tab === 'overview') tab = 'view';
  c.innerHTML = `<div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${k === tab}" onclick="location.hash='#/profile/${k}'">${l}</button>`).join('')}</div><div id="ptab"></div>`;
  const el = $('#ptab');
  const saveBtn = '<div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn">Save changes</button></div>';
  if (tab === 'view') return renderProfileView(el);
  if (tab === 'edit') {
    el.innerHTML = `<div class="card wizard-panel">
      <div class="row between" style="margin-bottom:18px">
        <div><h2 style="margin:0">Update your profile</h2><p class="muted small" style="margin:4px 0 0">Choose any section below to update your information. Saved details are reused across all BuildPath recommendations.</p></div>
        <div class="ring" style="--p:${S.profile.completion}"><b>${S.profile.completion}%</b></div>
      </div>
      <div class="prof-edit-grid">${STEPS.map(([k, l, ds], i) => {
        const st = profileSectionStatus(k);
        return `<a class="prof-edit-card" href="#/onboarding/${i + 1}">
          <div class="prof-edit-top"><span class="prof-edit-num">${i + 1}</span><span class="badge ${st.filled ? 'b-ok' : 'b-mute'}">${esc(st.label)}</span></div>
          <div><b>${esc(l)}</b><p>${esc(ds)}</p></div>
          <div class="prof-edit-foot"><span>${st.filled ? 'Update section' : 'Add details'}</span><span>→</span></div>
        </a>`;
      }).join('')}</div>
    </div>`;
    return;
  }
  if (tab === 'verification') return renderVerification(el);
  if (tab === 'documents') { el.innerHTML = '<div id="vault"></div>'; return renderVault($('#vault')); }
  if (tab === 'resume') return renderResume(el);
  if (tab === 'portfolio') {
    const pv = d.privacy || {}; const lv = [['private', 'Only me'], ['connections', 'My connections'], ['public', 'Public']];
    el.innerHTML = `<form class="card wizard-panel" id="pf"><h2 style="margin:0 0 6px">Profile privacy controls</h2><p class="muted small" style="margin:0 0 18px">Income, category, documents and phone number are always private. Mentors see only what you choose to share with a request.</p><div class="form-grid">
    ${F('privacy.profile', 'Who can find my profile in Connect People', { type: 'select', options: lv, val: pv.profile || 'connections' })}${F('privacy.email', 'Who can see my email', { type: 'select', options: lv, val: pv.email || 'private' })}
    ${F('privacy.instagram', 'Who can see my Instagram', { type: 'select', options: lv, val: pv.instagram || 'private' })}${F('privacy.portfolio', 'Public portfolio page', { type: 'select', options: [['private', 'Off'], ['public', 'On — anyone with the link']], val: pv.portfolio || 'private' })}</div>${saveBtn}</form>
    ${pv.portfolio === 'public' ? `<div class="alert ok" style="margin-top:12px">Your portfolio is live: <a href="#/p/${S.me.id}" target="_blank">${location.origin}${location.pathname}#/p/${S.me.id}</a></div>` : ''}`;
    $('#pf').onsubmit = e => { e.preventDefault(); busy(e.submitter, async () => { await api('/api/profile', { method: 'PUT', body: { data: readForm(e.target) } }); ok('Saved'); pageProfile('portfolio'); }); };
  }
}
async function renderProfileView(el) {
  const d = S.profile.data, p = d.personal || {}; const [vs, apps, docs] = await Promise.all([api('/api/verify/status'), api('/api/applications'), api('/api/documents')]);
  const cur = S.profile.education.find(e => e.status === 'Currently studying') || S.profile.education[0];
  const headline = d.professional?.designation ? `${d.professional.designation}${d.professional.company ? ' at ' + d.professional.company : ''}` : cur ? `${cur.course || LEVELS[cur.level]}${cur.branch ? ', ' + cur.branch : ''} · ${cur.institution || ''}` : 'Student';
  const submitted = apps.items.filter(a => ['Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Selected', 'Rejected'].includes(a.status)).length;
  const sec = (title, ic, inner, editStep) => `<div class="card" style="margin-bottom:16px"><div class="row between"><h3 style="margin:0">${I(ic)} ${title}</h3>${editStep ? `<a class="btn ghost sm" href="#/onboarding/${editStep}">Edit</a>` : ''}</div><div style="margin-top:10px">${inner}</div></div>`;
  const exp = S.profile.experiences.filter(x => x.type !== 'Project'), proj = S.profile.experiences.filter(x => x.type === 'Project');
  el.innerHTML = `<div class="pf-hero"><div class="cover"></div><div class="body">
  <div class="pf-avatar-wrap" id="pfAvatarWrap">${avatar(S.profile.photo, p.fullName, 'xl')}<input type="file" id="pfPhotoIn" accept="image/jpeg,image/png" hidden aria-label="Change profile photo"><button type="button" class="pf-photo-btn" id="pfPhotoBtn" title="Change profile photo" aria-label="Change profile photo">${I('plus', 15)}</button></div>
  <div class="grow" style="min-width:220px;padding-top:48px"><h1 style="margin:0">${esc(p.fullName || 'Your name')}</h1><div class="muted">${esc(headline)}</div><div class="small muted">${esc([p.city, p.state].filter(Boolean).join(', '))}</div>
  <div class="row" style="margin-top:8px">${[['Email Verified', vs.email.verified], ['Mobile Verified', vs.phone.verified], ['Profile Completed', vs.profileCompleted]].map(([l, on]) => `<span class="vbadge ${on ? 'on' : 'off'}">${on ? I('check', 13) : '○'} ${l}</span>`).join('')}</div></div>
  <div class="row" style="padding-top:48px"><a class="btn" href="#/profile/edit">Edit profile</a>${!vs.fullyVerified ? '<a class="btn gold" href="#/profile/verification">Complete verification</a>' : ''}</div></div></div>
  <div class="pf-grid"><div>
  ${sec('About', 'user', d.goals?.shortTerm || d.goals?.longTerm ? `${d.goals.shortTerm ? `<p><b>Next year:</b> ${esc(d.goals.shortTerm)}</p>` : ''}${d.goals.longTerm ? `<p><b>Long term:</b> ${esc(d.goals.longTerm)}</p>` : ''}<div>${(d.goals.types || []).map(x => `<span class="tag">${esc(x)}</span>`).join(' ')}</div>` : '<p class="muted">Add your career goals.</p>', 7)}
  ${sec('Education', 'cap', S.profile.education.length ? `<div class="timeline">${S.profile.education.map(e => `<div class="ti"><b>${esc(e.course || LEVELS[e.level])}${e.branch ? ', ' + esc(e.branch) : ''}</b><div class="small">${esc(e.institution || '')}${e.board ? ' · ' + esc(e.board) : ''}</div><div class="tiny muted">${e.end_year || ''} ${esc(e.status || '')} · ${esc(scoreText(e) || '')} ${eduPct(e)}</div></div>`).join('')}</div>` : '<p class="muted">No education added.</p>', 3)}
  ${sec('Experience', 'brief', exp.length ? `<div class="timeline">${exp.map(x => `<div class="ti"><b>${esc(x.title || '')}</b> <span class="tag">${esc(x.type)}</span><div class="small">${esc(x.org || '')}</div><div class="tiny muted">${esc(x.start || '')} – ${esc(x.end || 'Present')}</div><div class="small">${esc(x.description || '')}</div></div>`).join('')}</div>` : '<p class="muted">No experience added yet.</p>', 5)}
  ${sec('Projects', 'file', proj.length ? proj.map(x => `<p><b>${esc(x.title)}</b> ${x.url ? `<a href="${esc(safeUrl(x.url))}" target="_blank" rel="noopener">link</a>` : ''}<br><span class="small">${esc(x.description || '')}</span></p>`).join('') : '<p class="muted">Add projects in Experience.</p>', 5)}
  ${sec('Achievements', 'trophy', (d.achievements || []).length ? d.achievements.map(x => `<p><b>${esc(x.title)}</b><br><span class="small muted">${esc(RECORD_DEF.achievements.line(x))}</span></p>`).join('') : '<p class="muted">None added yet.</p>', 10)}
  ${sec('Certifications', 'shield', (d.certifications || []).length ? d.certifications.map(x => `<p><b>${esc(x.name)}</b>${x.url ? ` <a href="${esc(safeUrl(x.url))}" target="_blank" rel="noopener">verify</a>` : ''}<br><span class="small muted">${esc(RECORD_DEF.certifications.line(x))}</span></p>`).join('') : '<p class="muted">None added yet.</p>', 10)}
  </div><div>
  <div class="card" style="margin-bottom:16px"><div class="row"><div class="ring" style="--p:${S.profile.completion}"><b>${S.profile.completion}%</b></div><div><b>Profile strength</b><div class="small muted">${S.profile.completion < 80 ? 'Complete more sections for better matches.' : 'Great — your profile is strong.'}</div></div></div></div>
  ${sec('Skills', 'star', (d.skills || []).length ? d.skills.map(s => `<span class="tag" style="margin:2px">${esc(s.name)} · ${esc(s.level)}</span>`).join(' ') : '<p class="muted">No skills yet.</p>', 6)}
  ${sec('Interests', 'book', [...(d.interests || []), ...(d.eventInterests || [])].map(x => `<span class="tag" style="margin:2px">${esc(x)}</span>`).join(' ') || '<p class="muted">None yet.</p>', 8)}
  ${sec('Links', 'ext', ['linkedin', 'github', 'portfolio', 'website'].filter(k => p[k]).map(k => `<div><a href="${esc(safeUrl(p[k]))}" target="_blank" rel="noopener">${k[0].toUpperCase() + k.slice(1)} ${I('ext', 12)}</a></div>`).join('') || '<p class="muted">No links added.</p>', 11)}
  <div class="card" style="margin-bottom:16px"><h3 style="margin:0 0 8px">${I('list')} My Applications</h3><div class="row between"><span>Tracked</span><b>${apps.items.length}</b></div><div class="row between"><span>Submitted</span><b>${submitted}</b></div><a class="btn sec sm" href="#/applications" style="margin-top:10px">Open tracker</a></div>
  <div class="card"><h3 style="margin:0 0 8px">${I('file')} Document vault</h3><p class="small muted" style="margin:0 0 8px">${docs.length} private document${docs.length === 1 ? '' : 's'}</p><a class="btn sec sm" href="#/profile/documents">Manage documents</a></div>
  </div></div>`;
  $('#pfPhotoBtn', el).onclick = () => $('#pfPhotoIn', el).click();
  $('#pfPhotoIn', el).onchange = async ev => {
    const f = ev.target.files[0]; ev.target.value = '';
    try { await uploadProfilePhoto(f, () => { const curAv = $('#pfAvatarWrap .avatar', el); if (curAv) curAv.outerHTML = avatar(S.profile.photo, p.fullName, 'xl'); }); } catch (x) { err(x); }
  };
}

function renderResume(el) {
  const d = S.profile.data, p = d.personal || {};
  const proj = S.profile.experiences.filter(x => x.type === 'Project'), exp = S.profile.experiences.filter(x => x.type !== 'Project' && x.type !== 'Previous institution');
  const draft = JSON.parse(localStorage.getItem('resumeSummary-' + S.me.id) || 'null') ?? (d.goals?.shortTerm || '');
  const ach = Array.isArray(d.achievements) ? d.achievements : [];
  el.innerHTML = `<div class="row between" style="margin-bottom:12px"><div class="row"><label for="tpl" style="margin:0">Template</label><select id="tpl" style="width:auto"><option value="classic">Classic</option><option value="modern">Modern</option></select></div>
  <div class="row"><span class="small muted">Click any text to edit before exporting.</span>${DEMO ? '<span class="tag">PDF export works in the full app</span>' : '<button class="btn" onclick="window.print()">Export PDF</button>'}</div></div>
  <div class="resume" id="resume" contenteditable="true" spellcheck="true"><h1>${esc(p.fullName || '')}</h1><div>${esc([p.email, p.phone, [p.city, p.state].filter(Boolean).join(', ')].filter(Boolean).join(' · '))}</div><div>${esc([p.linkedin, p.github, p.portfolio].filter(Boolean).join(' · '))}</div>
  <h2>Summary</h2><p id="rsum">${esc(draft || 'Motivated student seeking opportunities to apply and grow my skills.')}</p>
  <h2>Education</h2>${S.profile.education.map(e => `<p><b>${esc(e.course || LEVELS[e.level])}${e.branch ? ', ' + esc(e.branch) : ''}</b> — ${esc(e.institution || '')} ${e.end_year ? `(${e.end_year})` : ''}<br>${e.score != null ? `${esc(e.score)}${e.max_score ? '/' + esc(e.max_score) : ''} ${esc(e.grading_system || '')}` : esc(e.grade || '')}</p>`).join('')}
  ${exp.length ? `<h2>Experience</h2>${exp.map(x => `<p><b>${esc(x.title || '')}</b>, ${esc(x.org || '')} <i>(${esc(x.start || '')} – ${esc(x.end || 'Present')})</i><br>${esc(x.description || '')}</p>`).join('')}` : ''}
  ${proj.length ? `<h2>Projects</h2>${proj.map(x => `<p><b>${esc(x.title || '')}</b> ${x.url ? `— ${esc(x.url)}` : ''}<br>${esc(x.description || '')}</p>`).join('')}` : ''}
  <h2>Skills</h2><p>${(d.skills || []).map(s => `${esc(s.name)} (${esc(s.level)})`).join(', ')}</p>${ach.length ? `<h2>Achievements</h2>${ach.map(x => `<p><b>${esc(x.title || '')}</b>${x.issuer ? ' — ' + esc(x.issuer) : ''}${x.date ? ` (${esc(x.date)})` : ''}</p>`).join('')}` : (typeof d.achievements === 'string' && d.achievements ? `<h2>Achievements</h2><p>${esc(d.achievements)}</p>` : '')}</div>`;
  $('#tpl').onchange = e => $('#resume').className = 'resume ' + e.target.value;
  $('#resume').addEventListener('input', () => { try { localStorage.setItem('resumeSummary-' + S.me.id, JSON.stringify($('#rsum')?.textContent || '')); } catch {} });
}
async function pagePortfolio(id) {
  try {
    const p = await api('/api/public/' + id);
    const ach = Array.isArray(p.achievements) ? p.achievements.map(x => x.title || '').filter(Boolean).join(', ') : p.achievements;
    $('#root').innerHTML = `<div class="content" style="max-width:860px"><div class="hero"><div><div class="tiny" style="opacity:.8">BuildPath portfolio</div><h1>${esc(p.name)}</h1><p style="opacity:.9">${esc(p.headline || '')}</p><div class="row">${['linkedin', 'github', 'portfolio'].filter(k => p[k]).map(k => `<a class="btn sec sm" href="${esc(p[k])}" target="_blank" rel="noopener">${k}</a>`).join('')}</div></div></div>
    <div class="card" style="margin-top:16px"><h3>Skills</h3>${p.skills.map(s => `<span class="tag">${esc(s.name)} · ${esc(s.level)}</span>`).join(' ')}</div>
    ${p.projects.length ? `<div class="card" style="margin-top:16px"><h3>Projects</h3>${p.projects.map(x => `<p><b>${esc(x.title)}</b> ${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">link</a>` : ''}<br>${esc(x.description || '')}</p>`).join('')}</div>` : ''}
    <div class="card" style="margin-top:16px"><h3>Education & experience</h3>${p.education.map(e => `<p>${esc(e.course || LEVELS[e.level])} — ${esc(e.institution || '')} ${e.end_year || ''}</p>`).join('')}${p.experience.map(e => `<p>${esc(e.type)}: ${esc(e.title || '')} at ${esc(e.org || '')}</p>`).join('')}${ach ? `<p><b>Achievements:</b> ${esc(ach)}</p>` : ''}</div></div>`;
  } catch (e) { $('#root').innerHTML = `<div class="content">${emptyState('Portfolio not available', esc(e.message), '<a class="btn" href="#/login">Go to BuildPath</a>')}</div>`; }
}
