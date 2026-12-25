// Modular 4-Tier Responsive Layout Controller
// Classifies viewport deterministically into 'mobile-portrait' | 'mobile-landscape' | 'tablet' | 'desktop'
// and syncs `document.body.dataset.layout` so CSS and JS share one consistent source of truth.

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

export function bindResponsiveLayout(onChange = null) {
  let current = detectLayoutMode();
  const apply = () => {
    const next = detectLayoutMode(window.innerWidth, window.innerHeight);
    document.body.dataset.layout = next;
    document.documentElement.dataset.layout = next;
    if (next !== current) {
      current = next;
      if (onChange) onChange(next);
    }
    return next;
  };
  apply();
  const handler = () => apply();
  window.addEventListener('resize', handler);
  window.addEventListener('orientationchange', handler);
  return {
    getMode: () => current,
    refresh: apply,
    dispose: () => {
      window.removeEventListener('resize', handler);
      window.removeEventListener('orientationchange', handler);
    },
  };
}
