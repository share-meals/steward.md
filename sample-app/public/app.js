/**
 * The haiku organizer's page: a small router over seven screens.
 *
 * Every control a journey touches has a `data-testid`. Those IDs are
 * the contract between this file and the journeys in ../journeys/: rename
 * one here and the journeys that use it fail, which is the point.
 */
import { checkHaiku, countLine, PATTERN } from '/syllables.js';

const main = document.getElementById('main');
const signOutButton = document.getElementById('sign-out');
const helpLink = document.getElementById('help');

const SEASONS = [
  ['spring', 'Spring'],
  ['summer', 'Summer'],
  ['autumn', 'Autumn'],
  ['winter', 'Winter'],
  ['none', 'No season'],
];
const seasonName = (value) => SEASONS.find(([v]) => v === value)?.[1] ?? 'No season';

/** Who is signed in: undefined until asked, then null or { email, name }. */
let me;

/* ---------------- plumbing ---------------- */

const esc = (text) => String(text).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

function navigate(path, { replace = false } = {}) {
  history[replace ? 'replaceState' : 'pushState']({}, '', path);
  render();
}

document.addEventListener('click', (event) => {
  const link = event.target.closest('a[data-link]');
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  navigate(link.getAttribute('href'));
});
window.addEventListener('popstate', () => render());

signOutButton.addEventListener('click', async () => {
  await api('POST', '/api/logout');
  me = null;
  navigate('/login');
});

async function whoAmI() {
  if (me === undefined) {
    const { ok, data } = await api('GET', '/api/me');
    me = ok ? data : null;
  }
  return me;
}

/** Sends anyone not signed in to the sign-in screen. */
async function requireUser() {
  if (await whoAmI()) return true;
  navigate('/login', { replace: true });
  return false;
}

/**
 * Puts a screen on the page, names the tab after it, and moves focus to
 * its heading, so a screen reader announces where a link has led.
 */
function show(title, html) {
  document.title = `${title} · Haiku Organizer`;
  main.innerHTML = html;
  signOutButton.hidden = !me;
  if (location.pathname === '/help') helpLink.setAttribute('aria-current', 'page');
  else helpLink.removeAttribute('aria-current');
  main.querySelector('h1')?.setAttribute('tabindex', '-1');
  main.querySelector('h1')?.focus();
}

/* ---------------- screens ---------------- */

function loginPage() {
  show('Sign in', `
    <h1>Sign in</h1>
    <form id="login" novalidate>
      <div class="field">
        <label for="email">Email</label>
        <input id="email" type="email" autocomplete="username" data-testid="login-email">
      </div>
      <div class="field">
        <label for="password">Password</label>
        <input id="password" type="password" autocomplete="current-password" data-testid="login-password">
      </div>
      <p class="error" role="alert" data-testid="login-error"></p>
      <button type="submit" class="primary" data-testid="login-submit">Sign In</button>
    </form>`);

  const form = document.getElementById('login');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button');
    const error = form.querySelector('.error');
    error.textContent = '';
    button.disabled = true;
    button.textContent = 'Signing in…';
    const { ok, data } = await api('POST', '/api/login', {
      email: form.email.value.trim(),
      password: form.password.value,
    });
    if (ok) {
      me = data;
      navigate('/haikus');
      return;
    }
    button.disabled = false;
    button.textContent = 'Sign In';
    error.textContent = data?.error ?? 'Something went wrong. Try again.';
  });
}

function badges(haiku) {
  return `
    <span class="badge ${haiku.follows ? 'ok' : 'draft'}" data-testid="badge-${esc(haiku.id)}">
      ${haiku.follows ? '5-7-5' : `Draft: ${haiku.counts.join('-')}`}
    </span>
    <span>${esc(seasonName(haiku.season))}</span>
    ${haiku.shareId ? '<span class="badge shared">Shared</span>' : ''}`;
}

async function listPage() {
  if (!(await requireUser())) return;
  const season = new URLSearchParams(location.search).get('season') ?? 'all';
  const { data: haikus } = await api('GET', `/api/haikus?season=${encodeURIComponent(season)}`);

  const options = [['all', 'All seasons'], ...SEASONS]
    .map(([v, label]) => `<option value="${v}"${v === season ? ' selected' : ''}>${label}</option>`)
    .join('');
  const rows = haikus.map((h) => `
    <li data-testid="haiku-row-${esc(h.id)}">
      <a href="/haikus/${esc(h.id)}" data-link>
        <span class="first-line">${esc(h.lines[0])}</span>
        <span class="meta">${badges(h)}</span>
      </a>
    </li>`).join('');

  show('Your haikus', `
    <div class="row spread">
      <h1>Your haikus</h1>
      <a class="button primary" href="/haikus/new" data-link data-testid="new-haiku">New Haiku</a>
    </div>
    <div class="field">
      <label for="season-filter">Show</label>
      <select id="season-filter" data-testid="season-filter">${options}</select>
    </div>
    ${haikus.length
      ? `<ul class="haiku-list" data-testid="haiku-list">${rows}</ul>`
      : `<p class="empty" data-testid="haiku-list-empty">No haikus here yet.</p>`}`);

  document.getElementById('season-filter').addEventListener('change', (event) => {
    const value = event.target.value;
    navigate(value === 'all' ? '/haikus' : `/haikus?season=${value}`, { replace: true });
  });
}

async function viewPage(id) {
  if (!(await requireUser())) return;
  const { ok, data: haiku } = await api('GET', `/api/haikus/${id}`);
  if (!ok) {
    show('Not found', `<h1>Not found</h1><p>There's no haiku of yours here.</p>
      <a class="back" href="/haikus" data-link>Back to your haikus</a>`);
    return;
  }
  const shareUrl = haiku.shareId ? `${location.origin}/h/${haiku.shareId}` : null;

  show(haiku.lines[0], `
    <a class="back" href="/haikus" data-link data-testid="back-to-list">← Your haikus</a>
    <h1 class="sr-only">Haiku: ${esc(haiku.lines[0])}</h1>
    <figure class="poem" data-testid="haiku-view">
      ${haiku.lines.map((line, i) => `<span data-testid="haiku-line-${i + 1}">${esc(line)}</span>`).join('')}
    </figure>
    <p class="meta">${badges(haiku)}</p>
    <div class="row">
      <a class="button" href="/haikus/${esc(haiku.id)}/edit" data-link data-testid="edit-haiku">Edit</a>
      ${shareUrl ? '' : '<button type="button" class="primary" data-testid="share-haiku">Share</button>'}
    </div>
    ${shareUrl ? `
      <section class="share" aria-labelledby="share-heading" data-testid="share-panel">
        <h2 id="share-heading">Shared</h2>
        <p>Anyone with this link can read this haiku, without signing in.</p>
        <p><span class="link" data-testid="share-link">${esc(`${location.origin}/h/`)}<wbr>${esc(haiku.shareId)}</span></p>
        <div class="row">
          <button type="button" data-testid="copy-link">Copy</button>
          <a class="button" href="/h/${esc(haiku.shareId)}" data-testid="open-shared">Open</a>
          <button type="button" class="danger" data-testid="stop-sharing">Stop Sharing</button>
        </div>
        <p class="status" role="status" data-testid="share-status"></p>
      </section>` : ''}`);

  main.querySelector('[data-testid="share-haiku"]')?.addEventListener('click', async () => {
    await api('POST', `/api/haikus/${haiku.id}/share`);
    await viewPage(id);
    main.querySelector('[data-testid="share-panel"] h2')?.setAttribute('tabindex', '-1');
    main.querySelector('[data-testid="share-panel"] h2')?.focus();
  });
  main.querySelector('[data-testid="stop-sharing"]')?.addEventListener('click', async () => {
    await api('DELETE', `/api/haikus/${haiku.id}/share`);
    await viewPage(id);
    main.querySelector('[data-testid="share-haiku"]')?.focus();
  });
  main.querySelector('[data-testid="copy-link"]')?.addEventListener('click', async () => {
    const status = main.querySelector('[data-testid="share-status"]');
    try {
      await navigator.clipboard.writeText(shareUrl);
      status.textContent = 'Link copied.';
    } catch {
      status.textContent = "Couldn't copy. Select the link above and copy it yourself.";
    }
  });
}

function countText(count, want) {
  return `${count} / ${want} syllables`;
}

async function editPage(id) {
  if (!(await requireUser())) return;
  let haiku = { lines: ['', '', ''], season: 'none' };
  if (id) {
    const { ok, data } = await api('GET', `/api/haikus/${id}`);
    if (!ok) return navigate('/haikus', { replace: true });
    haiku = data;
  }

  const fields = [0, 1, 2].map((i) => {
    const n = i + 1;
    const count = countLine(haiku.lines[i]);
    return `
      <div class="field">
        <label for="line-${n}">Line ${n}</label>
        <input id="line-${n}" data-testid="line-${n}" autocomplete="off" maxlength="80"
          value="${esc(haiku.lines[i])}" aria-describedby="line-${n}-count">
        <p id="line-${n}-count" class="count${count === PATTERN[i] ? '' : ' off'}"
          data-testid="line-${n}-count">${countText(count, PATTERN[i])}</p>
      </div>`;
  }).join('');
  const options = SEASONS
    .map(([v, label]) => `<option value="${v}"${v === haiku.season ? ' selected' : ''}>${label}</option>`)
    .join('');

  show(id ? 'Edit haiku' : 'New haiku', `
    <h1>${id ? 'Edit haiku' : 'New haiku'}</h1>
    <form id="haiku-form" novalidate>
      ${fields}
      <button type="button" data-testid="check-haiku">Check 5-7-5</button>
      <p class="check status" role="status" data-testid="check-result"></p>
      <div class="field" style="margin-top:1rem">
        <label for="season">Season</label>
        <select id="season" data-testid="season">${options}</select>
      </div>
      <p class="error" role="alert" data-testid="form-error"></p>
      <div class="row">
        <button type="submit" class="primary" data-testid="save-haiku">Save</button>
        <a class="button" href="${id ? `/haikus/${esc(id)}` : '/haikus'}" data-link data-testid="cancel-edit">Cancel</a>
        ${id ? '<button type="button" class="danger" data-testid="delete-haiku">Delete</button>' : ''}
      </div>
    </form>`);

  const form = document.getElementById('haiku-form');
  const inputs = [1, 2, 3].map((n) => document.getElementById(`line-${n}`));
  const result = form.querySelector('[data-testid="check-result"]');
  const error = form.querySelector('[data-testid="form-error"]');
  const lines = () => inputs.map((input) => input.value.trim());

  inputs.forEach((input, i) => input.addEventListener('input', () => {
    const count = countLine(input.value);
    const label = document.getElementById(`line-${i + 1}-count`);
    label.textContent = countText(count, PATTERN[i]);
    label.classList.toggle('off', count !== PATTERN[i]);
    // A result about the old words would be wrong about the new ones.
    result.textContent = '';
    result.classList.remove('ok', 'off');
  }));

  form.querySelector('[data-testid="check-haiku"]').addEventListener('click', () => {
    const { follows, message } = checkHaiku(lines());
    result.textContent = message;
    result.classList.toggle('ok', follows);
    result.classList.toggle('off', !follows);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    error.textContent = '';
    const empty = inputs.find((input) => input.value.trim() === '');
    if (empty) {
      error.textContent = 'Write all three lines.';
      empty.focus();
      return;
    }
    const body = { lines: lines(), season: form.season.value };
    const { ok, data } = id
      ? await api('PUT', `/api/haikus/${id}`, body)
      : await api('POST', '/api/haikus', body);
    if (!ok) {
      error.textContent = data?.error ?? 'Something went wrong. Try again.';
      return;
    }
    navigate(`/haikus/${data.id}`);
  });

  form.querySelector('[data-testid="delete-haiku"]')?.addEventListener('click', async () => {
    if (!window.confirm("Delete this haiku? This can't be undone.")) return;
    await api('DELETE', `/api/haikus/${id}`);
    navigate('/haikus');
  });
}

async function sharedPage(shareId) {
  await whoAmI();
  const { ok, data } = await api('GET', `/api/shared/${encodeURIComponent(shareId)}`);
  if (!ok) {
    show('Not shared', `
      <h1>Not shared</h1>
      <p data-testid="shared-missing">${esc(data?.error ?? "There's no haiku at this link.")}</p>`);
    return;
  }
  show(data.lines[0], `
    <h1 class="sr-only">A shared haiku: ${esc(data.lines[0])}</h1>
    <figure class="poem" data-testid="shared-haiku">
      ${data.lines.map((line) => `<span>${esc(line)}</span>`).join('')}
    </figure>
    <p class="footnote">${esc(seasonName(data.season))}. Shared from Haiku Organizer.</p>`);
}

/* ---------------- help ---------------- */

/*
 * Help shows the tutorials the template made from ../journeys/, as it
 * wrote them; tools/publish-tutorials.mjs copies them to
 * /tutorials/. Both pages work signed out, since one of the tutorials
 * is how to sign in.
 */

async function loadTutorials() {
  const { ok, data } = await api('GET', '/tutorials/index.json');
  return ok ? data.tutorials : [];
}

function lengthText(ms) {
  const seconds = Math.round(ms / 1000);
  const min = Math.floor(seconds / 60);
  return [min && `${min} min`, seconds % 60 && `${seconds % 60} sec`].filter(Boolean).join(' ');
}

async function helpPage() {
  const tutorials = await loadTutorials();
  const rows = tutorials.map((t) => `
    <li>
      <a href="/help/${esc(t.slug)}" data-link data-testid="tutorial-${esc(t.slug)}">
        <span class="tutorial-title">${esc(t.title)}</span>
        <span class="meta">${lengthText(t.durationMs)} video, ${t.steps} steps</span>
      </a>
    </li>`).join('');
  show('Help', `
    <h1>Help</h1>
    ${tutorials.length
      ? `<p>Each tutorial has a video with captions, a transcript, and a picture for every step.</p>
         <ul class="card-list" data-testid="tutorial-list">${rows}</ul>`
      : '<p class="empty" data-testid="tutorial-list-empty">No tutorials here yet.</p>'}`);
}

/**
 * One numbered step per picture. A step without one happens on the
 * screen already shown, so it joins the step before it.
 */
function guideScreens(steps) {
  const screens = [];
  for (const step of steps) {
    if (step.picture || !screens.length) screens.push({ picture: step.picture, lines: [] });
    screens.at(-1).lines.push(step);
  }
  return screens;
}

async function tutorialPage(slug) {
  const tutorial = (await loadTutorials()).find((t) => t.slug === slug);
  if (!tutorial) {
    show('No such tutorial', `
      <h1>No such tutorial</h1>
      <p data-testid="tutorial-missing">There's no tutorial at this address.</p>
      <p><a href="/help" data-link>See every tutorial</a></p>`);
    return;
  }

  const files = `/tutorials/${encodeURIComponent(tutorial.journey)}`;
  const [guide, transcript] = await Promise.all([
    api('GET', `${files}.guide.json`),
    fetch(`${files}.txt`).then((res) => (res.ok ? res.text() : '')),
  ]);
  // The transcript opens with the title, which is already the heading.
  const paragraphs = transcript.trim().split(/\n{2,}/).slice(1);
  // The words describe each picture, so the pictures have empty alt
  // text: a screen reader would otherwise hear everything twice.
  const steps = guideScreens(guide.data?.steps ?? []).map(({ picture, lines }) => `
    <li>
      <div class="step">
        <div>
          ${lines.map((line) => [
            line.do && `<p class="do">${esc(line.do)}</p>`,
            line.see && `<p>${esc(line.see)}</p>`,
            line.why && `<p class="why">${esc(line.why)}</p>`,
          ].filter(Boolean).join('')).join('')}
        </div>
        ${picture ? `<img src="/tutorials/${esc(picture)}" alt="" width="562" height="1216" loading="lazy">` : ''}
      </div>
    </li>`).join('');

  show(tutorial.title, `
    <a class="back" href="/help" data-link data-testid="back-to-help">← Help</a>
    <h1>${esc(tutorial.title)}</h1>
    <video class="tutorial" controls playsinline preload="metadata" width="562" height="1216"
      poster="${files}.jpg" aria-label="Video: ${esc(tutorial.title)}" data-testid="tutorial-video">
      <source src="${files}.mp4" type="video/mp4">
      <track kind="captions" src="${files}.vtt" srclang="en" label="English" default>
    </video>
    <details class="transcript">
      <summary data-testid="open-transcript">Transcript</summary>
      <div data-testid="transcript">${paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
    </details>
    <h2>Step by step</h2>
    <ol class="steps" data-testid="tutorial-steps">${steps}</ol>`);
}

/* ---------------- routes ---------------- */

const ROUTES = [
  [/^\/login$/, () => loginPage()],
  [/^\/haikus$/, () => listPage()],
  [/^\/haikus\/new$/, () => editPage(null)],
  [/^\/haikus\/([\w-]+)$/, (m) => viewPage(m[1])],
  [/^\/haikus\/([\w-]+)\/edit$/, (m) => editPage(m[1])],
  [/^\/h\/([\w-]+)$/, (m) => sharedPage(m[1])],
  [/^\/help$/, () => helpPage()],
  [/^\/help\/([\w-]+)$/, (m) => tutorialPage(m[1])],
];

async function render() {
  await whoAmI();
  for (const [pattern, screen] of ROUTES) {
    const match = pattern.exec(location.pathname);
    if (match) return screen(match);
  }
  navigate(me ? '/haikus' : '/login', { replace: true });
}

render();
