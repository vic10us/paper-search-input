import { afterEach, describe, expect, it, vi } from 'vitest';
import { SearchInput, formatShortcut, parseShortcut } from '../src/search-input';

const tick = () => new Promise((r) => setTimeout(r, 0));

function mount(html: string): HTMLElement {
  const host = document.createElement('div');
  host.innerHTML = html;
  document.body.append(host);
  return host;
}

function make(attrs = ''): SearchInput {
  return mount(`<search-input ${attrs}></search-input>`).querySelector('search-input')!;
}

const inner = (el: SearchInput) => el.shadowRoot!.querySelector('input')!;
const field = (el: SearchInput) => el.shadowRoot!.querySelector('.field')!;
const menu = (el: SearchInput) => el.shadowRoot!.querySelector<HTMLElement>('.menu')!;
const options = (el: SearchInput) => [...el.shadowRoot!.querySelectorAll('li')].map((li) => li.textContent);

function type(el: SearchInput, text: string) {
  const input = inner(el);
  input.focus();
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
}

function key(el: SearchInput, k: string, init: KeyboardEventInit = {}) {
  inner(el).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, composed: true, cancelable: true, ...init }));
}

afterEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
});

describe('<search-input>', () => {
  it('is defined and builds its shadow DOM', () => {
    const el = make();
    expect(el).toBeInstanceOf(SearchInput);
    for (const part of ['field', 'icon', 'input', 'label', 'clear-button', 'handle', 'menu']) {
      expect(el.shadowRoot!.querySelector(`[part~="${part}"]`), part).not.toBeNull();
    }
  });

  it('uses the label as placeholder text and accessible name', () => {
    const el = make('label="Find docs"');
    expect(el.shadowRoot!.querySelector('.label')!.textContent).toBe('Find docs');
    expect(inner(el).getAttribute('aria-label')).toBe('Find docs');
    el.label = 'Other';
    expect(inner(el).getAttribute('aria-label')).toBe('Other');
  });

  it('defaults to the outline theme and ignores unknown themes', () => {
    const el = make();
    expect(el.theme).toBe('outline');
    el.setAttribute('theme', 'nope');
    expect(el.theme).toBe('outline');
    el.theme = 'expand';
    expect(el.getAttribute('theme')).toBe('expand');
  });

  it('takes its initial value from the attribute and marks the field filled', () => {
    const el = make('value="cats"');
    expect(el.value).toBe('cats');
    expect(field(el).classList.contains('filled')).toBe(true);
  });

  it('upgrades a value set as an own property before upgrade', () => {
    const el = document.createElement('search-input');
    Object.defineProperty(el, 'value', { value: 'early', configurable: true, writable: true });
    document.body.append(el);
    expect(Object.prototype.hasOwnProperty.call(el, 'value')).toBe(false);
    expect(el.value).toBe('early');
  });

  it('fires search on Enter with the value and source', () => {
    const el = make();
    const spy = vi.fn();
    el.addEventListener('search', (e) => spy((e as CustomEvent).detail));
    type(el, 'dogs');
    key(el, 'Enter');
    expect(spy).toHaveBeenCalledWith({ value: 'dogs', source: 'enter' });
  });

  it('does not fire search on Enter when empty, unless search-on-empty', () => {
    const el = make();
    const spy = vi.fn();
    el.addEventListener('search', spy);
    key(el, 'Enter');
    expect(spy).not.toHaveBeenCalled();
    el.searchOnEmpty = true;
    key(el, 'Enter');
    expect(spy).toHaveBeenCalledOnce();
  });

  it('Escape clears a value and fires clear, then blurs when empty', () => {
    const el = make();
    const spy = vi.fn();
    el.addEventListener('clear', (e) => spy((e as CustomEvent).detail));
    type(el, 'abc');
    key(el, 'Escape');
    expect(el.value).toBe('');
    expect(spy).toHaveBeenCalledWith({ previousValue: 'abc' });
    key(el, 'Escape');
    expect(el.shadowRoot!.activeElement).toBeNull();
  });

  it('the clear button empties the field and fires input', () => {
    const el = make('value="x"');
    const onInput = vi.fn();
    el.addEventListener('input', onInput);
    el.shadowRoot!.querySelector<HTMLButtonElement>('.clear')!.click();
    expect(el.value).toBe('');
    expect(onInput).toHaveBeenCalled();
    expect(field(el).classList.contains('filled')).toBe(false);
  });

  it('only one search event reaches listeners (the native one is swallowed)', () => {
    const el = make();
    const spy = vi.fn();
    el.addEventListener('search', spy);
    inner(el).dispatchEvent(new Event('search', { bubbles: true, composed: true }));
    expect(spy).not.toHaveBeenCalled();
  });

  describe('forms', () => {
    it('submits its value under its name, and Enter submits the form', async () => {
      const host = mount('<form><search-input name="q"></search-input></form>');
      const form = host.querySelector('form')!;
      const el = host.querySelector('search-input')!;
      const submitted = vi.fn();
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        submitted(Object.fromEntries(new FormData(form)));
      });
      type(el, 'web components');
      key(el, 'Enter');
      expect(submitted).toHaveBeenCalledWith({ q: 'web components' });
    });

    it('does not submit when search is canceled', () => {
      const host = mount('<form><search-input name="q"></search-input></form>');
      const form = host.querySelector('form')!;
      const el = host.querySelector('search-input')!;
      const submitted = vi.fn((e: Event) => e.preventDefault());
      form.addEventListener('submit', submitted);
      el.addEventListener('search', (e) => e.preventDefault());
      type(el, 'x');
      key(el, 'Enter');
      expect(submitted).not.toHaveBeenCalled();
    });

    it('restores the value attribute on form reset', () => {
      const host = mount('<form><search-input name="q" value="start"></search-input></form>');
      const el = host.querySelector('search-input')!;
      type(el, 'changed');
      host.querySelector('form')!.reset();
      expect(el.value).toBe('start');
    });

    it('is disabled by a disabled fieldset', () => {
      const host = mount('<fieldset disabled><search-input></search-input></fieldset>');
      expect(inner(host.querySelector('search-input')!).disabled).toBe(true);
    });

    it('keeps its shadow DOM intact inside a page form', () => {
      const host = mount('<form><search-input></search-input></form>');
      expect(host.querySelector('search-input')!.shadowRoot!.querySelector('input')).not.toBeNull();
    });
  });

  describe('live search and busy', () => {
    it('fires search with source "live" after the debounce', async () => {
      vi.useFakeTimers();
      try {
        const el = make('live="200"');
        const spy = vi.fn();
        el.addEventListener('search', (e) => spy((e as CustomEvent).detail));
        type(el, 'a');
        type(el, 'ab');
        vi.advanceTimersByTime(150);
        expect(spy).not.toHaveBeenCalled();
        vi.advanceTimersByTime(100);
        expect(spy).toHaveBeenCalledExactlyOnceWith({ value: 'ab', source: 'live' });
      } finally {
        vi.useRealTimers();
      }
    });

    it('treats an empty live attribute as 300 ms', () => {
      expect(make('live').live).toBe(300);
      expect(make().live).toBeNull();
    });

    it('busy shows the spinner and sets aria-busy', () => {
      const el = make();
      el.busy = true;
      expect(field(el).classList.contains('busy')).toBe(true);
      expect(inner(el).getAttribute('aria-busy')).toBe('true');
      el.busy = false;
      expect(inner(el).hasAttribute('aria-busy')).toBe(false);
    });
  });

  describe('shortcut', () => {
    it('parses and formats shortcuts', () => {
      expect(parseShortcut('mod+k', true)).toMatchObject({ key: 'k', meta: true, ctrl: false });
      expect(parseShortcut('mod+k', false)).toMatchObject({ key: 'k', meta: false, ctrl: true });
      expect(parseShortcut('bogus+k')).toBeNull();
      expect(formatShortcut(parseShortcut('mod+k', true)!, true)).toBe('⌘K');
      expect(formatShortcut(parseShortcut('ctrl+shift+f', false)!, false)).toBe('Ctrl Shift F');
    });

    it('a bare key focuses the field, but not while typing elsewhere', () => {
      const host = mount('<input id="other" /><search-input shortcut="/"></search-input>');
      const el = host.querySelector('search-input')!;
      const other = host.querySelector<HTMLInputElement>('#other')!;

      other.focus();
      other.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true }));
      expect(document.activeElement).toBe(other);

      other.blur();
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true }));
      expect(document.activeElement).toBe(el);
    });

    it('a modifier shortcut works even from another field', () => {
      const host = mount('<input id="other" /><search-input shortcut="ctrl+k"></search-input>');
      const other = host.querySelector<HTMLInputElement>('#other')!;
      other.focus();
      other.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true }));
      expect(document.activeElement).toBe(host.querySelector('search-input'));
    });

    it('Shift is strict for modifier shortcuts but optional for bare keys', () => {
      const host = mount('<search-input shortcut="ctrl+k"></search-input><search-input id="q" shortcut="?"></search-input>');
      const [ctrlK, question] = host.querySelectorAll('search-input');
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'K', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }));
      expect(document.activeElement).not.toBe(ctrlK);
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '?', shiftKey: true, bubbles: true, cancelable: true }));
      expect(document.activeElement).toBe(question);
    });

    it('shows the shortcut as a key cap', () => {
      const el = make('shortcut="/"');
      expect(el.shadowRoot!.querySelector('.shortcut')!.textContent).toBe('/');
    });
  });

  describe('typewriter hints', () => {
    it('types hints into the empty field and restores the label on focus', async () => {
      const el = make('label="Search" hints=\'["alpha","beta"]\'');
      const label = el.shadowRoot!.querySelector('.label')!;
      expect(el.hints).toEqual(['alpha', 'beta']);
      await vi.waitFor(() => expect(label.textContent!.length).toBeGreaterThan(1), { timeout: 2000 });
      expect('alpha'.startsWith(label.textContent!)).toBe(true);
      inner(el).focus();
      expect(label.textContent).toBe('Search');
    });

    it('accepts |-separated hints', () => {
      expect(make('hints="one | two"').hints).toEqual(['one', 'two']);
    });
  });

  describe('recent searches', () => {
    it('remembers searches, newest first, without duplicates, up to recent-max', () => {
      const el = make('recent="t" recent-max="3"');
      for (const q of ['a', 'b', 'A', 'c', 'd']) {
        type(el, q);
        key(el, 'Enter');
      }
      expect(el.recentSearches).toEqual(['d', 'c', 'A']);
      expect(JSON.parse(localStorage.getItem('search-input:recent:t')!)).toEqual(['d', 'c', 'A']);
    });

    it('does nothing without the recent attribute', () => {
      const el = make();
      type(el, 'x');
      key(el, 'Enter');
      expect(localStorage.length).toBe(0);
      expect(inner(el).getAttribute('role')).toBeNull();
    });

    it('offers recent searches on focus, filtered by the text, and picks with the keyboard', async () => {
      localStorage.setItem('search-input:recent:m', JSON.stringify(['invoice', 'flight', 'from:sam']));
      const el = make('recent="m"');
      const spy = vi.fn();
      el.addEventListener('search', (e) => spy((e as CustomEvent).detail));

      inner(el).focus();
      await tick();
      expect(menu(el).matches(':popover-open')).toBe(true);
      expect(options(el)).toEqual(['invoice', 'flight', 'from:sam']);
      expect(inner(el).getAttribute('role')).toBe('combobox');
      expect(inner(el).getAttribute('aria-expanded')).toBe('true');

      type(el, 'f');
      expect(options(el)).toEqual(['flight', 'from:sam']);

      key(el, 'ArrowDown');
      key(el, 'ArrowDown');
      expect(inner(el).getAttribute('aria-activedescendant')).toMatch(/-opt-1$/);
      key(el, 'Enter');
      expect(el.value).toBe('from:sam');
      expect(spy).toHaveBeenCalledWith({ value: 'from:sam', source: 'recent' });
      expect(menu(el).matches(':popover-open')).toBe(false);
    });

    it('Escape closes the menu before clearing the text', async () => {
      localStorage.setItem('search-input:recent:m', JSON.stringify(['flight']));
      const el = make('recent="m"');
      type(el, 'fl');
      expect(menu(el).matches(':popover-open')).toBe(true);
      key(el, 'Escape');
      expect(menu(el).matches(':popover-open')).toBe(false);
      expect(el.value).toBe('fl');
      key(el, 'Escape');
      expect(el.value).toBe('');
    });

    it('clearRecent forgets the list', () => {
      localStorage.setItem('search-input:recent:m', JSON.stringify(['x']));
      const el = make('recent="m"');
      el.clearRecent();
      expect(el.recentSearches).toEqual([]);
    });
  });

  it('cleans up its document listener when removed', () => {
    const el = make('shortcut="/"');
    el.remove();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(document.body);
  });
});
