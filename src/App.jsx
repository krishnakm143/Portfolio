import {useCallback, useRef, useState} from "react";
import {certifications, credlyProfile, education, jobs, liveSites, person, projects, repos, skillBadges, skills} from "./content";
import {ACTS} from "./robot/acts";
import {useRobot} from "./useRobot";
import ProjectSheet from "./sections/ProjectSheet";
import ShieldDemo from "./sections/ShieldDemo";
import Title from "./sections/Title";

function Header() {
  return (
    <header className="bar">
      <a className="bar-name" href="#top">{person.name}</a>
      <nav aria-label="Sections">
        <a href="#experience">Experience</a>
        <a href="#projects">Projects</a>
        <a href="#demo">Live demo</a>
        <a href="#skills">Skills</a>
        <a href="#certificates">Certificates</a>
        <a href="#contact">Contact</a>
      </nav>
      <a className="button button-small" href={person.resume} download>Download resume</a>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero" id="top" data-act="hello">
      <Title as="h1" lines={person.name.split(" ")} />
      <div className="hero-text">
        <div>
          <p className="hero-role">{person.role}</p>
          <p>{person.intro}</p>
        </div>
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
    <section className="experience" id="experience" data-act="laptop" data-cover>
      <Title as="h2" lines={["Experience"]} />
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
    <article className="project" id={project.id} data-act={project.act} data-side={ACTS[project.act].side < 0 ? "right" : "left"}>
      <div className="project-text">
        <p className="project-kind">{project.kind}</p>
        <Title lines={project.lines} />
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
      <h2>More code to read</h2>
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

      <h2 id="skills">Skills</h2>
      <dl className="skills">
        {skills.map(([area, list]) => (
          <div key={area}>
            <dt>{area}</dt>
            <dd>{list}</dd>
          </div>
        ))}
      </dl>

      <h2 id="certificates">Certificates</h2>
      <ul className="certificates">
        {certifications.map(c => (
          <li key={c.title}>
            {c.image && (
              <a href={`${import.meta.env.BASE_URL}certificates/${c.image}`} target="_blank" rel="noreferrer">
                <img src={`${import.meta.env.BASE_URL}certificates/${c.image}`} alt={`View the ${c.place} certificate for ${c.title}`} width="1500" height="1056" loading="lazy" />
              </a>
            )}
            {c.url && (
              <a className="cert-tile" href={c.url} target="_blank" rel="noreferrer">
                <span>{c.place}</span>
                <span className="cert-tile-name">{c.title}</span>
                <span>Verify on Credly</span>
              </a>
            )}
            <h3>{c.title}</h3>
            <p>{c.place}</p>
            <p>{c.note}</p>
          </li>
        ))}
      </ul>
      <h3 className="badges-title">Google Cloud skill badges</h3>
      <ul className="badges">
        {skillBadges.map(b => <li key={b.url}><a href={b.url} target="_blank" rel="noreferrer">{b.title}</a></li>)}
      </ul>
      <p><a href={credlyProfile} target="_blank" rel="noreferrer">See all my badges on Credly</a></p>

      <h2>Education</h2>
      <ul className="education">
        {education.map(e => (
          <li key={e.title}>
            <h3>{e.title}</h3>
            <p>{e.place}</p>
            <p>{e.dates}</p>
          </li>
        ))}
      </ul>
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
    <section className="contact" id="contact" data-act="bye">
      <Title as="h2" lines={["Hiring an", "AI engineer?"]} />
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
  const canvas = useRef(null);
  const wipe = useRef(null);
  const show = useRobot(canvas, wipe);
  const [open, setOpen] = useState(null);
  const onVerdict = useCallback(action => show.current?.verdict(action), [show]);

  const openProject = project => {
    setOpen(project);
    show.current?.focus(true);
  };
  const closeProject = () => {
    setOpen(null);
    show.current?.focus(false);
  };

  return (
    <>
      <div className="wipe" ref={wipe} />
      <canvas ref={canvas} className="stage" aria-hidden="true" />
      <Header />
      <main>
        <Hero />
        <Experience />
        <section id="projects" aria-label="Projects">
          {projects.map(p => <Project key={p.id} project={p} onOpen={openProject} />)}
        </section>
        <ShieldDemo onVerdict={onVerdict} />
        <Repos />
        <Contact />
      </main>
      {open && <ProjectSheet project={open} onClose={closeProject} />}
    </>
  );
}
