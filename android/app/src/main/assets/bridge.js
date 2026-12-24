// Injected by the Minmini CRM Android app into the live web app after each page load.
// It only adapts browser features that a WebView does not provide on its own;
// it does not change any CRM behaviour.
(function () {
  if (window.__minminiAppShim) return;
  var A = window.MinminiAndroid;
  if (!A) return;
  window.__minminiAppShim = true;

  // ── Downloads: blob:/data: files (Excel exports, PDFs, HR documents) ──
  function saveUrl(href, name, openAfter) {
    fetch(href)
      .then(function (r) { return r.blob(); })
      .then(function (blob) {
        return new Promise(function (resolve, reject) {
          var reader = new FileReader();
          reader.onload = function () { resolve({ data: String(reader.result), type: blob.type }); };
          reader.onerror = function () { reject(reader.error); };
          reader.readAsDataURL(blob);
        });
      })
      .then(function (res) {
        var comma = res.data.indexOf(',');
        A.saveBase64(res.data.slice(comma + 1), name || '', res.type || '', !!openAfter);
      })
      .catch(function () { A.saveFailed(); });
  }
  window.__minminiSaveUrl = saveUrl;

  function isLocalFile(href) { return /^(blob|data):/i.test(href || ''); }

  // Returns true when the anchor was a local file download and has been handled.
  function handleAnchor(a) {
    if (!a || !a.href || !isLocalFile(a.href)) return false;
    var hasDownload = a.hasAttribute('download');
    if (!hasDownload && a.target !== '_blank') return false;
    saveUrl(a.href, a.getAttribute('download') || '', !hasDownload);
    return true;
  }

  // Anchors in the page (bubble phase, so the app's own click handlers run first).
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented) return;
    var t = e.target;
    var a = t && t.closest ? t.closest('a[href]') : null;
    if (a && handleAnchor(a)) e.preventDefault();
  });

  // Anchors clicked while not attached to the page (used by jsPDF and similar libraries).
  var origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!this.isConnected && handleAnchor(this)) return;
    return origClick.apply(this, arguments);
  };
  var origDispatch = EventTarget.prototype.dispatchEvent;
  EventTarget.prototype.dispatchEvent = function (ev) {
    if (ev && ev.type === 'click' && this instanceof HTMLAnchorElement && !this.isConnected && handleAnchor(this)) return false;
    return origDispatch.apply(this, arguments);
  };

  // window.open(blobUrl): save the file and open it with a viewer app.
  var origOpen = window.open;
  window.open = function (url) {
    try {
      if (url && isLocalFile(String(url))) { saveUrl(String(url), '', true); return null; }
    } catch (e) { /* fall through */ }
    return origOpen.apply(window, arguments);
  };

  // ── Clipboard: route through Android so "copy" always works ──
  try {
    var writeText = function (text) { A.copyText(String(text)); return Promise.resolve(); };
    if (navigator.clipboard) {
      navigator.clipboard.writeText = writeText;
    } else {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: writeText }, configurable: true });
    }
  } catch (e) { /* keep the browser default */ }

  // ── Keep the status bar / navigation bar in step with the app's dark mode ──
  var lastDark = null;
  function syncTheme() {
    var dark = document.documentElement.classList.contains('dark');
    if (dark !== lastDark) { lastDark = dark; A.setDarkTheme(dark); }
  }
  syncTheme();
  new MutationObserver(syncTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  // ── New-version check: compares the deployed bundle with the one running now ──
  function bundleSrc(root) {
    var s = root.querySelector('script[type="module"][src*="/assets/"]');
    return s ? s.getAttribute('src') : null;
  }
  window.__minminiCheckForUpdate = function (reloadNow) {
    var current = bundleSrc(document);
    if (!current) return;
    fetch(location.origin + '/?_=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (html) {
        if (!html) return;
        var latest = bundleSrc(new DOMParser().parseFromString(html, 'text/html'));
        if (latest && latest !== current) A.updateAvailable(!!reloadNow);
      })
      .catch(function () { /* offline: try again later */ });
  };
})();
