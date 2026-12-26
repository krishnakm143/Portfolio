import {useEffect, useRef, useState} from "react";
import {exercise} from "../logic/exercises.js";
import {WORKING} from "../format.js";
import {moment, partsOf, timeline} from "../motion/clock.js";
import {CHEER, moveOf, POSE, REST, viewOf} from "../motion/moves.js";
import {loadPainter} from "../motion/painter.js";
import {tick} from "../timer.js";
import {still} from "./morph.js";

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
export function usePainter() {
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
    turn: <path d="M4 12a8 4.5 0 1 1 5 4.2M9 13v3.6h3.6" />,
    mistake: <path d="M12 4.5l8.5 15h-17zM12 10v4.2M12 17v.2" />,
    guide: <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
  };
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]}</svg>;
}

// Seconds the figure waits in the start position while the camera comes around and the muscles get their names.
const INTRO = 3.2;
const COUNT_IN = 3;
const READY = -1;

// The exercise, taught: how to get ready, each part of the rep, and the common mistake beside the right form.
// `small` keeps to the stage alone. `count` is a number of reps to do together with the figure, `rounds` is 2 when each side gets them. `quiet` leaves the figure without words and buttons.
export default function FormView({id, small = false, count = 0, rounds = 1, quiet = false, onCounted, onGuide, children}) {
  const move = moveOf(id);
  const {name} = exercise(id);
  const paint = usePainter();
  const canvas = useRef(null);
  const bars = useRef([]);
  const [playing, setPlaying] = useState(() => !still());
  const [slow, setSlow] = useState(false);
  const [view, setView] = useState(move.view ?? "side");
  const [wrong, setWrong] = useState(false);
  const [index, setIndex] = useState(playing ? READY : 0);
  const [beat, setBeat] = useState(null);
  const [turns, setTurns] = useState(0);
  const phases = timeline(move);
  const parts = partsOf(move);
  const ready = index === READY && !wrong;
  const phase = phases[Math.max(0, Math.min(index, phases.length - 1))];
  const running = playing || count > 0;
  // Everything that changes sixty times a second stays out of React.
  const live = useRef({seconds: playing ? -INTRO : phases[0].seconds, stop: null, from: view, to: view, turn: 1, wrong: 0, aside: quiet || count ? 0 : 1, names: 0, spin: playing ? -46 : 0, speed: 0, held: null, count: null, beat: null});

  function counting(now, step) {
    if (!count) return Object.assign(now, {count: null, beat: null});
    now.count = now.count === null ? 0 : now.count + step;
    const {total} = moment(phases, 0);
    const long = COUNT_IN + count * total;
    const round = Math.floor(now.count / long);
    const inside = now.count % long - COUNT_IN;
    now.seconds = Math.max(0, inside);
    const next = inside < 0 ? `${round ? "turn" : "in"} ${Math.ceil(-inside)}` : `rep ${Math.min(count, Math.floor(inside / total) + 1)}`;
    if (round >= rounds) {
      now.count = null;
      onCounted?.();
    } else if (next !== now.beat) {
      now.beat = next;
      tick(next === "rep 1");
      setBeat(next);
    }
  }

  useFrames(canvas, paint, (ctx, width, height, step) => {
    const now = live.current;
    const instant = still();
    const drift = (value, goal, speed) => instant ? goal : goal > value ? Math.min(goal, value + step * speed) : Math.max(goal, value - step * speed);
    if (count) counting(now, step);
    else {
      Object.assign(now, {count: null, beat: null});
      if (playing) now.seconds += step * (slow && now.seconds > 0 ? 0.4 : 1);
      if (now.stop !== null && now.seconds >= now.stop) {
        Object.assign(now, {seconds: now.stop - 0.001, stop: null});
        setPlaying(false);
      }
    }
    if (now.to !== view) Object.assign(now, {from: now.to, to: view, turn: 0, spun: now.spin});
    if (now.turn < 1) {
      now.turn = drift(now.turn, 1, 1 / 0.8);
      now.spin = (now.spun ?? 0) * (1 - ease(now.turn));
    } else if (now.held === null && now.speed) {
      // A push keeps the figure turning a little.
      now.spin += now.speed * step;
      now.speed *= Math.exp(-step * 3.4);
      if (Math.abs(now.speed) < 2 || instant) now.speed = 0;
    }
    // The first look: the camera comes around to its place.
    if (now.seconds < 0 && now.spin && !now.touched) now.spin = -46 * (1 - ease(Math.min(1, (now.seconds + INTRO) / 1.7)));
    now.wrong = drift(now.wrong, Number(wrong), 1 / 0.45);
    const tools = Number(!count && !quiet);
    now.aside = drift(now.aside, tools, 1 / 0.35);
    const waiting = now.seconds < 0;
    const naming = !count && !quiet && !wrong && (waiting || !running) && now.held === null;
    now.names = naming && waiting && now.seconds + INTRO < 0.9 && !instant ? 0 : drift(now.names, Number(naming), naming ? 1 : 4);
    const {at, effort, index: current, part} = waiting ? {at: 0, effort: 0.5, index: READY, part: 1 + now.seconds / INTRO} : moment(phases, now.seconds);
    const share = ease(now.turn);
    const [[yawFrom, pitchFrom], [yawTo, pitchTo]] = [viewOf(move, now.from), viewOf(move, now.to)];
    paint(ctx, width, height, move, {
      at, effort, seconds: now.seconds + INTRO, wrong: ease(now.wrong), yaw: glide(yawFrom, yawTo, share) + now.spin, pitch: glide(pitchFrom, pitchTo, share),
      low: small ? 74 : 0, aside: (small ? 56 : 30) * ease(now.aside), labels: {share: now.names, names: WORKING, top: 26, tools: small ? 200 : 170, bottom: small ? 96 : 24}
    });
    // The bar of the running part fills, those before it are full.
    parts.forEach((one, i) => {
      const bar = bars.current[i];
      if (!bar) return;
      const past = !waiting && one.index < current && !(current === phases.length - 1 && phases.length > 1);
      bar.style.transform = `scaleX(${current === one.index ? part : Number(past)})`;
    });
    if (bars.current.ready) bars.current.ready.style.transform = `scaleX(${waiting ? part : 0})`;
    setIndex(current);
    return now.turn < 1 || now.aside !== tools || now.wrong !== Number(wrong) || now.speed !== 0 || now.held !== null || now.names !== Number(naming);
  }, running, `${view} ${wrong} ${slow} ${turns} ${quiet}`);

  function choose(mistake) {
    setWrong(mistake);
    Object.assign(live.current, {stop: null, seconds: Math.max(0, live.current.seconds)});
    if (!still()) setPlaying(true);
    if (mistake && move.wrong.view) setView(move.wrong.view);
  }

  // Shows one part and stops at its end. "Get set" goes on into the rep.
  function show(part) {
    const now = live.current;
    if (!part) Object.assign(now, {seconds: -INTRO, stop: null, touched: true});
    else Object.assign(now, {seconds: part.start, stop: move.hold ? null : part.start + part.seconds});
    if (still()) {
      if (part) now.seconds = part.start + part.seconds - 0.001;
      now.stop = null;
      setTurns(turns + 1);
    } else setPlaying(true);
  }

  function grab(event) {
    event.currentTarget.setPointerCapture(event.pointerId);
    Object.assign(live.current, {held: event.clientX, moved: 0, speed: 0, touched: true, when: event.timeStamp});
    setTurns(turns + 1);
  }
  function drag(event) {
    const now = live.current;
    if (now.held === null) return;
    const by = (event.clientX - now.held) * -0.62;
    now.speed = 0.6 * now.speed + 0.4 * by / Math.max(0.008, (event.timeStamp - now.when) / 1000);
    Object.assign(now, {held: event.clientX, when: event.timeStamp, spin: now.spin + by, moved: now.moved + Math.abs(by)});
  }
  function drop(event) {
    const now = live.current;
    if (now.held === null) return;
    now.held = null;
    if (event.timeStamp - now.when > 80) now.speed = 0;
    if (event.type === "pointerup" && now.moved < 4 && !count) {
      now.stop = null;
      setPlaying(!playing);
    }
    setTurns(turns + 1);
  }

  // Without 3D there is one picture of the right form, and the rest is told in words.
  if (paint === null) {
    return (
      <div className="form-view" data-small={small || undefined}>
        <div className="form-stage">
          <Still id={id} className="form-still" />
          {small && !quiet && <div className="form-tools"><button type="button" aria-haspopup="dialog" aria-label={`Form guide for ${name}`} onClick={onGuide}><Icon name="guide" /></button></div>}
          {children}
        </div>
        {!small && (
          <>
            <ol className="form-words"><li>{move.ready}</li>{move.say.map(text => <li key={text}>{text}</li>)}</ol>
            <p className="form-work">Common mistake: <b>{move.wrong.text}.</b> {move.wrong.fix}.</p>
            <p className="form-work">Working muscles: <b>{move.work.map(muscle => WORKING[muscle]).join(", ")}</b></p>
          </>
        )}
      </div>
    );
  }

  const [text, more] = wrong ? [move.wrong.text, move.wrong.fix] : ready ? ["Get set", move.ready] : [phase.text, phase.breath];
  const [kind, number] = beat?.split(" ") ?? [];
  return (
    <div className="form-view" data-wrong={wrong || undefined} data-small={small || undefined}>
      <div className="form-stage" data-ready={paint ? "" : undefined}>
        <Still id={id} className="form-still" />
        <canvas ref={canvas} role="img" aria-label={`${wrong ? "Common mistake" : "Right form"} for ${name}. ${wrong ? `${move.wrong.text}. ${move.wrong.fix}` : [move.ready, ...move.say].join(". ")}.`}
          onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} />
        {count > 0 ? beat && (
          <p className="form-count" key={beat}><b>{number}</b><span>{kind === "rep" ? `of ${count} reps` : kind === "turn" ? "Switch sides" : "Get ready"}</span></p>
        ) : !quiet && (
          <>
            <div className="form-tools">
              <button type="button" aria-label={playing ? "Pause animation" : "Play animation"} onClick={() => { live.current.stop = null; setPlaying(!playing); }}><Icon name={playing ? "pause" : "play"} /></button>
              {!small && !move.hold && <button type="button" aria-pressed={slow} aria-label="½× speed, slow motion" onClick={() => setSlow(!slow)}><b>½×</b></button>}
              <button type="button" aria-label="Turn the figure" onClick={() => setView(view === "side" ? "front" : "side")}><Icon name="turn" /></button>
              {small && <button type="button" aria-pressed={wrong} aria-label="Common mistake" onClick={() => choose(!wrong)}><Icon name="mistake" /></button>}
              {small && <button type="button" aria-haspopup="dialog" aria-label={`Form guide for ${name}`} onClick={onGuide}><Icon name="guide" /></button>}
            </div>
          </>
        )}
        {small && !count && !quiet && (
          <p className="form-say" key={wrong ? "wrong" : ready ? "ready" : phase.text}><b>{text}</b><span>{more}</span></p>
        )}
        {small && !wrong && <div className="form-bar" aria-hidden="true">{parts.map((part, i) => <i key={part.index} style={{flexGrow: part.seconds}}><i ref={node => { bars.current[i] = node; }} /></i>)}</div>}
        {children}
      </div>
      {!small && (
        <div className="form-switch" role="group" aria-label="Form">
          <button type="button" aria-pressed={!wrong} onClick={() => choose(false)}>Right form</button>
          <button type="button" aria-pressed={wrong} onClick={() => choose(true)}>Common mistake</button>
        </div>
      )}
      {!small && (wrong ? (
        <div className="form-fault"><b>{text}</b><p>{more}.</p><p className="form-key">The green shape shows the right form.</p></div>
      ) : (
        <ol className="form-steps">
          <li><button type="button" aria-current={ready ? "step" : undefined} onClick={() => show(null)}><b>Get set</b><span>{move.ready}</span><i ref={node => { bars.current.ready = node; }} /></button></li>
          {parts.map((part, i) => (
            <li key={part.index}>
              <button type="button" aria-current={!ready && phase.text === part.text ? "step" : undefined} onClick={() => show(part)}>
                <b>{part.text}</b><span>{part.breath}</span><i ref={node => { bars.current[i] = node; }} />
              </button>
            </li>
          ))}
        </ol>
      ))}
      {!small && <ul className="form-muscles" aria-label="Working muscles">{move.work.map(muscle => <li key={muscle}>{WORKING[muscle]}</li>)}</ul>}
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
    paint(ctx, width, height, move, {at, effort, yaw: yaw + (playing ? 9 * Math.sin(seconds.current * 0.45) : 0), pitch, frame: [yaw, pitch], seconds: seconds.current, trail: false});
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
    paint(ctx, width, height, POSE, {at: 0, work: levels, effort: 0.7, yaw: now.yaw, pitch: 6, frame: [62, 6], trail: false, room: 0.94});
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

// Someone who rests between two sets.
export function Resting() {
  const paint = usePainter();
  const canvas = useRef(null);
  const seconds = useRef(0);
  const [playing] = useState(() => !still());
  useFrames(canvas, paint, (ctx, width, height, step) => {
    seconds.current += step;
    const now = playing ? seconds.current : 0;
    paint(ctx, width, height, REST, {at: 0, effort: 0, yaw: 58 + 12 * Math.sin(now * 0.3), pitch: 5, frame: [58, 5], seconds: now, trail: false, low: 18, room: 0.8});
  }, playing, "");
  return <canvas ref={canvas} data-ready={paint ? "" : undefined} aria-hidden="true" />;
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
  if (paint === null) return <div className="form-loop" aria-hidden="true"><Still id="pose-front" className="form-still" /></div>;
  return <div className="form-loop" data-ready="" aria-hidden="true"><canvas ref={canvas} /></div>;
}
