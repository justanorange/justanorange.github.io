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
  appSwitcher: `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" aria-hidden="true">
    <rect x="2.6" y="1.4" width="10.8" height="10.2" rx="1" stroke-width="1.25"/>
    <rect x="4.4" y="3.1" width="7.2" height="5" rx="0.6" stroke-width="1.05"/>
    <circle cx="6.7" cy="5" r="0.65" fill="currentColor" stroke="none"/>
    <circle cx="9.3" cy="5" r="0.65" fill="currentColor" stroke="none"/>
    <path d="M6.8 6.4 Q8 7.3 9.2 6.4" stroke-width="1" stroke-linecap="round"/>
    <line x1="8.8" y1="9.9" x2="11.4" y2="9.9" stroke-width="1.15" stroke-linecap="square"/>
    <rect x="3.8" y="11.6" width="8.4" height="2.4" stroke-width="1.2"/>
  </svg>`,
  speakerOff: `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" aria-hidden="true">
    <path d="M2.2 6 H4.8 L8.4 3 V13 L4.8 10 H2.2 Z" fill="currentColor" stroke="none"/>
    <line x1="10.6" y1="6.1" x2="14.2" y2="9.7" stroke-width="1.35" stroke-linecap="round"/>
    <line x1="14.2" y1="6.1" x2="10.6" y2="9.7" stroke-width="1.35" stroke-linecap="round"/>
  </svg>`,
  speakerOn: `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" aria-hidden="true">
    <path d="M2.2 6 H4.8 L8.4 3 V13 L4.8 10 H2.2 Z" fill="currentColor" stroke="none"/>
    <path d="M10.4 5.6 C11.7 6.9 11.7 9.1 10.4 10.4" stroke-width="1.35" stroke-linecap="round"/>
    <path d="M12.4 3.8 C14.5 6.1 14.5 9.9 12.4 12.2" stroke-width="1.35" stroke-linecap="round"/>
  </svg>`,
};

// Clean 1-bit vector 1984 Macintosh Happy Mac (Susan Kare proportions: rounded CRT, L-nose, floppy slot)
export const BOOT_MAC_SVG = `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="8.5" y="3.5" width="23" height="26" rx="1.8" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
  <rect x="11.5" y="6.8" width="17" height="13.5" rx="1.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.6"/>
  <line x1="16" y1="10.4" x2="16" y2="12.4" stroke="var(--ink)" stroke-width="1.8" stroke-linecap="square"/>
  <line x1="24" y1="10.4" x2="24" y2="12.4" stroke="var(--ink)" stroke-width="1.8" stroke-linecap="square"/>
  <polyline points="20,10.2 20,14 18.6,14" stroke="var(--ink)" stroke-width="1.5" stroke-linecap="square" stroke-linejoin="miter"/>
  <path d="M16.6 16.4 Q20 19 23.4 16.4" stroke="var(--ink)" stroke-width="1.6" stroke-linecap="square" fill="none"/>
  <rect x="11.5" y="24.2" width="2.6" height="1.6" fill="var(--ink)"/>
  <line x1="21.5" y1="25" x2="28.5" y2="25" stroke="var(--ink)" stroke-width="1.8" stroke-linecap="square"/>
  <rect x="10" y="29.5" width="20" height="5.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
  <line x1="11.5" y1="36.6" x2="31.5" y2="36.6" stroke="var(--ink)" stroke-width="1.6"/>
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

  // Raylay: original geometric 'R' monogram with signature diagonal top-cut into the counter
  raylay: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="4" y="4" width="30" height="30" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
    <line x1="5.5" y1="35.5" x2="35.5" y2="35.5" stroke="var(--ink)" stroke-width="1.8"/>
    <line x1="35.5" y1="5.5" x2="35.5" y2="36.4" stroke="var(--ink)" stroke-width="1.8"/>
    <path transform="translate(7.5 7) scale(0.375)" d="M6 60V4H11.66667L19 15V33H35A9 9 0 0 0 35 15H26.5L19.16667 4H35A20 20 0 0 1 44.30307 41.7046L56.5 60H41.5L30.83333 44H19V60Z" fill="var(--ink)"/>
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

  // MacWeb: crisp 1-bit System 6 World Wide Web spiderweb globe (no gray clutter)
  browser: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="21" cy="21" r="14" fill="var(--ink)"/>
    <circle cx="19.5" cy="19.5" r="14" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
    <line x1="19.5" y1="5.5" x2="19.5" y2="33.5" stroke="var(--ink)" stroke-width="1.4"/>
    <line x1="5.5" y1="19.5" x2="33.5" y2="19.5" stroke="var(--ink)" stroke-width="1.4"/>
    <line x1="9.6" y1="9.6" x2="29.4" y2="29.4" stroke="var(--ink)" stroke-width="1.3"/>
    <line x1="29.4" y1="9.6" x2="9.6" y2="29.4" stroke="var(--ink)" stroke-width="1.3"/>
    <polygon points="19.5,14 23.4,15.6 25,19.5 23.4,23.4 19.5,25 15.6,23.4 14,19.5 15.6,15.6" fill="none" stroke="var(--ink)" stroke-width="1.3"/>
    <polygon points="19.5,9.2 26.8,12.2 29.8,19.5 26.8,26.8 19.5,29.8 12.2,26.8 9.2,19.5 12.2,12.2" fill="none" stroke="var(--ink)" stroke-width="1.3"/>
    <circle cx="19.5" cy="19.5" r="1.8" fill="var(--ink)"/>
    <circle cx="19.5" cy="19.5" r="14" stroke="var(--ink)" stroke-width="1.8"/>
  </svg>`,

  // Pure 1-bit 1984 Macintosh profile card icon
  about: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="6" y="5" width="28" height="30" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
    <line x1="7.5" y1="36.5" x2="35.5" y2="36.5" stroke="var(--ink)" stroke-width="1.6"/>
    <line x1="35.5" y1="6.5" x2="35.5" y2="37.3" stroke="var(--ink)" stroke-width="1.6"/>
    <circle cx="20" cy="15.5" r="5.2" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
    <circle cx="18.2" cy="14.6" r="0.9" fill="var(--ink)"/>
    <circle cx="21.8" cy="14.6" r="0.9" fill="var(--ink)"/>
    <path d="M18.2 17.3 Q20 18.8 21.8 17.3" stroke="var(--ink)" stroke-width="1.4" fill="none"/>
    <path d="M11 32 C11 25 29 25 29 32 Z" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
  </svg>`,

  // Pure 1-bit 1984 Macintosh dog-eared picture document icon
  photo: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M8 4 H25 L32 11 V35 H8 Z" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="miter"/>
    <line x1="9.5" y1="36.5" x2="33.5" y2="36.5" stroke="var(--ink)" stroke-width="1.6"/>
    <line x1="33.5" y1="12" x2="33.5" y2="37.3" stroke="var(--ink)" stroke-width="1.6"/>
    <path d="M25 4 V11 H32" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="miter"/>
    <rect x="11.5" y="14.5" width="17" height="15.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.4"/>
    <circle cx="16.2" cy="19" r="1.8" fill="var(--ink)"/>
    <path d="M12.5 29 L18 22.5 L21.5 26 L24.2 23.2 L27.5 29 Z" fill="var(--ink)"/>
  </svg>`,

  // Clean 1-bit System 6 Screen Saver (After Dark starry night tile)
  screensaver: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="4" y="4" width="30" height="30" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
    <line x1="5.5" y1="35.5" x2="35.5" y2="35.5" stroke="var(--ink)" stroke-width="1.8"/>
    <line x1="35.5" y1="5.5" x2="35.5" y2="36.4" stroke="var(--ink)" stroke-width="1.8"/>
    <rect x="7" y="7" width="24" height="24" fill="var(--ink)"/>
    <path d="M24.2 10.6 A6.4 6.4 0 1 1 18.8 22.6 A5.2 5.2 0 1 0 24.2 10.6 Z" fill="var(--surface)"/>
    <rect x="12.2" y="10.2" width="1.8" height="5.4" fill="var(--surface)"/>
    <rect x="10.4" y="12" width="5.4" height="1.8" fill="var(--surface)"/>
    <rect x="11.2" y="21.5" width="2" height="2" fill="var(--surface)"/>
    <rect x="16.5" y="25.5" width="2" height="2" fill="var(--surface)"/>
  </svg>`,

  // Clean 1-bit System 6 Monitor (Display) icon — pure black & white contrast
  display: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="5" y="6" width="29" height="21" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
    <line x1="6.5" y1="28.5" x2="35.5" y2="28.5" stroke="var(--ink)" stroke-width="1.6"/>
    <line x1="35.5" y1="7.5" x2="35.5" y2="29.3" stroke="var(--ink)" stroke-width="1.6"/>
    <rect x="8.5" y="9.5" width="22" height="14" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.5"/>
    <rect x="8.5" y="9.5" width="11" height="14" fill="var(--ink)"/>
    <path d="M16 27 L14 33.5 H25 L23 27 Z" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="miter"/>
    <line x1="10" y1="33.5" x2="29" y2="33.5" stroke="var(--ink)" stroke-width="1.8"/>
  </svg>`,

  // Clean 1-bit vector System 6 Sound speaker
  sound: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M5.5 15.5 H11.5 L20 8 V32 L11.5 24.5 H5.5 Z" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="miter"/>
    <path d="M24 15.2 C26.2 17.6 26.2 22.4 24 24.8" stroke="var(--ink)" stroke-width="1.7" stroke-linecap="square"/>
    <path d="M27.8 11.8 C31.2 16 31.2 24 27.8 28.2" stroke="var(--ink)" stroke-width="1.7" stroke-linecap="square"/>
    <path d="M31.6 8.5 C36.2 14.2 36.2 25.8 31.6 31.5" stroke="var(--ink)" stroke-width="1.7" stroke-linecap="square"/>
  </svg>`,

  // Clean 1-bit vector 1984 Susan Kare Trash Can (straight walls + 4 curved-end fluted ribs)
  trash: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M15.5 7.7 V5.4 Q15.5 4.5 16.5 4.5 H23.5 Q24.5 4.5 24.5 5.4 V7.7" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
    <path d="M9.5 7.7 H30.5 Q31.5 7.7 31.5 8.7 V11 H8.5 V8.7 Q8.5 7.7 9.5 7.7 Z" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
    <rect x="10" y="11" width="20" height="24.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
    <path d="M14.6 14.5 Q13.4 15.2 13.4 16.5 V30 Q13.4 31.3 14.6 32" stroke="var(--ink)" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M18.6 14.5 Q17.4 15.2 17.4 16.5 V30 Q17.4 31.3 18.6 32" stroke="var(--ink)" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M22.6 14.5 Q21.4 15.2 21.4 16.5 V30 Q21.4 31.3 22.6 32" stroke="var(--ink)" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M26.6 14.5 Q25.4 15.2 25.4 16.5 V30 Q25.4 31.3 26.6 32" stroke="var(--ink)" stroke-width="1.5" stroke-linecap="round"/>
  </svg>`,
};
