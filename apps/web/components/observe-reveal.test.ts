import { afterEach, describe, expect, it, vi } from "vitest";
import { observeReveal } from "./observe-reveal";

type Callback = (entries: Array<{ isIntersecting: boolean }>) => void;

function setup({ reducedMotion = false, top = 2000 } = {}) {
  const observer = { observe: vi.fn(), disconnect: vi.fn() };
  let callback: Callback = () => {};
  class FakeObserver {
    constructor(cb: Callback) {
      callback = cb;
      return observer;
    }
  }
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  vi.stubGlobal("window", {
    IntersectionObserver: FakeObserver,
    innerHeight: 800,
    matchMedia: () => ({ matches: reducedMotion }),
  });
  const element = {
    dataset: {} as DOMStringMap,
    getBoundingClientRect: () => ({ top }),
  } as unknown as HTMLElement;
  return {
    element,
    observer,
    intersect: (value: boolean) => callback([{ isIntersecting: value }]),
  };
}

describe("observeReveal", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("hides a below-the-fold element until it is on screen", () => {
    const { element, observer, intersect } = setup();
    observeReveal(element);
    expect(element.dataset.reveal).toBe("hidden");

    intersect(false);
    expect(element.dataset.reveal).toBe("hidden");

    intersect(true);
    expect(element.dataset.reveal).toBe("visible");
    expect(observer.disconnect).toHaveBeenCalled();
  });

  it("does nothing with reduced motion", () => {
    const { element, observer } = setup({ reducedMotion: true });
    expect(observeReveal(element)).toBeUndefined();
    expect(element.dataset.reveal).toBeUndefined();
    expect(observer.observe).not.toHaveBeenCalled();
  });

  it("leaves an element that is already on screen alone", () => {
    const { element, observer } = setup({ top: 100 });
    observeReveal(element);
    expect(element.dataset.reveal).toBeUndefined();
    expect(observer.observe).not.toHaveBeenCalled();
  });

  it("shows the element again on cleanup", () => {
    const { element } = setup();
    observeReveal(element)?.();
    expect(element.dataset.reveal).toBeUndefined();
  });
});
