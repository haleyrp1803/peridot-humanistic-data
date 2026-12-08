// Native fullscreen ownership is determined by the browser, not optimistic UI state.
export function fullscreenSnapshot(doc, target) {
  const active = Boolean(target && doc?.fullscreenElement === target);
  return {
    active,
    available: active || Boolean(target && doc?.fullscreenEnabled !== false
      && typeof target.requestFullscreen === 'function'
      && typeof doc?.exitFullscreen === 'function'
      && !doc?.fullscreenElement),
  };
}

export async function toggleWorkspaceFullscreen(doc, target) {
  const { active, available } = fullscreenSnapshot(doc, target);
  if (active) {
    await doc.exitFullscreen();
    return;
  }
  if (!available) throw new Error('Fullscreen is unavailable in this browser or context.');
  await target.requestFullscreen();
}
