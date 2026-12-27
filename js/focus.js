/* Eigener Fokus-Manager. Nicht auf den Tab-Fokus des Browsers verlassen.
 * Jede Ebene (Hauptscreen, Suche, Auswahlliste, Dialog) ist ein Layer mit
 * onKey(action, ev). Tastendrücke gehen an den obersten Layer; gibt er false
 * zurück, kümmert sich die App um globale Tasten (Play, Stop, …). */
var RK = window.RK || {};
window.RK = RK;

RK.focus = (function () {
  const layers = [];

  function top() {
    return layers.length ? layers[layers.length - 1] : null;
  }

  function push(layer) {
    layers.push(layer);
  }

  function pop(layer) {
    const i = layers.indexOf(layer);
    if (i !== -1) layers.splice(i, 1);
    const t = top();
    if (t && t.onResume) t.onResume();
  }

  function dispatch(action, ev) {
    const t = top();
    if (!t || !t.onKey) return false;
    return t.onKey(action, ev) === true;
  }

  // .focused auf genau ein Element setzen
  function mark(container, el) {
    const old = container.querySelectorAll(".focused");
    for (let i = 0; i < old.length; i++) {
      if (old[i] !== el) old[i].classList.remove("focused");
    }
    if (el) {
      el.classList.add("focused");
      ensureVisible(el);
    }
  }

  // Scrollt den nächsten scrollbaren Vorfahren, sodass el sichtbar ist
  function ensureVisible(el) {
    let box = el.parentNode;
    while (box && box !== document.body) {
      if (box.scrollHeight > box.clientHeight + 1) {
        const st = window.getComputedStyle(box).overflowY;
        if (st === "auto" || st === "scroll" || st === "hidden") break;
      }
      box = box.parentNode;
    }
    if (!box || box === document.body) return;
    const elTop = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
    const margin = el.offsetHeight * 0.6;
    if (elTop - margin < box.scrollTop) {
      box.scrollTop = Math.max(0, elTop - margin);
    } else if (elTop + el.offsetHeight + margin > box.scrollTop + box.clientHeight) {
      box.scrollTop = elTop + el.offsetHeight + margin - box.clientHeight;
    }
  }

  function clamp(i, len) {
    if (len <= 0) return 0;
    return Math.max(0, Math.min(len - 1, i));
  }

  return {
    push: push,
    pop: pop,
    top: top,
    dispatch: dispatch,
    mark: mark,
    ensureVisible: ensureVisible,
    clamp: clamp,
    depth: function () { return layers.length; }
  };
})();
