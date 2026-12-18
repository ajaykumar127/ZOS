/* Presentation preferences are deliberately separate from operational state and audit records. */
const themeStorageKey = 'zvoove-aos-theme';
const themeMedia = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
let themePreference = null;
try { themePreference = localStorage.getItem(themeStorageKey); } catch (_) { /* A private session can still change its appearance. */ }
if (!['light', 'dark'].includes(themePreference)) themePreference = null;

function themeCurrent() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function themeRefreshButtons() {
  const dark = themeCurrent() === 'dark';
  document.querySelectorAll('[data-theme-toggle]').forEach(button => {
    button.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} theme`);
    button.setAttribute('aria-pressed', String(dark));
    button.setAttribute('title', `Current theme: ${dark ? 'dark' : 'light'}. Switch to ${dark ? 'light' : 'dark'} theme`);
    button.querySelector('.theme-toggle-label').textContent = dark ? 'Light mode' : 'Dark mode';
    button.querySelector('.theme-sun').toggleAttribute('hidden', !dark);
    button.querySelector('.theme-moon').toggleAttribute('hidden', dark);
  });
}

function themeSet(value, persist) {
  if (!['light', 'dark'].includes(value)) return themeCurrent();
  document.documentElement.dataset.theme = value;
  document.documentElement.style.colorScheme = value;
  if (persist) {
    themePreference = value;
    try { localStorage.setItem(themeStorageKey, value); } catch (_) { /* Keep the in-session choice if storage is unavailable. */ }
  }
  themeRefreshButtons();
  return value;
}

function themeApply(value) { return themeSet(value, true); }

function themeMount() {
  const placements = [
    ['login', '.login-form-side'],
    ['welcome', '.ob-welcome-header'],
    ['onboarding', '.ob-wizard-top'],
    ['command', '.topbar-right']
  ];
  placements.forEach(([placement, selector]) => {
    const target = document.querySelector(selector);
    if (!target) return;
    const session = placement === 'login' ? null : loginHeaderSession(target);
    const existing = target.querySelector('[data-theme-toggle]');
    if (existing) {
      if (session && existing.parentElement !== session) session.prepend(existing);
      return;
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'theme-toggle';
    button.dataset.themeToggle = '';
    button.dataset.themePlacement = placement;
    button.innerHTML = '<span class="theme-toggle-icon" aria-hidden="true"><svg class="theme-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><svg class="theme-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20.2 15.4A8.5 8.5 0 0 1 8.6 3.8a8.5 8.5 0 1 0 11.6 11.6Z"/></svg></span><span class="theme-toggle-label"></span>';
    if (placement === 'login') {
      const holder = document.createElement('div');
      holder.className = 'login-theme-toolbar';
      holder.append(button);
      target.prepend(holder);
    } else {
      session.prepend(button);
    }
  });
  themeRefreshButtons();
}

document.addEventListener('click', event => {
  const button = event.target instanceof Element ? event.target.closest('button[data-theme-toggle]') : null;
  if (!button) return;
  themeApply(themeCurrent() === 'dark' ? 'light' : 'dark');
});

/* Existing render hooks retain their order. Theme changes themselves never call a renderer. */
if (typeof render === 'function') {
  const themePreviousRender = render;
  render = function(...args) { const result = themePreviousRender.apply(this, args); themeMount(); return result; };
}
if (typeof onboardingRender === 'function') {
  const themePreviousOnboardingRender = onboardingRender;
  onboardingRender = function(...args) { const result = themePreviousOnboardingRender.apply(this, args); themeMount(); return result; };
}
if (typeof loginRender === 'function') {
  const themePreviousLoginRender = loginRender;
  loginRender = function(...args) { const result = themePreviousLoginRender.apply(this, args); themeMount(); return result; };
}

window.addEventListener('storage', event => {
  if (event.key !== themeStorageKey) return;
  themePreference = ['light', 'dark'].includes(event.newValue) ? event.newValue : null;
  themeSet(themePreference || (themeMedia?.matches ? 'dark' : 'light'), false);
});
const themeSystemChange = event => { if (!themePreference) themeSet(event.matches ? 'dark' : 'light', false); };
if (themeMedia?.addEventListener) themeMedia.addEventListener('change', themeSystemChange);
else if (themeMedia?.addListener) themeMedia.addListener(themeSystemChange);

themeSet(themePreference || (themeMedia?.matches ? 'dark' : 'light'), false);
themeMount();
