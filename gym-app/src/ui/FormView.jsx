import {useEffect, useRef, useState} from "react";
import {exercise} from "../logic/exercises.js";
import {WORKING} from "../format.js";
import {moment, timeline} from "../motion/clock.js";
import {CHEER, moveOf, POSE, viewOf} from "../motion/moves.js";
import {loadPainter} from "../motion/painter.js";

const still = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const ease = t => 1 - (1 - t) ** 3;
const glide = (from, to, share) => from + (to - from) * share;

// Pixels per point. A phone that cannot keep up gets a softer picture instead of a jerky one.
let sharp = 2;
const SLOW = 0.045;

function fit(canvas) {
  const ratio = Math.min(sharp, window.devicePixelRatio || 1);
  const {clientWidth: width, clientHeight: height} = canvas;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const ctx = canvas.getContext("2d");
  ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
  return {ctx, width, height};
}

// Undefined while the 3D figure loads, null when this phone cannot show it.
function usePainter() {
  const [paint, setPaint] = useState();
  useEffect(() => {
    let live = true;
    loadPainter().then(found => live && setPaint(() => found));
    return () => { live = false; };
  }, []);
  return paint;
}

// Drawn ahead of time by tools/stills.mjs.
const Still = ({id, ...rest}) => <img src={`/moves/${id}.webp`} alt="" width="400" height="400" {...rest} />;

// Runs a painter on every frame while the canvas can be seen, and once when it stands still.
function useFrames(canvas, on, paint, playing, redraw) {
  const latest = useRef(paint);
  useEffect(() => { latest.current = paint; });
  useEffect(() => {
    const node = canvas.current;
    if (!on) return;
    let id = 0;
    let last = 0;
    let seen = true;
    let slow = 0;
    const draw = step => {
      const {ctx, width, height} = fit(node);
      if (!ctx || !width) return false;
      return latest.current(ctx, width, height, step);
    };
    const tick = now => {
      const step = last ? (now - last) / 1000 : 0;
      slow = step > SLOW ? slow + 1 : 0;
      if (slow > 15 && sharp > 1) [sharp, slow] = [sharp - 0.5, 0];
      const busy = draw(Math.min(0.1, step));
      last = now;
      if (seen && (playing || busy)) id = requestAnimationFrame(tick);
      else last = id = 0;
    };
    const wake = () => { if (!id) id = requestAnimationFrame(tick); };
    draw(0);
    wake();
    const watch = window.IntersectionObserver && new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen) wake();
    });
    const size = window.ResizeObserver && new ResizeObserver(wake);
    watch?.observe(node);
    size?.observe(node);
    return () => {
      cancelAnimationFrame(id);
      watch?.disconnect();
      size?.disconnect();
    };
  }, [canvas, on, playing, redraw]);
}

function Icon({name}) {
  const shapes = {
    pause: <path d="M8 5v14M16 5v14" />,
    play: <path d="M8 5l11 7-11 7z" fill="currentColor" />,
    turn: <path d="M4 12a8 4.5 0 1 1 5 4.2M9 13v3.6h3.6" />
  };
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]}</svg>;
}

export default function FormView({id}) {
  const move = moveOf(id);
  const {name} = exercise(id);
  const paint = usePainter();
  const canvas = useRef(null);
  const bar = useRef(null);
  const [playing, setPlaying] = useState(() => !still());
  const [slow, setSlow] = useState(false);
  const [view, setView] = useState(move.view ?? "side");
  const [wrong, setWrong] = useState(false);
  const [index, setIndex] = useState(0);
  const phases = timeline(move);
  const phase = phases[Math.min(index, phases.length - 1)];
  // Everything that changes sixty times a second stays out of React.
  const live = useRef({seconds: playing || move.hold ? 0 : phases[0].seconds, from: view, to: view, turn: 1, wrong: 0});

  useFrames(canvas, paint, (ctx, width, height, step) => {
    const now = live.current;
    const instant = still();
    if (playing) now.seconds += step * (slow ? 0.4 : 1);
    if (now.to !== view) Object.assign(now, {from: now.to, to: view, turn: 0});
    now.turn = instant ? 1 : Math.min(1, now.turn + step / 0.7);
    now.wrong = instant ? Number(wrong) : Math.min(1, Math.max(0, now.wrong + (wrong ? step : -step) / 0.45));
    const {at, effort, index: current, total} = moment(phases, now.seconds);
    const share = ease(now.turn);
    const [[yawFrom, pitchFrom], [yawTo, pitchTo]] = [viewOf(move, now.from), viewOf(move, now.to)];
    paint(ctx, width, height, move, {
      at, effort, seconds: now.seconds, wrong: ease(now.wrong), turn: share,
      yaw: glide(yawFrom, yawTo, share), pitch: glide(pitchFrom, pitchTo, share),
      yawFrom, yawTo, pitchFrom, pitchTo
    });
    if (bar.current) bar.current.style.transform = `scaleX(${now.seconds % total / total})`;
    setIndex(current);
    return now.turn < 1 || now.wrong !== Number(wrong);
  }, playing, `${view} ${wrong} ${slow}`);

  function choose(mistake) {
    setWrong(mistake);
    if (mistake && move.wrong.view) setView(move.wrong.view);
  }

  // Without 3D there is one picture of the right form, and the mistake is told in words.
  if (paint === null) {
    return (
      <div className="form-view">
        <div className="form-stage"><Still id={id} className="form-still" /></div>
        <ol className="form-steps">{move.say.map(text => <li key={text}>{text}</li>)}</ol>
        <p className="form-work">Common mistake: <b>{move.wrong.text}.</b> {move.wrong.fix}.</p>
        <p className="form-work">Working muscles: <b>{move.work.map(muscle => WORKING[muscle]).join(", ")}</b></p>
      </div>
    );
  }

  return (
    <div className="form-view" data-wrong={wrong || undefined}>
      <div className="form-stage" data-ready={paint ? "" : undefined}>
        <Still id={id} className="form-still" />
        <canvas ref={canvas} role="img" aria-label={`${wrong ? "Common mistake" : "Right form"} for ${name}. ${wrong ? `${move.wrong.text}. ${move.wrong.fix}` : move.say.join(". ")}.`} />
        <div className="form-tools">
          <button type="button" aria-label={playing ? "Pause animation" : "Play animation"} onClick={() => setPlaying(!playing)}><Icon name={playing ? "pause" : "play"} /></button>
          {!move.hold && <button type="button" aria-pressed={slow} aria-label="½× speed, slow motion" onClick={() => setSlow(!slow)}><b>½×</b></button>}
          <button type="button" aria-label="Turn the figure" onClick={() => setView(view === "side" ? "front" : "side")}><Icon name="turn" /></button>
        </div>
        <p className="form-say" key={wrong ? "wrong" : index}>
          <b>{wrong ? move.wrong.text : phase.text}</b>
          <span>{wrong ? move.wrong.fix : phase.breath}</span>
        </p>
        <i className="form-bar"><i ref={bar} /></i>
      </div>
      <div className="form-switch" role="group" aria-label="Form">
        <button type="button" aria-pressed={!wrong} onClick={() => choose(false)}>Right form</button>
        <button type="button" aria-pressed={wrong} onClick={() => choose(true)}>Common mistake</button>
      </div>
      <ul className="form-muscles" aria-label="Working muscles">{move.work.map(muscle => <li key={muscle}>{WORKING[muscle]}</li>)}</ul>
    </div>
  );
}

// The moving figure on its own, as a picture.
export function FormLoop({id}) {
  const paint = usePainter();
  const move = moveOf(id);
  const canvas = useRef(null);
  const seconds = useRef(0);
  const [playing] = useState(() => !still());
  const phases = timeline(move);
  useFrames(canvas, paint, (ctx, width, height, step) => {
    seconds.current += step;
    const {at, effort} = moment(phases, playing ? seconds.current : phases[0].seconds);
    const [yaw, pitch] = viewOf(move, move.view ?? "side");
    // A slow sway around the body shows its depth.
    paint(ctx, width, height, move, {at, effort, yaw: yaw + (playing ? 9 * Math.sin(seconds.current * 0.45) : 0), pitch, yawFrom: yaw, yawTo: yaw, seconds: seconds.current, trail: false});
  }, playing, id);
  return (
    <div className="form-loop" data-ready={paint ? "" : undefined} aria-hidden="true">
      <Still id={id} className="form-still" />
      <canvas ref={canvas} />
    </div>
  );
}

export const FormThumb = ({id}) => <Still id={id} className="form-thumb" loading="lazy" />;

// A standing body that shows how much each muscle works, from 0 to 1. It turns around once, then a finger can turn it.
export function BodyMap({levels, label}) {
  const paint = usePainter();
  const canvas = useRef(null);
  const live = useRef({yaw: still() ? 62 : -118, to: 62, held: null});
  const [side, setSide] = useState("front");
  const [turn, setTurn] = useState(0);
  useFrames(canvas, paint, (ctx, width, height, step) => {
    const now = live.current;
    if (now.held === null) now.yaw += (now.to - now.yaw) * (still() ? 1 : Math.min(1, step * 3.2));
    paint(ctx, width, height, POSE, {at: 0, work: levels, effort: 0.7, yaw: now.yaw, pitch: 6, yawFrom: 62, yawTo: 62, trail: false, room: 0.94});
    return Math.abs(now.to - now.yaw) > 0.2 || now.held !== null;
  }, false, `${turn} ${JSON.stringify(levels)}`);

  function face(next) {
    live.current.to = next === "front" ? 62 : 242;
    setSide(next);
    setTurn(turn + 1);
  }
  function grab(event) {
    event.currentTarget.setPointerCapture(event.pointerId);
    live.current.held = event.clientX - live.current.yaw * -1.6;
    setTurn(turn + 1);
  }
  function drag(event) {
    const now = live.current;
    if (now.held === null) return;
    now.yaw = (event.clientX - now.held) / -1.6;
    now.to = now.yaw;
  }

  if (paint === null) return null;
  return (
    <div className="body-map">
      <canvas ref={canvas} role="img" aria-label={label} onPointerDown={grab} onPointerMove={drag} onPointerUp={() => { live.current.held = null; }} onPointerCancel={() => { live.current.held = null; }} />
      <div className="body-sides" role="group" aria-label="Side of the body">
        {["front", "back"].map(name => <button key={name} type="button" aria-pressed={side === name} onClick={() => face(name)}>{name === "front" ? "Front" : "Back"}</button>)}
      </div>
    </div>
  );
}

const COLORS = ["#e03a2f", "#f7c331", "#3f7be0", "#2fae6b", "#f4f7fb"];

// The end of a workout: a jump and falling plates.
export function Cheer() {
  const paint = usePainter();
  const canvas = useRef(null);
  const seconds = useRef(0);
  const [playing] = useState(() => !still());
  const [bits] = useState(() => Array.from({length: 46}, (_, i) => ({
    x: (i * 0.618) % 1, delay: (i * 0.37) % 1.6, speed: 0.26 + ((i * 0.29) % 1) * 0.22, size: 4 + (i * 7) % 7, sway: (i * 1.7) % 6, color: COLORS[i % COLORS.length]
  })));
  useFrames(canvas, paint, (ctx, width, height, step) => {
    seconds.current += step;
    const now = seconds.current;
    const jump = playing ? Math.abs(Math.sin(now * 2.6)) ** 0.8 * Math.max(0.35, 1 - now / 14) : 1;
    paint(ctx, width, height, CHEER, {at: jump, effort: jump, yaw: 62, pitch: 6, seconds: now});
    for (const {x, delay, speed, size, sway, color} of bits) {
      const fall = playing ? (now - delay) * speed : (x * 7) % 1;
      if (fall < 0 || fall > 1.1) continue;
      const [left, top] = [x * width + Math.sin(now * 2 + sway) * 12, fall * height];
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(left, top, size, size * Math.abs(Math.cos(now * 4 + sway)) + 0.6, sway, 0, 7);
      ctx.fill();
    }
  }, playing, "");
  return <div className="form-loop" data-ready="" aria-hidden="true"><canvas ref={canvas} /></div>;
}
