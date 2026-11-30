// Runs before the app: paints the loading screen in the theme the person chose (Paper or Night),
// so a slow first load isn't a white flash. A separate file because the site's security policy
// doesn't allow inline scripts.
try {
  var p = JSON.parse(localStorage.getItem("nox:prefs") || "{}");
  if (p && p.state && p.state.theme === "dark") document.documentElement.classList.add("nox-dark");
} catch (e) {}
