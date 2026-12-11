"use strict";

// Shared by every page: wires up the light/dark switch and remembers the choice.
(function () {
  const btn = document.getElementById("theme-switch");

  function apply(dark) {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    btn.setAttribute("aria-checked", String(dark));
  }

  apply(document.documentElement.dataset.theme === "dark");
  btn.addEventListener("click", () => {
    const dark = btn.getAttribute("aria-checked") !== "true";
    apply(dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  });
})();
