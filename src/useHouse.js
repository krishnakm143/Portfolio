import {useEffect, useRef} from "react";
import gsap from "gsap";
import {ScrollTrigger} from "gsap/ScrollTrigger";
import {measureRanges, stageAt} from "./tour/stages";
import {jobs, projects} from "./content";

// Runs the house. Elements with data-stop are its stops, in page order; the camera
// holds a stop while its section fills the screen and walks to the next in between.
export function useHouse(canvasRef, flashRef) {
  const houseRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    let stop = () => {};
    const fallBack = () => {
      document.documentElement.classList.remove("has-house");
      document.documentElement.classList.add("no-house");
      ScrollTrigger.refresh();
    };
    // Creating a WebGL context just to test for it is slow, so the house simply tries, and falls back if it cannot.
    if (!("WebGLRenderingContext" in window)) {
      fallBack();
      return undefined;
    }

    async function start() {
      const [{House}] = await Promise.all([
        import("./house/House"),
        document.fonts?.load('800 100px "Archivo Variable"')
      ]);
      if (cancelled) return;

      const root = document.documentElement;
      const stops = [...document.querySelectorAll("[data-stop]")];
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const flash = flashRef.current;
      const house = new House(canvasRef.current, stops.map(el => el.dataset.stop), {jobs, projects}, {
        calm,
        onFlash: v => {
          if (flash) flash.style.opacity = v.toFixed(3);
        }
      });
      houseRef.current = house;
      // Compile the shaders off the main thread where the browser allows it, so the first frame does not stall.
      await house.renderer.compileAsync(house.scene, house.camera);
      if (cancelled) {
        house.dispose();
        return;
      }

      let ranges = [];
      const measure = () => {
        ranges = measureRanges(stops, window.innerHeight, window.scrollY);
      };
      measure();
      const where = () => stageAt(window.scrollY + window.innerHeight / 2, ranges);
      // With reduced motion the camera does not travel: it shows the nearest stop.
      house.target = calm ? Math.round(where()) : where();
      house.stage = house.target;

      const onResize = () => {
        house.resize();
        measure();
      };
      const onMove = e => e.pointerType === "mouse" && house.setPointer(e.clientX, e.clientY);
      const onLeave = () => house.releasePointer();
      let hidden = document.hidden;
      const onVisibility = () => { hidden = document.hidden; };
      const tick = (_, deltaMs) => {
        const t = where();
        house.target = calm ? Math.round(t) : t;
        if (!hidden) house.frame(Math.min(deltaMs, 100) / 1000);
      };
      const canvas = canvasRef.current;
      const onLost = e => {
        e.preventDefault();
        fallBack();
      };
      const onRestored = () => {
        root.classList.remove("no-house");
        root.classList.add("has-house");
        ScrollTrigger.refresh();
      };

      window.addEventListener("resize", onResize);
      window.addEventListener("pointermove", onMove, {passive: true});
      root.addEventListener("pointerleave", onLeave);
      document.addEventListener("visibilitychange", onVisibility);
      ScrollTrigger.addEventListener("refresh", measure);
      canvas.addEventListener("webglcontextlost", onLost);
      canvas.addEventListener("webglcontextrestored", onRestored);
      const observer = new ResizeObserver(measure);
      observer.observe(document.body);

      house.frame(0);
      root.classList.add("has-house");
      ScrollTrigger.refresh();
      gsap.ticker.add(tick);
      const intro = calm ? null : gsap.to(house, {intro: 1, duration: 2.8, ease: "power2.out", delay: 0.15});

      stop = () => {
        intro?.kill();
        gsap.ticker.remove(tick);
        observer.disconnect();
        window.removeEventListener("resize", onResize);
        window.removeEventListener("pointermove", onMove);
        root.removeEventListener("pointerleave", onLeave);
        document.removeEventListener("visibilitychange", onVisibility);
        ScrollTrigger.removeEventListener("refresh", measure);
        canvas.removeEventListener("webglcontextlost", onLost);
        canvas.removeEventListener("webglcontextrestored", onRestored);
        root.classList.remove("has-house");
        house.dispose();
        houseRef.current = null;
      };
    }

    // Without WebGL the page stays a plain, complete page.
    // Let the text paint and settle first; the house fades in behind it.
    const idle = window.requestIdleCallback ?? (fn => setTimeout(fn, 200));
    const cancelIdle = window.cancelIdleCallback ?? clearTimeout;
    const handle = idle(() => start().catch(err => {
      console.warn("House did not start:", err);
      fallBack();
    }), {timeout: 1200});
    return () => {
      cancelIdle(handle);
      cancelled = true;
      stop();
    };
  }, [canvasRef, flashRef]);

  return houseRef;
}
