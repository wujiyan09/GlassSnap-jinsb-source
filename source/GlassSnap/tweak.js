// GlassSnap 0.1.1 — Jinsb source tweak for MilkyWayReborn windows.
// Wait for MilkyWay's SpringBoard class to load before registering hooks.

let active = true;
let targetVerified = false;
let hooksReady = false;
let installFailed = false;
let installAttempts = 0;
let retryTimer = null;
let liquidGlassUnavailableLogged = false;
const hookState = Object.create(null);
const glassByBar = new WeakMap();
const originalBarColors = new WeakMap();
const pairedWindows = new WeakMap();

const requiredSelectors = [
  "layoutSubviews",
  "titleBar",
  "titleBarPanAction:",
  "sizeChangePan:",
  "closeButtonAction:"
];

function isTargetIPad() {
  try {
    return String(device.model).toLowerCase().indexOf("ipad") !== -1;
  } catch (_) {
    return false;
  }
}

function classHasInstanceMethod(targetClass, selector) {
  try {
    return !!targetClass.call("instancesRespondToSelector:", selector);
  } catch (_) {
    return false;
  }
}

function rectOf(view, selector) {
  try {
    const value = view[selector]();
    if (value && value.length >= 4) return [Number(value[0]), Number(value[1]), Number(value[2]), Number(value[3])];
  } catch (_) {}
  return null;
}

function sameRect(a, b) {
  if (!a || !b) return false;
  return Math.abs(a[0] - b[0]) < 1 && Math.abs(a[1] - b[1]) < 1 &&
         Math.abs(a[2] - b[2]) < 1 && Math.abs(a[3] - b[3]) < 1;
}

function isSameHost(a, b) {
  try {
    const ah = a.superview();
    const bh = b.superview();
    if (!ah || !bh) return false;
    if (ah === bh) return true;
    return sameRect(rectOf(ah, "bounds"), rectOf(bh, "bounds"));
  } catch (_) {
    return false;
  }
}

function windowsFor(window) {
  try {
    return views("MWWindowView").filter(candidate => candidate !== window && isSameHost(candidate, window));
  } catch (_) {
    return [];
  }
}

function setFrame(window, rect) {
  try {
    window.setFrame_(rect);
    if (window.respondsToSelector_("layoutSubviews")) window.layoutSubviews();
  } catch (error) {
    log("GlassSnap: frame update failed", String(error));
  }
}

function applyGlass(window) {
  if (!active || !hooksReady || !targetVerified || !isTargetIPad() || !pref("glass")) return;
  try {
    if (!window.respondsToSelector_("titleBar")) return;
    const bar = window.titleBar();
    if (!bar || glassByBar.has(bar)) return;

    const glassClass = cls("UIGlassEffect");
    const effectViewClass = cls("UIVisualEffectView");
    if (!glassClass || !effectViewClass ||
        !classHasInstanceMethod(glassClass, "initWithStyle:") ||
        !classHasInstanceMethod(effectViewClass, "initWithEffect:")) {
      if (!liquidGlassUnavailableLogged) {
        liquidGlassUnavailableLogged = true;
        log("GlassSnap: titleBar is present, but Liquid Glass initializers are unavailable on this OS");
      }
      return;
    }

    // UIGlassEffect.Style.regular is the first enum case (raw value 0).
    const effect = glassClass.alloc().initWithStyle_(0);
    if (!effect) return;
    const glassView = effectViewClass.alloc().initWithEffect_(effect);
    if (!glassView) return;

    originalBarColors.set(bar, bar.backgroundColor());
    bar.setBackgroundColor_(cls("UIColor").clearColor());
    glassView.setFrame_(bar.bounds());
    glassView.setAutoresizingMask_(18); // flexible width | flexible height
    glassView.setUserInteractionEnabled_(false);
    bar.insertSubview_atIndex_(glassView, 0);
    glassByBar.set(bar, glassView);
  } catch (error) {
    if (!liquidGlassUnavailableLogged) {
      liquidGlassUnavailableLogged = true;
      log("GlassSnap: Liquid Glass could not be applied to the verified MilkyWay titleBar", String(error));
    }
  }
}

function removeGlass(window) {
  try {
    if (!window.respondsToSelector_("titleBar")) return;
    const bar = window.titleBar();
    if (!bar) return;
    const glassView = glassByBar.get(bar);
    if (glassView) {
      glassView.removeFromSuperview();
      glassByBar.delete(bar);
    }
    const oldColor = originalBarColors.get(bar);
    if (oldColor) bar.setBackgroundColor_(oldColor);
    originalBarColors.delete(bar);
  } catch (_) {}
}

function viewportFor(window) {
  try {
    const host = window.superview();
    const bounds = rectOf(host, "bounds");
    if (host && bounds && bounds[2] >= 600 && bounds[3] >= 600) return { host: host, bounds: bounds };
  } catch (_) {}
  return null;
}

function frameForZone(zone, bounds) {
  const x = bounds[0], y = bounds[1], width = bounds[2], height = bounds[3];
  const halfW = width / 2, halfH = height / 2;
  if (zone === "full") return [x, y, width, height];
  if (zone === "left") return [x, y, halfW, height];
  if (zone === "right") return [x + halfW, y, width - halfW, height];
  if (zone === "top") return [x, y, width, halfH];
  if (zone === "bottom") return [x, y + halfH, width, height - halfH];
  if (zone === "topLeft") return [x, y, halfW, halfH];
  if (zone === "topRight") return [x + halfW, y, width - halfW, halfH];
  if (zone === "bottomLeft") return [x, y + halfH, halfW, height - halfH];
  if (zone === "bottomRight") return [x + halfW, y + halfH, width - halfW, height - halfH];
  return null;
}

function zoneAt(point, bounds, distance) {
  const left = point[0] - bounds[0] <= distance;
  const right = bounds[0] + bounds[2] - point[0] <= distance;
  const top = point[1] - bounds[1] <= distance;
  const bottom = bounds[1] + bounds[3] - point[1] <= distance;
  if (top && left) return "topLeft";
  if (top && right) return "topRight";
  if (bottom && left) return "bottomLeft";
  if (bottom && right) return "bottomRight";
  if (top) return "full";
  if (bottom) return "bottom";
  if (left) return "left";
  if (right) return "right";
  return null;
}

function snapZone(window, gesture) {
  if (!active || !hooksReady || !isTargetIPad() || !pref("snap")) return;
  const viewport = viewportFor(window);
  if (!viewport) return;
  try {
    const point = gesture.locationInView_(viewport.host);
    if (!point || point.length < 2) return;
    const distance = Number(pref("snapDistance") || 28);
    const zone = zoneAt([Number(point[0]), Number(point[1])], viewport.bounds, distance);
    if (!zone) {
      magnetize(window, viewport, distance);
      return;
    }

    setFrame(window, frameForZone(zone, viewport.bounds));
    const oldMate = pairedWindows.get(window);
    if (oldMate) pairedWindows.delete(oldMate);
    pairedWindows.delete(window);

    if (pref("autoTilePair") && (zone === "left" || zone === "right")) {
      const peers = windowsFor(window);
      if (peers.length === 1) {
        const mate = peers[0];
        const mateZone = zone === "left" ? "right" : "left";
        setFrame(mate, frameForZone(mateZone, viewport.bounds));
        pairedWindows.set(window, mate);
        pairedWindows.set(mate, window);
      }
    }
  } catch (error) {
    log("GlassSnap: snap failed", String(error));
  }
}

function magnetize(window, viewport, distance) {
  if (!active || !hooksReady) return;
  const frame = rectOf(window, "frame");
  if (!frame) return;
  const bounds = viewport.bounds;
  let x = frame[0], y = frame[1];
  let bestX = distance + 1, bestY = distance + 1;

  const xEdges = [bounds[0], bounds[0] + bounds[2] - frame[2]];
  const yEdges = [bounds[1], bounds[1] + bounds[3] - frame[3]];
  const peers = windowsFor(window);
  for (const peer of peers) {
    const other = rectOf(peer, "frame");
    if (!other) continue;
    const verticalOverlap = frame[1] < other[1] + other[3] && frame[1] + frame[3] > other[1];
    const horizontalOverlap = frame[0] < other[0] + other[2] && frame[0] + frame[2] > other[0];
    if (verticalOverlap) {
      xEdges.push(other[0], other[0] + other[2] - frame[2], other[0] + other[2], other[0] - frame[2]);
    }
    if (horizontalOverlap) {
      yEdges.push(other[1], other[1] + other[3] - frame[3], other[1] + other[3], other[1] - frame[3]);
    }
  }

  for (const candidate of xEdges) {
    const delta = candidate - x;
    if (Math.abs(delta) < bestX) { bestX = Math.abs(delta); if (bestX <= distance) x = candidate; }
  }
  for (const candidate of yEdges) {
    const delta = candidate - y;
    if (Math.abs(delta) < bestY) { bestY = Math.abs(delta); if (bestY <= distance) y = candidate; }
  }
  if (x !== frame[0] || y !== frame[1]) setFrame(window, [x, y, frame[2], frame[3]]);
}

function synchronizeGlass() {
  if (!hooksReady || !targetVerified) return;
  try {
    for (const window of views("MWWindowView")) {
      if (active && pref("glass")) applyGlass(window);
      else removeGlass(window);
    }
  } catch (_) {}
}

function registerHook(key, selector, callback) {
  if (hookState[key] === true) return true;
  const installed = hook("MWWindowView", selector, callback);
  hookState[key] = !!installed;
  return hookState[key];
}

function layoutHook(self, orig) {
  const result = orig();
  if (active && hooksReady && pref("glass")) applyGlass(self);
  return result;
}

function titleBarPanHook(self, orig, gesture) {
  const result = orig(gesture);
  try {
    if (active && hooksReady && gesture.state() === 3) snapZone(self, gesture); // UIGestureRecognizerStateEnded
  } catch (_) {}
  return result;
}

function sizeChangePanHook(self, orig, gesture) {
  const result = orig(gesture);
  try {
    if (active && hooksReady && gesture.state() === 3 && pref("snap")) {
      const viewport = viewportFor(self);
      if (viewport) magnetize(self, viewport, Number(pref("snapDistance") || 28));
    }
  } catch (_) {}
  return result;
}

function closeButtonHook(self, orig, sender) {
  const mate = pairedWindows.get(self);
  const result = orig(sender);
  if (active && hooksReady && mate && pref("autoTilePair")) {
    pairedWindows.delete(self);
    pairedWindows.delete(mate);
    after(0.12, () => {
      try {
        const viewport = viewportFor(mate);
        if (viewport) setFrame(mate, viewport.bounds);
      } catch (_) {}
    });
  }
  return result;
}

function stopRetrying() {
  if (!retryTimer) return;
  try { retryTimer(); } catch (_) {}
  retryTimer = null;
}

function tryInstallHooks() {
  if (!active || hooksReady || installFailed) return;
  installAttempts++;

  const targetClass = cls("MWWindowView");
  if (!targetClass) {
    if (installAttempts === 1 || installAttempts % 10 === 0)
      log("GlassSnap: waiting for MilkyWay MWWindowView to load; retry", installAttempts);
    return;
  }

  const missing = requiredSelectors.filter(selector => !classHasInstanceMethod(targetClass, selector));
  if (missing.length) {
    if (installAttempts === 1 || installAttempts % 10 === 0)
      log("GlassSnap: MWWindowView exists; waiting for verified MilkyWay methods:", missing.join(", "));
    return;
  }
  targetVerified = true;

  const results = [
    registerHook("layout", "layoutSubviews", layoutHook),
    registerHook("drag", "titleBarPanAction:", titleBarPanHook),
    registerHook("resize", "sizeChangePan:", sizeChangePanHook),
    registerHook("close", "closeButtonAction:", closeButtonHook)
  ];
  if (!results.every(Boolean)) {
    installFailed = true;
    stopRetrying();
    log("GlassSnap: MilkyWay methods were found, but at least one hook failed; see the preceding Jinsb hook error");
    return;
  }

  hooksReady = true;
  log("GlassSnap: MilkyWay methods verified; drag, resize and titleBar hooks installed after", installAttempts, "check(s)");
  stopRetrying();
  synchronizeGlass();
}

onPrefs(() => synchronizeGlass());
onSwitch(on => {
  active = !!on;
  if (active) tryInstallHooks();
  synchronizeGlass();
});

retryTimer = every(1, tryInstallHooks);
tryInstallHooks();
after(1, () => log("GlassSnap 0.1.1 started; iPad:", isTargetIPad(), "iOS:", device.system, "waiting for MilkyWay if it is not loaded yet"));
