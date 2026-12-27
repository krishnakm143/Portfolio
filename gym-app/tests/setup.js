import "fake-indexeddb/auto";

// This file also loads for the tests that run in plain Node.
if (typeof window !== "undefined") {
  // Newer browsers return a promise.
  window.scrollTo = () => Promise.resolve();
  URL.createObjectURL ??= () => "blob:test";
  URL.revokeObjectURL ??= () => {};
  // jsdom cannot draw.
  HTMLCanvasElement.prototype.getContext = () => null;
  // jsdom has no modal support.
  HTMLDialogElement.prototype.showModal ??= function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function () {
    this.open = false;
  };
}
