import {useRef, useState} from "react";
import gsap from "gsap";
import {ScrollTrigger} from "gsap/ScrollTrigger";
import {useGSAP} from "@gsap/react";
import {certifications, education, jobs, liveSites, person, projects, repos, skills} from "./content";
import {useField} from "./useField";
import ProjectSheet from "./sections/ProjectSheet";
import ShieldDemo from "./sections/ShieldDemo";

gsap.registerPlugin(ScrollTrigger, useGSAP);

function Header() {
  return (
    <header className="bar">
      <a className="bar-name" href="#top">{person.name}</a>
      <nav aria-label="Sections">
        <a href="#experience">Experience</a>
        <a href="#projects">Projects</a>
        <a href="#demo">Live demo</a>
        <a href="#skills">Skills</a>
        <a href="#contact">Contact</a>
      </nav>
      <a className="button button-small" href={person.resume} download>Download resume</a>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero" id="top" data-shape="name">
      <h1>{person.name}</h1>
      <div className="hero-text">
        <p className="hero-role">{person.role}</p>
        <p>{person.intro}</p>
        <div className="actions">
          <a className="button" href={person.resume} download>Download resume</a>
          <a className="button button-quiet" href="#projects">See the work</a>
        </div>
      </div>
    </section>
  );
}

function Experience() {
  return (
    <section className="sheet" id="experience" data-shape="scatter" data-cover>
      <h2 className="stretch">Experience</h2>
      <ol className="jobs">
        {jobs.map(job => (
          <li key={job.dates}>
            <div>
              <h3>{job.role}</h3>
              <p className="job-company">{job.company}</p>
              <p className="job-dates">{job.dates}</p>
            </div>
            <ul>{job.points.map(p => <li key={p}>{p}</li>)}</ul>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Project({project, onOpen}) {
  return (
    <article className="project" id={project.id} data-shape={project.shape}>
      <div className="project-text">
        <p className="project-kind">{project.kind}</p>
        <h3 className="stretch">{project.lines.map(l => <span key={l}>{l} </span>)}</h3>
        <p className="project-summary">{project.summary}</p>
        <div className="actions">
          <button type="button" className="button" aria-label={`See details of ${project.lines.join(" ")}`} onClick={() => onOpen(project)}>
            See details
          </button>
          {project.code && <a className="button button-quiet" href={project.code} target="_blank" rel="noreferrer">View code</a>}
        </div>
      </div>
    </article>
  );
}

function Repos() {
  const groups = [...new Set(repos.map(r => r.area))].map(area => [area, repos.filter(r => r.area === area)]);
  groups.push(["Live websites", liveSites]);
  return (
    <section className="sheet" id="code" data-cover>
      <h2 className="stretch">More code to read</h2>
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
    <section className="contact" id="contact" data-shape="floor">
      <h2 className="stretch"><span>Hiring an </span><span>AI engineer?</span></h2>
      <p className="lead">Tell me about the role. I'm based in {person.location}.</p>
      <p><a className="contact-email" href={`mailto:${person.email}`}>{person.email}</a></p>
      <div className="actions">
        <a className="button" href={person.resume} download>Download resume</a>
        <button type="button" className="button button-quiet" onClick={copy}>Copy email</button>
        <a className="button button-quiet" href={person.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
        <a className="button button-quiet" href={person.github} target="_blank" rel="noreferrer">GitHub</a>
      </div>
      <p className="copied" role="status">{copied}</p>
    </section>
  );
}

export default function App() {
  const root = useRef(null);
  const canvas = useRef(null);
  const field = useField(canvas);
  const [open, setOpen] = useState(null);

  // Titles widen along the typeface's width axis as they come in.
  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.utils.toArray(".stretch").forEach(title => {
          gsap.fromTo(title, {"--wdth": 62}, {
            "--wdth": 125,
            ease: "power2.out",
            scrollTrigger: {trigger: title, start: "top 98%", end: "top 50%", scrub: 0.6}
          });
        });
        gsap.from(".hero-text > *", {autoAlpha: 0, y: 28, duration: 0.9, stagger: 0.12, delay: 1.1, ease: "expo.out"});
      });
    },
    {scope: root}
  );

  const openProject = project => {
    setOpen(project);
    field.current?.setFocus(true);
  };
  const closeProject = () => {
    setOpen(null);
    field.current?.setFocus(false);
  };

  return (
    <div ref={root}>
      <canvas ref={canvas} className="field" aria-hidden="true" />
      <Header />
      <main>
        <Hero />
        <Experience />
        <section id="projects" aria-label="Projects">
          {projects.map(p => <Project key={p.id} project={p} onOpen={openProject} />)}
        </section>
        <ShieldDemo />
        <Repos />
        <Contact />
      </main>
      {open && <ProjectSheet project={open} onClose={closeProject} />}
    </div>
  );
}
