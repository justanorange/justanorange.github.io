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

export type DesktopItem = {
  id: Exclude<PageId, 'calculator'>;
  label: string;
  column: 'left' | 'right';
  bottom?: boolean;
};

export type BrowserBookmark = {
  id: string;
  label: string;
  url: string;
  embeddable: boolean;
  pageId?: Exclude<PageId, 'display' | 'browser' | 'calculator' | 'sound'>;
  installCmd?: string;
  tagline?: string;
};

export const BROWSER_BOOKMARKS: BrowserBookmark[] = [
  {
    id: 'kranz',
    label: 'Kranz',
    url: 'https://kranz-org.github.io/kranz/',
    embeddable: true,
    pageId: 'kranz',
    tagline: 'Run your dev stack across local processes, containers, and SSH. Let your coding agent join it.',
    installCmd: 'brew install kranz-org/tap/kranz',
  },
  {
    id: 'floven',
    label: 'Floven',
    url: 'https://floven-org.github.io/floven/',
    embeddable: true,
    pageId: 'floven',
    tagline: 'One contract from track() to TTL.',
    installCmd: 'npm install @floven/sdk',
  },
  {
    id: 'raylay',
    label: 'Raylay',
    url: 'https://raylay-io.github.io/raylay/',
    embeddable: true,
    pageId: 'raylay',
    tagline: 'Connect people and devices inside your JavaScript or TypeScript app.',
    installCmd: 'npm install @raylay-io/client',
  },
  {
    id: 'rmp',
    label: 'RMP',
    url: 'https://github.com/justanorange/reverse-meat-proxy',
    embeddable: false,
    pageId: 'rmp',
    tagline: 'Let the agent work out the solution and write the code in its response.',
    installCmd: 'npx skills add justanorange/reverse-meat-proxy',
  },
];

export const DESKTOP_ITEMS: DesktopItem[] = [
  // System apps (left group)
  { id: 'display', label: 'Display', column: 'left' },
  { id: 'sound', label: 'Sound', column: 'left' },
  { id: 'browser', label: 'MacWeb', column: 'left' },
  { id: 'screensaver', label: 'Screen Saver', column: 'left' },
  // About me & projects (right group)
  { id: 'about', label: 'About Me', column: 'right' },
  { id: 'photo', label: 'photo.jpg', column: 'right' },
  { id: 'kranz', label: 'Kranz', column: 'right' },
  { id: 'floven', label: 'Floven', column: 'right' },
  { id: 'raylay', label: 'Raylay', column: 'right' },
  { id: 'rmp', label: 'RMP', column: 'right' },
  { id: 'trash', label: 'Trash', column: 'right', bottom: true },
];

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
    lead: 'Let the agent work out the solution and write the code in its response. Apply it yourself, with a clear explanation of how it works.',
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

export type PalettePreset = {
  id: string;
  label: string;
  desktop: string;
  surface: string;
  ink: string;
};

export const PALETTE_PRESETS: PalettePreset[] = [
  { id: 'paper', label: 'Paper', desktop: '#d6d1c4', surface: '#ebe7dc', ink: '#262627' },
  { id: 'classic', label: 'Platinum', desktop: '#c6c6c8', surface: '#eeeeee', ink: '#1d1d1f' },
  { id: 'ice', label: 'Bondi', desktop: '#bdd5e3', surface: '#eaf4f9', ink: '#1a3852' },
  { id: 'solarized', label: 'Solarized', desktop: '#eae3ce', surface: '#fdf6e3', ink: '#43575e' },
  { id: 'midnight', label: 'Midnight', desktop: '#1d1d1f', surface: '#2a2a2d', ink: '#e4e4e6' },
  { id: 'amber', label: 'Amber', desktop: '#1c1106', surface: '#291908', ink: '#ffb000' },
  { id: 'forest', label: 'Forest', desktop: '#0f1c14', surface: '#16291e', ink: '#9be15d' },
  { id: 'gameboy', label: 'Game Boy', desktop: '#8bac0f', surface: '#9bbc0f', ink: '#0f380f' },
];

export const DEFAULT_PALETTE: PalettePreset = PALETTE_PRESETS[0];

// ---- Authentic crisp System 7 menu bar icons (16x16) ----------------------

export const MENU_ICONS = {
  // Stylized monochrome System 7 orange with leaf (personal mark for justanorange)
  orange: `<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
    <defs>
      <mask id="s7-orange-mask">
        <rect width="16" height="16" fill="#fff"/>
        <path d="M4.8 8.4 A3.8 3.2 0 0 1 6.6 6.9" stroke="#000" stroke-width="1.1" stroke-linecap="round" fill="none"/>
        <circle cx="10.6" cy="9.0" r="0.65" fill="#000"/>
        <circle cx="11.4" cy="10.8" r="0.65" fill="#000"/>
        <circle cx="10.0" cy="12.0" r="0.6" fill="#000"/>
      </mask>
    </defs>
    <path d="M8.1 4.4 C8.6 2.1 10.7 1.2 12.8 1.9 C12.1 3.9 10.2 4.8 8.1 4.4 Z"/>
    <path d="M6.6 3.2 C7.2 3.7 7.6 4.4 7.8 5.3" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" fill="none"/>
    <ellipse cx="8" cy="10.1" rx="5.7" ry="4.8" mask="url(#s7-orange-mask)"/>
  </svg>`,
  appSwitcher: `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="miter" aria-hidden="true">
    <rect x="2.5" y="1.5" width="11" height="10"/>
    <rect x="4.5" y="3.5" width="7" height="4.8"/>
    <line x1="9" y1="9.8" x2="11.5" y2="9.8"/>
    <rect x="3.5" y="11.5" width="9" height="3"/>
  </svg>`,
  speakerOff: `<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">
    <path d="M2 6h2v4H2zM4 5h1v6H4zM5 4h1v8H5zM6 3h2v10H6zM10 6h1v1h-1zM11 7h1v2h-1zM12 6h1v1h-1zM10 9h1v1h-1zM12 9h1v1h-1z"/>
  </svg>`,
  speakerOn: `<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">
    <path d="M2 6h2v4H2zM4 5h1v6H4zM5 4h1v8H5zM6 3h2v10H6zM10 6h1v4h-1zM11 5h1v1h-1zM11 10h1v1h-1zM13 4h1v8h-1zM12 3h1v1h-1zM12 12h1v1h-1z"/>
  </svg>`,
};

export const BOOT_MAC_SVG = `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="8" y="4" width="24" height="25" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
  <rect x="11.5" y="7.5" width="17" height="13" fill="var(--desktop)" stroke="var(--ink)" stroke-width="1.6"/>
  <circle cx="17" cy="12.5" r="1.1" fill="var(--ink)"/>
  <circle cx="23" cy="12.5" r="1.1" fill="var(--ink)"/>
  <line x1="20" y1="12.5" x2="20" y2="15" stroke="var(--ink)" stroke-width="1.3"/>
  <path d="M17.2 16.8 Q20 18.8 22.8 16.8" stroke="var(--ink)" stroke-width="1.5" fill="none"/>
  <line x1="21.5" y1="24.5" x2="28.5" y2="24.5" stroke="var(--ink)" stroke-width="1.8"/>
  <rect x="11.5" y="23.5" width="3" height="2" fill="var(--ink)"/>
  <rect x="10" y="29" width="20" height="6" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
  <line x1="11.5" y1="36.5" x2="31.5" y2="36.5" stroke="var(--ink)" stroke-width="1.6"/>
</svg>`;

// ---- Authentic System 7-styled Project Logos & Desktop Icons (40x40) ------

export const ICON_SVGS: Record<DesktopItem['id'], string> = {
  // Kranz: real hexagonal service-graph wreath logo styled in System 7 crisp vector
  kranz: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <polygon points="20,5 33,12.5 33,27.5 20,35 7,27.5 7,12.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2" stroke-linejoin="miter"/>
    <line x1="20" y1="5" x2="20" y2="35" stroke="var(--ink)" stroke-width="1.6"/>
    <line x1="7" y1="12.5" x2="33" y2="27.5" stroke="var(--ink)" stroke-width="1.6"/>
    <line x1="33" y1="12.5" x2="7" y2="27.5" stroke="var(--ink)" stroke-width="1.6"/>
    <circle cx="20" cy="5" r="2.6" fill="var(--ink)"/>
    <circle cx="33" cy="12.5" r="2.6" fill="var(--ink)"/>
    <circle cx="33" cy="27.5" r="2.6" fill="var(--ink)"/>
    <circle cx="20" cy="35" r="2.6" fill="var(--ink)"/>
    <circle cx="7" cy="27.5" r="2.6" fill="var(--ink)"/>
    <circle cx="7" cy="12.5" r="2.6" fill="var(--ink)"/>
    <circle cx="20" cy="20" r="5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/>
    <circle cx="20" cy="20" r="2" fill="var(--ink)"/>
  </svg>`,

  // Floven: real beveled geometric 'F' monogram on crisp System 7 app icon tile
  floven: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="4" y="4" width="30" height="30" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
    <line x1="5.5" y1="35.5" x2="35.5" y2="35.5" stroke="var(--ink)" stroke-width="1.8"/>
    <line x1="35.5" y1="5.5" x2="35.5" y2="36.4" stroke="var(--ink)" stroke-width="1.8"/>
    <path d="M10.5 9.5 H28.5 L24.5 15 H16.5 V17.8 H24.5 L21 23 H16.5 V29 H10.5 Z" fill="var(--ink)"/>
  </svg>`,

  // Raylay: real bold geometric 'R' monogram with balanced diagonal leg on System 7 tile
  raylay: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="4" y="4" width="30" height="30" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
    <line x1="5.5" y1="35.5" x2="35.5" y2="35.5" stroke="var(--ink)" stroke-width="1.8"/>
    <line x1="35.5" y1="5.5" x2="35.5" y2="36.4" stroke="var(--ink)" stroke-width="1.8"/>
    <path d="M10.2 9.5 H22.2 C26.2 9.5 28.4 11.7 28.4 15.3 C28.4 18.2 26.8 20.1 24.4 20.8 L29.2 29 H22.2 L17.6 21.6 H15.8 V29 H10.2 Z M15.8 14.0 V17.4 H21.2 C22.5 17.4 23.2 16.7 23.2 15.7 C23.2 14.6 22.5 14.0 21.2 14.0 Z" fill="var(--ink)" fill-rule="evenodd"/>
  </svg>`,

  // RMP: real classic terminal window logo with close box, prompt chevron & cursor bar
  rmp: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="4" y="6" width="30" height="26" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
    <line x1="5.5" y1="33.5" x2="35.5" y2="33.5" stroke="var(--ink)" stroke-width="1.8"/>
    <line x1="35.5" y1="7.5" x2="35.5" y2="34.4" stroke="var(--ink)" stroke-width="1.8"/>
    <line x1="4" y1="13" x2="34" y2="13" stroke="var(--ink)" stroke-width="1.8"/>
    <rect x="7" y="8" width="3.5" height="3.2" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.2"/>
    <polyline points="9.5,18 14.5,22.5 9.5,27" stroke="var(--ink)" stroke-width="2.2" stroke-linecap="square" stroke-linejoin="miter"/>
    <rect x="17.5" y="24.8" width="9.5" height="2.4" fill="var(--ink)"/>
  </svg>`,

  // MacWeb Browser: crisp classic Mac OS globe with clean latitude/longitude grid
  browser: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="21" cy="21" r="14" fill="var(--ink)"/>
    <circle cx="19.5" cy="19.5" r="14" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
    <ellipse cx="19.5" cy="19.5" rx="6.8" ry="14" stroke="var(--ink)" stroke-width="1.4"/>
    <line x1="19.5" y1="5.5" x2="19.5" y2="33.5" stroke="var(--ink)" stroke-width="1.4"/>
    <line x1="5.5" y1="19.5" x2="33.5" y2="19.5" stroke="var(--ink)" stroke-width="1.4"/>
    <path d="M8 12.8 H31" stroke="var(--ink)" stroke-width="1.3"/>
    <path d="M8 26.2 H31" stroke="var(--ink)" stroke-width="1.3"/>
    <circle cx="19.5" cy="19.5" r="14" stroke="var(--ink)" stroke-width="1.8"/>
  </svg>`,

  // Classic System 7 Users / Owner profile card
  about: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="6" y="5" width="28" height="30" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
    <line x1="7.5" y1="36.5" x2="35.5" y2="36.5" stroke="var(--ink)" stroke-width="1.6"/>
    <line x1="35.5" y1="6.5" x2="35.5" y2="37.3" stroke="var(--ink)" stroke-width="1.6"/>
    <circle cx="20" cy="15.5" r="5.2" fill="var(--desktop)" stroke="var(--ink)" stroke-width="1.8"/>
    <circle cx="18.2" cy="14.6" r="0.9" fill="var(--ink)"/>
    <circle cx="21.8" cy="14.6" r="0.9" fill="var(--ink)"/>
    <path d="M18.2 17.3 Q20 18.8 21.8 17.3" stroke="var(--ink)" stroke-width="1.4" fill="none"/>
    <path d="M11 32 C11 25 29 25 29 32 Z" fill="var(--desktop)" stroke="var(--ink)" stroke-width="1.8"/>
  </svg>`,

  // Classic System 7 dog-eared PICT / JPEG picture document icon
  photo: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M8 4 H25 L32 11 V35 H8 Z" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="miter"/>
    <line x1="9.5" y1="36.5" x2="33.5" y2="36.5" stroke="var(--ink)" stroke-width="1.6"/>
    <line x1="33.5" y1="12" x2="33.5" y2="37.3" stroke="var(--ink)" stroke-width="1.6"/>
    <path d="M25 4 V11 H32" fill="var(--desktop)" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="miter"/>
    <rect x="11.5" y="14.5" width="17" height="15.5" fill="var(--desktop)" stroke="var(--ink)" stroke-width="1.4"/>
    <circle cx="16.2" cy="19" r="1.8" fill="var(--ink)"/>
    <path d="M12.5 29 L18 22.5 L21.5 26 L24.2 23.2 L27.5 29 Z" fill="var(--ink)"/>
  </svg>`,

  // Isometric 1-bit LCD Screen Saver icon (After Dark / Macintosh mosaic tile cube)
  screensaver: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <polygon points="20,6 34,13.5 20,21 6,13.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="round"/>
    <polygon points="6,13.5 20,21 20,34 6,26.5" fill="var(--desktop)" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="round"/>
    <polygon points="34,13.5 20,21 20,34 34,26.5" fill="var(--ink)" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="round"/>
    <polygon points="20,10 26,13.2 20,16.4 14,13.2" fill="var(--ink)"/>
  </svg>`,

  // Iconic System 7 Monitors Control Panel
  display: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="5" y="6" width="30" height="22" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
    <rect x="8.5" y="9.5" width="23" height="15" fill="var(--desktop)" stroke="var(--ink)" stroke-width="1.5"/>
    <rect x="8.5" y="9.5" width="11.5" height="15" fill="var(--ink)"/>
    <path d="M16 28 L14 34 H26 L24 28 Z" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="miter"/>
    <line x1="10" y1="34" x2="30" y2="34" stroke="var(--ink)" stroke-width="1.8"/>
  </svg>`,

  // Iconic System 7 Sound Control Panel (classic speaker with sound waves)
  sound: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M7 15 H13 L22 8 V32 L13 25 H7 Z" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="miter"/>
    <line x1="13" y1="15" x2="13" y2="25" stroke="var(--ink)" stroke-width="1.4"/>
    <path d="M26 15 C28.5 17.5 28.5 22.5 26 25" stroke="var(--ink)" stroke-width="1.8" stroke-linecap="square"/>
    <path d="M30 11.5 C34 15.8 34 24.2 30 28.5" stroke="var(--ink)" stroke-width="1.8" stroke-linecap="square"/>
  </svg>`,

  // Iconic Susan Kare System 7 Trash Can
  trash: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="15" y="5" width="10" height="3.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
    <rect x="8" y="8.5" width="24" height="3.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
    <path d="M10.5 12 H29.5 L28 35 H12 Z" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="miter"/>
    <line x1="15.5" y1="16" x2="16" y2="31" stroke="var(--ink)" stroke-width="1.6"/>
    <line x1="20" y1="16" x2="20" y2="31" stroke="var(--ink)" stroke-width="1.6"/>
    <line x1="24.5" y1="16" x2="24" y2="31" stroke="var(--ink)" stroke-width="1.6"/>
  </svg>`,
};
