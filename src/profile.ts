/**
 * Everything personal on the portfolio page lives here, so you can edit
 * your details without touching any layout code.
 * Empty strings / empty arrays are simply hidden on the page.
 *
 * Privacy: this page is public. Phone numbers and home address are
 * intentionally NOT stored here.
 */
export interface Link {
  label: string;
  href: string;
  icon: string;
}

export interface Engagement {
  /** "Client" or "Company project" */
  kind: string;
  title: string;
  subtitle: string;
  period: string;
  highlights: string[];
  tech: string[];
}

export interface Job {
  company: string;
  role: string;
  period: string;
  summary: string;
  /** Direct highlights (for jobs without separate client engagements). */
  highlights: string[];
  tech: string[];
  engagements: Engagement[];
}

export interface Education {
  degree: string;
  school: string;
  period: string;
}

export const profile = {
  name: "John Calvin Villariza",
  role: "Full-Stack Software Engineer",
  /** Short line under your name. */
  tagline:
    "10+ years building web and desktop applications, mostly for Swedish clients. These days: Node.js/TypeScript backends, Vue front ends, and LLM-powered products.",
  location: "Dumaguete City, Philippines",
  /** Set to false to hide the "open to opportunities" badge. */
  available: true,
  /** Path in /public (e.g. "/avatar.jpg"). Leave empty to show initials. */
  avatar: "",
  /** Shown only in the "Get in touch" section. Empty = hidden. */
  email: "jcvillariza@gmail.com",
  /** Path in /public to a PDF résumé (e.g. "/resume.pdf"). Empty = no download button. */
  resume: "",

  about: [
    "I'm a software engineer with over 10 years of experience across hospitality, enterprise, HR-tech and analytics. I've worked the full stack, from legacy C++/MFC desktop systems to modern Angular, Vue.js, Svelte and Node.js/TypeScript applications. Recently I've been building LLM-powered products on the Claude and OpenAI APIs.",
    "Most of my career has been spent working directly with Swedish clients to modernise their platforms and deliver reliable, maintainable software. As a full-stack software engineer, I also keep strengthening my backend fundamentals alongside client work. The Exercise Lab on this site is that learning made visible: each concept is built, tested and explained in plain language.",
  ],

  /** Headline numbers shown under the hero. */
  highlights: [
    { value: "10+", label: "Years of experience" },
    { value: "6", label: "Client & product engagements" },
  ],

  /** Grouped skills, shown as chips. */
  skills: {
    Languages: ["TypeScript", "JavaScript", "PHP", "C++", "C#", "SQL"],
    Frontend: ["Vue 3", "Pinia", "Angular", "Svelte 5", "jQuery", "Adobe Flex / ActionScript"],
    Backend: ["Node.js", "Express", ".NET", "PHP", "C++ / MFC", "REST APIs", "WebSockets"],
    Databases: ["PostgreSQL", "Microsoft SQL Server", "MySQL", "Prisma"],
    "AI / LLM": ["Claude API", "OpenAI API", "Multi-model pipelines"],
    "Cloud & DevOps": ["Docker", "GitHub Actions (CI/CD)", "Railway", "Microsoft Azure", "AWS"],
    Testing: ["Vitest", "node:test", "Supertest"],
  } as Record<string, string[]>,

  /** Things you focus on, shown as cards. */
  focus: [
    { icon: "🤖", title: "LLM-powered products", text: "Multi-model pipelines that turn code changes into plain-language insight." },
    { icon: "🛡️", title: "Correctness under concurrency", text: "Job queues, optimistic concurrency, idempotency keys, request coalescing." },
    { icon: "🔐", title: "Secure auth", text: "OAuth / OIDC + PKCE, GitHub Apps, encrypted tokens, safe sessions." },
    { icon: "🏗️", title: "Modernising legacy systems", text: "Moving desktop C++/MFC features to modern web stacks without breaking the business." },
  ],

  experience: [
    {
      company: "Miller Development",
      role: "Software Engineer",
      period: "Dec 2016 – Present",
      summary:
        "Deliver and modernise business systems for Swedish clients: maintaining legacy applications, building new web systems, and collaborating with client technical teams.",
      highlights: [],
      tech: [],
      engagements: [
        {
          kind: "Client",
          title: "Företagarna Norrköping & Partners",
          subtitle: "Event ticketing and check-in platform · Full-Stack Engineer",
          period: "Nov 2026 – Present",
          highlights: [
            "Joined a small team building a platform where a Swedish business network sells event tickets, takes card payments and checks guests in at the door.",
            "Built admin screens for running several events: creating and archiving events, ticket types, attendee lists and printable posters.",
            "Built a self-service portal where sponsors register their own guests through a private link, without needing an account.",
            "Built QR-code check-in that staff can install on their phones as an app, with a set check-in window and access limited to assigned events.",
            "Improved the booking flow: registering several people in one order, Stripe Checkout that works when the page is embedded in a partner's site, and VAT on receipts.",
            "Made database changes safer with automated migration checks in GitHub Actions and rollback scripts.",
          ],
          tech: ["TypeScript", "Next.js", "React", "Tailwind CSS", "Supabase", "PostgreSQL", "Stripe", "Vercel", "Vitest"],
        },
        {
          kind: "Company project",
          title: "Branch Tales",
          subtitle: "AI repository analysis platform · Full-Stack Engineer",
          period: "Aug 2026 – Present",
          highlights: [
            "Built a full-stack platform that reads a team's GitHub repositories with LLMs and turns code changes into plain-language reports for product owners: what shipped, how the product is maturing, and what to build next.",
            "Designed a two-stage AI pipeline: a coding model reads the repository and a stronger model writes the insights. Large change sets are split into related groups, so every file is read instead of being cut off at a size limit.",
            "Built progression tracking that compares each analysis with the previous one, checks whether earlier recommendations were done, and shows open gaps as a timeline with story cards.",
            "Secured sign-in with GitHub OAuth and moved repository access to a read-only GitHub App, with AES-256-GCM encrypted tokens, hashed session IDs and automatic token refresh.",
            "Moved long analyses to a Postgres-backed job queue with a separate worker: one analysis per repository at a time, and failed runs resume where they stopped.",
            "Built the Vue 3 + TypeScript client: analysis dashboards, report archives, an editable onboarding report with themes and export, and live job status with polling backoff.",
            "Shipped both apps with Docker, GitHub Actions CI/CD and Railway; tested with node:test and Vitest; wrote setup, deploy, API-contract and incident runbooks.",
          ],
          tech: ["TypeScript", "Vue 3", "Pinia", "Vite", "Node.js", "Express", "PostgreSQL", "Prisma", "pg-boss", "Docker", "Railway", "Claude / OpenAI APIs"],
        },
        {
          kind: "Client",
          title: "Whole Analytics AB",
          subtitle: "Web applications for organisation surveys and analytics",
          period: "Oct 2025 – Jul 2026",
          highlights: [
            "Joined an existing team as an additional developer across multiple applications, including two AI features.",
            "Contributed to an AI chatbot that answers questions from the client's own article library: it searches by meaning, ranks the best matches and names the sources behind each answer (retrieval-augmented generation).",
            "Contributed to automated analysis generation: survey results are matched against predefined rules, and an LLM turns the matches into a readable analysis with recommended actions.",
            "Worked on survey result features in the API, including results for closed questionnaires and combining surveys into one result.",
            "Contributed to an Admin system that imports and manages organisational data from Excel, and maintained features for managing organisations and surveys.",
            "Supported the Portal application, where organisations create and manage their own data and surveys.",
            "Developed front-end features in Angular and Svelte, and built and maintained Node.js/TypeScript APIs.",
          ],
          tech: ["Angular 10", "Svelte", "Node.js", "TypeScript", "PostgreSQL", "pgvector", "OpenAI API", "LangChain"],
        },
        {
          kind: "Client",
          title: "Sysarb AB",
          subtitle: "Pay transparency platform for analysing pay equality",
          period: "Sep 2023 – Aug 2025",
          highlights: [
            "Helped refactor parts of the Pay Equality Audit module to improve structure and maintainability.",
            "Implemented updates and improvements for the Manager and Employee dashboards.",
            "Developed front-end components in Vue.js and backend API services in Node.js with TypeScript.",
            "Worked with PostgreSQL and Microsoft SQL Server alongside the client's engineering team on improvements, bug fixes and features.",
          ],
          tech: ["Vue.js", "Node.js", "TypeScript", "PostgreSQL", "Microsoft SQL Server"],
        },
        {
          kind: "Client",
          title: "Nordman AB",
          subtitle: "Now Vitec Nordman AB · Modernisation of internal sales and product management systems",
          period: "Dec 2016 – Aug 2023",
          highlights: [
            "Maintained a legacy C++/MFC desktop application and moved functionality from older desktop versions into newer ones.",
            "Contributed to a web-based Sales Administration system used by sales representatives and front-office staff.",
            "Helped build a web version of the GS1 Product Specification application, replacing parts of the desktop system.",
            "Built Angular UI components and .NET REST API services on Microsoft SQL Server, with hosting on Microsoft Azure.",
          ],
          tech: ["C++", "MFC", "Angular", ".NET", "Microsoft SQL Server", "Azure"],
        },
      ],
    },
    {
      company: "e-HORS Corp.",
      role: "Software Engineer",
      period: "Aug 2014 – Sep 2015",
      summary: "Hotel management system covering front office, back office and restaurant operations.",
      highlights: [
        "Developed Front Office features for daily hotel transactions: check-in, check-out and guest records.",
        "Supported the Back Office system for administrative and operational data, and contributed to a restaurant POS for orders and payments.",
        "Built UI components in Adobe Flex/ActionScript and backend logic and APIs in PHP with MySQL.",
      ],
      tech: ["Adobe Flex", "ActionScript", "PHP 5.1", "MySQL"],
      engagements: [],
    },
  ] as Job[],

  education: [
    { degree: "BS Information Systems", school: "Silliman University, Dumaguete City", period: "2012 – 2014" },
    { degree: "BS Computer Science", school: "Silliman University, Dumaguete City", period: "2005 – 2007" },
  ] as Education[],

  projects: [
    {
      title: "Branch Tales",
      description: "AI repository analysis platform: reads GitHub repos with a two-stage LLM pipeline and turns code changes into plain-language progress reports for product owners.",
      tags: ["Vue 3", "Node.js", "PostgreSQL", "Claude / OpenAI", "pg-boss"],
      href: "",
      repo: "",
      internal: false,
    },
    {
      title: "Exercise Lab",
      description: "This site: an interactive learning playground where each backend concept gets a plain-English explanation and a live demo against a real API.",
      tags: ["Vue 3", "TypeScript", "Pinia", "Vue Router"],
      href: "/lab",
      repo: "https://github.com/calvinvillariza/exercise-client",
      internal: true,
    },
    {
      title: "exercise-api",
      description: "Express + TypeScript service demonstrating the event loop, CPU blocking, streams, cache-aside, WebSocket broadcasting, collaborative notes and an OIDC/PKCE login, hardened with tests and CI.",
      tags: ["Node.js", "Express", "WebSockets", "Docker", "GitHub Actions"],
      href: "",
      repo: "https://github.com/calvinvillariza/exercise-api",
      internal: false,
    },
  ],

  links: [
    { label: "GitHub", href: "https://github.com/calvinvillariza", icon: "🐙" },
    // { label: "LinkedIn", href: "https://www.linkedin.com/in/<you>", icon: "💼" },
  ] as Link[],
};
