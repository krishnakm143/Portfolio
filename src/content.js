const GITHUB = "https://github.com/krishnakm143";
const repo = name => `${GITHUB}/${name}`;

export const person = {
  name: "Udit Mishra",
  role: "AI Engineer",
  intro:
    "I build LLM agents, retrieval systems and the tooling that keeps them honest in production: tracing, evals, guardrails and drift checks. Over three years in, now at Reyna Solutions.",
  location: "Vadodara, India",
  email: "krshnac818@gmail.com",
  linkedin: "https://www.linkedin.com/in/udit-mishra-89714818a/",
  github: GITHUB,
  resume: "/Udit_Mishra_Resume.pdf"
};

export const jobs = [
  {
    role: "AI Engineer",
    company: "Reyna Solutions",
    dates: "Oct 2026 – Present",
    points: [
      "Own the LangGraph agent runtime, MCP tool layer, memory, persona scoring and recommendation logic for Mori AI, an AI longevity companion.",
      "Build the event-driven backend (transactional outbox, Kafka/NATS projectors, Postgres read models, Redis), so every tool call writes a business row and an event atomically.",
      "Implement guardrails, a schema-validated tool gateway, and LangSmith tracing and evals to keep the agent safe, observable and replayable."
    ]
  },
  {
    role: "Artificial Intelligence Engineer",
    company: "WebbyButter Technologies",
    dates: "Feb 2024 – Sep 2026",
    points: [
      "Architected and deployed multi-agent pipelines with LangGraph and LangChain across 7+ model providers, including OpenAI, Anthropic, Gemini and Mistral.",
      "Delivered RAG pipelines, backend APIs, cloud deployments and production support for clients including Evenuefy and PharmaSuper.",
      "Shipped containerized FastAPI services covering REST APIs, embeddings and vector storage."
    ]
  },
  {
    role: "Software Engineer",
    company: "WebbyButter Technologies",
    dates: "Aug 2023 – Feb 2024",
    points: [
      "Built and maintained JWT-secured REST APIs with Alembic migrations on PostgreSQL.",
      "Maintained GitHub CI/CD and deployed to Docker and VM environments across testing, staging and production."
    ]
  },
  {
    role: "Frontend Developer Intern",
    company: "Top-Notch IT Consultant",
    dates: "May 2023 – Jun 2023",
    points: ["Built responsive single-page apps in React, with reusable components, API integration and lazy loading."]
  }
];

// Featured projects, in the order the tour visits them. `lines` sets the title's line breaks,
// `glyph` names the drawing on the project's screen in house/labels.js.
export const projects = [
  {
    id: "mori",
    glyph: "glucose",
    lines: ["Mori AI"],
    kind: "Current work at Reyna Solutions",
    work: true,
    summary: "A chat-first longevity companion that turns meals, sleep, activity and glucose data into predictions and well-timed coaching.",
    points: [
      "Working on a LangGraph agent with an 8-stage turn lifecycle: context load, tool dispatch, policy filter, event emit, memory write-back and more. An MCP tool surface is the agent's only write path.",
      "Designing the data spine: an event log as source of truth, a transactional outbox to Kafka/NATS, idempotent projectors building read models, and deferred jobs that check predictions after the fact.",
      "Covering persona scoring, a Beta/Thompson-sampling intervention recommender, a pgvector RAG knowledge base, and 4-layer guardrails with LangSmith observability."
    ],
    stack: ["LangGraph", "MCP", "Kafka / NATS", "PostgreSQL", "pgvector", "Redis", "LangSmith"]
  },
  {
    id: "pharmasuper",
    glyph: "molecule",
    lines: ["PharmaSuper"],
    kind: "Client work at WebbyButter",
    work: true,
    summary: "An AI assistant for the pharmaceutical industry that answers from pharmaceutical documents.",
    points: [
      "Built the AI features using machine learning models and retrieval-augmented generation.",
      "Developed backend APIs, vector search pipelines and semantic document retrieval for pharmaceutical knowledge.",
      "Integrated multiple AI models and tuned prompts to improve response accuracy in production."
    ],
    stack: ["RAG", "Vector search", "Backend APIs", "Multi-model integration"]
  },
  {
    id: "evenuefy",
    glyph: "seating",
    lines: ["Evenuefy"],
    kind: "Client work at WebbyButter",
    work: true,
    summary: "An event platform for virtual, hybrid and in-person events, with assistants that help attendees find their way.",
    points: [
      "Built LLM assistants for event information, attendee support and platform navigation.",
      "Developed scalable backend APIs and RAG workflows for document and knowledge search.",
      "Managed production deployments, bug fixes, CI/CD pipelines and cloud infrastructure."
    ],
    stack: ["LLM assistants", "RAG", "Backend APIs", "CI/CD", "Cloud"]
  },
  {
    id: "tracelab",
    glyph: "trace",
    lines: ["AgentOps", "TraceLab"],
    kind: "Open source, 2026",
    summary: "Tracing, cost budgets and trace-driven evals for LangGraph agents, so a runaway loop is caught before the bill is.",
    points: [
      "Instruments every model and tool call with OpenTelemetry, using the GenAI semantic conventions.",
      "Puts token, cost and step budgets around each run, and stops loops that repeat the same tool call.",
      "Turns recorded traces into regression tests that fail CI when an agent changes behaviour.",
      "Serves traces over a FastAPI API with Prometheus metrics. The full stack adds a Collector, Jaeger and Grafana."
    ],
    stack: ["LangGraph", "OpenTelemetry", "FastAPI", "SQLite", "Prometheus", "Docker Compose"],
    code: repo("agentops-tracelab"),
    demo: "https://agentops-tracelab.vercel.app"
  },
  {
    id: "forge",
    glyph: "json",
    lines: ["ToolCall", "Forge"],
    kind: "Open source, 2026",
    summary: "Fine-tunes a small open model with LoRA to call tools reliably, measures it, and serves many adapters behind one gateway.",
    points: [
      "Builds a tool-calling dataset, trains LoRA adapters and scores them on valid JSON, the right function, the right arguments and knowing when not to call a tool.",
      "Serves one adapter per tenant on a shared base model with vLLM multi-LoRA.",
      "Its OpenAI-compatible gateway validates every call against the tool's JSON schema and retries with a repair prompt."
    ],
    stack: ["PEFT / LoRA", "TRL", "vLLM", "FastAPI", "JSON Schema", "Prometheus"],
    code: repo("toolcall-forge"),
    demo: "https://toolcall-forge.vercel.app"
  },
  {
    id: "driftwatch",
    glyph: "drift",
    lines: ["DriftWatch"],
    kind: "Open source, 2026",
    summary: "A complete MLOps loop for a model in production: monitor drift, retrain, gate the new model, roll it out as a canary, promote or roll back.",
    points: [
      "Tracks feature drift with PSI, Kolmogorov-Smirnov and Jensen-Shannon statistics.",
      "Retrains when drift crosses a policy, and only promotes a model that beats the current one on a bootstrap test.",
      "Keeps versions in an MLflow registry and sends a share of traffic to the candidate before promotion."
    ],
    stack: ["MLflow", "scikit-learn", "FastAPI", "PostgreSQL", "Prometheus", "Grafana"],
    code: repo("driftwatch-mlops"),
    demo: "https://driftwatch-mlops.vercel.app"
  },
  {
    id: "askudit",
    glyph: "chat",
    lines: ["Ask Udit"],
    kind: "Open source",
    summary: "An agent that answers recruiters from my resume, scores my fit against a job description and passes their message on to me.",
    points: [
      "Answers only from a knowledge base of my work, with a source for each fact, and says so when it has no record.",
      "Scores a pasted job description against my skills, with honest gaps and a note on years of experience.",
      "Never negotiates salary or dates, and catches prompt injection before any model call."
    ],
    stack: ["LangGraph", "FastAPI", "Groq / Claude", "SQLite", "Evals"],
    code: repo("ask-udit")
  },
  {
    id: "careloop",
    glyph: "loop",
    lines: ["CareLoop"],
    kind: "Open source",
    summary: "A healthcare agent platform where a clinician approves anything clinical before a patient sees it. All patients are synthetic.",
    points: [
      "A supervisor routes to five domain agents: medication safety, evidence, trial scouting, care coordination and more.",
      "Every clinical sentence carries a citation, and an output guard blocks numbers that are not in the cited source.",
      "Per-patient memory, resumable approvals and a hash-chained audit log, on Postgres with pgvector and MCP."
    ],
    stack: ["LangGraph", "PostgreSQL", "pgvector", "MCP", "FHIR"],
    code: repo("careloop")
  },
  {
    id: "trialmatch",
    glyph: "checklist",
    lines: ["TrialMatch"],
    kind: "Open source",
    summary: "Paste a de-identified clinical note and get recruiting trials, with a met, not met or unknown verdict for every criterion.",
    points: [
      "Ingests recruiting trials from the ClinicalTrials.gov API and parses their free-text eligibility criteria.",
      "Finds candidates with hybrid retrieval, BM25 and dense vectors fused with reciprocal rank fusion.",
      "Applies hard filters first, then reasons per criterion with schema-validated LLM output backed by a rule engine."
    ],
    stack: ["Hybrid RAG", "FastAPI", "Pydantic", "Groq / Claude", "Docker"],
    code: repo("clinical-trial-matcher")
  }
];

export const repos = [
  {name: "FinAgent Research", slug: "finagent-research", area: "Agents", text: "Equity-research agents with a critic that traces every number back to a tool output."},
  {name: "Socratic Tutor", slug: "socratic-tutor", area: "Agents", text: "Adaptive tutor that tracks mastery with Bayesian Knowledge Tracing and hints without giving the answer away."},
  {name: "Nutrition Agent", slug: "nutrition-agent", area: "Agents", text: "Multi-turn meal logging and health Q&A, with MCP tools and a judge that checks answers for safety."},
  {name: "GraphRAG Scholar", slug: "graphrag-scholar", area: "Retrieval", text: "Answers questions across research papers by walking a knowledge graph, and checks each citation before replying."},
  {name: "LoopMind Memory", slug: "Loop_MInd-Memory", area: "Retrieval", text: "Memory service for agents that explains why it returned each memory. A research prototype."},
  {name: "ClaimFlow", slug: "claimflow-docai", area: "Documents", text: "Insurance claims pipeline: reads the packet, cross-checks it, scores fraud and pauses for human review."},
  {name: "ContractGuard", slug: "contract-guard", area: "Documents", text: "Splits a contract into clauses, scores risk against a playbook and drafts tracked changes."},
  {name: "FraudShield", slug: "fraudshield-ml", area: "Machine learning", text: "Card-fraud model with a cost-based threshold, reasons for each prediction and drift monitoring."},
  {name: "Supply Chain Copilot", slug: "supplychain-copilot", area: "Machine learning", text: "Demand forecasts and reorder plans, with an analyst agent that only quotes numbers it computed."},
  {name: "EvalForge", slug: "evalforge", area: "LLM quality", text: "Regression tests for LLM apps that fail the pull request when quality drops."},
  {name: "PromptShield", slug: "promptshield", area: "LLM quality", text: "Guardrail layer against prompt injection, jailbreaks and data leaks. Try it in the lab."},
  {name: "PR Sentinel", slug: "pr-sentinel", area: "LLM quality", text: "Pull-request reviewer that pairs static analysis with an LLM and comments on the exact line."}
].map(r => ({...r, url: repo(r.slug)}));

export const liveSites = [
  {name: "GenAlpha Labs", url: "https://genalphalabs.in", text: "Company site for a robotics lab supplier, in plain HTML, CSS and JavaScript."},
  {name: "B-TRONIKS", url: "https://btroniks.com", text: "Company site for a mechatronics and IoT firm, in plain HTML, CSS and JavaScript."}
];

export const skills = [
  ["Agents and LLMs", "LangGraph, LangChain, LlamaIndex, multi-agent orchestration, tool calling, MCP, RAG, prompt engineering"],
  ["Machine learning", "Scikit-learn, NumPy, Pandas, embeddings, vector similarity search, classification, feature engineering, model evaluation"],
  ["Voice and language", "Speech-to-text, text-to-speech, real-time voice streaming, Hugging Face, NLP"],
  ["Backend", "Python 3.10+, FastAPI, async programming, REST APIs, JWT auth, Alembic, Node.js, Express"],
  ["Data", "PostgreSQL, Qdrant, FAISS, Redis, Neo4j, MySQL"],
  ["Delivery", "Docker, Docker Compose, CI/CD on GitHub"],
  ["Frontend", "React, Next.js, TypeScript, Angular 19"]
];

export const education = [
  {title: "Master of Computer Applications, IT", place: "SVIT, Vasad", dates: "2025 – 2027 (expected Apr 2027)"},
  {title: "Bachelor of Computer Applications, IT", place: "Parul University, Vadodara", dates: "2022 – 2025, CGPA 7.66"}
];

export const certifications = [
  {title: "Artificial Intelligence", place: "Great Learning"},
  {
    title: "Python Programming",
    place: "IIT Bombay",
    url: "https://drive.google.com/file/d/1On1hBAEgKdDoNejVFyLo8hXPoAM4JTdu/view?usp=sharing"
  }
];
