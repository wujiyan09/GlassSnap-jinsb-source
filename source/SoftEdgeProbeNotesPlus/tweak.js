// Soft Edge Probe 0.1.0 — app-scoped Jinsb tweak for Notes+ (notes.singingfish).
// Forces UIKit scroll-edge effects to UIScrollEdgeEffectStyle.softStyle by default.
// Optional (default OFF): attempts private _photosStyle / _messagesStyle factories
// (from SoftEdgeKit research) to restore visible edge blur on iPadOS 27.0.1.
// Does NOT alter toolbar background colors or text colors to avoid dark-mode legibility regressions.

const targetBundle = "notes.singingfish";
const blurFallbackPref = "experimentalBlurFallback";
const privateStyleSelectors = ["_photosStyle", "_messagesStyle"];
const edgeGetters = [
  ["top", "topEdgeEffect"],
  ["bottom", "bottomEdgeEffect"],
  ["left", "leftEdgeEffect"],
  ["right", "rightEdgeEffect"]
];

let enabled = true;
let softStyle = null;
let privateBlurStyle = null;
let privateBlurName = null;
let activeStyle = null;
let activeStyleName = "none";
let blurFallbackChecked = false;
let lastBlurFallbackPref = false;
let setterHookInstalled = false;
let moveHookInstalled = false;
let retryTimer = null;
let installAttempts = 0;
let hasScanned = false;
let overrideLogCount = 0;
const originals = new Map();

function hasInstanceMethod(targetClass, selector) {
  try {
    return !!targetClass.call("instancesRespondToSelector:", selector);
  } catch (_) {
    return false;
  }
}

function hasClassMethod(targetClass, selector) {
  try {
    return !!targetClass.call("respondsToSelector:", selector);
  } catch (_) {
    return false;
  }
}

function styleDescription(style) {
  if (!style) return "<null>";
  try { return String(style); } catch (_) { return "<unavailable>"; }
}

function isSameStyle(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  try {
    if (a.isEqual_(b)) return true;
  } catch (_) {}
  return styleDescription(a) === styleDescription(b);
}

function isBlurFallbackEnabled() {
  try {
    return !!pref(blurFallbackPref);
  } catch (_) {
    return false;
  }
}

function remember(effect, fallbackStyle) {
  try {
    const key = String(effect);
    if (!originals.has(key)) {
      let original = fallbackStyle;
      try {
        const current = effect.style();
        if (current !== null && current !== undefined) original = current;
      } catch (_) {}
      originals.set(key, { effect: effect, style: original });
    }
  } catch (error) {
    log("[SoftEdgeProbe] could not read original edge style:", String(error));
  }
}

function resolveSoftStyle() {
  try {
    const styleClass = cls("UIScrollEdgeEffectStyle");
    if (!styleClass) return false;
    softStyle = styleClass.softStyle();
    return !!softStyle;
  } catch (error) {
    log("[SoftEdgeProbe] UIScrollEdgeEffectStyle.softStyle lookup failed:", String(error));
    return false;
  }
}

function resolvePrivateBlurStyle(forceCheck) {
  if (blurFallbackChecked && !forceCheck) return !!privateBlurStyle;
  blurFallbackChecked = true;
  privateBlurStyle = null;
  privateBlurName = null;

  let styleClass = null;
  try {
    styleClass = cls("UIScrollEdgeEffectStyle");
  } catch (error) {
    log("[SoftEdgeProbe] private blur lookup failed to get class:", String(error));
    return false;
  }
  if (!styleClass) {
    log("[SoftEdgeProbe] private blur lookup skipped: UIScrollEdgeEffectStyle not loaded");
    return false;
  }

  for (const selector of privateStyleSelectors) {
    try {
      const supported = hasClassMethod(styleClass, selector);
      log("[SoftEdgeProbe] private selector probe:", selector, "responds:", supported);
      if (!supported) continue;
      const candidate = styleClass.call(selector);
      if (candidate) {
        privateBlurStyle = candidate;
        privateBlurName = selector;
        log("[SoftEdgeProbe] private blur style resolved:", selector, "desc:", styleDescription(candidate));
        return true;
      }
      log("[SoftEdgeProbe] private selector returned nil:", selector);
    } catch (error) {
      log("[SoftEdgeProbe] private selector call failed:", selector, String(error));
    }
  }

  log("[SoftEdgeProbe] no private blur selector available; falling back to public .soft");
  return false;
}

function updateActiveStyle(reason, forcePrivateProbe) {
  const wantFallback = isBlurFallbackEnabled();
  lastBlurFallbackPref = wantFallback;

  if (!softStyle) resolveSoftStyle();

  if (wantFallback) {
    resolvePrivateBlurStyle(!!forcePrivateProbe);
    if (privateBlurStyle) {
      activeStyle = privateBlurStyle;
      activeStyleName = privateBlurName;
    } else if (softStyle) {
      activeStyle = softStyle;
      activeStyleName = "softStyle (fallback)";
    } else {
      activeStyle = null;
      activeStyleName = "none";
    }
  } else if (softStyle) {
    activeStyle = softStyle;
    activeStyleName = "softStyle";
  } else {
    activeStyle = null;
    activeStyleName = "none";
  }

  log("[SoftEdgeProbe] active style updated;", "reason:", reason,
      "experimentalBlurFallback:", wantFallback,
      "activeStyle:", activeStyleName,
      "desc:", styleDescription(activeStyle));
  return !!activeStyle;
}

function applyStyleToEffect(effect) {
  if (!effect || !enabled || !activeStyle) return { updated: false, confirmed: false };
  try {
    remember(effect, null);
    const current = effect.style();
    let updated = false;
    if (!isSameStyle(current, activeStyle)) {
      effect.setStyle_(activeStyle);
      updated = true;
    }
    const confirmed = isSameStyle(effect.style(), activeStyle);
    return { updated: updated, confirmed: confirmed };
  } catch (error) {
    log("[SoftEdgeProbe] edge style write failed:", String(error));
    return { updated: false, confirmed: false };
  }
}

function applyToScrollView(scrollView) {
  if (!scrollView || !enabled || !activeStyle) return { found: 0, updated: 0, confirmed: 0 };
  let found = 0;
  let updated = 0;
  let confirmed = 0;
  for (const edge of edgeGetters) {
    try {
      const getter = edge[1];
      if (!scrollView.respondsToSelector_(getter)) continue;
      const effect = scrollView[getter]();
      if (!effect) continue;
      found++;
      const res = applyStyleToEffect(effect);
      if (res.updated) updated++;
      if (res.confirmed) confirmed++;
    } catch (_) {}
  }
  return { found: found, updated: updated, confirmed: confirmed };
}

function reapplyTrackedEffects(reason) {
  if (!enabled || !activeStyle) return;
  let updated = 0;
  let confirmed = 0;
  let failed = 0;
  for (const entry of originals.values()) {
    try {
      const current = entry.effect.style();
      if (!isSameStyle(current, activeStyle)) {
        entry.effect.setStyle_(activeStyle);
        updated++;
      }
      if (isSameStyle(entry.effect.style(), activeStyle)) confirmed++;
    } catch (_) {
      failed++;
    }
  }
  log("[SoftEdgeProbe] tracked reapply;", "reason:", reason,
      "tracked:", originals.size, "updated:", updated,
      "confirmed:", confirmed, "failed:", failed,
      "activeStyle:", activeStyleName);
}

function scanExistingScrollViews(reason) {
  if (!enabled || !activeStyle) return;
  let scrollViews = [];
  try {
    scrollViews = views("UIScrollView");
  } catch (error) {
    log("[SoftEdgeProbe] views(UIScrollView) failed:", String(error));
    return;
  }
  let edgeCount = 0;
  let updatedCount = 0;
  let confirmedCount = 0;
  for (const scrollView of scrollViews) {
    const result = applyToScrollView(scrollView);
    edgeCount += result.found;
    updatedCount += result.updated;
    confirmedCount += result.confirmed;
  }
  log("[SoftEdgeProbe] scan", reason,
      "scrollViews:", scrollViews.length,
      "edgeEffects:", edgeCount,
      "updated:", updatedCount,
      "confirmed:", confirmedCount,
      "activeStyle:", activeStyleName);
}

function styleSetterHook(self, orig, requestedStyle) {
  if (!enabled || !activeStyle) return orig(requestedStyle);
  remember(self, requestedStyle);
  if (!isSameStyle(requestedStyle, activeStyle) && overrideLogCount < 5) {
    overrideLogCount++;
    log("[SoftEdgeProbe] intercepted setStyle:; requested:", styleDescription(requestedStyle),
        "applied:", activeStyleName);
  }
  return orig(activeStyle);
}

function didMoveToWindowHook(self, orig) {
  const result = orig();
  if (enabled && activeStyle) applyToScrollView(self);
  return result;
}

function installHooks() {
  installAttempts++;
  if (!resolveSoftStyle()) {
    if (installAttempts === 1 || installAttempts % 10 === 0)
      log("[SoftEdgeProbe] waiting for UIScrollEdgeEffectStyle; attempt", installAttempts);
    return false;
  }

  updateActiveStyle(installAttempts === 1 ? "initial" : "retry", false);

  const effectClass = cls("UIScrollEdgeEffect");
  if (!setterHookInstalled && effectClass && hasInstanceMethod(effectClass, "setStyle:")) {
    setterHookInstalled = !!hook("UIScrollEdgeEffect", "setStyle:", styleSetterHook);
  }

  const scrollClass = cls("UIScrollView");
  if (!moveHookInstalled && scrollClass && hasInstanceMethod(scrollClass, "didMoveToWindow")) {
    moveHookInstalled = !!hook("UIScrollView", "didMoveToWindow", didMoveToWindowHook);
  }

  if (installAttempts === 1 || (setterHookInstalled && moveHookInstalled)) {
    log("[SoftEdgeProbe] hook status; setStyle:", setterHookInstalled,
        "UIScrollView.didMoveToWindow:", moveHookInstalled,
        "activeStyle:", activeStyleName,
        "experimentalBlurFallback:", isBlurFallbackEnabled());
  }

  if ((setterHookInstalled || moveHookInstalled) && !hasScanned) {
    scanExistingScrollViews("initial");
    hasScanned = true;
  }
  return setterHookInstalled && moveHookInstalled;
}

function restoreOriginalStyles() {
  enabled = false;
  let restored = 0;
  let failed = 0;
  for (const entry of originals.values()) {
    try {
      entry.effect.setStyle_(entry.style);
      restored++;
    } catch (_) {
      failed++;
    }
  }
  originals.clear();
  log("[SoftEdgeProbe] disabled; restored captured styles:", restored, "failed:", failed);
}

function stopRetrying() {
  if (!retryTimer) return;
  try { retryTimer(); } catch (_) {}
  retryTimer = null;
}

function startProbe() {
  const wasScanned = hasScanned;
  enabled = true;
  overrideLogCount = 0;
  log("[SoftEdgeProbe] starting in app process; bundle target:", targetBundle,
      "iOS:", device.system, "model:", device.model,
      "experimentalBlurFallback:", isBlurFallbackEnabled());
  if (installHooks()) stopRetrying();
  else if (!retryTimer) retryTimer = every(1, () => { if (installHooks()) stopRetrying(); });
  if (wasScanned) {
    reapplyTrackedEffects("re-enabled");
    scanExistingScrollViews("re-enabled");
  }
}

onPrefs(() => {
  const nowFallback = isBlurFallbackEnabled();
  if (!enabled) {
    lastBlurFallbackPref = nowFallback;
    log("[SoftEdgeProbe] pref changed while disabled; experimentalBlurFallback:", nowFallback);
    return;
  }
  const changed = nowFallback !== lastBlurFallbackPref;
  overrideLogCount = 0;
  updateActiveStyle(changed ? "preference toggled" : "preference refreshed", nowFallback);
  reapplyTrackedEffects("preference changed");
  scanExistingScrollViews("preference changed");
});

onSwitch(on => {
  if (on) startProbe();
  else {
    restoreOriginalStyles();
    stopRetrying();
  }
});

startProbe();
