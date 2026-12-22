import {useEffect, useRef, useState} from "react";
import gsap from "gsap";
import {ScrollTrigger} from "gsap/ScrollTrigger";
import {useGSAP} from "@gsap/react";
import Lenis from "lenis";
import {certifications, education, jobs, liveSites, person, projects, repos, skills} from "./content";
import {useHouse} from "./useHouse";
import ProjectSheet from "./sections/ProjectSheet";
import ShieldDemo from "./sections/ShieldDemo";

gsap.registerPlugin(ScrollTrigger, useGSAP);

// Which side of the screen each project's card sits on, so it never covers its screen.
const CARD_SIDE = {askudit: "left", careloop: "left"};

function Header() {
  return (
    <header className="bar">
      <a className="bar-name" href="#top">{person.name}</a>
      <nav aria-label="Rooms">
        <a href="#experience">Experience</a>
        <a href="#projects">Projects</a>
        <a href="#demo">Live demo</a>
        <a href="#library">Skills</a>
        <a href="#contact">Contact</a>
      </nav>
      <a className="button button-small" href={person.resume} download>Download resume</a>
    </header>
  );
}

function Outside() {
  return (
    <section className="stop hero" id="top" data-stop="outside" data-side="left">
      <h1 className="hero-name">{person.name.split(" ").map(w => <span key={w}>{w} </span>)}</h1>
      <div className="card hero-text">
        <p className="hero-role">{person.role} in {person.location}</p>
        <p>{person.intro}</p>
        <div className="actions">
          <a className="button" href={person.resume} download>Download resume</a>
          <a className="button button-quiet" href="#projects">Skip to the projects</a>
        </div>
      </div>
      <p className="scroll-hint" aria-hidden="true">Scroll to come in</p>
    </section>
  );
}

function Door() {
  return (
    <section className="stop stop-short" data-stop="door" data-side="right" aria-label="Front door">
      <div className="card card-quiet">
        <p className="door-line">Come in. Every project inside runs, and most start offline with no API key.</p>
      </div>
    </section>
  );
}

function Experience() {
  return (
    <section id="experience" aria-labelledby="experience-title">
      {jobs.map((job, i) => (
        <article className="stop" data-stop={`job${i}`} data-side="right" key={job.dates}>
          <div className="card">
            {i === 0 && <h2 className="stretch" id="experience-title">Experience</h2>}
            <h3>{job.role}</h3>
            <p className="job-company">{job.company}, {job.dates}</p>
            <ul className="points">{job.points.map(p => <li key={p}>{p}</li>)}</ul>
          </div>
        </article>
      ))}
    </section>
  );
}

function Project({project, onOpen, first}) {
  const name = project.lines.join(" ");
  return (
    <article className="stop" id={project.id} data-stop={project.id} data-side={CARD_SIDE[project.id] ?? "right"}>
      <div className="card">
        {first && <h2 className="stretch" id="projects-title">Projects</h2>}
        <p className="project-kind">{project.kind}</p>
        <h3 className="project-title">{project.lines.map(l => <span key={l}>{l} </span>)}</h3>
        <p className="project-summary">{project.summary}</p>
        <div className="actions">
          <button type="button" className="button" aria-label={`See details of ${name}`} onClick={() => onOpen(project)}>See details</button>
          {project.demo && <a className="button button-quiet" href={project.demo} target="_blank" rel="noreferrer" aria-label={`Open the live demo of ${name}`}>Live demo</a>}
          {project.code && <a className="button button-quiet" href={project.code} target="_blank" rel="noreferrer" aria-label={`View the code of ${name}`}>Code</a>}
        </div>
      </div>
    </article>
  );
}

function Library() {
  const groups = [...new Set(repos.map(r => r.area))].map(area => [area, repos.filter(r => r.area === area)]);
  groups.push(["Live websites", liveSites]);
  return (
    <section className="stop library" id="library" data-stop="library" data-side="wide">
      <div className="panel">
        <h2 className="stretch">The library</h2>
        <p className="lead">
          {repos.length} more projects on GitHub, each with its own tests. Most run offline on synthetic data, so you can clone one and
          check it without an API key.
        </p>
        {groups.map(([area, items]) => (
          <div className="repo-area" key={area}>
            <h3>{area}</h3>
            <ul>
              {items.map(r => (
                <li key={r.url}>
                  <a href={r.url} target="_blank" rel="noreferrer">
                    <span className="repo-name">{r.name}</span>
                    <span>{r.text}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <h2 className="stretch" id="skills">Skills</h2>
        <dl className="skills">
          {skills.map(([area, list]) => (
            <div key={area}>
              <dt>{area}</dt>
              <dd>{list}</dd>
            </div>
          ))}
        </dl>

        <div className="study">
          <div>
            <h2>Education</h2>
            {education.map(e => (
              <div key={e.title}>
                <h3>{e.title}</h3>
                <p>{e.place}</p>
                <p>{e.dates}</p>
              </div>
            ))}
          </div>
          <div>
            <h2>Certifications</h2>
            {certifications.map(c => (
              <div key={c.title}>
                <h3>{c.title}</h3>
                <p>{c.place}</p>
                {c.url && <p><a href={c.url} target="_blank" rel="noreferrer">View certificate</a></p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Contact() {
  const [copied, setCopied] = useState("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(person.email);
      setCopied("Email copied");
    } catch {
      setCopied("Copying is blocked here. Select the address instead.");
    }
  };
  return (
    <section className="stop contact" id="contact" data-stop="terrace" data-side="left">
      <div className="card card-open">
        <h2 className="stretch"><span>Hiring an </span><span>AI engineer?</span></h2>
        <p className="lead">Tell me about the role. I'm based in {person.location} and open to remote roles.</p>
        <p><a className="contact-email" href={`mailto:${person.email}`}>{person.email}</a></p>
        <div className="actions">
          <a className="button" href={person.resume} download>Download resume</a>
          <button type="button" className="button button-quiet" onClick={copy}>Copy email</button>
          <a className="button button-quiet" href={person.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
          <a className="button button-quiet" href={person.github} target="_blank" rel="noreferrer">GitHub</a>
        </div>
        <p className="copied" role="status">{copied}</p>
      </div>
    </section>
  );
}

export default function App() {
  const root = useRef(null);
  const canvas = useRef(null);
  const flash = useRef(null);
  const lenis = useRef(null);
  useHouse(canvas, flash);
  const [open, setOpen] = useState(null);

  // Smooth scrolling, driven by GSAP's clock so the camera and ScrollTrigger share one frame.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const l = new Lenis({autoRaf: false, anchors: true, lerp: 0.085});
    lenis.current = l;
    l.on("scroll", ScrollTrigger.update);
    const raf = time => l.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    document.documentElement.classList.add("lenis");
    return () => {
      gsap.ticker.remove(raf);
      l.destroy();
      lenis.current = null;
      document.documentElement.classList.remove("lenis");
    };
  }, []);

  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        // Titles widen along the typeface's width axis as they come in.
        gsap.utils.toArray(".stretch").forEach(title => {
          gsap.fromTo(title, {"--wdth": 62}, {
            "--wdth": 125,
            ease: "power2.out",
            scrollTrigger: {trigger: title, start: "top 98%", end: "top 55%", scrub: 0.6}
          });
        });
        // Each card arrives with the camera and leaves before the next stop.
        gsap.utils.toArray(".stop:not(.hero) .card").forEach(card => {
          gsap.timeline({scrollTrigger: {trigger: card.parentElement, start: "top 85%", end: "bottom 15%", scrub: true}})
            .fromTo(card, {opacity: 0, y: 40}, {opacity: 1, y: 0, duration: 0.2, ease: "power2.out"})
            .to(card, {opacity: 1, duration: 0.6})
            .to(card, {opacity: 0, y: -30, duration: 0.2, ease: "power2.in"});
        });
        gsap.to(".hero .card, .scroll-hint, .hero-name", {
          opacity: 0, y: -24, ease: "none",
          scrollTrigger: {trigger: ".hero", start: "top top", end: "40% top", scrub: true}
        });
        gsap.from(".hero-name > span", {yPercent: 110, opacity: 0, duration: 1.4, stagger: 0.14, delay: 0.5, ease: "expo.out"});
        gsap.from(".hero .card > *", {opacity: 0, y: 24, duration: 0.9, stagger: 0.1, delay: 1.2, ease: "expo.out"});
      });
    },
    {scope: root}
  );

  const openProject = project => {
    lenis.current?.stop();
    setOpen(project);
  };
  const closeProject = () => {
    setOpen(null);
    lenis.current?.start();
  };

  return (
    <div ref={root}>
      <canvas ref={canvas} className="house" aria-hidden="true" />
      <div ref={flash} className="flash" aria-hidden="true" />
      <Header />
      <main>
        <Outside />
        <Door />
        <Experience />
        <section id="projects" aria-labelledby="projects-title">
          {projects.map((p, i) => <Project key={p.id} project={p} onOpen={openProject} first={i === 0} />)}
        </section>
        <ShieldDemo />
        <Library />
        <Contact />
      </main>
      {open && <ProjectSheet project={open} onClose={closeProject} />}
    </div>
  );
}
