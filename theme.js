(() => {
  const themeKey = 'easymart-theme';
  let isDark = false;
  try {
    isDark = localStorage.getItem(themeKey) === 'dark';
  } catch (error) {
    // Keep the page usable when browser storage is disabled.
  }
  document.body.classList.toggle('dark-mode', isDark);

  const icons = document.querySelector('.icons');
  if (!icons) return;

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'theme-toggle';
  toggle.addEventListener('click', () => {
    const darkMode = document.body.classList.toggle('dark-mode');
    try {
      localStorage.setItem(themeKey, darkMode ? 'dark' : 'light');
    } catch (error) {
      // The selected theme still applies for this page view.
    }
    updateToggle(darkMode);
  });

  function updateToggle(darkMode) {
    toggle.innerHTML = `<i class="fas ${darkMode ? 'fa-sun' : 'fa-moon'}" aria-hidden="true"></i>`;
    toggle.setAttribute('aria-label', `Switch to ${darkMode ? 'light' : 'dark'} mode`);
    toggle.title = `Switch to ${darkMode ? 'light' : 'dark'} mode`;
  }

  updateToggle(isDark);
  icons.append(toggle);
})();
