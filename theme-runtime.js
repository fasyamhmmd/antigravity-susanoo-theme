(() => {
  'use strict';

  // Only run in top-level renderer window (never inside webviews/iframes)
  if (typeof window === 'undefined' || window.self !== window.top) return;
  if (window.__AGY_SUSANOO_THEME_ACTIVE__) return;
  window.__AGY_SUSANOO_THEME_ACTIVE__ = true;

  const BUNDLE = globalThis.__AGY_SUSANOO_BUNDLE__;
  if (!BUNDLE || !Array.isArray(BUNDLE.presets) || BUNDLE.presets.length === 0) return;

  const STORAGE_KEY = 'agySusanooTheme.v1';
  const STYLE_ID = 'agy-susanoo-style';
  const FX_LAYER_ID = 'agy-susanoo-fx';
  const CONTROLS_ID = 'agy-susanoo-controls';

  const PRESETS = BUNDLE.presets;
  const ASSETS = BUNDLE.assets || {};

  function findPreset(id) {
    return PRESETS.find(p => p.id === id) || PRESETS.find(p => p.id === BUNDLE.defaultPreset) || PRESETS[0];
  }

  function loadPrefs() {
    const defPreset = findPreset(BUNDLE.defaultPreset);
    const defaults = {
      enabled: true,
      presetId: defPreset.id,
      animate: true,
      bgScale: 100,
      blurPx: defPreset.effects.blurPx ?? 3,
      sasukeOpacity: Math.round((defPreset.effects.sasukeOpacity ?? 0.92) * 100),
      showDivider: true
    };
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : defaults.enabled,
        presetId: findPreset(parsed.presetId).id,
        animate: typeof parsed.animate === 'boolean' ? parsed.animate : defaults.animate,
        bgScale: Number.isFinite(parsed.bgScale) ? Math.max(0, Math.min(160, parsed.bgScale)) : defaults.bgScale,
        blurPx: Number.isFinite(parsed.blurPx) ? Math.max(0, Math.min(20, parsed.blurPx)) : defaults.blurPx,
        sasukeOpacity: Number.isFinite(parsed.sasukeOpacity) ? Math.max(0, Math.min(100, parsed.sasukeOpacity)) : defaults.sasukeOpacity,
        showDivider: typeof parsed.showDivider === 'boolean' ? parsed.showDivider : defaults.showDivider
      };
    } catch (_) {
      return defaults;
    }
  }

  function savePrefs() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (_) {}
  }

  let prefs = loadPrefs();
  let rafId = 0;
  let frameCount = 0;
  let stars = [];
  let meteors = [];
  let bolts = [];
  let wisps = [];
  let sidebarWidth = 248;
  let sidebarVisible = true;
  let panelOpen = false;
  let toastTimer = 0;

  let fxLayerEl = null;
  let spaceCanvas = null;
  let sCtx = null;
  let chakraCanvas = null;
  let cCtx = null;
  let sasukeWrapEl = null;
  let womanWrapEl = null;
  let handsWrapEl = null;
  let dividerEl = null;
  let controlsHost = null;
  let shadow = null;

  function buildThemeCss(p) {
    const c = p.colors;
    const fx = p.effects || {};
    const mult = prefs.bgScale / 100;
    const womanOp = Math.min(0.95, Math.max(0, (fx.womanOpacity ?? 0.44) * mult)).toFixed(2);
    const handsOp = Math.min(0.95, Math.max(0, (fx.handsOpacity ?? 0.48) * mult)).toFixed(2);
    const sasukeOp = (prefs.sasukeOpacity / 100).toFixed(2);
    const blur = `${prefs.blurPx}px`;

    return `
      :root, html, body {
        --st-bg-a: ${c.bgA};
        --st-bg-b: ${c.bgB};
        --st-bg-c: ${c.bgC};
        --st-glow-1: ${c.glow1};
        --st-glow-2: ${c.glow2};
        --st-glow-3: ${c.glow3};
        --st-surface: ${c.surface};
        --st-surface-card: ${c.surfaceCard};
        --st-sidebar: ${c.sidebar};
        --st-border: ${c.border};
        --st-accent: ${c.accent};
        --st-accent-2: ${c.accent2};
        --st-accent-blue: ${c.accentBlue};
        --st-blur: ${blur};
        --st-woman-op: ${womanOp};
        --st-hands-op: ${handsOp};
        --st-sasuke-op: ${sasukeOp};
        --st-sidebar-w: ${sidebarWidth}px;

        --background: ${c.bgA} !important;
        --content: ${c.bgA} !important;
        --foreground: ${c.foreground} !important;
        --card: ${c.surfaceCard} !important;
        --card-foreground: ${c.foreground} !important;
        --popover: ${c.surfaceCard} !important;
        --popover-foreground: ${c.foreground} !important;
        --primary: ${c.accent} !important;
        --primary-foreground: #ffffff !important;
        --secondary: rgba(147, 51, 234, 0.18) !important;
        --secondary-foreground: ${c.foreground} !important;
        --muted: rgba(147, 51, 234, 0.14) !important;
        --muted-foreground: ${c.mutedForeground} !important;
        --accent: rgba(168, 85, 247, 0.22) !important;
        --accent-foreground: ${c.foreground} !important;
        --border: ${c.border} !important;
        --card-border: ${c.border} !important;
        --input: ${c.border} !important;
        --ring: ${c.accent2} !important;
        --sidebar: ${c.bgA} !important;
        --sidebar-foreground: ${c.foreground} !important;
        --sidebar-border: ${c.border} !important;
        --vscode-titleBar-activeBackground: ${c.titleBarBg} !important;
        --vscode-titleBar-inactiveBackground: ${c.titleBarBg} !important;
        --vscode-sideBar-background: ${c.bgA} !important;
        --vscode-editor-background: ${c.bgA} !important;
      }

      html, body {
        background-color: ${c.bgA} !important;
        color: ${c.foreground} !important;
      }

      /* Subtle violet scrollbars */
      ::-webkit-scrollbar { width: 7px; height: 7px; }
      ::-webkit-scrollbar-track { background: transparent; }
      ::-webkit-scrollbar-thumb {
        background: rgba(168, 85, 247, 0.34);
        border-radius: 999px;
      }
      ::-webkit-scrollbar-thumb:hover {
        background: rgba(192, 132, 252, 0.56);
      }

      /*
       * Screen-blended Visual FX Layer:
       * Sits cleanly over dark Antigravity surfaces using mix-blend-mode: screen
       * with pointer-events: none so ALL visuals shine vividly without hiding
       * white text, breaking React stacking contexts, or blocking any click/scroll.
       */
      #${FX_LAYER_ID} {
        position: fixed;
        inset: 0;
        z-index: 9990;
        pointer-events: none !important;
        overflow: hidden;
        mix-blend-mode: screen;
        isolation: auto;
      }

      #${FX_LAYER_ID} * {
        pointer-events: none !important;
      }

      #${FX_LAYER_ID} .st-space-grad {
        position: absolute;
        inset: -18%;
        opacity: 0.78;
        background:
          radial-gradient(ellipse 36% 34% at 11% 16%, rgba(168, 85, 247, 0.34) 0%, transparent 62%),
          radial-gradient(ellipse 28% 26% at 18% 36%, rgba(126, 184, 255, 0.16) 0%, transparent 58%),
          radial-gradient(ellipse 50% 46% at 14% 84%, var(--st-glow-1) 0%, transparent 62%),
          radial-gradient(ellipse 46% 42% at 78% 22%, var(--st-glow-2) 0%, transparent 58%),
          radial-gradient(ellipse 42% 38% at 55% 52%, rgba(168, 85, 247, 0.20) 0%, transparent 60%),
          radial-gradient(ellipse 34% 30% at 86% 78%, var(--st-glow-3) 0%, transparent 55%);
        animation: stDriftSpace 18s ease-in-out infinite alternate;
        will-change: transform;
      }

      #${FX_LAYER_ID} .st-space-canvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        z-index: 4;
      }

      /* Cosmic Electric Hands: full composition in upper-to-mid main workspace, clear of Sasuke & Woman */
      #${FX_LAYER_ID} .st-hands-wrap {
        position: fixed;
        top: 40px;
        left: var(--st-sidebar-w);
        right: 0;
        height: min(62vh, 520px);
        z-index: 2;
        display: flex;
        align-items: center;
        justify-content: center;
        -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 18%, #000 72%, transparent 98%);
        mask-image: linear-gradient(to bottom, transparent 0%, #000 18%, #000 72%, transparent 98%);
        transition: transform 0.28s ease-out, opacity 0.35s ease;
        opacity: ${p.bgMode === 'hands' ? '1' : (p.bgMode === 'hybrid' ? '0.82' : '0')};
      }

      #${FX_LAYER_ID} .st-hands-img {
        width: 96%;
        height: 100%;
        object-fit: contain;
        object-position: center 42%;
        opacity: var(--st-hands-op);
        -webkit-mask-image: linear-gradient(to right, transparent 0%, #000 14%, #000 86%, transparent 100%);
        mask-image: linear-gradient(to right, transparent 0%, #000 14%, #000 86%, transparent 100%);
        filter: blur(calc(var(--st-blur) * 0.28)) contrast(1.16) saturate(1.24);
        animation: stHandsPulse 4.8s ease-in-out infinite;
      }

      /* Woman Portrait: nestled cleanly in bottom-right with smooth natural top + left feathering (no box edges) */
      #${FX_LAYER_ID} .st-woman-wrap {
        position: fixed;
        right: 0;
        bottom: 0;
        width: min(350px, 32vw);
        height: min(370px, 48vh);
        z-index: 5;
        overflow: hidden;
        -webkit-mask-image: linear-gradient(to top, #000 0%, #000 42%, rgba(0, 0, 0, 0.55) 70%, transparent 98%);
        mask-image: linear-gradient(to top, #000 0%, #000 42%, rgba(0, 0, 0, 0.55) 70%, transparent 98%);
        transition: transform 0.26s ease-out, opacity 0.35s ease;
        opacity: ${p.bgMode === 'woman' ? '1' : (p.bgMode === 'hybrid' ? '0.92' : '0')};
      }

      #${FX_LAYER_ID} .st-woman-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center 22%;
        opacity: var(--st-woman-op);
        -webkit-mask-image: linear-gradient(to left, #000 0%, #000 46%, rgba(0, 0, 0, 0.48) 76%, transparent 98%);
        mask-image: linear-gradient(to left, #000 0%, #000 46%, rgba(0, 0, 0, 0.48) 76%, transparent 98%);
        filter: blur(calc(var(--st-blur) * 0.2)) contrast(1.12) saturate(1.18) drop-shadow(0 0 22px rgba(168, 85, 247, 0.42));
        animation: stWomanFloat 7.2s ease-in-out infinite;
        will-change: transform;
      }

      /* Sasuke + Susanoo: GPU-safe isolated smooth fade (zero nested mask / drop-shadow tile bug) */
      #${FX_LAYER_ID} .st-sasuke-wrap {
        position: fixed;
        left: 0;
        bottom: 0;
        width: min(var(--st-sidebar-w), 265px);
        height: min(410px, 54vh);
        z-index: 6;
        overflow: hidden;
        background: #000;
        isolation: isolate;
        display: ${sidebarVisible ? 'block' : 'none'};
        transition: transform 0.22s ease-out;
      }

      #${FX_LAYER_ID} .st-sasuke-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center 20%;
        opacity: var(--st-sasuke-op);
        animation: stSusanooBreathe 5.4s ease-in-out infinite, stSusanooAura 3.8s ease-in-out infinite;
        will-change: transform, filter;
      }

      #${FX_LAYER_ID} .st-chakra-canvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        z-index: 2;
        mix-blend-mode: screen;
      }

      #${FX_LAYER_ID} .st-sasuke-fade {
        position: absolute;
        inset: 0;
        z-index: 3;
        pointer-events: none;
        background:
          linear-gradient(to bottom, #000 0%, rgba(0, 0, 0, 0.72) 18%, rgba(0, 0, 0, 0.22) 38%, transparent 56%),
          linear-gradient(to left, #000 0%, rgba(0, 0, 0, 0.68) 14%, rgba(0, 0, 0, 0.20) 32%, transparent 48%);
      }

      /* Wavy luminous starry divider along sidebar right edge */
      #${FX_LAYER_ID} .st-wavy-divider {
        position: fixed;
        left: calc(var(--st-sidebar-w) - 12px);
        top: 38px;
        bottom: 0;
        width: 24px;
        z-index: 7;
        display: ${prefs.showDivider && sidebarVisible ? 'block' : 'none'};
      }

      #${FX_LAYER_ID} .st-wavy-divider path {
        animation: stWaveShimmer 5s ease-in-out infinite alternate;
      }

      /* Pause CSS animations when animate=false */
      #${FX_LAYER_ID}.st-paused .st-space-grad,
      #${FX_LAYER_ID}.st-paused .st-sasuke-img,
      #${FX_LAYER_ID}.st-paused .st-woman-img,
      #${FX_LAYER_ID}.st-paused .st-hands-img,
      #${FX_LAYER_ID}.st-paused .st-wavy-divider path {
        animation: none !important;
      }

      @keyframes stDriftSpace {
        0%   { transform: translate3d(-2%, -1.5%, 0) scale(1); }
        50%  { transform: translate3d(2%, 1.5%, 0) scale(1.04); }
        100% { transform: translate3d(-1%, 2%, 0) scale(1.02); }
      }
      @keyframes stSusanooBreathe {
        0%, 100% { transform: translate3d(0, 0px, 0) scale(1.01); }
        50%      { transform: translate3d(0, -6px, 0) scale(1.045); }
      }
      @keyframes stSusanooAura {
        0%, 100% {
          filter: contrast(1.12) saturate(1.22) brightness(0.98);
        }
        50% {
          filter: contrast(1.22) saturate(1.42) brightness(1.16);
        }
      }
      @keyframes stWomanFloat {
        0%, 100% { transform: translate3d(0, 0px, 0) scale(1); }
        50%      { transform: translate3d(0, -6px, 0) scale(1.022); }
      }
      @keyframes stHandsPulse {
        0%, 100% { filter: blur(calc(var(--st-blur) * 0.35)) contrast(1.12) saturate(1.18) brightness(0.96); }
        50%      { filter: blur(calc(var(--st-blur) * 0.35)) contrast(1.24) saturate(1.38) brightness(1.14); }
      }
      @keyframes stWaveShimmer {
        0%   { opacity: 0.48; }
        100% { opacity: 0.96; }
      }
    `;
  }

  function detectSidebarWidth() {
    let foundW = 0;

    // Strategy 1: Find sidebar container holding "New Conversation" or "Settings" button on the left
    const buttons = document.querySelectorAll('button, a, [role="button"]');
    for (const btn of buttons) {
      const txt = (btn.textContent || '').trim();
      if (txt === 'Settings' || txt.includes('New Conversation')) {
        const br = btn.getBoundingClientRect();
        if (br.left < 120 && br.width > 0) {
          let cur = btn.parentElement;
          while (cur && cur !== document.body) {
            const r = cur.getBoundingClientRect();
            if (r.left <= 10 && r.width >= 160 && r.width <= 440 && r.height > window.innerHeight * 0.6) {
              foundW = Math.round(r.right);
              break;
            }
            cur = cur.parentElement;
          }
          if (foundW) break;
        }
      }
    }

    // Strategy 2: Fallback semantic sidebar scan
    if (!foundW) {
      const candidates = document.querySelectorAll('aside, nav, [data-sidebar], [class*="sidebar"]');
      for (const el of candidates) {
        const r = el.getBoundingClientRect();
        if (r.left <= 10 && r.width >= 160 && r.width <= 440 && r.height > window.innerHeight * 0.55) {
          foundW = Math.round(r.right);
          break;
        }
      }
    }

    if (foundW >= 150) {
      sidebarVisible = true;
      sidebarWidth = foundW;
    } else {
      // Check if sidebar might be collapsed vs still mounting
      const hasSettings = Array.from(buttons).some(b => (b.textContent || '').trim() === 'Settings' && b.getBoundingClientRect().width > 0);
      sidebarVisible = hasSettings || window.innerWidth >= 700;
      sidebarWidth = sidebarVisible ? 248 : 0;
    }

    document.documentElement.style.setProperty('--st-sidebar-w', sidebarWidth + 'px');
    if (sasukeWrapEl) sasukeWrapEl.style.display = sidebarVisible ? 'block' : 'none';
    if (dividerEl) dividerEl.style.display = (prefs.showDivider && sidebarVisible) ? 'block' : 'none';
  }

  function syncTitleBar(enabled, preset) {
    try {
      const api = window.electronNativeAPI;
      if (!api || typeof api.setTitleBarOverlay !== 'function') return;
      if (enabled) {
        api.setTitleBarOverlay({
          color: preset.colors.titleBarBg || '#080412',
          symbolColor: preset.colors.titleBarSymbol || '#e9d5ff'
        });
      }
    } catch (_) {}
  }

  function ensureFxLayer() {
    if (fxLayerEl && fxLayerEl.isConnected) return;
    fxLayerEl = document.createElement('div');
    fxLayerEl.id = FX_LAYER_ID;

    const p = findPreset(prefs.presetId);
    const c = p.colors;

    fxLayerEl.innerHTML = `
      <div class="st-space-grad"></div>
      <canvas class="st-space-canvas"></canvas>
      <div class="st-hands-wrap">
        ${ASSETS.hands ? `<img class="st-hands-img" alt="" src="${ASSETS.hands}" />` : ''}
      </div>
      <div class="st-woman-wrap">
        ${ASSETS.woman ? `<img class="st-woman-img" alt="" src="${ASSETS.woman}" />` : ''}
      </div>
      <div class="st-sasuke-wrap">
        ${ASSETS.sasuke ? `<img class="st-sasuke-img" alt="" src="${ASSETS.sasuke}" />` : ''}
        <canvas class="st-chakra-canvas"></canvas>
        <div class="st-sasuke-fade"></div>
      </div>
      <svg class="st-wavy-divider" viewBox="0 0 24 600" preserveAspectRatio="none" fill="none">
        <defs>
          <linearGradient id="stStrandGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${c.dividerTop}" stop-opacity="0.18" />
            <stop offset="35%" stop-color="${c.dividerMid}" stop-opacity="0.88" />
            <stop offset="70%" stop-color="${c.dividerTop}" stop-opacity="0.78" />
            <stop offset="100%" stop-color="${c.dividerBot}" stop-opacity="0.22" />
          </linearGradient>
        </defs>
        <path d="M12 0 C20 95, 4 190, 12 300 C20 410, 5 505, 13 600" stroke="url(#stStrandGrad)" stroke-width="1.3" />
        <path d="M12 0 C5 100, 19 200, 11 310 C4 420, 19 515, 11 600" stroke="url(#stStrandGrad)" stroke-width="0.95" stroke-opacity="0.65" />
        <circle cx="14" cy="95" r="1.9" fill="#f3e8ff" opacity="0.92" />
        <circle cx="9" cy="260" r="1.5" fill="${c.dividerTop}" opacity="0.88" />
        <circle cx="15" cy="435" r="1.7" fill="${c.accentBlue}" opacity="0.88" />
      </svg>
    `;

    document.body.appendChild(fxLayerEl);
    spaceCanvas = fxLayerEl.querySelector('.st-space-canvas');
    sCtx = spaceCanvas.getContext('2d');
    chakraCanvas = fxLayerEl.querySelector('.st-chakra-canvas');
    cCtx = chakraCanvas.getContext('2d');
    sasukeWrapEl = fxLayerEl.querySelector('.st-sasuke-wrap');
    womanWrapEl = fxLayerEl.querySelector('.st-woman-wrap');
    handsWrapEl = fxLayerEl.querySelector('.st-hands-wrap');
    dividerEl = fxLayerEl.querySelector('.st-wavy-divider');

    initCanvases();
  }

  function removeFxLayer() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (fxLayerEl && fxLayerEl.isConnected) {
      fxLayerEl.remove();
    }
    fxLayerEl = null;
    spaceCanvas = null;
    sCtx = null;
    chakraCanvas = null;
    cCtx = null;
    sasukeWrapEl = null;
    womanWrapEl = null;
    handsWrapEl = null;
    dividerEl = null;
  }

  function createWisp(w, h, randomY) {
    return {
      x: Math.random() * w * 0.9,
      y: randomY ? Math.random() * h : h + 12 + Math.random() * 24,
      vx: 0.25 + Math.random() * 0.45,
      vy: -(0.55 + Math.random() * 0.85),
      size: 18 + Math.random() * 28,
      alpha: 0.16 + Math.random() * 0.24,
      wobble: Math.random() * Math.PI * 2,
      hue: Math.random() > 0.35 ? '168,85,247' : '217,70,239'
    };
  }

  function initCanvases() {
    if (!spaceCanvas || !chakraCanvas || !sasukeWrapEl) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    spaceCanvas.width = Math.max(1, Math.floor(w * dpr));
    spaceCanvas.height = Math.max(1, Math.floor(h * dpr));
    sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const sw = Math.max(180, sidebarWidth || 248);
    // Main starfield across full window + dedicated rich cluster for upper-left sidebar area
    stars = [
      ...Array.from({ length: 90 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.5 + 0.4,
        vy: -(Math.random() * 0.08 + 0.02),
        vx: 0,
        a: Math.random() * 0.65 + 0.22,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.032 + 0.012,
        color: Math.random() > 0.78 ? '147,197,253' : (Math.random() > 0.45 ? '233,213,255' : '192,132,252'),
        upperSidebar: false
      })),
      ...Array.from({ length: 28 }, () => ({
        x: Math.random() * sw,
        y: Math.random() * (h * 0.55),
        r: Math.random() * 1.7 + 0.5,
        vy: -(Math.random() * 0.16 + 0.05),
        vx: (Math.random() - 0.5) * 0.10,
        a: Math.random() * 0.65 + 0.28,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.045 + 0.02,
        color: Math.random() > 0.65 ? '147,197,253' : '216,180,254',
        upperSidebar: true
      }))
    ];

    const cw = sasukeWrapEl.clientWidth || 235;
    const ch = sasukeWrapEl.clientHeight || 340;
    chakraCanvas.width = Math.max(1, Math.floor(cw * dpr));
    chakraCanvas.height = Math.max(1, Math.floor(ch * dpr));
    cCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    wisps = Array.from({ length: 20 }, () => createWisp(cw, ch, true));
  }

  function spawnMeteor() {
    const w = window.innerWidth;
    const inSidebar = sidebarVisible && Math.random() < 0.35;
    if (inSidebar) {
      meteors.push({
        x: 30 + Math.random() * Math.max(120, sidebarWidth - 30),
        y: 28 + Math.random() * 140,
        vx: -(1.8 + Math.random() * 1.4),
        vy: 1.2 + Math.random() * 0.9,
        life: 0.95
      });
    } else {
      meteors.push({
        x: sidebarWidth + Math.random() * Math.max(200, w - sidebarWidth),
        y: 36 + Math.random() * 140,
        vx: -(3.4 + Math.random() * 2.4),
        vy: 1.7 + Math.random() * 1.1,
        life: 1
      });
    }
  }

  function spawnBolt() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const inUpperSidebar = sidebarVisible && Math.random() < 0.35;
    const startX = inUpperSidebar
      ? 24 + Math.random() * Math.max(100, sidebarWidth - 48)
      : sidebarWidth + Math.random() * Math.max(180, w - sidebarWidth - 60);
    const startY = inUpperSidebar
      ? 45 + Math.random() * Math.max(100, h * 0.38)
      : 50 + Math.random() * Math.max(120, h - 120);
    const pts = [{ x: startX, y: startY }];
    let cx = startX, cy = startY;
    const segs = inUpperSidebar ? 4 + Math.floor(Math.random() * 3) : 5 + Math.floor(Math.random() * 4);
    const scale = inUpperSidebar ? 0.55 : 1;
    const dirX = (Math.random() - 0.5) * 34 * scale;
    const dirY = (Math.random() - 0.5) * 28 * scale;
    for (let i = 0; i < segs; i++) {
      cx += dirX + (Math.random() - 0.5) * 20 * scale;
      cy += dirY + (Math.random() - 0.5) * 18 * scale;
      pts.push({ x: cx, y: cy });
    }
    bolts.push({ pts, life: inUpperSidebar ? 0.85 : 1 });
  }

  function renderFrame() {
    if (!prefs.enabled || !fxLayerEl) {
      rafId = 0;
      return;
    }

    if (document.hidden) {
      rafId = requestAnimationFrame(renderFrame);
      return;
    }

    frameCount++;
    const p = findPreset(prefs.presetId);
    const fx = p.effects || {};
    const active = prefs.animate;
    const w = window.innerWidth;
    const h = window.innerHeight;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // 1. Space starfield + shooting stars + cosmic violet lightning
    if (sCtx && spaceCanvas) {
      const targetSW = Math.max(1, Math.floor(w * dpr));
      const targetSH = Math.max(1, Math.floor(h * dpr));
      if (spaceCanvas.width !== targetSW || spaceCanvas.height !== targetSH) {
        spaceCanvas.width = targetSW;
        spaceCanvas.height = targetSH;
        sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      sCtx.clearRect(0, 0, w, h);
      if (fx.stars !== false) {
        const sw = Math.max(180, sidebarWidth || 248);
        for (const s of stars) {
          if (active) {
            s.y += s.vy;
            s.x += (s.vx || 0);
            s.phase += s.speed;
            if (s.upperSidebar) {
              if (s.y < 8) { s.y = h * 0.55; s.x = Math.random() * sw; }
              if (s.x < 2) s.x = sw - 4;
              if (s.x > sw - 2) s.x = 4;
            } else if (s.y < -2) {
              s.y = h + 2;
              s.x = Math.random() * w;
            }
          }
          const a = s.a * (0.55 + 0.45 * Math.sin(s.phase));
          sCtx.beginPath();
          sCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          sCtx.fillStyle = `rgba(${s.color},${a.toFixed(2)})`;
          sCtx.fill();
        }
      }

      if (active) {
        if (fx.shootingStars && frameCount % 140 === 0) spawnMeteor();
        if (fx.lightning && frameCount % 80 === 0) spawnBolt();
      }

      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        if (active) { m.x += m.vx; m.y += m.vy; m.life -= 0.02; }
        if (m.life <= 0) { meteors.splice(i, 1); continue; }
        const grad = sCtx.createLinearGradient(m.x, m.y, m.x - m.vx * 9, m.y - m.vy * 9);
        grad.addColorStop(0, `rgba(243,232,255,${(m.life * 0.92).toFixed(2)})`);
        grad.addColorStop(0.5, `rgba(192,132,252,${(m.life * 0.48).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(147,51,234,0)');
        sCtx.strokeStyle = grad;
        sCtx.lineWidth = 1.6;
        sCtx.beginPath();
        sCtx.moveTo(m.x, m.y);
        sCtx.lineTo(m.x - m.vx * 9, m.y - m.vy * 9);
        sCtx.stroke();
      }

      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        if (active) b.life -= 0.032;
        if (b.life <= 0) { bolts.splice(i, 1); continue; }
        sCtx.save();
        sCtx.strokeStyle = `rgba(216,180,254,${(b.life * 0.56).toFixed(2)})`;
        sCtx.shadowColor = 'rgba(168,85,247,0.95)';
        sCtx.shadowBlur = 10;
        sCtx.lineWidth = 1.2;
        sCtx.beginPath();
        b.pts.forEach((pt, idx) => idx === 0 ? sCtx.moveTo(pt.x, pt.y) : sCtx.lineTo(pt.x, pt.y));
        sCtx.stroke();
        sCtx.restore();
      }
    }

    // 2. Susanoo rising diagonal chakra flames/smoke wisps
    if (cCtx && chakraCanvas && sasukeWrapEl && sidebarVisible) {
      const cw = sasukeWrapEl.clientWidth || 235;
      const ch = sasukeWrapEl.clientHeight || 340;
      const targetCW = Math.max(1, Math.floor(cw * dpr));
      const targetCH = Math.max(1, Math.floor(ch * dpr));
      if (chakraCanvas.width !== targetCW || chakraCanvas.height !== targetCH) {
        chakraCanvas.width = targetCW;
        chakraCanvas.height = targetCH;
        cCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        wisps = Array.from({ length: 20 }, () => createWisp(cw, ch, true));
      }
      cCtx.clearRect(0, 0, cw, ch);
      if (fx.chakraFlames !== false && prefs.sasukeOpacity > 0) {
        for (let i = 0; i < wisps.length; i++) {
          const wisp = wisps[i];
          if (active) {
            wisp.wobble += 0.04;
            wisp.x += wisp.vx + Math.sin(wisp.wobble) * 0.35;
            wisp.y += wisp.vy;
            if (wisp.y < -wisp.size || wisp.x > cw + wisp.size) {
              wisps[i] = createWisp(cw, ch, false);
              continue;
            }
          }
          const fade = Math.max(0, Math.min(1, wisp.y / ch)) * wisp.alpha;
          const g = cCtx.createRadialGradient(wisp.x, wisp.y, 1, wisp.x, wisp.y, wisp.size);
          g.addColorStop(0, `rgba(243,232,255,${(fade * 0.72).toFixed(2)})`);
          g.addColorStop(0.4, `rgba(${wisp.hue},${fade.toFixed(2)})`);
          g.addColorStop(1, `rgba(${wisp.hue},0)`);
          cCtx.fillStyle = g;
          cCtx.beginPath();
          cCtx.ellipse(wisp.x, wisp.y, wisp.size * 0.65, wisp.size * 1.15, -0.35, 0, Math.PI * 2);
          cCtx.fill();
        }
      }
    }

    rafId = requestAnimationFrame(renderFrame);
  }

  function applyTheme() {
    let styleEl = document.getElementById(STYLE_ID);
    const preset = findPreset(prefs.presetId);

    if (!prefs.enabled) {
      if (styleEl) styleEl.remove();
      removeFxLayer();
      updateControlsUI();
      return;
    }

    detectSidebarWidth();

    // Always inject stylesheet FIRST before mounting FX layer so canvas measures real styled dimensions
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = STYLE_ID;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = buildThemeCss(preset);

    const wasMissing = !fxLayerEl || !fxLayerEl.isConnected;
    ensureFxLayer();
    if (wasMissing) {
      requestAnimationFrame(() => {
        if (prefs.enabled) initCanvases();
      });
    }

    if (fxLayerEl) {
      fxLayerEl.classList.toggle('st-paused', !prefs.animate);
      if (!prefs.animate) {
        if (sasukeWrapEl) sasukeWrapEl.style.transform = 'translate3d(0,0,0)';
        if (womanWrapEl) womanWrapEl.style.transform = 'translate3d(0,0,0)';
        if (handsWrapEl) handsWrapEl.style.transform = 'translate3d(0,0,0)';
      }
    }

    syncTitleBar(true, preset);
    updateControlsUI();

    if (!rafId) {
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  function showToast(msg) {
    if (!shadow) return;
    const toast = shadow.getElementById('st-toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('visible'), 1800);
  }

  function toggleThemeEnabled() {
    prefs.enabled = !prefs.enabled;
    savePrefs();
    applyTheme();
    showToast(prefs.enabled ? 'Susanoo Theme: ON (Alt+Shift+T)' : 'Susanoo Theme: OFF (Alt+Shift+T)');
  }

  function updateControlsUI() {
    if (!shadow) return;
    const pillDot = shadow.getElementById('st-pill-dot');
    const pillState = shadow.getElementById('st-pill-state');
    const toggleBtn = shadow.getElementById('st-btn-toggle');
    const animCheck = shadow.getElementById('st-anim');
    const divCheck = shadow.getElementById('st-divider');
    const bgRange = shadow.getElementById('st-bg-scale');
    const blurRange = shadow.getElementById('st-blur');
    const sasukeRange = shadow.getElementById('st-sasuke');
    const panel = shadow.getElementById('st-panel');

    if (pillDot) pillDot.classList.toggle('on', prefs.enabled);
    if (pillState) pillState.textContent = prefs.enabled ? 'ON' : 'OFF';
    if (toggleBtn) {
      toggleBtn.textContent = prefs.enabled ? 'Matikan Tema (Alt+Shift+T)' : 'Aktifkan Tema (Alt+Shift+T)';
      toggleBtn.classList.toggle('active', prefs.enabled);
    }
    if (animCheck) animCheck.checked = prefs.animate;
    if (divCheck) divCheck.checked = prefs.showDivider;
    if (bgRange) {
      bgRange.value = String(prefs.bgScale);
      shadow.getElementById('st-bg-val').textContent = prefs.bgScale + '%';
    }
    if (blurRange) {
      blurRange.value = String(prefs.blurPx);
      shadow.getElementById('st-blur-val').textContent = prefs.blurPx + 'px';
    }
    if (sasukeRange) {
      sasukeRange.value = String(prefs.sasukeOpacity);
      shadow.getElementById('st-sasuke-val').textContent = prefs.sasukeOpacity + '%';
    }
    if (panel) panel.classList.toggle('open', panelOpen);

    shadow.querySelectorAll('.st-preset-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.id === prefs.presetId);
    });
  }

  function mountControls() {
    if (document.getElementById(CONTROLS_ID)) return;
    controlsHost = document.createElement('div');
    controlsHost.id = CONTROLS_ID;
    // Dock neatly in top-right empty titlebar space so composer Send button is never blocked
    controlsHost.style.cssText = 'position:fixed;top:6px;right:116px;z-index:2147483640;-webkit-app-region:no-drag;font-family:system-ui,-apple-system,sans-serif;';
    shadow = controlsHost.attachShadow({ mode: 'open' });

    const presetButtonsHtml = PRESETS.map(p => `
      <button class="st-preset-item" data-id="${p.id}" title="${p.description || ''}">
        <span class="st-swatches">
          <i style="background:${p.colors.bgB}"></i>
          <i style="background:${p.colors.accent}"></i>
          <i style="background:${p.colors.accent2}"></i>
        </span>
        <span class="st-pname">${p.name}</span>
      </button>
    `).join('');

    shadow.innerHTML = `
      <style>
        * { box-sizing: border-box; -webkit-app-region: no-drag; }
        .st-bar {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .st-pill {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 4px 9px;
          border-radius: 999px;
          background: rgba(14, 8, 28, 0.88);
          border: 1px solid rgba(192, 132, 252, 0.34);
          color: #f3e8ff;
          font-size: 11px;
          font-weight: 500;
          cursor: pointer;
          backdrop-filter: blur(8px);
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.4);
          transition: border-color 0.2s, transform 0.15s;
        }
        .st-pill:hover {
          border-color: rgba(192, 132, 252, 0.75);
        }
        .st-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #6b7280;
          transition: background 0.2s, box-shadow 0.2s;
        }
        .st-dot.on {
          background: #c084fc;
          box-shadow: 0 0 8px #c084fc;
        }
        .st-panel {
          display: none;
          position: absolute;
          right: 0;
          top: 32px;
          width: 268px;
          padding: 12px;
          border-radius: 12px;
          background: rgba(10, 6, 20, 0.96);
          border: 1px solid rgba(168, 85, 247, 0.38);
          color: #f3e8ff;
          backdrop-filter: blur(12px);
          box-shadow: 0 12px 32px rgba(0, 0, 0, 0.7);
          font-size: 12px;
        }
        .st-panel.open { display: block; }
        .st-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 10px;
          padding-bottom: 8px;
          border-bottom: 1px solid rgba(168, 85, 247, 0.2);
          font-weight: 600;
          font-size: 12px;
        }
        .st-badge {
          font-size: 10px;
          padding: 2px 6px;
          border-radius: 999px;
          background: rgba(147, 51, 234, 0.25);
          border: 1px solid rgba(192, 132, 252, 0.3);
          color: #e9d5ff;
        }
        .st-toggle-main {
          width: 100%;
          padding: 7px 10px;
          border-radius: 8px;
          border: 1px solid rgba(192, 132, 252, 0.35);
          background: rgba(147, 51, 234, 0.16);
          color: #f3e8ff;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
          margin-bottom: 10px;
        }
        .st-toggle-main.active {
          background: linear-gradient(135deg, #7e22ce, #a855f7);
          border-color: rgba(216, 180, 254, 0.6);
        }
        .st-sec-title {
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: #a78bfa;
          margin: 8px 0 6px;
        }
        .st-presets {
          display: flex;
          flex-direction: column;
          gap: 4px;
          max-height: 150px;
          overflow-y: auto;
        }
        .st-preset-item {
          display: flex;
          align-items: center;
          gap: 8px;
          width: 100%;
          padding: 6px 8px;
          border-radius: 7px;
          border: 1px solid transparent;
          background: rgba(255, 255, 255, 0.03);
          color: #e9d5ff;
          font-size: 11px;
          text-align: left;
          cursor: pointer;
        }
        .st-preset-item:hover { background: rgba(168, 85, 247, 0.15); }
        .st-preset-item.active {
          background: rgba(147, 51, 234, 0.28);
          border-color: rgba(192, 132, 252, 0.55);
          font-weight: 600;
        }
        .st-swatches { display: inline-flex; gap: 3px; }
        .st-swatches i {
          display: inline-block;
          width: 9px;
          height: 9px;
          border-radius: 50%;
          border: 1px solid rgba(255,255,255,0.25);
        }
        .st-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-top: 7px;
          font-size: 11px;
          color: #d8b4fe;
        }
        .st-row input[type="range"] {
          width: 110px;
          accent-color: #a855f7;
        }
        .st-row label {
          display: flex;
          align-items: center;
          gap: 6px;
          cursor: pointer;
        }
        .st-foot {
          margin-top: 10px;
          padding-top: 7px;
          border-top: 1px solid rgba(168, 85, 247, 0.18);
          font-size: 10px;
          color: #a78bfa;
          display: flex;
          justify-content: space-between;
        }
        .st-toast {
          position: fixed;
          right: 18px;
          top: 44px;
          padding: 7px 12px;
          border-radius: 8px;
          background: rgba(12, 7, 24, 0.94);
          border: 1px solid rgba(192, 132, 252, 0.55);
          color: #f3e8ff;
          font-size: 11px;
          font-weight: 500;
          opacity: 0;
          transform: translateY(-6px);
          pointer-events: none;
          transition: opacity 0.2s, transform 0.2s;
        }
        .st-toast.visible {
          opacity: 1;
          transform: translateY(0);
        }
      </style>

      <div id="st-toast" class="st-toast"></div>

      <div class="st-bar">
        <button id="st-quick-power" class="st-pill" title="Toggle Tema ON/OFF (Alt+Shift+T)">
          <span id="st-pill-dot" class="st-dot"></span>
          <span id="st-pill-state">ON</span>
        </button>
        <button id="st-open-panel" class="st-pill" title="Pengaturan & Preset Tema (Alt+Shift+P)">
          ✦ Tema
        </button>
      </div>

      <div id="st-panel" class="st-panel">
        <div class="st-head">
          <span>Susanoo Theme</span>
          <span class="st-badge">Offline</span>
        </div>

        <button id="st-btn-toggle" class="st-toggle-main"></button>

        <div class="st-sec-title">Preset Warna (presets.json)</div>
        <div class="st-presets">${presetButtonsHtml}</div>

        <div class="st-sec-title">Pengaturan Visual</div>
        <div class="st-row">
          <span>Latar</span>
          <input id="st-bg-scale" type="range" min="0" max="160" />
          <span id="st-bg-val" style="width:34px;text-align:right">100%</span>
        </div>
        <div class="st-row">
          <span>Sasuke</span>
          <input id="st-sasuke" type="range" min="0" max="100" />
          <span id="st-sasuke-val" style="width:34px;text-align:right">92%</span>
        </div>
        <div class="st-row">
          <span>Blur</span>
          <input id="st-blur" type="range" min="0" max="18" />
          <span id="st-blur-val" style="width:34px;text-align:right">3px</span>
        </div>
        <div class="st-row">
          <label><input id="st-anim" type="checkbox" /> Animasi</label>
          <label><input id="st-divider" type="checkbox" /> Garis Bintang</label>
        </div>

        <div class="st-foot">
          <span>Alt+Shift+T: On/Off</span>
          <span>Alt+Shift+P: Panel</span>
        </div>
      </div>
    `;

    document.body.appendChild(controlsHost);

    shadow.getElementById('st-quick-power').addEventListener('click', toggleThemeEnabled);
    shadow.getElementById('st-btn-toggle').addEventListener('click', toggleThemeEnabled);
    shadow.getElementById('st-open-panel').addEventListener('click', () => {
      panelOpen = !panelOpen;
      updateControlsUI();
    });

    shadow.querySelectorAll('.st-preset-item').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = findPreset(btn.dataset.id);
        prefs.presetId = p.id;
        prefs.blurPx = p.effects.blurPx ?? 3;
        prefs.sasukeOpacity = Math.round((p.effects.sasukeOpacity ?? 0.92) * 100);
        prefs.bgScale = 100;
        prefs.enabled = true;
        savePrefs();
        applyTheme();
        showToast('Preset: ' + p.name);
      });
    });

    shadow.getElementById('st-bg-scale').addEventListener('input', (e) => {
      prefs.bgScale = Number(e.target.value);
      savePrefs();
      applyTheme();
    });

    shadow.getElementById('st-sasuke').addEventListener('input', (e) => {
      prefs.sasukeOpacity = Number(e.target.value);
      savePrefs();
      applyTheme();
    });

    shadow.getElementById('st-blur').addEventListener('input', (e) => {
      prefs.blurPx = Number(e.target.value);
      savePrefs();
      applyTheme();
    });

    shadow.getElementById('st-anim').addEventListener('change', (e) => {
      prefs.animate = e.target.checked;
      savePrefs();
      applyTheme();
    });

    shadow.getElementById('st-divider').addEventListener('change', (e) => {
      prefs.showDivider = e.target.checked;
      savePrefs();
      applyTheme();
    });

    updateControlsUI();
  }

  function bindEvents() {
    // Global keyboard shortcuts: Alt+Shift+T (On/Off) and Alt+Shift+P (Preset Panel)
    window.addEventListener('keydown', (e) => {
      if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey) {
        const k = (e.key || '').toLowerCase();
        if (k === 't') {
          e.preventDefault();
          toggleThemeEnabled();
        } else if (k === 'p') {
          e.preventDefault();
          panelOpen = !panelOpen;
          updateControlsUI();
        }
      }
    }, true);

    // Subtle multi-layer mouse parallax
    window.addEventListener('mousemove', (e) => {
      if (!prefs.enabled || !prefs.animate || !fxLayerEl) return;
      const nx = e.clientX / Math.max(1, window.innerWidth) - 0.5;
      const ny = e.clientY / Math.max(1, window.innerHeight) - 0.5;
      if (sasukeWrapEl) sasukeWrapEl.style.transform = `translate3d(${(nx * 9).toFixed(1)}px, ${(ny * 7).toFixed(1)}px, 0)`;
      if (womanWrapEl) womanWrapEl.style.transform = `translate3d(${(-nx * 10).toFixed(1)}px, ${(-ny * 7).toFixed(1)}px, 0)`;
      if (handsWrapEl) handsWrapEl.style.transform = `translate3d(${(-nx * 6).toFixed(1)}px, ${(-ny * 4).toFixed(1)}px, 0)`;
    }, { passive: true });

    window.addEventListener('resize', () => {
      if (!prefs.enabled) return;
      detectSidebarWidth();
      initCanvases();
    }, { passive: true });
  }

  function boot() {
    if (!document.body || !document.head) {
      window.addEventListener('DOMContentLoaded', boot, { once: true });
      return;
    }
    mountControls();
    bindEvents();
    applyTheme();
    // Re-sync sidebar width as React mounts or when sidebar is toggled
    setTimeout(() => { if (prefs.enabled) detectSidebarWidth(); }, 800);
    setTimeout(() => { if (prefs.enabled) detectSidebarWidth(); }, 2500);
    setInterval(() => { if (prefs.enabled && !document.hidden) detectSidebarWidth(); }, 2000);
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
