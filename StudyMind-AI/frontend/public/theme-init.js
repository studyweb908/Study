(function () {
  try {
    var t = localStorage.getItem("studymind_theme");
    if (t === "light" || t === "dark") {
      document.documentElement.dataset.theme = t;
      document.documentElement.style.colorScheme = t;
    }
  } catch (e) {}

  try {
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then(function (regs) {
          regs.forEach(function (reg) {
            reg.unregister();
          });
        })
        .catch(function () {});
    }
    if (typeof caches !== "undefined") {
      caches
        .keys()
        .then(function (keys) {
          keys.forEach(function (key) {
            if (key.toLowerCase().indexOf("studyweb") !== -1) {
              caches.delete(key);
            }
          });
        })
        .catch(function () {});
    }
  } catch (e) {}
})();
