/**
 * Browser helper that ends a move when its slides' CSS transitions and
 * animations finish. Call it only in the browser. See docs/design.md,
 * "Transitions".
 */

/** Reads a computed time list, such as "0.2s, 150ms", in milliseconds. */
function times(list: string): number[] {
  return list.split(",").map((entry) => {
    const value = Number.parseFloat(entry);
    if (!Number.isFinite(value)) return 0;
    return entry.trim().endsWith("ms") ? value : value * 1000;
  });
}

/** The longest run and the longest run plus its delay, in milliseconds. */
function measure(durations: string, delays: string) {
  const runs = times(durations);
  const waits = times(delays);
  return {
    run: Math.max(0, ...runs),
    total: Math.max(
      0,
      ...runs.map((run, i) => run + (waits[i % waits.length] ?? 0)),
    ),
  };
}

/**
 * Calls `done` once each element's longest transition or animation has
 * ended, or after the longest of them plus 50 ms, or on the next frame when
 * none run. Returns a function that cancels the wait.
 */
export function settleAfterMotion(
  elements: readonly Element[],
  done: () => void,
): () => void {
  let finished = false;
  const cleanups: (() => void)[] = [];
  const finish = () => {
    if (finished) return;
    finished = true;
    for (const cleanup of cleanups) cleanup();
    done();
  };
  /** Each moving element's longest run, which its last end event reports. */
  const running = new Map<Element, number>();
  let wait = 0;
  for (const element of elements) {
    const style = getComputedStyle(element);
    const transition = measure(style.transitionDuration, style.transitionDelay);
    const animation = measure(style.animationDuration, style.animationDelay);
    const run = Math.max(transition.run, animation.run);
    if (run > 0) running.set(element, run);
    wait = Math.max(wait, transition.total, animation.total);
  }
  if (running.size === 0) {
    const frame = requestAnimationFrame(finish);
    return () => {
      finished = true;
      cancelAnimationFrame(frame);
    };
  }
  const ended = (event: Event) => {
    const element = event.target as Element;
    const run = running.get(element);
    const elapsed = (event as TransitionEvent | AnimationEvent).elapsedTime;
    if (run === undefined || elapsed * 1000 + 1 < run) return;
    running.delete(element);
    if (running.size === 0) finish();
  };
  for (const element of running.keys()) {
    element.addEventListener("transitionend", ended);
    element.addEventListener("animationend", ended);
    cleanups.push(() => {
      element.removeEventListener("transitionend", ended);
      element.removeEventListener("animationend", ended);
    });
  }
  const timer = setTimeout(finish, wait + 50);
  cleanups.push(() => {
    clearTimeout(timer);
  });
  return () => {
    finished = true;
    for (const cleanup of cleanups) cleanup();
  };
}
