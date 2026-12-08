// A fixed layout coordinate system; viewport resizing only changes the camera.
export const NETWORK_LAYOUT_SIZE = Object.freeze({ width: 1000, height: 600 });

export function resizeCenteredView(view, previous, next, oldProjection, newProjection, clampScale = s => s) {
  if (!previous?.width || !previous?.height || !next?.width || !next?.height) return view;
  if (previous.width === next.width && previous.height === next.height) return view;
  const fallback = { ...view, tx: view.tx + (next.width - previous.width) / 2, ty: view.ty + (next.height - previous.height) / 2 };
  if (!(view.scale > 0) || !oldProjection || !newProjection) return fallback;
  const oldPoint = [(previous.width / 2 - view.tx) / view.scale, (previous.height / 2 - view.ty) / view.scale];
  const geographicCenter = oldProjection.invert(oldPoint);
  const point = geographicCenter && newProjection(geographicCenter);
  if (!point?.every(Number.isFinite)) return fallback;
  const scale = clampScale(view.scale * oldProjection.scale() / newProjection.scale());
  if (!Number.isFinite(scale) || scale <= 0) return fallback;
  return { ...view, scale, tx: next.width / 2 - point[0] * scale, ty: next.height / 2 - point[1] * scale };
}

// Only the displayed width is constrained by temporary viewport changes.
export function clampInspectorWidth(preferred, available, { min = 340, max = 680, remainder = 520 } = {}) {
  const ceiling = Math.min(max, Math.max(min, available - remainder));
  return Math.max(min, Math.min(ceiling, Math.round(preferred)));
}
