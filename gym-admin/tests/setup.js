import {afterEach} from "vitest";

// The server tests share this file and run without a page.
if (typeof document !== "undefined") {
  const {cleanup} = await import("@testing-library/react");
  afterEach(cleanup);

  window.matchMedia ??= () => ({matches: false, addEventListener() {}, removeEventListener() {}});
  window.scrollTo = () => {};
  Element.prototype.scrollIntoView ??= () => {};
  // jsdom does not lay out a page, so opening a dialog only needs to set the attribute.
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
    HTMLDialogElement.prototype.close = function close() { this.open = false; };
  }
}
