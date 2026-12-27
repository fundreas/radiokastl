/* Dialoge (Bestätigen), Auswahlliste (Land/Genre) und Hinweis-Toasts.
 * Gemeinsame UI-Helfer (Logo-Kachel, Escaping) liegen ebenfalls hier. */
var RK = window.RK || {};
window.RK = RK;

RK.ui = (function () {
  const A = RK.keys.A;

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function hashColor(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    return "hsl(" + (Math.abs(h) % 360) + ", 45%, 38%)";
  }

  // Logo-Kachel: Anfangsbuchstabe als Grundlage, Bild nur per <img> und nur HTTPS
  function logo(station, cls) {
    const box = el("div", "logo " + (cls || ""));
    const name = station && station.name ? station.name : "?";
    const letter = el("span", "logo-letter", name.replace(/^[^A-Za-z0-9ÄÖÜäöü]+/, "").charAt(0).toUpperCase() || "?");
    box.style.backgroundColor = hashColor(name);
    box.appendChild(letter);
    if (station && station.logo && /^https:\/\//i.test(station.logo)) {
      const img = document.createElement("img");
      img.alt = "";
      img.onload = function () {
        if (img.naturalWidth > 1) box.classList.add("has-img");
        else img.remove();
      };
      img.onerror = function () {
        if (img.parentNode) img.parentNode.removeChild(img);
        box.classList.remove("has-img");
      };
      img.src = station.logo;
      box.appendChild(img);
    }
    return box;
  }

  function meta(station) {
    const parts = [];
    if (station.codec) parts.push(station.codec + (station.bitrate ? " " + station.bitrate : ""));
    if (station.country) parts.push(station.country);
    if (station.tags && station.tags.length) parts.push(station.tags.join(", "));
    return parts.join(" · ");
  }

  /* ---------- Toast ---------- */
  let toastTimer = null;
  function toast(msg) {
    const t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, RK.config.TOAST_MS);
  }

  /* ---------- Bestätigungsdialog ---------- */
  // opts: { title, text, okLabel, cancelLabel, danger } -> Promise<boolean>
  function confirm(opts) {
    return new Promise(function (resolve) {
      const root = document.getElementById("dialog-root");
      const backdrop = el("div", "backdrop");
      const box = el("div", "dialog");
      box.appendChild(el("h2", "dialog-title", opts.title || ""));
      if (opts.text) box.appendChild(el("p", "dialog-text", opts.text));
      const row = el("div", "dialog-buttons");
      const cancel = el("div", "btn", opts.cancelLabel || "Abbrechen");
      const ok = el("div", "btn" + (opts.danger ? " btn-danger" : ""), opts.okLabel || "OK");
      row.appendChild(cancel);
      row.appendChild(ok);
      box.appendChild(row);
      backdrop.appendChild(box);
      root.appendChild(backdrop);

      const buttons = [cancel, ok];
      let index = 0;          // Standard: Abbrechen
      function render() { RK.focus.mark(row, buttons[index]); }

      const layer = {
        name: "dialog",
        onKey: function (action) {
          if (action === A.LEFT) { index = 0; render(); return true; }
          if (action === A.RIGHT) { index = 1; render(); return true; }
          if (action === A.OK) { close(index === 1); return true; }
          if (action === A.BACK) { close(false); return true; }
          // Medientasten durchlassen, alles andere schlucken
          return !(action === A.PLAY || action === A.PAUSE || action === A.PLAYPAUSE ||
            action === A.STOP || action === A.BLUE);
        }
      };

      function close(result) {
        RK.focus.pop(layer);
        if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
        resolve(result);
      }

      cancel.onclick = function () { close(false); };
      ok.onclick = function () { close(true); };
      cancel.onmouseenter = function () { index = 0; render(); };
      ok.onmouseenter = function () { index = 1; render(); };

      RK.focus.push(layer);
      render();
    });
  }

  /* ---------- Auswahlliste (Land, Genre) ---------- */
  // opts: { title, items: [{label, sub, value}], selected: value } -> Promise<value|undefined>
  function pick(opts) {
    return new Promise(function (resolve) {
      const root = document.getElementById("dialog-root");
      const backdrop = el("div", "backdrop");
      const box = el("div", "dialog picker");
      box.appendChild(el("h2", "dialog-title", opts.title || ""));
      const list = el("div", "picker-list");
      box.appendChild(list);
      box.appendChild(el("p", "picker-hint", "Links/Rechts: 10 weiter · Zurück: Abbrechen"));
      backdrop.appendChild(box);
      root.appendChild(backdrop);

      const items = opts.items || [];
      let index = 0;
      const nodes = items.map(function (it, i) {
        const row = el("div", "picker-item");
        row.appendChild(el("span", "picker-label", it.label));
        if (it.sub) row.appendChild(el("span", "picker-sub", it.sub));
        if (it.value === opts.selected) { row.classList.add("selected"); index = i; }
        row.onclick = function () { index = i; close(true); };
        row.onmouseenter = function () { index = i; render(); };
        list.appendChild(row);
        return row;
      });

      function render() { RK.focus.mark(list, nodes[index]); }

      const layer = {
        name: "picker",
        onKey: function (action) {
          const n = items.length;
          if (action === A.UP) { index = (index - 1 + n) % n; render(); return true; }
          if (action === A.DOWN) { index = (index + 1) % n; render(); return true; }
          if (action === A.LEFT || action === A.PREV) { index = RK.focus.clamp(index - 10, n); render(); return true; }
          if (action === A.RIGHT || action === A.NEXT) { index = RK.focus.clamp(index + 10, n); render(); return true; }
          if (action === A.OK) { close(true); return true; }
          if (action === A.BACK) { close(false); return true; }
          return !(action === A.PLAY || action === A.PAUSE || action === A.PLAYPAUSE ||
            action === A.STOP || action === A.BLUE);
        }
      };

      function close(ok) {
        RK.focus.pop(layer);
        if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
        resolve(ok && items[index] ? items[index].value : undefined);
      }

      RK.focus.push(layer);
      if (nodes.length) render();
    });
  }

  return {
    el: el,
    logo: logo,
    meta: meta,
    toast: toast,
    confirm: confirm,
    pick: pick
  };
})();
