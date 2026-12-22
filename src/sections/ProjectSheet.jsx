import {useRef} from "react";
import gsap from "gsap";
import {useGSAP} from "@gsap/react";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const HIDDEN = {"--reveal": "0%"};

export default function ProjectSheet({project, onClose}) {
  const dialog = useRef(null);
  const closing = useRef(false);

  const {contextSafe} = useGSAP(
    () => {
      const el = dialog.current;
      const opener = document.activeElement;
      el.showModal();
      if (!calm()) {
        gsap.fromTo(el, HIDDEN, {"--reveal": "100%", duration: 0.7, ease: "expo.out"});
        gsap.from(".sheet-body > *", {x: -36, autoAlpha: 0, duration: 0.6, stagger: 0.05, delay: 0.12, ease: "expo.out", clearProps: "all"});
      }
      return () => opener?.focus?.({preventScroll: true});
    },
    {scope: dialog}
  );

  const close = contextSafe(() => {
    if (closing.current) return;
    closing.current = true;
    const done = () => {
      dialog.current?.close();
      onClose();
    };
    if (calm()) done();
    else gsap.to(dialog.current, {...HIDDEN, duration: 0.35, ease: "power3.in", onComplete: done});
  });

  return (
    <dialog
      ref={dialog}
      className="project-sheet"
      data-lenis-prevent
      aria-labelledby="sheet-title"
      onCancel={e => {
        e.preventDefault();
        close();
      }}
      onClick={e => e.target === dialog.current && close()}
    >
      <div className="sheet-body">
        <button type="button" className="button button-dark sheet-close" onClick={close}>Close</button>
        <h2 id="sheet-title">{project.lines.join(" ")}</h2>
        <p className="project-kind">{project.kind}</p>
        <p className="sheet-summary">{project.summary}</p>
        <h3>{project.work ? "What I did" : "How it works"}</h3>
        <ul>{project.points.map(p => <li key={p}>{p}</li>)}</ul>
        <h3>Built with</h3>
        <p>{project.stack.join(", ")}</p>
        {(project.demo || project.code) && (
          <div className="actions">
            {project.demo && <a className="button button-dark" href={project.demo} target="_blank" rel="noreferrer">Open the live demo</a>}
            {project.code && <a className="button button-line" href={project.code} target="_blank" rel="noreferrer">Read the code on GitHub</a>}
          </div>
        )}
      </div>
    </dialog>
  );
}
