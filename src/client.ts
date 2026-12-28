/// <reference lib="dom" />
// Browser-only: runs in the page, not at build time.
import { enablePopovers } from './popover.js';

export interface HtmlEscapeHintOptions {
  /**
   * Show a hint's popover when the mouse hovers it, in addition to click and
   * tap. Set to `false` to turn off hover. Default: `true`.
   */
  hover?: boolean;
  /**
   * Milliseconds the mouse must rest on a hint before its popover appears.
   * Moving off it first cancels it, and a click opens it immediately. Set to
   * `0` to show it instantly. Default: `300`.
   */
  hoverDelay?: number;
  /**
   * Let the keyboard reach hints: each gets a tab stop, and its popover shows
   * while it has focus. Default: `true`.
   */
  keyboard?: boolean;
  /**
   * Inject the default styles: the wavy underline, the `not-allowed` cursor
   * and the popover. Set to `false` to style `.html-escape-hint` and
   * `.html-escape-hint-popover` yourself. Default: `true`.
   */
  injectStyles?: boolean;
}

const SELECTOR = '.html-escape-hint[data-html-escape-hint]';
const STYLE_ID = 'html-escape-hint-style';

// Colors fall back to VitePress theme variables, then to neutral values, and
// can be overridden with the --html-escape-hint-* variables.
const CSS = `
${SELECTOR} {
  cursor: not-allowed;
  text-decoration: underline wavy var(--html-escape-hint-error, var(--vp-c-danger-1, #e5484d));
  text-decoration-skip-ink: none;
  text-underline-offset: 3px;
}
${SELECTOR}.html-escape-hint--warning {
  text-decoration-color: var(--html-escape-hint-warning, var(--vp-c-warning-1, #d97706));
}
.html-escape-hint-popover {
  position: absolute;
  z-index: 1000;
  box-sizing: border-box;
  max-width: min(24rem, calc(100vw - 1.5rem));
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--html-escape-hint-popover-border, var(--vp-c-divider, #d0d0d0));
  border-left: 3px solid var(--html-escape-hint-error, var(--vp-c-danger-1, #e5484d));
  border-radius: 8px;
  background: var(--html-escape-hint-popover-bg, var(--vp-c-bg-elv, #fff));
  color: var(--html-escape-hint-popover-fg, var(--vp-c-text-1, #222));
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
  font-size: 0.875rem;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.html-escape-hint-popover--warning {
  border-left-color: var(--html-escape-hint-warning, var(--vp-c-warning-1, #d97706));
}
.html-escape-hint-popover-location {
  margin-bottom: 0.25rem;
  color: var(--vp-c-text-2, #666);
  font-size: 0.75rem;
}
.html-escape-hint-popover code {
  padding: 0.1em 0.3em;
  border-radius: 4px;
  background: var(--vp-c-mute, rgba(127, 127, 127, 0.15));
  font-size: 0.85em;
}
`;

/** Appends `text` to `parent`, with each `…` span in backticks as a <code>. */
function appendWithCode(parent: HTMLElement, text: string): void {
  text.split('`').forEach((part, index) => {
    if (!part) return;
    if (index % 2 === 0) {
      parent.append(part);
      return;
    }
    const code = document.createElement('code');
    code.textContent = part;
    parent.append(code);
  });
}

/** "guide/api.md, line 12", or whichever of the two the hint carries. */
function locationText(hint: Element): string {
  const file = hint.getAttribute('data-html-escape-hint-file');
  const line = hint.getAttribute('data-html-escape-hint-line');
  return [file, line && `line ${line}`].filter(Boolean).join(', ');
}

/**
 * Underlines everything the plugin escaped or corrected with a wavy line,
 * and explains each one in a popover, so authors can see what to fix. Needs
 * the `hints` option (or `htmlEscape: { hints: true }` in a page's
 * frontmatter), which marks the spots up.
 *
 * - **Mouse:** hover a hint to show it; click to pin it open.
 * - **Touch:** tap a hint to show it.
 * - **Keyboard:** Tab to a hint to show it; Enter or Space toggles it.
 * - Tap it again, tap elsewhere, scroll, or press Escape to dismiss.
 *
 * Call once in the browser, in VitePress from your theme's `enhanceApp`:
 *
 * ```ts
 * // .vitepress/theme/index.ts
 * import DefaultTheme from 'vitepress/theme';
 * import { enableHtmlEscapeHints } from '@binarynoir/vitepress-html-escape/client';
 *
 * export default {
 *   extends: DefaultTheme,
 *   enhanceApp() {
 *     enableHtmlEscapeHints();
 *   },
 * };
 * ```
 *
 * Returns a function that removes the listeners and any open popover. Safe
 * to call during SSR: it does nothing without a `document`.
 */
export function enableHtmlEscapeHints(options: HtmlEscapeHintOptions = {}): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return () => {};

  const { hover = true, hoverDelay = 300, keyboard = true, injectStyles = true } = options;

  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    // iOS Safari only dispatches `click` for elements it considers clickable,
    // which a bare <span> isn't, and `cursor: pointer` opts it in. Only touch
    // screens need it, so it is scoped to them and kept with
    // `injectStyles: false`.
    style.textContent =
      `@media (hover: none), (pointer: coarse) {\n  ${SELECTOR} {\n    cursor: pointer !important;\n    -webkit-tap-highlight-color: transparent;\n  }\n}\n` +
      (injectStyles ? CSS : '');
    document.head.appendChild(style);
  }

  return enablePopovers({
    selector: SELECTOR,
    name: 'html-escape-hint-popover',
    hover,
    hoverDelay,
    keyboard,
    fill(hint, popover) {
      if (hint.classList.contains('html-escape-hint--warning'))
        popover.classList.add('html-escape-hint-popover--warning');
      const location = locationText(hint);
      if (location) {
        const where = document.createElement('div');
        where.className = 'html-escape-hint-popover-location';
        where.textContent = location;
        popover.append(where);
      }
      const message = document.createElement('div');
      appendWithCode(message, hint.getAttribute('data-html-escape-hint') ?? '');
      popover.append(message);
      return true;
    },
  });
}
