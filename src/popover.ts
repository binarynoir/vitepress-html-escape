/// <reference lib="dom" />
// Browser-only. markdown-it-glossary, vite-plugin-image-fallback, vitepress-broken-links
// and vitepress-html-escape each have this file: a fix in one belongs in all four.

export interface PopoverOptions {
  /** The elements with something to explain. */
  selector: string;
  /** The popover's `id`, and its class unless `fill` sets another. */
  name: string;
  /** Show on mouse hover, once the mouse has rested for `hoverDelay` milliseconds. */
  hover: boolean;
  hoverDelay: number;
  /** Put the elements in the tab order, and show on keyboard focus. */
  keyboard: boolean;
  /** Writes an element's explanation into the popover. `false` if it has none. */
  fill(element: Element, popover: HTMLElement): boolean;
  /** Whether to respond to a click. Default: always. */
  allowed?(event: Event): boolean;
  /** Runs when an element is about to show its popover, and `release` when it no longer is. */
  hold?(element: Element): void;
  release?(): void;
  /** Attributes that can make an element start or stop matching `selector`. */
  attributes?: string[];
}

/** Elements the keyboard already reaches. What is inside one shows when it has focus. */
const INTERACTIVE = 'a[href], button, summary';
/** How long the mouse may take to cross the gap between an element and its popover. */
const LEAVE_DELAY = 200;

/**
 * One popover at a time, for every element matching `selector`, now or later.
 * Returns a function that removes the listeners, tab stops and any open popover.
 */
export function enablePopovers(options: PopoverOptions): () => void {
  const { selector, name, hover, hoverDelay, keyboard, fill } = options;

  let popover: HTMLElement | null = null;
  let anchor: Element | null = null;
  // What keeps the popover open when the mouse leaves: a click, or keyboard focus.
  let pinned = false;
  let focused = false;
  // An element the mouse is resting on, waiting out `hoverDelay`.
  let pending: Element | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Undoes the `aria-describedby` on the element described.
  let undescribe: (() => void) | undefined;
  // Elements given a tab stop here, not by the page.
  const tabStops = new Set<Element>();

  const close = (): void => {
    clearTimeout(timer);
    pending = null;
    popover?.remove();
    popover = null;
    anchor = null;
    pinned = false;
    focused = false;
    undescribe?.();
    undescribe = undefined;
    options.release?.();
  };

  /** Ties the popover to its element, or the link or button around it, for screen readers. */
  const describe = (element: Element): void => {
    const target = element.closest(INTERACTIVE) ?? element;
    const before = target.getAttribute('aria-describedby');
    target.setAttribute('aria-describedby', before ? `${before} ${name}` : name);
    undescribe = () => {
      if (before === null) target.removeAttribute('aria-describedby');
      else target.setAttribute('aria-describedby', before);
    };
  };

  const open = (element: Element): void => {
    close();
    const el = document.createElement('div');
    el.id = name;
    el.className = name;
    el.setAttribute('role', 'tooltip');
    if (!fill(element, el)) return;
    anchor = element;
    options.hold?.(element);

    // Measure before placing: hidden but laid out.
    el.style.visibility = 'hidden';
    document.body.appendChild(el);
    const rect = element.getBoundingClientRect();
    const margin = 8;
    const docWidth = document.documentElement.clientWidth;
    const left = Math.min(
      Math.max(rect.left + window.scrollX + rect.width / 2 - el.offsetWidth / 2, margin),
      Math.max(margin, docWidth - el.offsetWidth - margin) + window.scrollX,
    );
    // Prefer above the element; flip below when there isn't room.
    const above = rect.top - el.offsetHeight - margin;
    const top = above >= margin ? above : rect.bottom + margin;
    el.style.left = `${left}px`;
    el.style.top = `${top + window.scrollY}px`;
    el.style.visibility = '';
    popover = el;
    describe(element);
  };

  const elementFor = (target: EventTarget | null): Element | null =>
    (target as Element | null)?.closest?.(selector) ?? null;

  const onClick = (event: Event): void => {
    if (options.allowed && !options.allowed(event)) return;
    const element = elementFor(event.target);
    if (!element) {
      // Clicks inside the popover (to select its text) keep it open.
      if (!popover?.contains(event.target as Node)) close();
      return;
    }
    // Clicking a pinned element toggles it off; clicking one that is only
    // showing because of hover or focus pins it open instead.
    if (element === anchor) {
      if (pinned) close();
      else {
        pinned = true;
        focused = false;
      }
      return;
    }
    // An element inside a link shouldn't navigate on the tap that reveals it.
    event.preventDefault();
    open(element);
    pinned = popover !== null;
  };

  const onPointerOver = (event: Event): void => {
    // Touch and pen also emit pointer-over just before a tap; only a real
    // mouse hover should open on its own.
    if ((event as PointerEvent).pointerType !== 'mouse' || pinned || focused) return;
    const target = event.target as Node;
    if (popover?.contains(target) || anchor?.contains(target)) {
      // Back before the popover closed, or on to the popover itself.
      clearTimeout(timer);
      return;
    }
    const element = elementFor(target);
    if (!element || element === pending) return;
    if (hoverDelay <= 0) {
      open(element);
      return;
    }
    close();
    pending = element;
    options.hold?.(element);
    timer = setTimeout(() => open(element), hoverDelay);
  };

  const onPointerOut = (event: Event): void => {
    if ((event as PointerEvent).pointerType !== 'mouse' || pinned || focused) return;
    const next = (event as PointerEvent).relatedTarget as Node | null;
    if (pending) {
      if (!next || !pending.contains(next)) close();
    } else if (anchor && !(next && (anchor.contains(next) || popover?.contains(next)))) {
      clearTimeout(timer);
      timer = setTimeout(close, LEAVE_DELAY);
    }
  };

  const onFocusIn = (event: Event): void => {
    const target = event.target as Element;
    // A click also moves focus; `:focus-visible` tells the keyboard apart.
    if (!target.matches?.(':focus-visible')) return;
    const element = elementFor(target) ?? (target.matches(INTERACTIVE) ? target.querySelector(selector) : null);
    if (!element) return;
    if (element === anchor) clearTimeout(timer);
    else open(element);
    focused = popover !== null && !pinned;
  };

  const onFocusOut = (): void => {
    if (focused) close();
  };

  const onKeydown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      close();
      return;
    }
    const target = event.target as Element;
    // Only on the tab stops added here, so links and buttons keep their own keys.
    if ((event.key !== 'Enter' && event.key !== ' ') || !tabStops.has(target)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (target === anchor) close();
    else {
      open(target);
      focused = popover !== null;
    }
  };

  // Moving focus scrolls the page, so a popover opened by focus stays with its element.
  const onScroll = (): void => {
    if (!focused) close();
  };

  const updateTabStop = (element: Element): void => {
    if (!element.matches(selector)) {
      if (tabStops.delete(element)) element.removeAttribute('tabindex');
    } else if (!element.hasAttribute('tabindex') && !element.closest(INTERACTIVE)) {
      element.setAttribute('tabindex', '0');
      tabStops.add(element);
    }
  };

  // Pages change without a reload in VitePress and other single-page sites.
  const observer = new MutationObserver((mutations) => {
    const current = anchor ?? pending;
    if (current && !current.isConnected) close();
    if (!keyboard) return;
    for (const { type, target, addedNodes } of mutations) {
      if (type === 'attributes') updateTabStop(target as Element);
      for (const node of addedNodes) {
        if (!(node instanceof Element)) continue;
        updateTabStop(node);
        node.querySelectorAll(selector).forEach(updateTabStop);
      }
    }
    for (const element of tabStops) if (!element.isConnected) tabStops.delete(element);
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    ...(options.attributes && { attributes: true, attributeFilter: options.attributes }),
  });

  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKeydown);
  window.addEventListener('scroll', onScroll, { passive: true });
  if (hover) {
    document.addEventListener('pointerover', onPointerOver);
    document.addEventListener('pointerout', onPointerOut);
  }
  if (keyboard) {
    document.querySelectorAll(selector).forEach(updateTabStop);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
  }

  return () => {
    observer.disconnect();
    close();
    for (const element of tabStops) element.removeAttribute('tabindex');
    tabStops.clear();
    document.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKeydown);
    window.removeEventListener('scroll', onScroll);
    document.removeEventListener('pointerover', onPointerOver);
    document.removeEventListener('pointerout', onPointerOut);
    document.removeEventListener('focusin', onFocusIn);
    document.removeEventListener('focusout', onFocusOut);
  };
}
