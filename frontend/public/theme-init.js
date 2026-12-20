// Apply the saved appearance before the app paints, so a stored dark theme
// never flashes light on a cold load. Shipped as its own file because the
// production CSP forbids inline scripts.
try {
  var stored = JSON.parse(localStorage.getItem('railnova-accessibility') || 'null');
  if (stored && stored.state && stored.state.theme === 'dark') {
    document.documentElement.classList.add('theme-dark');
  }
} catch (error) {
  // Ignore unavailable storage: the app still starts in the light theme.
}
