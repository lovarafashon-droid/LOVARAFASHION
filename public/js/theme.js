(() => {
  'use strict';

  const STORAGE_KEY = 'lovara_theme';
  const validThemes = new Set(['light', 'dark']);
  const getLanguage = () => localStorage.getItem('lovara_lang') === 'en' ? 'en' : 'ar';
  const getTheme = () => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return validThemes.has(saved) ? saved : 'light';
  };

  const copy = {
    ar: {
      dark: 'الوضع الداكن',
      light: 'الوضع الفاتح',
      darkAria: 'تفعيل الوضع الداكن',
      lightAria: 'تفعيل الوضع الفاتح'
    },
    en: {
      dark: 'Dark mode',
      light: 'Light mode',
      darkAria: 'Enable dark mode',
      lightAria: 'Enable light mode'
    }
  };

  function applyTheme(theme, persist = true) {
    const nextTheme = validThemes.has(theme) ? theme : 'light';
    document.documentElement.dataset.theme = nextTheme;
    document.documentElement.style.colorScheme = nextTheme;
    if (persist) localStorage.setItem(STORAGE_KEY, nextTheme);
    updateButtons();
    window.dispatchEvent(new CustomEvent('lovara:themechange', { detail: { theme: nextTheme } }));
  }

  function updateButtons() {
    const theme = document.documentElement.dataset.theme || getTheme();
    const language = getLanguage();
    const labels = copy[language];
    document.querySelectorAll('[data-theme-toggle]').forEach(button => {
      const nextTheme = theme === 'dark' ? 'light' : 'dark';
      const label = nextTheme === 'dark' ? labels.dark : labels.light;
      const aria = nextTheme === 'dark' ? labels.darkAria : labels.lightAria;
      button.setAttribute('aria-label', aria);
      button.setAttribute('title', label);
      button.setAttribute('aria-pressed', String(theme === 'dark'));
      const text = button.querySelector('.theme-toggle__label');
      if (text) text.textContent = label;
      const icon = button.querySelector('i');
      if (icon) icon.className = nextTheme === 'dark' ? 'fas fa-moon' : 'fas fa-sun';
    });
  }

  function createButton() {
    if (document.querySelector('[data-theme-toggle]')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'theme-toggle';
    button.dataset.themeToggle = '';
    button.innerHTML = '<i aria-hidden="true"></i><span class="theme-toggle__label"></span>';
    button.addEventListener('click', () => {
      const current = document.documentElement.dataset.theme || getTheme();
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });

    const host = document.querySelector('.nav-actions, .top-actions, .top, .nav, .navbar .nav-container');
    if (host) {
      if (host.classList.contains('top') || host.classList.contains('nav')) {
        button.classList.add('theme-toggle--header');
        host.appendChild(button);
      } else {
        host.appendChild(button);
      }
    } else {
      button.classList.add('theme-toggle--floating');
      document.body.appendChild(button);
    }
  }

  function init() {
    applyTheme(getTheme(), false);
    createButton();
    updateButtons();
    window.addEventListener('lovara:languagechange', updateButtons);
    window.addEventListener('storage', event => {
      if (event.key === STORAGE_KEY) applyTheme(getTheme(), false);
      if (event.key === 'lovara_lang') updateButtons();
    });
  }

  // Set the theme as early as possible to avoid a flash when a saved dark mode is used.
  applyTheme(getTheme(), false);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.LovaraTheme = { apply: applyTheme, get: () => document.documentElement.dataset.theme || getTheme() };
})();
