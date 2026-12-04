/* Language switch for support and privacy pages: shows the English or the Ukrainian half. */
(() => {
  const stored = localStorage.getItem('lang');
  const urlLang = new URLSearchParams(location.search).get('lang');
  let lang = urlLang || stored || ((navigator.language || 'en').toLowerCase().startsWith('uk') ? 'uk' : 'en');
  if (lang !== 'uk') lang = 'en';
  function apply() {
    document.documentElement.lang = lang;
    document.querySelectorAll('.doc [data-lang-block]').forEach(el => { el.hidden = el.dataset.langBlock !== lang; });
    document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  }
  document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => {
    lang = b.dataset.lang; localStorage.setItem('lang', lang); apply();
  }));
  apply();
  // Top bar: solid once the page is scrolled
  const onScroll = () => document.documentElement.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();
