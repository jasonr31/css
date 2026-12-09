/* =====================================================================
   K2PrintFit.js - fit any K2 SmartForm to A4 or Letter
   Companion to K2PrintScaled.css (generic version of
   PurchaseOrderPrintFit.js).

   What it does
   - Finds the form's natural design width: for each form row, it adds
     up the views/controls that have a fixed pixel width (e.g. 500px)
     and takes the widest row. Views set to 100% stretch to whatever
     width is chosen, so they don't count. If no view has a fixed
     width, DEFAULT_WIDTH is used.
   - Lays the form out at that width and zooms it down to fit the page.
     It fits one page when it can at a readable size (MIN_ZOOM);
     otherwise it fits the page width and flows onto more pages.
     It never enlarges a form that is already narrower than the page.

   When it runs
   - Browser print: on `beforeprint`; resets on `afterprint`.
   - K2 PDF Converter / Save as PDF: add  &pdf=1  to the form URL.
     It then re-fits while K2 loads data and form rules show or hide
     controls (first 15 seconds).

   URL options (all optional)
     &pdf=1             PDF render mode (K2 PDF Converter)
     &paper=a4|letter   fit that exact paper; default fits both
     &margin=<inches>   page margin; default 1 with &pdf=1 (converter's
                        72pt default), 0.5 for browser print
     &width=<px>        force the design width (e.g. &width=1200)

   Load on a form: a Data Label with Literal checked containing
     <script src="https://cdn.jsdelivr.net/gh/jasonr31/css@main/K2PrintFit.js"></script>
   ===================================================================== */
(function () {
  if (window.__k2PrintFit) return;          // load once
  window.__k2PrintFit = true;

  var DEFAULT_WIDTH = 1000;                 // px, when no view has a fixed width
  var MIN_ZOOM = 0.55;                      // below this, paginate instead
  var MAX_ZOOM = 1;                         // never enlarge
  var PAPER = {                             // width x height in inches
    letter: [8.5, 11],
    a4: [8.27, 11.69],
    any: [8.27, 11]                         // smallest of each: fits both
  };

  var params = new URLSearchParams(location.search.toLowerCase());
  var isPdf = params.get('pdf') === '1';
  var paper = PAPER[params.get('paper')] || PAPER.any;
  var marginIn = parseFloat(params.get('margin'));
  if (isNaN(marginIn)) marginIn = isPdf ? 1 : 0.5;
  var forcedWidth = parseFloat(params.get('width'));
  var root = document.documentElement;

  // Sum of fixed px widths per form row; widest row wins.
  function designWidth(form) {
    if (forcedWidth > 0) return forcedWidth;
    var widest = 0;
    var rows = form.querySelectorAll('.form > .row');
    for (var r = 0; r < rows.length; r++) {
      var sum = 0;
      var kids = rows[r].children;
      for (var k = 0; k < kids.length; k++) {
        var el = kids[k];
        if (getComputedStyle(el).display === 'none') continue;   // hidden by rules
        var m = /^\s*(\d+(?:\.\d+)?)px\s*$/.exec(el.style.width || '');
        if (m) sum += parseFloat(m[1]);
      }
      if (sum > widest) widest = sum;
    }
    return widest || DEFAULT_WIDTH;
  }

  function fit() {
    var form = document.querySelector('.theme-entry .runtime-form');
    if (!form) return;
    var availW = (paper[0] - 2 * marginIn) * 96;
    var availH = (paper[1] - 2 * marginIn) * 96 - 2;    // 2px rounding guard

    var width = designWidth(form);
    root.style.setProperty('--print-width', width + 'px');
    root.style.setProperty('--print-zoom', '1');        // measure unscaled
    var h = form.getBoundingClientRect().height;

    var widthZoom = Math.min(MAX_ZOOM, availW / width);
    var zoom = Math.min(widthZoom, availH / h);
    if (zoom < MIN_ZOOM) {                              // too tall: paginate
      root.style.setProperty('--print-zoom', widthZoom.toFixed(4));
      return widthZoom;
    }
    // Text reflows slightly once zoomed; re-measure and correct.
    for (var i = 0; i < 4; i++) {
      root.style.setProperty('--print-zoom', zoom.toFixed(4));
      var scaled = form.getBoundingClientRect().height;
      if (scaled <= availH) break;
      zoom = zoom * (availH / scaled) - 0.002;
    }
    return zoom;
  }

  function enterPrint() { root.classList.add('pdf-render'); fit(); }
  function exitPrint() {
    if (!isPdf) {
      root.classList.remove('pdf-render');
      root.style.removeProperty('--print-width');
      root.style.removeProperty('--print-zoom');
    }
  }

  window.addEventListener('beforeprint', enterPrint);
  window.addEventListener('afterprint', exitPrint);

  if (isPdf) {
    enterPrint();
    var timer;
    var mo = new MutationObserver(function () {
      clearTimeout(timer);
      timer = setTimeout(fit, 150);
    });
    mo.observe(document.body, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ['style', 'class']
    });
    setTimeout(function () { mo.disconnect(); fit(); }, 15000);
  }

  window.k2PrintFit = fit;                  // handy for testing in DevTools
})();
