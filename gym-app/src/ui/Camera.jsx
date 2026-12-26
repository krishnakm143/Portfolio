import {useEffect, useRef, useState} from "react";
import {POSES} from "../format.js";
import {prepareImage, usePhoto} from "../photos.js";

const HOW = {
  front: "Seedha khade ho, haath thode door.",
  side: "Side se khade ho, haath neeche.",
  back: "Peeth camera ki taraf, haath thode door."
};
const DELAYS = [0, 5, 10];

function useUrl(blob) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!blob) return setUrl(null);
    const made = URL.createObjectURL(blob);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [blob]);
  return url;
}

export default function Camera({pose, lastId, onPhoto, onSkip, onClose}) {
  const video = useRef(null);
  const [facing, setFacing] = useState("environment");
  const [status, setStatus] = useState("starting");
  const [ghost, setGhost] = useState(true);
  const [delay, setDelay] = useState(5);
  const [count, setCount] = useState(null);
  const [shot, setShot] = useState(null);
  const [error, setError] = useState(null);
  const lastUrl = usePhoto(lastId, pose);
  const shotUrl = useUrl(shot);
  const mirror = facing === "user";

  useEffect(() => {
    let live = true;
    let stream = null;
    setStatus("starting");
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("blocked");
      return;
    }
    navigator.mediaDevices.getUserMedia({audio: false, video: {facingMode: facing, width: {ideal: 1440}, height: {ideal: 1920}}}).then(async got => {
      if (!live) return got.getTracks().forEach(track => track.stop());
      stream = got;
      video.current.srcObject = got;
      await video.current.play().catch(() => {});
      if (live) setStatus("ready");
    }).catch(() => live && setStatus("blocked"));
    return () => {
      live = false;
      stream?.getTracks().forEach(track => track.stop());
    };
  }, [facing]);

  async function take(source) {
    setError(null);
    try {
      setShot(await prepareImage(source));
    } catch {
      setError("Photo nahi ban payi. Phir se lo ya gallery se chuno.");
    }
  }

  useEffect(() => {
    if (count === null) return;
    if (count === 0) {
      setCount(null);
      take(video.current);
      return;
    }
    const id = setTimeout(() => setCount(count - 1), 1000);
    return () => clearTimeout(id);
  }, [count]);

  return (
    <section className="camera">
      <h1>{POSES[pose]} photo</h1>
      <p className="cue">{HOW[pose]} Har hafte wahi jagah, wahi light, waise hi kapde.</p>
      <div className="frame" data-shot={shot ? "" : undefined}>
        <video ref={video} playsInline muted className={mirror ? "mirror" : undefined} hidden={Boolean(shot) || status === "blocked"} />
        {ghost && lastUrl && !shot && status === "ready" && <img className={`ghost${mirror ? " mirror" : ""}`} src={lastUrl} alt="" />}
        {shotUrl && <img src={shotUrl} alt={`${POSES[pose]} photo abhi wali`} />}
        {!shot && status === "starting" && <p>Camera khul raha hai</p>}
        {!shot && status === "blocked" && <p>Camera nahi khula. Browser mein camera ki permission do, ya gallery se photo chuno.</p>}
        {count !== null && <b className="count" role="status">{count}</b>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {shot ? (
        <div className="actions">
          <button type="button" className="primary" onClick={() => onPhoto(shot)}>Ye photo rakho</button>
          <button type="button" onClick={() => setShot(null)}>Dobara lo</button>
        </div>
      ) : (
        <>
          {status === "ready" && (
            <>
              <div className="camera-row">
                <div role="group" aria-label="Timer">
                  {DELAYS.map(value => <button key={value} type="button" aria-pressed={delay === value} onClick={() => setDelay(value)}>{value ? `${value} sec` : "Turant"}</button>)}
                </div>
                <button type="button" onClick={() => setFacing(mirror ? "environment" : "user")}>Camera palto</button>
                {lastUrl && <button type="button" aria-pressed={ghost} onClick={() => setGhost(!ghost)}>Pichli photo upar</button>}
              </div>
              <div className="actions">
                {count === null
                  ? <button type="button" className="primary" onClick={() => delay ? setCount(delay) : take(video.current)}>Photo lo</button>
                  : <button type="button" className="primary" onClick={() => setCount(null)}>Timer roko</button>}
              </div>
            </>
          )}
          <div className="actions">
            <label className="button">
              Gallery se chuno
              <input type="file" accept="image/*" className="hidden" onChange={event => { if (event.target.files[0]) take(event.target.files[0]); event.target.value = ""; }} />
            </label>
            {pose !== "front" && <button type="button" onClick={onSkip}>{POSES[pose]} chhodo</button>}
            <button type="button" onClick={onClose}>Check-in band karo</button>
          </div>
        </>
      )}
    </section>
  );
}
