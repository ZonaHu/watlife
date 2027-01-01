// What to give up when the picture cannot keep up, one step at a time. It only ever acts on a device that stays slow.
const WAIT = 2.5; // seconds of slow frames before the next step

/** A browser that draws on the processor: no graphics card, or graphics acceleration is turned off. */
export const software = (name) => /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name || '');

export function rendererName(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}

/**
 * dpr: pixels drawn per CSS pixel at the start. floor: the least it may fall to.
 * size(dpr) applies a new one; ease(on) turns the costly effects down or back up.
 * First down to 1x, as soon as it is under 38 frames a second. Most ordinary monitors start there, so below 26 it goes
 * on: 0.75x, 0.5x, then the effects. A browser capped at 30, as in a phone's power saving mode, stays sharp.
 * If none of that helped, the graphics were not the problem, and the sharp picture comes back.
 */
export function pace({ dpr, floor = 0.5, size, ease = null }) {
  let time = 0, frames = 0, before = 0, eased = false, done = false;
  const set = (v) => { dpr = v; size(v); };
  return {
    get dpr() { return dpr; },
    get eased() { return eased; },
    tick(dt) {
      if (done) return;
      dt = Math.min(dt, 1); // coming back to the tab is one long frame, not a slow device
      if (dt > (dpr > 1 ? 1 / 38 : 1 / 26)) { time += dt; frames++; } else {
        time = Math.max(0, time - dt * 2);
        if (!time) frames = 0;
      }
      if (time < WAIT || frames < 3) return;
      const mean = time / frames, crawling = mean > 1 / 12;
      time = frames = 0;
      if (dpr > 1) return set(crawling ? 1 : Math.max(1, dpr - 0.25));
      if (floor >= 1) { done = true; return; }
      before ||= mean;
      if (dpr > floor) return set(crawling ? floor : Math.max(floor, dpr - 0.25));
      if (ease && !eased) { eased = true; ease(true); return; }
      done = true;
      if (mean < before * 0.9) return;
      if (eased) { eased = false; ease(false); }
      set(1);
    },
  };
}
