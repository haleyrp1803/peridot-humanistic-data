// Camera geometry only. Use the current spacing-transformed, time-filtered
// network, including disconnected components. Never mutate graph coordinates.
export function buildNetworkViewportTargets({ nodes, edges, width, height, tuning, showLabels, maxScale = 160 }) {
  if (!(width > 0 && height > 0)) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const include = (x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  };
  let radius = 0, labelLength = 0, count = 0;
  for (const node of nodes) {
    if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) continue;
    include(node.x, node.y); count++;
    radius = Math.max(radius, tuning.nodeMinRadius, (node.radius || 0) * tuning.nodeMultiplier);
    labelLength = Math.max(labelLength, String(node.label || '').length);
  }
  if (!count) return null;
  // Quadratic curves are contained in the convex hull of their control points.
  for (const edge of edges) {
    const p = typeof edge.path === 'string' ? edge.path.match(/[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?/gi)?.map(Number) : null;
    if (p?.length === 6) for (let i = 0; i < 6; i += 2) include(p[i], p[i+1]);
  }
  // At the target zoom clustering may differ from the current screen. Reserve
  // the largest possible cluster radius, including playback emphasis.
  if (count > 1 && tuning.clusteringEnabled !== false) radius = Math.max(radius, tuning.clusterMinRadius, 34 * tuning.clusterMultiplier);
  radius = radius * 1.2 + 2;
  const font = showLabels ? tuning.labelFontSize : 0;
  const labelExtra = showLabels ? labelLength + (count > 1 && tuning.clusteringEnabled !== false ? String(count).length + 2 : 0) : 0;
  const padX = Math.min(width * .45, Math.max(24, radius + 12, labelExtra * font * .30 + 12));
  const padY = Math.min(height * .45, Math.max(24, radius + (showLabels ? tuning.labelOffset + font + 3 : 0) + 12));
  const spanX = maxX - minX, spanY = maxY - minY;
  const centerX = minX + spanX / 2, centerY = minY + spanY / 2;
  const scale = Math.min(maxScale, spanX > 0 ? (width - 2 * padX) / spanX : Infinity, spanY > 0 ? (height - 2 * padY) / spanY : Infinity, spanX === 0 && spanY === 0 ? 2.15 : Infinity);
  if (!Number.isFinite(scale) || scale <= 0) return null;
  return { centerX, centerY, bounds: { minX, minY, maxX, maxY }, padX, padY, fit: centerNetworkViewport({centerX, centerY}, width, height, scale) };
}
export function centerNetworkViewport(target, width, height, scale) {
  if (!target || !Number.isFinite(scale) || scale <= 0) return null;
  return { scale, tx: width / 2 - target.centerX * scale, ty: height / 2 - target.centerY * scale };
}

// Only move when the active network exceeds its safe screen-space margins.
// During playback keep the current magnification unless zooming out is needed.
// Test an in-flight destination too, so rapid chronology ticks do not restart
// a camera transition whose destination already contains the new population.
export function buildNetworkFollowView(target, current, width, height) {
  if (!target || !current || !(current.scale > 0)) return null;
  const { minX, minY, maxX, maxY } = target.bounds;
  const tolerance = 2;
  if (minX * current.scale + current.tx >= target.padX - tolerance &&
      maxX * current.scale + current.tx <= width - target.padX + tolerance &&
      minY * current.scale + current.ty >= target.padY - tolerance &&
      maxY * current.scale + current.ty <= height - target.padY + tolerance) return null;
  return centerNetworkViewport(target, width, height, Math.min(current.scale, target.fit.scale));
}
