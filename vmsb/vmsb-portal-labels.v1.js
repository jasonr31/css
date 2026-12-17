(function () {
  "use strict";

  /*! k2style: designer-guard */
  var root = document.documentElement;
  if (!/^\/Runtime\/(?:Runtime\/)?Form\//i.test(window.location.pathname || "") ||
      root.classList.contains("designer") ||
      root.getAttribute("data-designer") === "true") {
    return;
  }

  /* The portal shell's primary top-bar button is labelled for case management.
     Relabel it once the shell has drawn it; stop watching after 6 seconds. */
  var LABEL = "\uFF0B New vendor";
  var deadline = Date.now() + 6000;

  function relabel() {
    var label = document.querySelector('[data-k2sp-shell-action="new-case"] .k2sp-button-label');
    if (!label) return false;
    if (label.textContent !== LABEL) label.textContent = LABEL;
    return true;
  }

  if (relabel()) return;
  var observer = new MutationObserver(function () {
    if (relabel() || Date.now() > deadline) observer.disconnect();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.setTimeout(function () { observer.disconnect(); }, 6000);
}());
