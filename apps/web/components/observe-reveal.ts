/**
 * Hides an element that starts below the fold and shows it once it scrolls into view.
 * Server HTML is always visible, so nothing is lost without JavaScript.
 * Does nothing when the visitor prefers reduced motion. Returns a cleanup function.
 */
export function observeReveal(element: HTMLElement): (() => void) | undefined {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!("IntersectionObserver" in window)) return;
  // Already on screen (or above it): hiding it now would flash.
  if (element.getBoundingClientRect().top < window.innerHeight) return;

  element.dataset.reveal = "hidden";
  // Threshold 0: a section taller than the screen must still be revealed.
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    element.dataset.reveal = "visible";
    observer.disconnect();
  });
  observer.observe(element);

  return () => {
    observer.disconnect();
    delete element.dataset.reveal;
  };
}
