if (!globalThis.__opencodeZenOverlayLoaded) {
  globalThis.__opencodeZenOverlayLoaded = true;

  const LABELS = {
    act: { text: "Géré par OpenCode", button: "Reprendre la main" },
    wait: { text: "OpenCode est en attente", button: "Reprendre la main" },
    user: { text: "Tu as la main", button: "Rendre à OpenCode" },
  };

  const CSS_TEXT = `
    .glow { position: absolute; inset: 0; opacity: .85; transition: opacity .35s ease-out; pointer-events: none; }
    .edge {
      --stops: #000 0, rgb(0 0 0 / .62) 14%, rgb(0 0 0 / .3) 38%, rgb(0 0 0 / .1) 68%, transparent 100%;
      position: absolute; inset: 0;
      background: conic-gradient(from 210deg, #ff8b3d, #ff4f86, #b05cff, #4b83ff, #35c3f0, #b05cff, #ff4f86, #ff8b3d);
      mask:
        linear-gradient(to right, var(--stops)) left / 46px 100% no-repeat,
        linear-gradient(to left, var(--stops)) right / 46px 100% no-repeat,
        linear-gradient(to bottom, var(--stops)) top / 100% 46px no-repeat,
        linear-gradient(to top, var(--stops)) bottom / 100% 46px no-repeat;
    }
    .edge.turned {
      background: conic-gradient(from 30deg, #ff8b3d, #ff4f86, #b05cff, #4b83ff, #35c3f0, #b05cff, #ff4f86, #ff8b3d);
      opacity: 0;
    }
    @keyframes swap { from { opacity: 0 } to { opacity: 1 } }
    /* Stepped to about 10 repaints per second: a smooth fade costs about three times more CPU */
    [data-state="act"][data-visible] .turned { animation: swap 3.2s steps(32) infinite alternate; }
    [data-state="wait"] .glow { opacity: .36; }
    [data-state="user"] .glow { opacity: 0; }

    .pill {
      position: absolute; left: 50%; bottom: 20px; transform: translateX(-50%);
      display: flex; align-items: center; gap: 10px; padding: 6px 6px 6px 14px; border-radius: 99px;
      font: 550 13px/1.4 "Inter Variable", Inter, -apple-system, sans-serif; white-space: nowrap;
      color: #fff; background: rgb(28 28 34 / .94);
      box-shadow: 0 0 0 1px rgb(255 255 255 / .12), 0 6px 24px rgb(0 0 0 / .26);
      pointer-events: auto; cursor: grab; user-select: none; touch-action: none;
    }
    .pill svg { flex: none; }
    button {
      padding: 7px 13px; border: 0; border-radius: 99px; background: #fff; color: #1c1c22;
      font: inherit; font-weight: 600; cursor: pointer; transition: transform .14s ease-out;
    }
    button:active { transform: scale(.96); }
    button:focus-visible { outline: 2px solid #8f98f0; outline-offset: 2px; }
    @keyframes nudge { 25% { translate: -7px } 60% { translate: 5px } }
    .nudge { animation: nudge .26s ease-out; }
    @media (prefers-reduced-motion: reduce) {
      [data-state="act"][data-visible] .turned, .nudge { animation: none; }
    }
  `;

  const BLOCKED_EVENTS = [
    "pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "auxclick", "contextmenu",
    "touchstart", "touchend", "dragstart", "drop", "keydown", "keypress", "keyup", "beforeinput", "paste", "cut",
  ];
  const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

  let state = "off";
  let host = null;
  let root = null;
  let pill = null;
  let label = null;
  let button = null;

  function build() {
    host = document.createElement("div");
    host.popover = "manual";
    host.style.cssText =
      "all:initial!important;position:fixed!important;inset:0!important;width:auto!important;height:auto!important;" +
      "display:block!important;pointer-events:none!important;z-index:2147483647!important;";
    const shadow = host.attachShadow({ mode: "closed" });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS_TEXT);
    shadow.adoptedStyleSheets = [sheet];

    root = document.createElement("div");
    const glow = document.createElement("div");
    glow.className = "glow";
    for (const name of ["edge", "edge turned"]) {
      const edge = document.createElement("div");
      edge.className = name;
      glow.append(edge);
    }
    pill = document.createElement("div");
    pill.className = "pill";
    label = document.createElement("span");
    button = document.createElement("button");
    button.type = "button";
    button.addEventListener("click", (event) => {
      if (event.isTrusted) switchControl();
    });
    pill.append(createMark(), label, button);
    pill.addEventListener("pointerdown", startDrag);
    root.append(glow, pill);
    shadow.append(root);
  }

  function createMark() {
    const NS = "http://www.w3.org/2000/svg";
    const make = (tag, attrs) => {
      const el = document.createElementNS(NS, tag);
      for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
      return el;
    };
    const svg = make("svg", { width: 15, height: 15, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true" });
    svg.append(
      make("rect", { x: 2, y: 2, width: 12, height: 12, rx: 3, stroke: "currentColor", "stroke-width": 1.5 }),
      make("circle", { cx: 8, cy: 8, r: 2.2, fill: "currentColor" })
    );
    return svg;
  }

  function switchControl() {
    browser.runtime.sendMessage({ type: state === "user" ? "overlay:giveBack" : "overlay:takeOver" });
  }

  // The pill may sit on something the user needs once they have control
  function startDrag(event) {
    if (!event.isTrusted || event.button !== 0 || event.composedPath().includes(button)) return;
    const box = pill.getBoundingClientRect();
    const dx = event.clientX - box.left;
    const dy = event.clientY - box.top;
    pill.setPointerCapture(event.pointerId);
    const move = (e) => {
      const left = Math.min(Math.max(e.clientX - dx, 8), innerWidth - box.width - 8);
      const top = Math.min(Math.max(e.clientY - dy, 8), innerHeight - box.height - 8);
      Object.assign(pill.style, { left: `${left}px`, top: `${top}px`, bottom: "auto", transform: "none" });
    };
    pill.addEventListener("pointermove", move);
    pill.addEventListener("lostpointercapture", () => pill.removeEventListener("pointermove", move), { once: true });
  }

  // The top layer stacks in opening order: come back above dialogs the page opened since
  function raise() {
    if (!host?.isConnected) return;
    if (host.matches(":popover-open")) host.hidePopover();
    host.showPopover();
  }

  function isOverButton(event) {
    const box = button.getBoundingClientRect();
    return (
      event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom
    );
  }

  function guard(event) {
    // Events the agent creates from the content script are never trusted
    if (!event.isTrusted || event.target === host) return;
    event.stopImmediatePropagation();

    if (event instanceof KeyboardEvent) {
      const isBrowserShortcut = event.metaKey || event.ctrlKey || /^F\d+$/.test(event.key);
      const isPageScroll =
        SCROLL_KEYS.has(event.key) && (event.target === document.body || event.target === document.documentElement);
      if (isBrowserShortcut || isPageScroll) return;
    }
    event.preventDefault();

    // A modal dialog makes the pill inert: its button is then found by position
    if (event.type === "click" && isOverButton(event)) switchControl();
    else if (event.type === "pointerdown" || event.type === "keydown") nudge();
  }

  function nudge() {
    pill.classList.remove("nudge");
    void pill.offsetWidth;
    pill.classList.add("nudge");
  }

  function onToggle(event) {
    if (event.target !== host && event.newState === "open") raise();
  }

  function syncVisibility() {
    root.toggleAttribute("data-visible", !document.hidden);
  }

  function setState(next) {
    if (next === state && host?.isConnected) return;
    const wasLocked = state === "act" || state === "wait";
    const locked = next === "act" || next === "wait";
    state = next;

    if (locked !== wasLocked) {
      for (const type of BLOCKED_EVENTS) {
        if (locked) window.addEventListener(type, guard, { capture: true, passive: false });
        else window.removeEventListener(type, guard, { capture: true });
      }
      if (locked && document.activeElement?.tagName === "IFRAME") document.activeElement.blur();
    }

    if (next === "off") {
      document.removeEventListener("toggle", onToggle, true);
      document.removeEventListener("visibilitychange", syncVisibility);
      host?.remove();
      return;
    }
    if (!host) build();
    root.dataset.state = next;
    label.textContent = LABELS[next].text;
    button.textContent = LABELS[next].button;
    if (!host.isConnected) {
      document.documentElement.append(host);
      document.addEventListener("toggle", onToggle, true);
      document.addEventListener("visibilitychange", syncVisibility);
      syncVisibility();
      raise();
    }
  }

  browser.runtime.onMessage.addListener((message) => {
    if (message?.type === "zen:overlay") {
      setState(message.state);
      return Promise.resolve({ state });
    }
    if (message?.type === "zen:overlayHidden") {
      if (root) root.style.visibility = message.hidden ? "hidden" : "";
      return Promise.resolve({ state });
    }
  });
}
