// @vitest-environment happy-dom
// Tests src/popover.ts. Both files are the same in all four plugins that have them.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enablePopovers, type PopoverOptions } from '../src/popover.js';

const popover = () => document.getElementById('tip');
const byId = (id: string) => document.getElementById(id)!;
const pointer = (type: string, target: Element, relatedTarget: Element | null = null) =>
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse', relatedTarget }));
const press = (target: Element, key: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};
/** Lets the MutationObserver run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Whether focus counts as coming from the keyboard, as `:focus-visible` would say. */
let fromKeyboard = true;
let disable: () => void;

function enable(options: Partial<PopoverOptions> = {}) {
  disable = enablePopovers({
    selector: '[data-tip]',
    name: 'tip',
    hover: true,
    hoverDelay: 0,
    keyboard: true,
    fill(element, el) {
      el.textContent = element.getAttribute('data-tip');
      return !!el.textContent;
    },
    ...options,
  });
}

beforeEach(() => {
  fromKeyboard = true;
  const matches = Element.prototype.matches;
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector) {
    return selector === ':focus-visible' ? fromKeyboard : matches.call(this, selector);
  });
  document.body.innerHTML =
    '<main><span id="a" data-tip="About A">A</span> <span id="b" data-tip="About B">B</span> ' +
    '<a id="link" href="#x">see <span id="c" data-tip="About C">C</span></a> <p id="other">Other</p></main>';
});

afterEach(() => {
  disable();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('keyboard', () => {
  it('gives each element a tab stop, except inside a link, and takes them away when disabled', () => {
    byId('b').setAttribute('tabindex', '-1');
    enable();
    expect(byId('a').getAttribute('tabindex')).toBe('0');
    expect(byId('b').getAttribute('tabindex')).toBe('-1');
    expect(byId('c').hasAttribute('tabindex')).toBe(false);
    disable();
    expect(byId('a').hasAttribute('tabindex')).toBe(false);
    expect(byId('b').getAttribute('tabindex')).toBe('-1');
  });

  it('shows while the element has focus, and describes it to screen readers', () => {
    byId('a').setAttribute('aria-describedby', 'note');
    enable();
    byId('a').focus();
    expect(popover()?.textContent).toBe('About A');
    expect(byId('a').getAttribute('aria-describedby')).toBe('note tip');
    byId('b').focus();
    expect(popover()?.textContent).toBe('About B');
    expect(byId('a').getAttribute('aria-describedby')).toBe('note');
    byId('b').blur();
    expect(popover()).toBeNull();
    expect(byId('b').hasAttribute('aria-describedby')).toBe(false);
  });

  it("shows for a focused link with an element inside, and leaves the link's keys alone", () => {
    enable();
    byId('link').focus();
    expect(popover()?.textContent).toBe('About C');
    expect(byId('link').getAttribute('aria-describedby')).toBe('tip');
    expect(press(byId('link'), 'Enter').defaultPrevented).toBe(false);
  });

  it('closes on Escape, and toggles on Enter and Space', () => {
    enable();
    byId('a').focus();
    press(byId('a'), 'Escape');
    expect(popover()).toBeNull();
    expect(press(byId('a'), 'Enter').defaultPrevented).toBe(true);
    expect(popover()).not.toBeNull();
    press(byId('a'), ' ');
    expect(popover()).toBeNull();
    expect(press(byId('a'), 'Enter', { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(popover()).toBeNull();
  });

  it('stays open when focus scrolls the page, where a pinned one closes', () => {
    enable();
    byId('a').focus();
    window.dispatchEvent(new Event('scroll'));
    expect(popover()).not.toBeNull();
    byId('b').click();
    window.dispatchEvent(new Event('scroll'));
    expect(popover()).toBeNull();
  });

  it("isn't closed by a mouse resting elsewhere", () => {
    enable();
    byId('a').focus();
    pointer('pointerover', byId('b'));
    pointer('pointerout', byId('b'), byId('other'));
    expect(popover()?.textContent).toBe('About A');
  });

  it('ignores focus from a click', () => {
    enable();
    fromKeyboard = false;
    byId('a').focus();
    expect(popover()).toBeNull();
  });

  it('does nothing with keyboard: false', () => {
    enable({ keyboard: false });
    expect(byId('a').hasAttribute('tabindex')).toBe(false);
    byId('link').focus();
    expect(popover()).toBeNull();
  });
});

describe('page changes', () => {
  it('reaches elements added later, and ones that start or stop matching', async () => {
    enable({ attributes: ['data-tip'] });
    byId('other').innerHTML = '<span id="d" data-tip="About D">D</span>';
    byId('a').removeAttribute('data-tip');
    await settle();
    expect(byId('d').getAttribute('tabindex')).toBe('0');
    expect(byId('a').hasAttribute('tabindex')).toBe(false);
  });

  it('closes when its element leaves the page', async () => {
    enable();
    byId('a').click();
    expect(popover()).not.toBeNull();
    document.querySelector('main')!.remove();
    await settle();
    expect(popover()).toBeNull();
  });
});

describe('mouse', () => {
  it('stays open while the mouse moves onto the popover, and closes once it leaves', () => {
    vi.useFakeTimers();
    enable();
    pointer('pointerover', byId('a'));
    pointer('pointerout', byId('a'), byId('other'));
    vi.advanceTimersByTime(100);
    pointer('pointerover', popover()!);
    vi.advanceTimersByTime(1000);
    expect(popover()).not.toBeNull();
    pointer('pointerout', popover()!, byId('other'));
    vi.advanceTimersByTime(200);
    expect(popover()).toBeNull();
  });

  it('stays pinned by a click inside the popover, and closes on one elsewhere', () => {
    enable();
    byId('a').click();
    popover()!.click();
    expect(popover()).not.toBeNull();
    byId('other').click();
    expect(popover()).toBeNull();
  });

  it('shows nothing for an element with no explanation', () => {
    byId('a').setAttribute('data-tip', '');
    enable();
    byId('a').click();
    expect(popover()).toBeNull();
  });
});
