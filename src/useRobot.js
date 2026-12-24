import {useEffect, useRef} from "react";
import {ACTS, MOODS, actAt} from "./robot/acts";

// The free space above the text of each section on a phone, where the robot stands.
function findRooms(sections) {
  const bar = document.querySelector(".bar").offsetHeight, rooms = {};
  for (const s of sections) {
    const act = s.dataset.act, name = s.querySelector("h1"), text = s.querySelector(".hero-text, .project-text > *, .contact > .title") ?? s.querySelector(".title");
    // The hero robot may stand in front of the lower edge of the name.
    rooms[act] = {top: name ? name.offsetTop + name.offsetHeight * 0.86 : bar, foot: act === "shield" ? innerHeight * 0.41 - 8 : text.offsetTop - 14};
  }
  return rooms;
}

// Runs the page's show. Sections with data-act take turns: the one in the middle of the screen
// gets the class "on", sets the background colour and tells the robot what to do.
// Sections with data-cover hide the canvas, so the robot rests behind them.
export function useRobot(canvasRef, wipeRef) {
  const show = useRef(null);

  useEffect(() => {
    const root = document.documentElement, wipe = wipeRef.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sections = [...document.querySelectorAll("main [data-act]")], covers = [...document.querySelectorAll("[data-cover]")];
    let robot = null, gone = false, spans = [], hidden = [], rooms = {}, at = -1, raf = 0, last = 0, color = "", mood = null;
    root.classList.toggle("motion", !calm);

    const paint = next => {
      if (next === color) return;
      const [x, y] = robot?.spot() ?? [50, 50];
      if (color && !calm && wipe.animate) {                 // the new colour opens like an iris behind the robot
        wipe.style.background = next;
        const run = wipe.animate([{clipPath: `circle(0 at ${x}% ${y}%)`}, {clipPath: `circle(150vmax at ${x}% ${y}%)`}], {duration: 900, easing: "cubic-bezier(.6,0,.2,1)"});
        run.onfinish = () => { if (color === next) root.style.setProperty("--field", next); };
        wipe.style.clipPath = "none";
      } else { wipe.style.background = next; root.style.setProperty("--field", next); }
      root.style.setProperty("--bar", next);
      color = next;
    };
    const measure = () => {
      const place = el => { const {top, bottom} = el.getBoundingClientRect(); return [top + scrollY, bottom + scrollY]; };
      spans = sections.map(place);
      hidden = covers.filter(el => getComputedStyle(el).backgroundColor !== "rgba(0, 0, 0, 0)").map(place);
      rooms = findRooms(sections);
      robot?.setRooms(rooms);
      update();
    };
    const enter = () => {
      const act = sections[at].dataset.act, demo = act === "shield";
      root.dataset.act = act;
      robot?.setAct(act);
      if (demo) robot?.setMood(mood);
      paint((demo && MOODS[mood] || ACTS[act]).color);
    };
    const update = () => {
      const next = actAt(scrollY + innerHeight / 2, spans);
      if (next === at) return;
      sections[at]?.classList.remove("on");
      at = next;
      sections[at].classList.add("on");
      enter();
    };
    const tick = now => {
      raf = requestAnimationFrame(tick);
      const covered = hidden.some(([a, b]) => scrollY >= a && scrollY + innerHeight <= b);
      if (!covered) robot.frame((now - last) / 1000);
      last = now;
    };
    const point = e => e.pointerType === "mouse" && robot?.setPointer(e.clientX, e.clientY);
    const press = e => { if (!e.target.closest("a, button, textarea, dialog, .sheet")) robot?.poke(e.clientX, e.clientY); };
    const lost = e => { e.preventDefault(); root.classList.remove("has-robot"); };
    const restored = () => root.classList.add("has-robot");

    measure();
    const canvas = canvasRef.current, watch = new ResizeObserver(measure);
    watch.observe(document.body);
    addEventListener("scroll", update, {passive: true});
    addEventListener("resize", measure);
    addEventListener("pointermove", point, {passive: true});
    addEventListener("click", press);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);

    // Without WebGL the page keeps its colours and text, and only the robot is missing.
    import("./robot/Robot").then(({Robot}) => {
      if (gone) return;
      robot = new Robot(canvas, calm);
      robot.setRooms(rooms);
      enter();
      robot.frame(0);
      root.classList.add("has-robot");
      robot.hop = 0;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }).catch(() => root.classList.remove("has-robot"));

    show.current = {
      focus: on => robot?.setFocus(on),
      verdict: next => {
        mood = next;
        if (sections[at].dataset.act === "shield") enter();
      }
    };
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      watch.disconnect();
      removeEventListener("scroll", update);
      removeEventListener("resize", measure);
      removeEventListener("pointermove", point);
      removeEventListener("click", press);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      root.classList.remove("has-robot", "motion");
      delete root.dataset.act;
      robot?.dispose();
      show.current = null;
    };
  }, [canvasRef, wipeRef]);

  return show;
}
