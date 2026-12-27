import {useEffect, useRef, useState} from "react";
import {POSES} from "../format.js";
import {prepareImage, usePhoto} from "../photos.js";

const HOW = {
  front: "Stand straight, arms slightly away from your body.",
  side: "Stand sideways, arms down.",
  back: "Turn your back to the camera, arms slightly away from your body."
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
      setError("The photo did not work. Take it again or pick one from your gallery.");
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
      <div className="camera-how">
        <img className="form-thumb" src={`/moves/pose-${pose}.webp`} alt="" width="400" height="400" />
        <p className="cue">{HOW[pose]} Use the same place, light and kind of clothes every week.</p>
      </div>
      <div className="frame" data-shot={shot ? "" : undefined}>
        <video ref={video} playsInline muted className={mirror ? "mirror" : undefined} hidden={Boolean(shot) || status === "blocked"} />
        {ghost && lastUrl && !shot && status === "ready" && <img className={`ghost${mirror ? " mirror" : ""}`} src={lastUrl} alt="" />}
        {shotUrl && <img src={shotUrl} alt={`Your new ${POSES[pose].toLowerCase()} photo`} />}
        {!shot && status === "starting" && <p>Camera is opening</p>}
        {!shot && status === "blocked" && <p>The camera did not open. Allow camera access in your browser, or pick a photo from your gallery.</p>}
        {count !== null && <b className="count" role="status">{count}</b>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {shot ? (
        <div className="actions">
          <button type="button" className="primary" onClick={() => onPhoto(shot)}>Keep this photo</button>
          <button type="button" onClick={() => setShot(null)}>Take again</button>
        </div>
      ) : (
        <>
          {status === "ready" && (
            <>
              <div className="camera-row">
                <div role="group" aria-label="Timer">
                  {DELAYS.map(value => <button key={value} type="button" aria-pressed={delay === value} onClick={() => setDelay(value)}>{value ? `${value} sec` : "Off"}</button>)}
                </div>
                <button type="button" onClick={() => setFacing(mirror ? "environment" : "user")}>Switch camera</button>
                {lastUrl && <button type="button" aria-pressed={ghost} onClick={() => setGhost(!ghost)}>Show last photo</button>}
              </div>
              <div className="actions">
                {count === null
                  ? <button type="button" className="primary" onClick={() => delay ? setCount(delay) : take(video.current)}>Take photo</button>
                  : <button type="button" className="primary" onClick={() => setCount(null)}>Stop timer</button>}
              </div>
            </>
          )}
          <div className="actions">
            <label className="button">
              Pick from gallery
              <input type="file" accept="image/*" className="hidden" onChange={event => { if (event.target.files[0]) take(event.target.files[0]); event.target.value = ""; }} />
            </label>
            {pose !== "front" && <button type="button" onClick={onSkip}>Skip {POSES[pose].toLowerCase()}</button>}
            <button type="button" onClick={onClose}>Stop check-in</button>
          </div>
        </>
      )}
    </section>
  );
}
