// GlassSnap Stage Manager Probe 0.1.0
// Read-only discovery for the native Stage Manager path. It installs no hooks and changes no windows.

function isIPad() {
  try {
    return String(device.model).toLowerCase().indexOf("ipad") !== -1;
  } catch (_) {
    return false;
  }
}

function relevantMethodSnippets(description) {
  const selectors = [
    "snapPositionToNearestEdgesIfNecessaryForSpace",
    "stageAreaForSpace",
    "layoutItemsForSpace",
    "SBChamoisOverlappingController",
    "SBContinuousExposeAutoLayoutController"
  ];
  const found = [];
  const lines = String(description).split(/\r?\n/);
  for (const line of lines) {
    if (!/snap|stageArea|layoutItems|resize|window/i.test(line)) continue;
    const compact = line.trim();
    if (compact && found.indexOf(compact) === -1) found.push(compact.slice(0, 320));
    if (found.length >= 20) break;
  }
  if (found.length) return found;

  const snippets = [];
  for (const selector of selectors) {
    const at = String(description).indexOf(selector);
    if (at >= 0) snippets.push(String(description).slice(Math.max(0, at - 100), Math.min(String(description).length, at + selector.length + 120)));
  }
  return snippets;
}

function inspectClass(name) {
  const target = cls(name);
  if (!target) {
    log("[GlassSnapSMProbe] class missing:", name);
    return;
  }

  try {
    const description = String(target._shortMethodDescription());
    const exact = [
      "snapPositionToNearestEdgesIfNecessaryForSpace:stageArea:configuration:",
      "stageAreaForSpace:",
      "layoutItemsForSpace:"
    ].filter(selector => description.indexOf(selector) !== -1);
    log("[GlassSnapSMProbe] class present:", name, "known selectors:", exact.length ? exact.join(" | ") : "none of the 3 reference selectors");
    for (const snippet of relevantMethodSnippets(description)) log("[GlassSnapSMProbe] method:", name, snippet);
  } catch (error) {
    log("[GlassSnapSMProbe] class present but method listing failed:", name, String(error));
  }
}

function report() {
  if (!isIPad()) {
    log("[GlassSnapSMProbe] skipped: this package targets iPad; model:", device.model);
    return;
  }

  log("[GlassSnapSMProbe] read-only discovery; iPadOS:", device.system, "model:", device.model);
  [
    "SBContinuousExposeAutoLayoutController",
    "SBChamoisOverlappingController",
    "SBFluidSwitcherItemContainer",
    "SBMainSwitcherWindow",
    "SBSwitcherChamoisSettings"
  ].forEach(inspectClass);
  log("[GlassSnapSMProbe] done; no hooks installed and no window/system state changed");
}

after(1, report);
