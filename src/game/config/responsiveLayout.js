// Modular Responsive Layout & Mobile Orientation/Fullscreen State Controller (Stage 14)
// Classifies viewport into 'mobile-portrait' | 'mobile-landscape' | 'tablet' | 'desktop',
// detects mobile devices without affecting desktop, and observes visualViewport + ResizeObserver.

export function detectLayoutMode(w = window.innerWidth, h = window.innerHeight) {
  const portrait = h >= w;
  if (portrait && w <= 680) return 'mobile-portrait';
  if (!portrait && (h <= 540 || (w <= 940 && h <= 580))) return 'mobile-landscape';
  if (w <= 1080) return 'tablet';
  return 'desktop';
}

export function isCompactMobileLayout(mode = detectLayoutMode()) {
  return mode === 'mobile-portrait' || mode === 'mobile-landscape';
}

// Detect mobile devices reliably (phones in portrait or landscape, plus mobile DevTools emulation)
// Never classifies standard desktop viewports (>= 1024x600) as mobile!
export function isMobileDevice(w = window.innerWidth, h = window.innerHeight) {
  const minDim = Math.min(w, h);
  const maxDim = Math.max(w, h);
  const hasCoarsePointer =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  if (hasCoarsePointer && minDim <= 620) return true;
  if (minDim <= 540 && maxDim <= 960) return true;
  return false;
}

export function getOrientationState(w = window.innerWidth, h = window.innerHeight) {
  const docEl = typeof document !== 'undefined' ? document.documentElement : null;
  const isMobile = isMobileDevice(w, h);
  const isPortrait = h >= w;
  const isFullscreen =
    typeof document !== 'undefined' &&
    Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  const supportsFullscreen = Boolean(
    docEl && (typeof docEl.requestFullscreen === 'function' || typeof docEl.webkitRequestFullscreen === 'function')
  );
  const supportsOrientationLock = Boolean(
    typeof screen !== 'undefined' &&
      screen.orientation &&
      typeof screen.orientation.lock === 'function'
  );
  return {
    isMobile,
    isPortrait,
    isLandscape: !isPortrait,
    isFullscreen,
    supportsFullscreen,
    supportsOrientationLock,
    mode: detectLayoutMode(w, h),
  };
}

export function bindResponsiveLayout(onChange = null) {
  let current = detectLayoutMode();
  let lastSig = '';
  const apply = () => {
    const w = window.visualViewport ? Math.round(window.visualViewport.width) : window.innerWidth;
    const h = window.visualViewport ? Math.round(window.visualViewport.height) : window.innerHeight;
    const state = getOrientationState(w, h);
    document.body.dataset.layout = state.mode;
    document.documentElement.dataset.layout = state.mode;
    document.body.dataset.mobile = state.isMobile ? '1' : '0';
    const sig = `${state.mode}_${state.isMobile}_${state.isPortrait}_${state.isFullscreen}`;
    current = state.mode;
    if (sig !== lastSig) {
      lastSig = sig;
      if (onChange) onChange(state.mode, state);
    }
    return state;
  };
  apply();
  const handler = () => apply();
  window.addEventListener('resize', handler);
  window.addEventListener('orientationchange', handler);
  document.addEventListener('fullscreenchange', handler);
  document.addEventListener('webkitfullscreenchange', handler);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', handler);
  }
  let ro = null;
  if (typeof ResizeObserver === 'function' && document.documentElement) {
    ro = new ResizeObserver(handler);
    ro.observe(document.documentElement);
  }
  return {
    getMode: () => current,
    getState: () => getOrientationState(),
    refresh: apply,
    dispose: () => {
      window.removeEventListener('resize', handler);
      window.removeEventListener('orientationchange', handler);
      document.removeEventListener('fullscreenchange', handler);
      document.removeEventListener('webkitfullscreenchange', handler);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', handler);
      }
      if (ro) ro.disconnect();
    },
  };
}
