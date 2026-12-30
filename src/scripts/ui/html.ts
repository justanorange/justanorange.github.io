/** Escape text for HTML content or double-quoted attributes. URL validation is separate. */
export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export const EXT_ARROW_SVG = `<svg viewBox="0 0 10 10" width="9" height="9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="square" aria-hidden="true"><path d="M2.5 7.5 L7.5 2.5 M4 2.5 H7.5 V6"/></svg>`;
