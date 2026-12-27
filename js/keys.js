/* Tastencodes der VIDAA-Fernbedienung (laut VIDAA WebApp Development Guide)
 * plus PC-Tastatur-Fallback. Alle Codes stehen nur hier.
 * Nach Phase 0 mit den echten Werten aus spike.html abgleichen. */
var RK = window.RK || {};
window.RK = RK;

RK.keys = (function () {
  const A = {
    UP: "UP", DOWN: "DOWN", LEFT: "LEFT", RIGHT: "RIGHT",
    OK: "OK", BACK: "BACK",
    PLAY: "PLAY", PAUSE: "PAUSE", PLAYPAUSE: "PLAYPAUSE", STOP: "STOP",
    NEXT: "NEXT", PREV: "PREV",
    RED: "RED", GREEN: "GREEN", YELLOW: "YELLOW", BLUE: "BLUE"
  };

  // keyCode -> Aktion
  const MAP = {};
  function bind(codes, action) {
    for (let i = 0; i < codes.length; i++) MAP[codes[i]] = action;
  }

  // Fernbedienung (VIDAA)
  bind([38], A.UP);
  bind([40], A.DOWN);
  bind([37], A.LEFT);
  bind([39], A.RIGHT);
  bind([13], A.OK);
  bind([8], A.BACK);
  bind([415], A.PLAY);
  bind([19], A.PAUSE);
  bind([463], A.PLAYPAUSE);
  bind([413], A.STOP);
  bind([417], A.NEXT);       // Vorspulen
  bind([412], A.PREV);       // Zurückspulen
  bind([427], A.NEXT);       // Kanal + (laut Doku experimentell)
  bind([428], A.PREV);       // Kanal −
  bind([403], A.RED);
  bind([404], A.GREEN);
  bind([405], A.YELLOW);
  bind([406], A.BLUE);

  // PC-Tastatur (Entwicklung)
  bind([27], A.BACK);        // Esc (Backspace = 8 siehe oben)
  bind([80], A.PLAY);        // P
  bind([32], A.PLAYPAUSE);   // Leertaste
  bind([83], A.STOP);        // S
  bind([78], A.NEXT);        // N
  bind([66], A.PREV);        // B
  bind([33], A.NEXT);        // Bild auf
  bind([34], A.PREV);        // Bild ab
  bind([49, 97], A.RED);     // 1
  bind([50, 98], A.GREEN);   // 2
  bind([51, 99], A.YELLOW);  // 3
  bind([52, 100], A.BLUE);   // 4

  return {
    A: A,
    MAP: MAP,
    actionFor: function (ev) {
      if (ev.altKey || ev.ctrlKey || ev.metaKey) return null;
      const code = ev.keyCode || ev.which;
      return MAP[code] || null;
    }
  };
})();
