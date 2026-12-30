import { type PageContent } from './pages';

export type BrowserBookmark = {
  id: string;
  label: string;
  url: string;
  embeddable: boolean;
  pageId?: PageContent['id'];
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
    tagline: 'Reverse Meat Proxy — let the agent work out the solution and write the code in its response.',
    installCmd: 'npx skills add justanorange/reverse-meat-proxy',
  },
];
