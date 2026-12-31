(function () {
  try {
    var stored =
      localStorage.getItem("studyweb_theme") ||
      localStorage.getItem("studymind_theme");
    var theme = stored === "dark" || stored === "light" ? stored : "light";
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.style.colorScheme = theme;
  } catch {}
})();
