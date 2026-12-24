const GITHUB = "https://github.com/krishnakm143";
const repo = name => `${GITHUB}/${name}`;

export const person = {
  name: "Udit Mishra",
  role: "Generative AI Engineer",
  intro:
    "I build LLM agents, retrieval systems and voice AI, and I run them in production. Three years in, now an AI Engineer at Reyna Solutions.",
  location: "Vadodara, India",
  email: "krshnac818@gmail.com",
  linkedin: "https://www.linkedin.com/in/udit-mishra-89714818a/",
  github: GITHUB,
  resume: `${import.meta.env.BASE_URL}Udit_Mishra_Resume.pdf`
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
      "Shipped containerized FastAPI services covering REST APIs, embeddings and vector storage.",
      "Built Ai_Gateway, an open-source Python SDK for multi-provider LLM deployments."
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

// `lines` sets the line breaks of the large title. `act` names what the robot does, in robot/acts.js.
export const projects = [
  {
    id: "mori",
    act: "heart",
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
    act: "molecule",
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
    act: "crowd",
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
    id: "graphrag",
    act: "graph",
    lines: ["GraphRAG", "Scholar"],
    kind: "Open source",
    summary: "Answers questions that span several research papers by walking a knowledge graph, and checks every citation before replying.",
    points: [
      "Extracts a scholarly graph from paper text and resolves duplicate entities, so \"L. Okafor\" and \"Lena Okafor\" become one person.",
      "Follows typed paths through the graph, then verifies the citations. If they fail, it traverses again.",
      "On the project's own 25-question benchmark, graph retrieval answers every multi-hop question; vector-only search answers 38% of them."
    ],
    stack: ["LangGraph", "FastAPI", "Neo4j export", "d3", "Docker"],
    code: repo("graphrag-scholar")
  },
  {
    id: "loopmind",
    act: "memory",
    lines: ["LoopMind", "Memory"],
    kind: "Open source research prototype",
    summary: "A memory service for AI agents that explains why it returned each memory.",
    points: [
      "Redacts personal data and screens for prompt injection before anything is stored.",
      "Stores records in Postgres, embeddings in Qdrant and entities in Neo4j.",
      "Answers hybrid queries that weigh vector similarity, graph links, recency and trust, with an explanation for each result."
    ],
    stack: ["FastAPI", "PostgreSQL", "Qdrant", "Neo4j", "Redis", "Docker Compose"],
    code: repo("Loop_MInd-Memory")
  },
  {
    id: "voice",
    act: "voice",
    lines: ["Voice", "Assistant"],
    kind: "Full-stack project",
    summary: "A real-time assistant you can speak or type to, with replies that stream back as they are generated.",
    points: [
      "Turns speech into text and replies into speech with the browser's audio APIs.",
      "Streams responses in real time and exports the transcript."
    ],
    stack: ["Next.js", "TypeScript", "Browser Audio APIs", "STT / TTS"]
  },
  {
    id: "sql",
    act: "table",
    lines: ["SQL Agent"],
    kind: "Text-to-SQL and RAG project",
    summary: "Ask a database a question in plain English and get a checked, sandboxed SQL answer.",
    points: [
      "Validates every generated query and runs it in a sandbox.",
      "Finds the right tables with schema retrieval on Qdrant.",
      "Collects ratings and feedback on each answer."
    ],
    stack: ["GPT-4o", "Qdrant", "RAG", "NL2SQL"]
  },
  {
    id: "gateway",
    act: "juggle",
    lines: ["Ai_Gateway"],
    kind: "Open-source Python SDK",
    summary: "One interface to many model providers. When a provider fails, the request falls through to the next.",
    points: [
      "Routes across OpenAI, Anthropic, Gemini and open-source models, with fallback.",
      "Tracks latency per provider.",
      "Scores response quality, so providers can be compared on real traffic."
    ],
    stack: ["Python", "LLM observability", "Fallback routing"]
  }
];

export const repos = [
  {name: "FinAgent Research", slug: "finagent-research", area: "Agents", text: "Equity-research agents with a critic that traces every number back to a tool output."},
  {name: "CareLoop", slug: "careloop", area: "Agents", text: "Healthcare agent platform where a clinician approves clinical content before a patient sees it. Synthetic patients only."},
  {name: "Socratic Tutor", slug: "socratic-tutor", area: "Agents", text: "Adaptive tutor that tracks mastery with Bayesian Knowledge Tracing and hints without giving the answer away."},
  {name: "Nutrition Agent", slug: "nutrition-agent", area: "Agents", text: "Multi-turn meal logging and health Q&A, with MCP tools and a judge that checks answers for safety."},
  {name: "Ask Udit", slug: "ask-udit", area: "Agents", text: "An agent that answers recruiters from my resume and scores my fit against a job description."},
  {name: "TrialMatch", slug: "clinical-trial-matcher", area: "Retrieval", text: "Matches a clinical note to recruiting trials, with a verdict and evidence for each criterion."},
  {name: "ClaimFlow", slug: "claimflow-docai", area: "Documents", text: "Insurance claims pipeline: reads the packet, cross-checks it, scores fraud and pauses for human review."},
  {name: "ContractGuard", slug: "contract-guard", area: "Documents", text: "Splits a contract into clauses, scores risk against a playbook and drafts tracked changes."},
  {name: "FraudShield", slug: "fraudshield-ml", area: "Machine learning", text: "Card-fraud model with a cost-based threshold, reasons for each prediction and drift monitoring."},
  {name: "Supply Chain Copilot", slug: "supplychain-copilot", area: "Machine learning", text: "Demand forecasts and reorder plans, with an analyst agent that only quotes numbers it computed."},
  {name: "EvalForge", slug: "evalforge", area: "LLM quality", text: "Regression tests for LLM apps that fail the pull request when quality drops."},
  {name: "PromptShield", slug: "promptshield", area: "LLM quality", text: "Guardrail layer against prompt injection, jailbreaks and data leaks. Try it above."},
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

// `image` is a file in public/certificates. `note` says what the certificate is for, as printed on it.
// Without an image, a certificate with a `url` gets a plain tile that links to it.
const credly = id => `https://www.credly.com/badges/${id}`;
export const certifications = [
  {title: "Professional Data Engineer", place: "Google Cloud", note: "Certified February 2026, valid to February 2028", url: credly("dfc07109-bab2-40d0-a90e-07677e55fb4c")},
  {title: "Agentic AI Training Program", place: "EY", note: "Completed, with a capstone project", image: "ey-agentic-ai.webp"},
  {title: "Python 3.4.3 Training", place: "Spoken Tutorial Project, IIT Bombay", note: "Passed the exam with 91%, July 2023", image: "iit-bombay-python.webp"},
  {title: "AI Bootcamp", place: "IntelliPaat", note: "Took part, June 2026", image: "intellipaat-ai-bootcamp.webp"},
  {title: "Build AI Automations That Work For You", place: "NxtWave", note: "Took part in the workshop, June 2026", image: "nxtwave-ai-automations.webp"},
  {title: "Artificial Intelligence", place: "Great Learning", note: "Neural networks, NLP and ML fundamentals"}
];

export const skillBadges = [
  {title: "Build a Data Warehouse with BigQuery", url: credly("a6e0dd0c-fcf8-4f73-b845-116cea129235")},
  {title: "Engineer Data for Predictive Modeling with BigQuery ML", url: credly("3ba12e63-acb8-440e-95af-76f3459c348e")},
  {title: "Prepare Data for ML APIs on Google Cloud", url: credly("18cfdde5-3ee9-42fe-8557-0840087fb50e")},
  {title: "Build Infrastructure with Terraform on Google Cloud", url: credly("ff2e142a-db61-4b31-b19d-3b7fbe81db68")},
  {title: "Implement Load Balancing on Compute Engine", url: credly("8afeb322-bb07-4264-891e-6b53d6c72620")},
  {title: "Set Up an App Dev Environment on Google Cloud", url: credly("e08e0c10-da68-4e82-a5cd-6cd82447793b")}
];
export const credlyProfile = "https://www.credly.com/users/udit-mishra.98ac2fdd/badges";
