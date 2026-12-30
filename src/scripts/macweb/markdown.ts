import { escapeHtml } from '../ui/html';

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<picture[\s\S]*?<\/picture>/gi, '')
    .replace(/<img\b[^>]*>/gi, '')
    .replace(/<source\b[^>]*>/gi, '')
    .replace(/<\/?(?:a|p|div|span|strong|em|h[1-6]|br)\b[^>]*>/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function renderInlineMarkdown(raw: string, baseUrl?: string, isGithubRepo = false): string {
  const cleaned = raw
    .replace(/<svg[\s\S]*?<\/svg>/gi, '')
    .replace(/<picture[\s\S]*?<\/picture>/gi, '')
    .replace(/<img\b[^>]*>/gi, '')
    .replace(/<source\b[^>]*>/gi, '')
    // Convert linked images [![alt](img)](href) into plain text links or drop generic placeholders.
    .replace(/\[!\[([^\]]*)\]\([^)]*\)\]\(([^)]+)\)/g, (_, alt: string, href: string) => {
      const label = alt.trim();
      return label && !/^image(?:\s+\d+)?(?::\s*)?$/i.test(label) ? `[${label}](${href})` : '';
    })
    // Strip standalone Markdown images ![alt](img), including data:image/svg+xml URIs.
    .replace(/!\[[^\]]*\]\((?:data:image\/[^\s)]+|[^)]*)\)/gi, '')
    .trim();
  // Format the text and escape each destination once, independently of its label.
  const links: string[] = [];
  const text = cleaned.replace(/\[([^\]]+)\]\(((?:\\\)|[^)])+)\)/g, (_, label: string, url: string) => {
    let href = (url.trim().split(/\s+/)[0] ?? '').replace(/\\([()])/g, '$1');
    if (baseUrl && href && !/^[a-z][a-z0-9+.-]*:/i.test(href)) {
      if (isGithubRepo) {
        href = href.startsWith('#') ? baseUrl + href : `${baseUrl}/blob/HEAD/${href.replace(/^\.\//, '')}`;
      } else {
        try {
          href = new URL(href, baseUrl).href;
        } catch {}
      }
    }
    links.push(href);
    return `[${label}](${links.length - 1})`;
  });
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((\d+)\)/g, (_, label: string, index: string) => {
      const href = links[Number(index)];
      if (!/^(?:https?:\/\/|#)/i.test(href)) return label;
      const navAttr = /^https?:\/\//i.test(href) ? ' data-macweb-nav="1"' : '';
      return `<a class="s7-link" href="${escapeHtml(href)}"${navAttr} target="_blank" rel="noopener noreferrer">${label}</a>`;
    })
    .replace(/\\([_*[\]()~#+-])/g, '$1');
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((c) => c.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') || !trimmed.includes('-')) return false;
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(trimmed);
}

/** Render bounded Markdown, escaping remote text and resolving links against the source. */
export function renderMarkdown(md: string, baseUrl?: string, isGithubRepo = false): string {
  const stripped = md.slice(0, 60000)
    .replace(/<svg[\s\S]*?<\/svg>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    // Collapse multi-line block links (e.g. card <a><div>...</div></a>) into single clickable links.
    .replace(/\[\s*\n([\s\S]*?)\n\s*\]\(((?:\\\)|[^)\n])+)\)/g, (_, inner: string, href: string) => {
      const collapsed = inner
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/\s*\n+\s*/g, ' — ')
        .replace(/^(?:\s*—\s*)+|(?:\s*—\s*)+$/g, '')
        .trim();
      return collapsed ? `[${collapsed}](${href})` : '';
    });
  const lines = stripped.replace(/\r\n/g, '\n').split('\n').slice(0, 600);
  const out: string[] = [];
  let inCode = false;
  let codeLines: string[] = [];
  let listTag: 'ul' | 'ol' | null = null;

  const closeList = () => {
    if (listTag) {
      out.push(`</${listTag}>`);
      listTag = null;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trimStart().startsWith('```')) {
      closeList();
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        out.push(`<pre class="s7-md-pre"><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        inCode = false;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      closeList();
      continue;
    }

    // Setext headings (Title\n=== or Subtitle\n---) common in web reader output
    const nextTrimmed = i + 1 < lines.length ? lines[i + 1].trim() : '';
    if (/^={3,}$/.test(nextTrimmed) || /^-{3,}$/.test(nextTrimmed)) {
      closeList();
      const level = nextTrimmed.startsWith('=') ? 1 : 2;
      const rendered = renderInlineMarkdown(trimmed, baseUrl, isGithubRepo);
      if (rendered) out.push(`<h${level} class="s7-md-h${level}">${rendered}</h${level}>`);
      i += 1;
      continue;
    }

    // GFM pipe tables
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      closeList();
      const headers = splitTableRow(trimmed);
      i += 1; // skip separator row
      const rows: string[][] = [];
      while (i + 1 < lines.length && lines[i + 1].trim().includes('|')) {
        i += 1;
        rows.push(splitTableRow(lines[i]));
      }
      const headHtml = headers.map((h) => `<th>${renderInlineMarkdown(h, baseUrl, isGithubRepo)}</th>`).join('');
      const bodyHtml = rows
        .map((r) => `<tr>${r.map((c) => `<td>${renderInlineMarkdown(c, baseUrl, isGithubRepo)}</td>`).join('')}</tr>`)
        .join('');
      out.push(
        `<div class="s7-md-table-wrap"><table class="s7-md-table"><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></div>`,
      );
      continue;
    }

    // Skip raw HTML / SVG blocks (badges, logos, centered HTML headings)
    if (/^<\/?(p|img|picture|source|svg|path|g|circle|rect|polygon|polyline|line|defs|use|symbol|figure|figcaption|iframe|video|audio|canvas|a|div|h[1-6]|strong)\b/i.test(trimmed)) {
      closeList();
      if (/^<h1\b/i.test(trimmed)) {
        const text = stripHtmlTags(trimmed);
        if (text) out.push(`<h1 class="s7-md-h1">${escapeHtml(text)}</h1>`);
      }
      continue;
    }

    const heading = trimmed.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      closeList();
      const level = Math.min(4, heading[1].length);
      const rendered = renderInlineMarkdown(heading[2], baseUrl, isGithubRepo);
      if (rendered) {
        out.push(`<h${level} class="s7-md-h${level}">${rendered}</h${level}>`);
      }
      continue;
    }

    if (/^>\s?/.test(trimmed)) {
      closeList();
      const quoteHtml = renderInlineMarkdown(trimmed.replace(/^>\s?/, ''), baseUrl, isGithubRepo);
      if (quoteHtml) out.push(`<blockquote class="s7-md-quote">${quoteHtml}</blockquote>`);
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed)) {
      if (listTag !== 'ul') {
        closeList();
        out.push('<ul class="s7-md-list">');
        listTag = 'ul';
      }
      const liHtml = renderInlineMarkdown(trimmed.replace(/^[-*+]\s+/, ''), baseUrl, isGithubRepo);
      if (liHtml) out.push(`<li>${liHtml}</li>`);
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      if (listTag !== 'ol') {
        closeList();
        out.push('<ol class="s7-md-list">');
        listTag = 'ol';
      }
      const liHtml = renderInlineMarkdown(trimmed.replace(/^\d+\.\s+/, ''), baseUrl, isGithubRepo);
      if (liHtml) out.push(`<li>${liHtml}</li>`);
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      closeList();
      out.push('<hr class="s7-md-hr" />');
      continue;
    }

    closeList();
    const pHtml = renderInlineMarkdown(trimmed, baseUrl, isGithubRepo);
    if (pHtml) out.push(`<p class="s7-md-p">${pHtml}</p>`);
  }

  closeList();
  if (inCode) {
    out.push(`<pre class="s7-md-pre"><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  }
  return out.join('\n');
}
