/* =====================================================================
   K2PrintFit.js - fit any K2 SmartForm to A4 or Letter (portrait or landscape)
   Companion to K2PrintScaled.css.

   What it does
   - Finds the form's natural design width: for each form row, it adds
     up the views/controls that have a fixed pixel width (e.g. 500px)
     and takes the widest row.
   - If NO view has a fixed width (all 100%), the form already flows to
     the paper, so nothing is scaled. Use &width=<px> to force scaling.
   - Otherwise it lays the form out at that width and zooms it down:
       fit=page  (default) one page when it can at a readable size
                 (MIN_ZOOM), else fit the width and flow onto more pages
       fit=width  always fit the width only; use this for forms with
                 their own page breaks (e.g. a certificate on page 2)
     It never enlarges a form that is already narrower than the page.

   When it runs
   - Browser print: on `beforeprint`; resets on `afterprint`.
   - K2 PDF Converter / Save as PDF: add  &pdf=1  to the form URL.
     It then re-fits while K2 loads data and form rules show or hide
     controls (first 15 seconds).

   URL options (all optional)
     &pdf=1                  PDF render mode (K2 PDF Converter)
     &paper=a4|letter        fit that exact paper; default fits both
     &orient=landscape       landscape paper (default portrait)
     &fit=page|width         see above (default page)
     &margin=<inches>        page margin; default 0.5 (matches the
                             @page rule in K2PrintScaled.css)
     &width=<px>             force the design width (e.g. &width=1200)

   Load on a form: a Data Label with Literal checked containing
     <script src="https://cdn.jsdelivr.net/gh/jasonr31/css@<commit>/K2PrintFit.js"></script>
   Pin a commit rather than @main so a repo change can't break live forms.
   ===================================================================== */
(function () {
  if (window.__k2PrintFit) return;          // load once
  window.__k2PrintFit = true;

  var MIN_ZOOM = 0.55;                      // below this, paginate instead
  var MAX_ZOOM = 1;                         // never enlarge
  var PAPER = {                             // portrait width x height in inches
    letter: [8.5, 11],
    a4: [8.27, 11.69],
    any: [8.27, 11]                         // smallest of each: fits both
  };

  var params = new URLSearchParams(location.search.toLowerCase());
  var isPdf = params.get('pdf') === '1';
  var paper = (PAPER[params.get('paper')] || PAPER.any).slice();
  if (params.get('orient') === 'landscape') paper.reverse();
  var fitMode = params.get('fit') === 'width' ? 'width' : 'page';
  var marginIn = parseFloat(params.get('margin'));
  if (isNaN(marginIn)) marginIn = 0.5;      // same as @page in the CSS
  var forcedWidth = parseFloat(params.get('width'));
  var root = document.documentElement;

  // Sum of fixed px widths per form row; widest row wins. 0 = none fixed.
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
    return widest;
  }

  function clearFit() {
    root.style.removeProperty('--print-width');
    root.style.removeProperty('--print-zoom');
  }

  function fit() {
    var form = document.querySelector('.theme-entry .runtime-form');
    if (!form) return;
    var availW = (paper[0] - 2 * marginIn) * 96;
    var availH = (paper[1] - 2 * marginIn) * 96 - 2;    // 2px rounding guard

    var width = designWidth(form);
    if (!width) { clearFit(); return 1; }               // 100% views: let it flow

    root.style.setProperty('--print-width', width + 'px');
    root.style.setProperty('--print-zoom', '1');        // measure unscaled

    var widthZoom = Math.min(MAX_ZOOM, availW / width);
    if (fitMode === 'width') {
      root.style.setProperty('--print-zoom', widthZoom.toFixed(4));
      return widthZoom;
    }

    var h = form.getBoundingClientRect().height;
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
      clearFit();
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
