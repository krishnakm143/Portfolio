import {useEffect, useRef} from "react";
import gsap from "gsap";
import {ScrollTrigger} from "gsap/ScrollTrigger";
import {measureRanges, stageAt} from "./field/stages";
import {person} from "./content";

// Runs the particle canvas. Elements with data-shape are its stages, in page order;
// elements with data-cover hide the canvas, so it rests while one fills the screen.
export function useField(canvasRef) {
  const fieldRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    let stop = () => {};

    async function start() {
      const [{Field}] = await Promise.all([
        import("./field/Field"),
        document.fonts?.load('800 100px "Archivo Variable"')
      ]);
      if (cancelled) return;

      const root = document.documentElement;
      const stages = [...document.querySelectorAll("[data-shape]")];
      const covers = [...document.querySelectorAll("[data-cover]")];
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const field = new Field(canvasRef.current, stages.map(el => el.dataset.shape), {
        calm,
        headline: person.name.split(" ")
      });
      fieldRef.current = field;

      let ranges = [];
      let coverRanges = [];
      const measure = () => {
        ranges = measureRanges(stages, window.innerHeight, window.scrollY);
        coverRanges = covers.map(el => {
          const {top, bottom} = el.getBoundingClientRect();
          return [top + window.scrollY, bottom + window.scrollY - window.innerHeight];
        });
      };
      measure();
      field.setStage(stageAt(window.scrollY + window.innerHeight / 2, ranges));
      field.stage = field.target;

      const onResize = () => {
        field.resize();
        measure();
      };
      const onMove = e => e.pointerType === "mouse" && field.setPointer(e.clientX, e.clientY);
      const onLeave = () => field.releasePointer();
      const tick = (_, deltaMs) => {
        const y = window.scrollY;
        field.scroll = Math.min(y, window.innerHeight);
        field.setStage(stageAt(y + window.innerHeight / 2, ranges));
        if (!coverRanges.some(([a, b]) => y >= a && y <= b)) field.frame(deltaMs / 1000);
      };
      const onLost = e => {
        e.preventDefault();
        root.classList.remove("has-field");
      };
      const onRestored = () => root.classList.add("has-field");
      const canvas = canvasRef.current;

      window.addEventListener("resize", onResize);
      window.addEventListener("pointermove", onMove, {passive: true});
      root.addEventListener("pointerleave", onLeave);
      ScrollTrigger.addEventListener("refresh", measure);
      canvas.addEventListener("webglcontextlost", onLost);
      canvas.addEventListener("webglcontextrestored", onRestored);
      const observer = new ResizeObserver(measure);
      observer.observe(document.body);

      field.frame(0);
      root.classList.add("has-field");
      gsap.ticker.add(tick);
      field.prepare();
      const intro = calm ? null : gsap.to(field, {intro: 1, duration: 2.4, ease: "none"});

      stop = () => {
        intro?.kill();
        gsap.ticker.remove(tick);
        observer.disconnect();
        window.removeEventListener("resize", onResize);
        window.removeEventListener("pointermove", onMove);
        root.removeEventListener("pointerleave", onLeave);
        ScrollTrigger.removeEventListener("refresh", measure);
        canvas.removeEventListener("webglcontextlost", onLost);
        canvas.removeEventListener("webglcontextrestored", onRestored);
        root.classList.remove("has-field");
        field.dispose();
        fieldRef.current = null;
      };
    }

    // Without WebGL the page simply keeps its plain headline and background.
    start().catch(() => document.documentElement.classList.remove("has-field"));
    return () => {
      cancelled = true;
      stop();
    };
  }, [canvasRef]);

  return fieldRef;
}
