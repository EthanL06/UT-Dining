(() => {
  const root = document.documentElement;
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const stored = () => {
    try {
      const value = localStorage.getItem('theme');
      return value === 'light' || value === 'dark' ? value : null;
    } catch {
      return null;
    }
  };
  const apply = (theme) => {
    root.setAttribute('data-theme', theme);
    for (const button of document.querySelectorAll('[data-theme-toggle]')) {
      button.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    }
    const choice = stored() || 'system';
    for (const button of document.querySelectorAll('[data-theme-choice]')) {
      button.setAttribute(
        'aria-pressed',
        button.getAttribute('data-theme-choice') === choice ? 'true' : 'false',
      );
    }
  };
  let running = null;
  let target = null;
  const current = () => target || root.getAttribute('data-theme');
  const reveal = (theme, from) => {
    if (running) running.skipTransition();
    if (
      !document.startViewTransition ||
      !(from instanceof Element) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      target = null;
      apply(theme);
      return;
    }
    const box = from.getBoundingClientRect();
    root.style.setProperty('--reveal-x', `${box.left + box.width / 2}px`);
    root.style.setProperty('--reveal-y', `${box.top + box.height / 2}px`);
    root.classList.add('theme-reveal');
    target = theme;
    const transition = document.startViewTransition(() => apply(theme));
    running = transition;
    transition.finished.finally(() => {
      if (running !== transition) return;
      running = null;
      target = null;
      root.classList.remove('theme-reveal');
    });
  };
  apply(stored() || (media.matches ? 'dark' : 'light'));
  media.addEventListener('change', (event) => {
    if (!stored()) apply(event.matches ? 'dark' : 'light');
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    for (const menu of document.querySelectorAll('details[data-menu][open]')) {
      menu.removeAttribute('open');
    }
  });
  document.addEventListener('dragstart', (event) => {
    if (event.target instanceof HTMLImageElement) event.preventDefault();
  });
  document.addEventListener('DOMContentLoaded', () => {
    apply(root.getAttribute('data-theme') || 'light');
  });
  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    for (const menu of document.querySelectorAll('details[data-menu][open]')) {
      if (!menu.contains(event.target) || event.target.closest('a')) menu.removeAttribute('open');
    }
    const choice = event.target.closest('[data-theme-choice]');
    if (choice) {
      const value = choice.getAttribute('data-theme-choice');
      try {
        if (value === 'light' || value === 'dark') localStorage.setItem('theme', value);
        else localStorage.removeItem('theme');
      } catch {}
      const theme =
        stored() ||
        (value === 'light' || value === 'dark' ? value : media.matches ? 'dark' : 'light');
      if (theme === current()) apply(theme);
      else reveal(theme, choice);
      return;
    }
    const toggle = event.target.closest('[data-theme-toggle]');
    if (!toggle) return;
    const next = current() === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem('theme', next);
    } catch {}
    reveal(next, toggle);
  });
})();
