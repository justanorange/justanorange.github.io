export type PageId =
  | 'kranz'
  | 'floven'
  | 'raylay'
  | 'rmp'
  | 'about'
  | 'photo'
  | 'display'
  | 'browser'
  | 'screensaver'
  | 'calculator'
  | 'sound'
  | 'trash';

export type PageLink = { label: string; href: string; embeddable?: boolean };

export type PageContent = {
  id: Exclude<PageId, 'display' | 'browser' | 'screensaver' | 'photo' | 'calculator' | 'sound'>;
  title: string;
  meta: string;
  heading: string;
  lead: string;
  embedUrl?: string;
  featuredProjects?: Array<{ id: PageId; label: string; summary: string }>;
  sections?: Array<{ heading: string; items?: string[]; text?: string }>;
  links?: PageLink[];
  buttonLabel?: string;
};

export const PAGES: Record<PageContent['id'], PageContent> = {
  kranz: {
    id: 'kranz',
    title: 'Kranz',
    meta: 'Go, TUI, CLI, MCP',
    heading: 'Kranz',
    embedUrl: 'https://kranz-org.github.io/kranz/',
    lead: 'Run your dev stack across local processes, containers, and SSH. Let your coding agent join it. Start local services alongside Docker or Podman Compose, WSL2, and remote SSH workloads in dependency order, inspect topology, health, ports, logs, and resource usage from a TUI or CLI, and let coding agents attach over MCP.',
    sections: [
      {
        heading: 'Highlights',
        items: [
          'Local processes, Docker/Podman Compose, standalone containers, WSL2, and SSH port forwards in one workspace',
          'TUI, CLI (with JSON output), and stdio MCP over one shared supervisor with live topology and resource usage',
          'Coding agents join your running stack via kranz mcp (plus Claude Code plugin and Agent Skill)',
          'Works with kranz.yaml, Procfile, and process-compose.yaml across multi-repo workspaces; single Go binary',
        ],
      },
    ],
    links: [
      { label: 'kranz-org.github.io/kranz', href: 'https://kranz-org.github.io/kranz/', embeddable: true },
      { label: 'github.com/kranz-org/kranz', href: 'https://github.com/kranz-org/kranz' },
    ],
    buttonLabel: 'Close',
  },
  floven: {
    id: 'floven',
    title: 'Floven',
    meta: 'TypeScript, ClickHouse',
    heading: 'Floven',
    embedUrl: 'https://floven-org.github.io/floven/',
    lead: 'One contract from track() to TTL. Define product events in TypeScript, collect them in your own app, and query your own ClickHouse tables. Runs in your application and ships no dashboard.',
    sections: [
      {
        heading: 'Highlights',
        items: [
          'Typed channels, visibility and duration tracking, React/Vue/React Native lifecycles, and persistent offline queues',
          'Catches broken metrics, retention windows, and mappers before release (floven check, explain, query.replay())',
          'Local embedded ClickHouse dev mode (floven dev) with zero external setup',
          'Codegen for TypeScript, Swift, Kotlin, Dart, Go, and Rust, plus optional SQLite WAL, Kafka, and quarantine',
        ],
      },
    ],
    links: [
      { label: 'floven-org.github.io/floven', href: 'https://floven-org.github.io/floven/', embeddable: true },
      { label: 'github.com/floven-org/floven', href: 'https://github.com/floven-org/floven' },
      { label: 'npmjs.com/package/@floven/sdk', href: 'https://www.npmjs.com/package/@floven/sdk' },
    ],
    buttonLabel: 'Close',
  },
  raylay: {
    id: 'raylay',
    title: 'Raylay',
    meta: 'TypeScript, Bun, WebRTC',
    heading: 'Raylay',
    embedUrl: 'https://raylay-io.github.io/raylay/',
    lead: 'Connect people and devices inside your JavaScript or TypeScript app. Sync shared room state, add WebRTC audio/video calls to an existing backend, or pair two nearby devices without a server.',
    sections: [
      {
        heading: 'Highlights',
        items: [
          '@raylay-io/client ESM SDK for plain JS, React, Vue, Node.js 18+, Bun, and Deno (including useMediaRoom hooks)',
          'Optional self-hosted Bun server (single binary or Docker) with rooms, presence, state, signaling, TURN, and SFU',
          'Three ways to connect: RaylayClient + server, createTransport() + joinCall() on your backend, or serverless EdgeSession / EdgeMesh (QR)',
        ],
      },
    ],
    links: [
      { label: 'raylay-io.github.io/raylay', href: 'https://raylay-io.github.io/raylay/', embeddable: true },
      { label: 'github.com/raylay-io/raylay', href: 'https://github.com/raylay-io/raylay' },
    ],
    buttonLabel: 'Close',
  },
  rmp: {
    id: 'rmp',
    title: 'RMP',
    meta: 'Agent Skill',
    heading: 'RMP',
    embedUrl: 'https://github.com/justanorange/reverse-meat-proxy',
    lead: 'RMP (Reverse Meat Proxy) lets the agent work out the solution and write the code in its response. Apply it yourself, with a clear explanation of how it works.',
    sections: [
      {
        heading: 'Highlights',
        items: [
          'Agent Skill for Claude Code, Codex, and other Agent Skills clients (/rmp, $rmp, or persistent RMP on/off mode)',
          'Returns complete functions, exact file paths, line-by-line walkthroughs, and verification steps',
          'Agent reads your project but never edits files directly, keeping you in control of the implementation',
          'No API keys, MCP server, or extra packages needed (npx skills add justanorange/reverse-meat-proxy)',
        ],
      },
    ],
    links: [
      { label: 'github.com/justanorange/reverse-meat-proxy', href: 'https://github.com/justanorange/reverse-meat-proxy' },
    ],
    buttonLabel: 'Close',
  },
  about: {
    id: 'about',
    title: 'About Me',
    meta: 'AI-Native Development, Web & Mobile',
    heading: 'Vladimir Lobas',
    lead: '18+ years in software development, combining deep frontend expertise, technical leadership, and full-stack product execution.',
    sections: [
      {
        heading: 'Focus',
        text: 'My focus has evolved from writing code to shaping products and experiences. I work closely with product teams, refine ideas, challenge UX decisions, and turn requirements into polished, intuitive interfaces. I care deeply about visual quality and interaction details, from layout and typography to motion, feedback, and the overall feel of a product.',
      },
      {
        heading: 'Workflow',
        text: 'I use AI-native development workflows to turn ideas into working software across web, backend, and mobile (iOS, Android, React Native).',
      },
    ],
    featuredProjects: [
      { id: 'kranz', label: 'Kranz', summary: 'dev stack orchestrator (local, containers, SSH & MCP)' },
      { id: 'floven', label: 'Floven', summary: 'typed ClickHouse analytics SDK' },
      { id: 'raylay', label: 'Raylay', summary: 'self-hosted WebRTC & P2P engine' },
      { id: 'rmp', label: 'RMP', summary: 'Reverse Meat Proxy Agent Skill' },
    ],
    links: [
      { label: 'linkedin.com/in/vladimir-lobas', href: 'https://www.linkedin.com/in/vladimir-lobas/' },
      { label: 'github.com/justanorange', href: 'https://github.com/justanorange' },
    ],
    buttonLabel: 'OK',
  },
  trash: {
    id: 'trash',
    title: 'Trash',
    meta: '4 items, 2.6 MB',
    heading: 'Trash',
    lead: 'Items in the Trash cannot be opened.',
    buttonLabel: 'Close',
  },
};
