// Soft Edge Probe 0.1.0 — app-scoped Jinsb tweak for Settings.
// Forces UIKit scroll-edge effects to UIScrollEdgeEffectStyle.softStyle.
// This is deliberately limited to the target app in package.json.

const edgeGetters = [
  ["top", "topEdgeEffect"],
  ["bottom", "bottomEdgeEffect"],
  ["left", "leftEdgeEffect"],
  ["right", "rightEdgeEffect"]
];

let enabled = true;
let softStyle = null;
let setterHookInstalled = false;
let moveHookInstalled = false;
let retryTimer = null;
let installAttempts = 0;
let hasScanned = false;
const originals = new Map();

function hasInstanceMethod(targetClass, selector) {
  try {
    return !!targetClass.call("instancesRespondToSelector:", selector);
  } catch (_) {
    return false;
  }
}

function styleDescription(style) {
  try { return String(style); } catch (_) { return "<unavailable>"; }
}

function isSoft(style) {
  if (!style || !softStyle) return false;
  try {
    if (style.isEqual_(softStyle)) return true;
  } catch (_) {}
  return styleDescription(style) === styleDescription(softStyle);
}

function remember(effect) {
  try {
    const key = String(effect);
    if (!originals.has(key)) originals.set(key, { effect: effect, style: effect.style() });
  } catch (error) {
    log("[SoftEdgeProbe] could not read original edge style:", String(error));
  }
}

function setEffectSoft(effect) {
  if (!effect || !enabled || !softStyle) return false;
  try {
    remember(effect);
    const current = effect.style();
    if (!isSoft(current)) effect.setStyle_(softStyle);
    return isSoft(effect.style());
  } catch (error) {
    log("[SoftEdgeProbe] edge style write failed:", String(error));
    return false;
  }
}

function applyToScrollView(scrollView) {
  if (!scrollView || !enabled) return { found: 0, soft: 0 };
  let found = 0;
  let soft = 0;
  for (const edge of edgeGetters) {
    try {
      const getter = edge[1];
      if (!scrollView.respondsToSelector_(getter)) continue;
      const effect = scrollView[getter]();
      if (!effect) continue;
      found++;
      if (setEffectSoft(effect)) soft++;
    } catch (_) {}
  }
  return { found: found, soft: soft };
}

function scanExistingScrollViews(reason) {
  if (!enabled || !softStyle) return;
  let scrollViews = [];
  try { scrollViews = views("UIScrollView"); } catch (error) {
    log("[SoftEdgeProbe] views(UIScrollView) failed:", String(error));
    return;
  }
  let edgeCount = 0;
  let softCount = 0;
  for (const scrollView of scrollViews) {
    const result = applyToScrollView(scrollView);
    edgeCount += result.found;
    softCount += result.soft;
  }
  log("[SoftEdgeProbe] scan", reason, "scrollViews:", scrollViews.length,
      "edgeEffects:", edgeCount, "confirmedSoft:", softCount);
}

function styleSetterHook(self, orig, requestedStyle) {
  if (!enabled || !softStyle) return orig(requestedStyle);
  remember(self);
  return orig(softStyle);
}

function didMoveToWindowHook(self, orig) {
  const result = orig();
  if (enabled) applyToScrollView(self);
  return result;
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

function installHooks() {
  installAttempts++;
  if (!resolveSoftStyle()) {
    if (installAttempts === 1 || installAttempts % 10 === 0)
      log("[SoftEdgeProbe] waiting for UIScrollEdgeEffectStyle; attempt", installAttempts);
    return false;
  }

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
        "softStyle:", styleDescription(softStyle));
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
  for (const entry of originals.values()) {
    try {
      entry.effect.setStyle_(entry.style);
      restored++;
    } catch (_) {}
  }
  originals.clear();
  log("[SoftEdgeProbe] disabled; restored captured styles:", restored);
}

function stopRetrying() {
  if (!retryTimer) return;
  try { retryTimer(); } catch (_) {}
  retryTimer = null;
}

function startProbe() {
  const wasScanned = hasScanned;
  enabled = true;
  log("[SoftEdgeProbe] starting in app process; bundle target: com.apple.Preferences; iOS:", device.system,
      "model:", device.model);
  if (installHooks()) stopRetrying();
  else if (!retryTimer) retryTimer = every(1, () => { if (installHooks()) stopRetrying(); });
  if (wasScanned) scanExistingScrollViews("re-enabled");
}

onSwitch(on => {
  if (on) startProbe();
  else {
    restoreOriginalStyles();
    stopRetrying();
  }
});

startProbe();
