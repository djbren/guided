// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
// Internal: the controller settles after motion.
import { settleAfterMotion } from "../src/motion.js";

/** A slide with transitions set as longhands, which happy-dom computes. */
function slide(duration = "", delay = ""): HTMLElement {
  const element = document.createElement("div");
  element.style.transitionDuration = duration;
  element.style.transitionDelay = delay;
  document.body.append(element);
  return element;
}
function end(element: Element, seconds: number) {
  const event = new Event("transitionend");
  Object.defineProperty(event, "elapsedTime", { value: seconds });
  element.dispatchEvent(event);
}

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe("settleAfterMotion", () => {
  it("settles on the next frame when nothing moves", async () => {
    const done = vi.fn();
    settleAfterMotion([slide()], done);
    expect(done).not.toHaveBeenCalled();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(done).toHaveBeenCalledOnce();
  });

  it("settles when each element's longest transition ends", () => {
    const done = vi.fn();
    const leaving = slide("100ms, 200ms");
    const entering = slide("200ms");
    settleAfterMotion([leaving, entering], done);
    end(leaving, 0.1);
    end(entering, 0.2);
    expect(done).not.toHaveBeenCalled();
    end(leaving, 0.2);
    expect(done).toHaveBeenCalledOnce();
  });

  it("falls back to the longest duration and delay plus 50 ms", () => {
    vi.useFakeTimers();
    const done = vi.fn();
    settleAfterMotion([slide("200ms", "100ms")], done);
    vi.advanceTimersByTime(349);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledOnce();
  });

  it("does nothing once cancelled", () => {
    vi.useFakeTimers();
    const done = vi.fn();
    const element = slide("200ms");
    settleAfterMotion([element], done)();
    end(element, 0.2);
    vi.advanceTimersByTime(1000);
    expect(done).not.toHaveBeenCalled();
  });
});
