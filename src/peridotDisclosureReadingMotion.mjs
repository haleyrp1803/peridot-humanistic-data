// One animation per reading viewport. Retargeting preserves the current
// interpolated position instead of cancelling and restarting native scrolling.
export function createReadingMotion({ requestFrame, cancelFrame, read, write, onFrame = () => {} }) {
  let frame = null, target = 0, position = 0, last = null, active = false;
  function stop() {
    if (frame !== null) cancelFrame(frame);
    frame = null; last = null; active = false;
  }
  function tick(now) {
    frame = null;
    if (!active) return;
    const dt = last === null ? 16 : Math.max(0, Math.min(50, now - last));
    last = now;
    // Time-based easing, independent of monitor refresh rate. Keep fractional
    // position internally because scrollTop can be rounded by the browser.
    position += (target - position) * (1 - Math.exp(-dt / 175));
    const settled = Math.abs(target - position) <= .5;
    if (settled) position = target;
    write(position); onFrame();
    if (settled) stop(); else frame = requestFrame(tick);
  }
  return {
    retarget(next, immediate = false) {
      if (!Number.isFinite(next)) return;
      target = next;
      if (immediate) { stop(); write(target); onFrame(); return; }
      if (!active) {
        position = read();
        if (Math.abs(target - position) <= .5) return;
        active = true; last = null; frame = requestFrame(tick);
      }
    },
    stop
  };
}

// Count distinct rendered lines across passage boundaries, not word events.
export function createReadingRhythm() {
  let previous = null, count = 0;
  return {
    reset() { previous = null; count = 0; },
    advance(id, start, force = false) {
      const key = `${id}:${start}`;
      if (force || previous === null) { previous = key; count = 0; return true; }
      if (key === previous) return false;
      previous = key;
      count++;
      if (count < 3) return false;
      count = 0; return true;
    }
  };
}
