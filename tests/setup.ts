import "@testing-library/jest-dom/vitest";

// jsdom has no modal dialogs. This is enough for the design system's Dialog and the side panel: they open and close.
// Some specs run without a DOM.
if (typeof HTMLDialogElement !== "undefined" && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    if (!this.open) return;
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
}

// Nor does it know the screen's width: every media query is "no", so parts draw their desktop layout.
if (typeof window !== "undefined" && !window.matchMedia) {
  window.matchMedia = (query) =>
    ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList;
}

// Nor what is on the screen.
if (typeof window !== "undefined" && !window.IntersectionObserver) {
  window.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
}
