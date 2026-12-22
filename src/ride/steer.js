// Getting along something that stands in the way.

/** The smallest turn that leads past it, in radians (+ is left), or 0 if no small turn does.
 * steering: above 0 the rider is already turning left, below 0 right. Never answers with a turn the other way: the two would cancel out and nobody would move.
 * free(angle): is there room to go on after turning by that much? */
export function along(steering, free) {
  for (const a of [.15, .3, .5, .75, 1]) {
    const left = steering > -.15 && free(a), right = steering < .15 && free(-a);
    if (left || right) return left && !(right && steering < 0) ? a : -a;
  }
  return 0;
}
