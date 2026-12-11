/**
 * <search-input> — a dependency-free, themeable search field.
 *
 * Themes: outline (default), flood, material, minimal, expand, terminal,
 * spotlight, underline. All share the same custom properties and parts.
 *
 * Behaviors (work with every theme): typewriter hints, a keyboard shortcut,
 * live (debounced) search with a busy state, and recent searches.
 *
 * It is form-associated: give it a `name` inside a <form> and its value is
 * submitted; Enter submits the form after a cancelable `search` event.
 *
 * @element search-input
 *
 * @attr {string} theme - outline | flood | material | minimal | expand | terminal | spotlight | underline.
 * @attr {string} label - Text shown in the empty field, and its accessible name. Default: "Search".
 * @attr {string} value - Initial value (restored on form reset).
 * @attr {string} name - Form field name.
 * @attr {boolean} disabled - Disable the field.
 * @attr {boolean} search-on-empty - Fire `search` on Enter even when the field is empty.
 * @attr {string} hints - Example searches typed into the empty field in turn: JSON array, or `|`-separated.
 * @attr {string} shortcut - Key that focuses the field from anywhere: "/", "s", "mod+k", "ctrl+k", "alt+s"…
 * @attr {number} live - Fire `search` while typing, debounced by this many ms (empty attribute = 300).
 * @attr {boolean} busy - Show a spinner instead of the magnifier (e.g. while results load).
 * @attr {string} recent - Remember recent searches in localStorage under this key and offer them on focus.
 * @attr {number} recent-max - How many recent searches to keep. Default: 5.
 * @attr {string} prompt - Prompt text for the terminal theme. Default: "$".
 *
 * @csspart field - The box around everything.
 * @csspart icon - The magnifier icon.
 * @csspart spinner - The busy spinner.
 * @csspart prompt - The terminal prompt.
 * @csspart input - The <input>.
 * @csspart label - The label / hint text.
 * @csspart shortcut - The key cap showing the shortcut.
 * @csspart clear-button - The clear button.
 * @csspart handle - The magnifier handle drawn by the expand theme.
 * @csspart menu - The recent-searches dropdown.
 * @csspart option - A recent search in the dropdown.
 * @csspart menu-clear-button - The "Clear recent searches" button.
 *
 * @cssprop --search-input-accent - Focus and highlight color.
 * @cssprop --search-input-background - Field background.
 * @cssprop --search-input-color - Text color.
 * @cssprop --search-input-label-color - Label color.
 * @cssprop --search-input-border-color - Border color.
 * @cssprop --search-input-radius - Corner radius.
 * @cssprop --search-input-height - Field height.
 * @cssprop --search-input-expanded-width - Width of the expand theme when open. Default: 16em.
 * @cssprop --search-input-lens-size - Size of the expand theme's magnifier when closed. Default: 1.3em.
 * @cssprop --search-input-menu-background - Dropdown background. Default: Canvas.
 *
 * @fires search - A search was requested. detail: `{ value, source }` where source is "enter", "live", "recent" or "api". Cancelable; when not canceled (and not live) the parent form is submitted.
 * @fires clear - The field was cleared with the clear button or Escape. detail: `{ previousValue }`.
 * @fires input - The value changed while typing (native, from the inner input).
 * @fires change - The value was committed (native semantics, re-dispatched on the host).
 */

export type SearchInputTheme =
  | 'outline'
  | 'flood'
  | 'material'
  | 'minimal'
  | 'expand'
  | 'terminal'
  | 'spotlight'
  | 'underline';

export type SearchSource = 'enter' | 'live' | 'recent' | 'api';

export interface SearchDetail {
  value: string;
  source: SearchSource;
}

const THEMES: readonly SearchInputTheme[] = [
  'outline',
  'flood',
  'material',
  'minimal',
  'expand',
  'terminal',
  'spotlight',
  'underline',
];

const HINT_TYPE_MS = 65;
const HINT_DELETE_MS = 30;
const HINT_HOLD_MS = 1700;

const MAGNIFIER =
  '<svg class="icon" part="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  '<circle cx="10.5" cy="10.5" r="6.25" fill="none" stroke="currentColor" stroke-width="2.25"/>' +
  '<path d="M15.2 15.2 20.5 20.5" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';

const SPINNER =
  '<svg class="spinner" part="spinner" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2.5" opacity="0.25"/>' +
  '<path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';

const CLEAR_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';

const STYLES = `
  :host {
    --_accent: var(--search-input-accent, #1a66e0);
    --_bg: var(--search-input-background, transparent);
    --_color: var(--search-input-color, inherit);
    --_label: var(--search-input-label-color, color-mix(in srgb, currentColor 60%, transparent));
    --_border: var(--search-input-border-color, color-mix(in srgb, currentColor 28%, transparent));
    --_radius: var(--search-input-radius, 8px);
    --_height: var(--search-input-height, 2.75em);
    --_menu-bg: var(--search-input-menu-background, Canvas);
    --_menu-fg: CanvasText;
    --_speed: 180ms;
    display: inline-block;
    position: relative;
    width: 20em;
    max-width: 100%;
    vertical-align: middle;
    color: var(--_color);
  }
  :host([hidden]) { display: none; }
  :host([disabled]), :host(:disabled) { opacity: 0.55; pointer-events: none; }

  .field {
    position: relative;
    isolation: isolate;
    overflow: hidden;
    display: flex;
    align-items: center;
    gap: 0.55em;
    box-sizing: border-box;
    height: var(--_height);
    padding: 0 0.35em 0 0.8em;
    border-radius: var(--_radius);
    background: var(--_bg);
    cursor: text;
    transition: border-color var(--_speed), box-shadow var(--_speed), background-color var(--_speed), width 260ms ease;
  }
  .lead { flex: none; display: grid; place-items: center; }
  .lead > * { grid-area: 1 / 1; }
  .icon, .spinner { width: 1.15em; height: 1.15em; transition: color var(--_speed), opacity var(--_speed); }
  .icon { opacity: 0.7; }
  .spinner, .prompt { display: none; }
  .busy .icon { display: none; }
  .busy .spinner { display: block; color: var(--_accent); animation: spin 0.8s linear infinite; }
  @keyframes spin { to { rotate: 1turn; } }

  .wrap { position: relative; flex: 1; min-width: 0; align-self: stretch; display: flex; align-items: center; }
  input {
    all: unset;
    box-sizing: border-box;
    width: 100%;
    font: inherit;
    color: inherit;
    text-align: start;
    caret-color: var(--_accent);
  }
  input::-webkit-search-cancel-button, input::-webkit-search-decoration { -webkit-appearance: none; appearance: none; }
  .label {
    position: absolute;
    left: 0;
    top: 50%;
    translate: 0 -50%;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: pre;
    text-align: start;
    color: var(--_label);
    pointer-events: none;
    transform-origin: left center;
    transition: opacity var(--_speed), translate var(--_speed), scale var(--_speed), color var(--_speed);
  }
  .filled .label { opacity: 0; }

  .shortcut {
    flex: none;
    padding: 0.1em 0.45em;
    border: 1px solid color-mix(in srgb, currentColor 25%, transparent);
    border-bottom-width: 2px;
    border-radius: 5px;
    font: 500 0.75em/1.4 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    opacity: 0.7;
    white-space: nowrap;
  }
  .shortcut:empty, .field:focus-within .shortcut, .filled .shortcut { display: none; }

  .clear {
    all: unset;
    flex: none;
    display: grid;
    place-items: center;
    width: 2em;
    height: 2em;
    border-radius: 50%;
    color: inherit;
    opacity: 0.65;
    cursor: pointer;
    visibility: hidden;
  }
  .clear svg { width: 1em; height: 1em; }
  .clear:hover { opacity: 1; background: color-mix(in srgb, currentColor 10%, transparent); }
  .clear:focus-visible { opacity: 1; outline: 2px solid var(--_accent); outline-offset: 1px; }
  .filled .clear { visibility: visible; }

  /* ---- Recent searches dropdown (top layer, so ancestors can't clip it) ---- */
  .menu {
    margin: 0;
    padding: 0.3em;
    inset: auto;
    position: fixed;
    box-sizing: border-box;
    border: 1px solid color-mix(in srgb, var(--_menu-fg) 15%, transparent);
    border-radius: 10px;
    background: var(--_menu-bg);
    color: var(--_menu-fg);
    font: inherit;
    font-size: 0.95em;
    box-shadow: 0 12px 32px -8px rgb(0 0 0 / 0.25);
    overflow: auto;
    max-height: 18em;
  }
  .menu:not(:popover-open):not(.open) { display: none; }
  .menu ul { list-style: none; margin: 0; padding: 0; }
  .menu li {
    display: flex;
    align-items: center;
    gap: 0.6em;
    padding: 0.45em 0.6em;
    border-radius: 6px;
    cursor: pointer;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .menu li svg { flex: none; width: 1em; height: 1em; opacity: 0.55; }
  .menu li[aria-selected="true"], .menu li:hover { background: color-mix(in srgb, var(--_accent) 12%, transparent); }
  .menu .foot { display: flex; justify-content: flex-end; padding: 0.25em 0.3em 0.1em; border-top: 1px solid color-mix(in srgb, var(--_menu-fg) 10%, transparent); margin-top: 0.25em; }
  .menu .foot button {
    all: unset;
    padding: 0.25em 0.5em;
    border-radius: 5px;
    font-size: 0.85em;
    opacity: 0.7;
    cursor: pointer;
  }
  .menu .foot button:hover, .menu .foot button:focus-visible { opacity: 1; background: color-mix(in srgb, var(--_menu-fg) 8%, transparent); }

  /* ---- outline (default) ------------------------------------------- */
  :host(:not([theme])) .field, :host([theme="outline"]) .field { border: 1px solid var(--_border); }
  :host(:not([theme])) .field:focus-within, :host([theme="outline"]) .field:focus-within {
    border-color: var(--_accent);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--_accent) 22%, transparent);
  }
  :host(:not([theme])) .field:focus-within .icon, :host([theme="outline"]) .field:focus-within .icon { color: var(--_accent); opacity: 1; }

  /* ---- minimal: soft borderless pill --------------------------------- */
  :host([theme="minimal"]) .field {
    --_radius: var(--search-input-radius, 999px);
    background: var(--search-input-background, color-mix(in srgb, currentColor 7%, transparent));
    padding-left: 1em;
  }
  :host([theme="minimal"]) .field:hover { background: var(--search-input-background, color-mix(in srgb, currentColor 10%, transparent)); }
  :host([theme="minimal"]) .field:focus-within {
    background: var(--search-input-background, color-mix(in srgb, currentColor 4%, transparent));
    box-shadow: inset 0 0 0 2px var(--_accent);
  }

  /* ---- material: Material 3 filled text field, floating label ---------- */
  :host([theme="material"]) { --_height: var(--search-input-height, 3.5em); }
  :host([theme="material"]) .field {
    --_radius: var(--search-input-radius, 4px);
    border-radius: var(--_radius) var(--_radius) 0 0;
    background: var(--search-input-background, color-mix(in srgb, currentColor 8%, transparent));
    box-shadow: inset 0 -1px 0 color-mix(in srgb, currentColor 55%, transparent);
    padding-left: 0.9em;
  }
  :host([theme="material"]) .field::after {
    content: "";
    position: absolute;
    inset: auto 0 0 0;
    height: 2px;
    background: var(--_accent);
    scale: 0 1;
    transition: scale var(--_speed) ease-out;
  }
  :host([theme="material"]) .field:focus-within::after { scale: 1 1; }
  :host([theme="material"]) input { padding-top: 1.05em; }
  :host([theme="material"]) .filled .label,
  :host([theme="material"]) .field:focus-within .label { opacity: 1; translate: 0 -105%; scale: 0.75; }
  :host([theme="material"]) .field:focus-within .label,
  :host([theme="material"]) .field:focus-within .icon { color: var(--_accent); opacity: 1; }

  /* ---- flood: the lens grows to fill the field (the 3.x look) ----------- */
  :host([theme="flood"]) {
    --_accent: var(--search-input-accent, #fe7701);
    --_flood-ink: var(--search-input-label-color, #fff);
    --_height: var(--search-input-height, 3.25em);
  }
  :host([theme="flood"]) .field {
    --_radius: var(--search-input-radius, 3px);
    background: var(--_accent);
    color: var(--_flood-ink);
    border: 1px solid var(--_accent);
    padding-left: 1em;
  }
  :host([theme="flood"]) .field::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    background: var(--search-input-background, var(--_flood-ink));
    clip-path: circle(0 at 1.55em 50%);
    transition: clip-path 450ms cubic-bezier(0.3, 0.7, 0.2, 1);
  }
  :host([theme="flood"]) .field:focus-within::before,
  :host([theme="flood"]) .filled::before { clip-path: circle(150% at 1.55em 50%); }
  :host([theme="flood"]) .label { color: var(--_flood-ink); font-weight: 600; }
  :host([theme="flood"]) .field:focus-within .label { opacity: 0; }
  :host([theme="flood"]) .icon { opacity: 1; }
  :host([theme="flood"]) .busy .spinner { color: inherit; }
  :host([theme="flood"]) .field:focus-within,
  :host([theme="flood"]) .filled { color: var(--search-input-color, var(--_accent)); }
  :host([theme="flood"]) input { font-weight: 500; }

  /* ---- expand: a drawn magnifier that morphs into the field ------------- */
  /* Idle, the field itself is the lens ring and .handle is the handle.
     Opening: handle retracts, ring stretches into the box (slight overshoot),
     then the contents fade in. Closing runs the same steps in reverse. */
  :host([theme="expand"]) {
    --_lens: var(--search-input-lens-size, 1.3em);
    --_ring: 2.5px;
    --_ease: cubic-bezier(0.7, 0, 0.2, 1.18);
    display: inline-flex;
    align-items: center;
    width: auto;
    height: var(--_height);
    padding-right: 0.5em;
  }
  :host([theme="expand"]) .field {
    --_radius: var(--search-input-radius, 999px);
    width: var(--_lens);
    height: var(--_lens);
    padding: 0;
    gap: 0;
    border: var(--_ring) solid currentColor;
    cursor: pointer;
    /* Closing: smooth, no overshoot (it would squash the ring). */
    transition:
      width 320ms cubic-bezier(0.6, 0, 0.3, 1), height 280ms cubic-bezier(0.6, 0, 0.3, 1),
      padding 280ms, border-width 280ms, border-color var(--_speed), background-color var(--_speed), box-shadow var(--_speed);
  }
  :host([theme="expand"]) .field > * { opacity: 0; transition: opacity 110ms; }
  :host([theme="expand"]) .field:hover:not(:focus-within):not(.filled) { border-color: var(--_accent); }
  :host([theme="expand"]) .field:hover:not(:focus-within):not(.filled) + .handle { background: var(--_accent); }

  :host([theme="expand"]) .field:focus-within,
  :host([theme="expand"]) .filled {
    width: var(--search-input-expanded-width, 16em);
    height: var(--_height);
    padding: 0 0.35em 0 0.8em;
    gap: 0.55em;
    border-width: 1px;
    border-color: var(--_border);
    background: var(--search-input-background, Canvas);
    cursor: text;
    /* Opening: starts once the handle is gone, with a little spring. */
    transition:
      width 420ms var(--_ease) 110ms, height 300ms var(--_ease) 110ms, padding 300ms 110ms, border-width 300ms 110ms,
      border-color var(--_speed), background-color var(--_speed), box-shadow var(--_speed) 250ms;
  }
  :host([theme="expand"]) .field:focus-within {
    border-color: var(--_accent);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--_accent) 22%, transparent);
  }
  :host([theme="expand"]) .field:focus-within > *,
  :host([theme="expand"]) .filled > * { opacity: 1; transition: opacity 200ms 330ms; }
  :host([theme="expand"]) .field:focus-within > .clear { opacity: 0.65; }
  :host([theme="expand"]) .field:focus-within .icon { color: var(--_accent); }

  .handle { display: none; }
  :host([theme="expand"]) .handle {
    display: block;
    position: absolute;
    left: calc(var(--_lens) * 0.8);
    top: calc(50% + var(--_lens) * 0.3);
    width: calc(var(--_lens) * 0.5);
    height: calc(var(--_ring) + 0.5px);
    border-radius: 2px;
    background: currentColor;
    rotate: 45deg;
    transform-origin: 0 50%;
    pointer-events: none;
    /* Grows back only after the ring has shrunk. */
    transition: scale 200ms cubic-bezier(0.3, 1.6, 0.5, 1) 330ms, opacity 0s 330ms, background-color var(--_speed);
  }
  :host([theme="expand"]) .field:focus-within + .handle,
  :host([theme="expand"]) .filled + .handle {
    scale: 0 1;
    opacity: 0;
    transition: scale 110ms ease-in, opacity 0s 110ms;
  }

  /* ---- terminal: shell prompt, blinking block cursor ------------------- */
  :host([theme="terminal"]) {
    --_accent: var(--search-input-accent, #3ddc84);
    --_label: var(--search-input-label-color, #7d8590);
    --_menu-bg: var(--search-input-menu-background, #0d1117);
    --_menu-fg: #e6edf3;
    font-family: ui-monospace, SFMono-Regular, "JetBrains Mono", Menlo, Consolas, monospace;
  }
  :host([theme="terminal"]) .field {
    --_radius: var(--search-input-radius, 6px);
    background: var(--search-input-background, #0d1117);
    color: var(--search-input-color, #e6edf3);
    border: 1px solid #30363d;
    padding-left: 0.9em;
    gap: 0.6em;
  }
  :host([theme="terminal"]) .field:focus-within { border-color: var(--_accent); }
  :host([theme="terminal"]) .icon { display: none; }
  :host([theme="terminal"]) .prompt { display: block; color: var(--_accent); font-weight: 700; }
  :host([theme="terminal"]) .busy .prompt { display: none; }
  :host([theme="terminal"]) .field:not(:focus-within):not(.filled) .label::after {
    content: "";
    display: inline-block;
    width: 0.6em;
    height: 1.1em;
    margin-left: 0.15em;
    vertical-align: -0.2em;
    background: var(--_accent);
    animation: blink 1.05s steps(1) infinite;
  }
  @keyframes blink { 50% { opacity: 0; } }
  @supports (caret-shape: block) {
    :host([theme="terminal"]) input { caret-shape: block; }
  }
  :host([theme="terminal"]) .menu li svg { color: var(--_accent); opacity: 1; }

  /* ---- spotlight: command palette ------------------------------------ */
  :host([theme="spotlight"]) {
    --_height: var(--search-input-height, 3.6em);
    width: 36em;
    font-size: 1.12em;
  }
  :host([theme="spotlight"]) .field {
    --_radius: var(--search-input-radius, 14px);
    background: var(--search-input-background, Canvas);
    border: 1px solid color-mix(in srgb, currentColor 12%, transparent);
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.06), 0 18px 44px -14px rgb(0 0 0 / 0.28);
    padding-left: 1.1em;
    gap: 0.75em;
  }
  :host([theme="spotlight"]) .field:focus-within {
    border-color: color-mix(in srgb, var(--_accent) 60%, transparent);
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--_accent) 18%, transparent), 0 18px 44px -14px rgb(0 0 0 / 0.3);
  }
  :host([theme="spotlight"]) .icon { width: 1.3em; height: 1.3em; }
  :host([theme="spotlight"]) .shortcut { margin-right: 0.6em; }
  :host([theme="spotlight"]) .menu { border-radius: 14px; }

  /* ---- underline: editorial baseline ---------------------------------- */
  :host([theme="underline"]) {
    --_height: var(--search-input-height, 2.6em);
    font-size: 1.3em;
  }
  :host([theme="underline"]) .field {
    --_radius: 0;
    padding-left: 0;
    box-shadow: inset 0 -2px 0 color-mix(in srgb, currentColor 22%, transparent);
  }
  :host([theme="underline"]) .field:focus-within { box-shadow: inset 0 -3px 0 var(--_accent); }
  :host([theme="underline"]) .icon { opacity: 0.45; width: 0.95em; height: 0.95em; }
  :host([theme="underline"]) .field:focus-within .icon { color: var(--_accent); opacity: 1; }

  @media (prefers-reduced-motion: reduce) {
    .field, .field > *, .field::before, .field::after, .label, .icon, .handle { transition: none !important; }
    .busy .spinner { animation: none; }
    .label::after { animation: none !important; }
  }
  @media (forced-colors: active) {
    .field { border: 1px solid CanvasText; }
    .field:focus-within { outline: 2px solid Highlight; }
  }
`;

let sheet: CSSStyleSheet | undefined;
function getSheet(): CSSStyleSheet | undefined {
  if (sheet) return sheet;
  try {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(STYLES);
    return sheet;
  } catch {
    return undefined;
  }
}

let template: HTMLTemplateElement | undefined;
function getTemplate(): HTMLTemplateElement {
  // A detached template parses the same way wherever the element is used
  // (shadowRoot.innerHTML is parsed with the host as context).
  if (template) return template;
  template = document.createElement('template');
  template.innerHTML =
    '<div class="field" part="field">' +
    `<span class="lead">${MAGNIFIER}${SPINNER}<span class="prompt" part="prompt" aria-hidden="true"></span></span>` +
    '<span class="wrap">' +
    '<input part="input" type="search" enterkeyhint="search" autocomplete="off" />' +
    '<span class="label" part="label" aria-hidden="true"></span>' +
    '</span>' +
    '<kbd class="shortcut" part="shortcut" aria-hidden="true"></kbd>' +
    `<button class="clear" part="clear-button" type="button" aria-label="Clear search" tabindex="-1">${CLEAR_ICON}</button>` +
    '</div>' +
    '<span class="handle" part="handle" aria-hidden="true"></span>' +
    '<div class="menu" part="menu" popover="manual">' +
    '<ul role="listbox" id="recent-list" aria-label="Recent searches"></ul>' +
    '<div class="foot"><button type="button" part="menu-clear-button" tabindex="-1">Clear recent searches</button></div>' +
    '</div>';
  return template;
}

const HISTORY_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5M12 8v4.5l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const isMac = () =>
  /mac|iphone|ipad/i.test(
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform ?? '',
  );

interface Shortcut {
  key: string;
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
}

/** Parse "mod+k", "ctrl+shift+f", "/", "s" … into a matcher. `mod` is ⌘ on Apple platforms, Ctrl elsewhere. */
export function parseShortcut(spec: string, mac = isMac()): Shortcut | null {
  const parts = spec.toLowerCase().split('+').map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return null;
  const s: Shortcut = { key: parts.pop()!, ctrl: false, meta: false, alt: false, shift: false };
  for (const p of parts) {
    if (p === 'mod') s[mac ? 'meta' : 'ctrl'] = true;
    else if (p === 'ctrl' || p === 'control') s.ctrl = true;
    else if (p === 'meta' || p === 'cmd' || p === 'command') s.meta = true;
    else if (p === 'alt' || p === 'option') s.alt = true;
    else if (p === 'shift') s.shift = true;
    else return null;
  }
  return s;
}

export function formatShortcut(s: Shortcut, mac = isMac()): string {
  const key = s.key.length === 1 ? s.key.toUpperCase() : s.key[0].toUpperCase() + s.key.slice(1);
  if (mac) return `${s.ctrl ? '⌃' : ''}${s.alt ? '⌥' : ''}${s.shift ? '⇧' : ''}${s.meta ? '⌘' : ''}${key}`;
  return [s.ctrl && 'Ctrl', s.alt && 'Alt', s.shift && 'Shift', s.meta && 'Win', key].filter(Boolean).join(' ');
}

function isEditable(el: EventTarget | undefined): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
}

function parseHints(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (Array.isArray(v)) return v.map(String).filter(Boolean);
  } catch {
    /* fall through to |-separated */
  }
  return raw.split('|').map((s) => s.trim()).filter(Boolean);
}

let idCounter = 0;

export class SearchInput extends HTMLElement {
  static readonly tagName = 'search-input';
  static readonly formAssociated = true;

  static get observedAttributes(): string[] {
    return ['label', 'value', 'disabled', 'theme', 'busy', 'hints', 'shortcut', 'recent', 'prompt'];
  }

  #internals: ElementInternals | null;
  #field: HTMLElement;
  #input: HTMLInputElement;
  #label: HTMLElement;
  #prompt: HTMLElement;
  #kbd: HTMLElement;
  #clear: HTMLButtonElement;
  #menu: HTMLElement;
  #list: HTMLUListElement;
  #menuClear: HTMLButtonElement;
  #dirty = false;
  #formDisabled = false; // disabled by an ancestor <fieldset disabled>

  #shortcut: Shortcut | null = null;
  #liveTimer: ReturnType<typeof setTimeout> | undefined;
  #hintTimer: ReturnType<typeof setTimeout> | undefined;
  #hintIndex = 0;
  #menuItems: string[] = [];
  #active = -1;
  #menuDismissed = false;
  #uid = `si${++idCounter}`;

  constructor() {
    super();
    this.#internals = typeof this.attachInternals === 'function' ? this.attachInternals() : null;
    const root = this.attachShadow({ mode: 'open', delegatesFocus: true });
    const s = getSheet();
    if (s) root.adoptedStyleSheets = [s];
    else root.append(Object.assign(document.createElement('style'), { textContent: STYLES }));
    root.append(getTemplate().content.cloneNode(true));

    this.#field = root.querySelector('.field')!;
    this.#input = root.querySelector('input')!;
    this.#label = root.querySelector('.label')!;
    this.#prompt = root.querySelector('.prompt')!;
    this.#kbd = root.querySelector('.shortcut')!;
    this.#clear = root.querySelector('.clear')!;
    this.#menu = root.querySelector('.menu')!;
    this.#list = root.querySelector('ul')!;
    this.#menuClear = root.querySelector('.foot button')!;
    this.#list.id = `${this.#uid}-list`;

    this.#field.addEventListener('mousedown', (e) => {
      if (e.target !== this.#input && !this.#clear.contains(e.target as Node)) {
        e.preventDefault();
        this.#input.focus();
      }
    });
    this.#input.addEventListener('input', () => {
      this.#dirty = true;
      this.#menuDismissed = false;
      this.#sync();
      this.#scheduleLive();
      this.#updateMenu();
    });
    this.#input.addEventListener('change', () => this.dispatchEvent(new Event('change', { bubbles: true })));
    this.#input.addEventListener('keydown', (e) => this.#onKeydown(e));
    // Native type="search" fires its own non-standard "search" event; keep only ours.
    this.#input.addEventListener('search', (e) => e.stopPropagation());
    this.#input.addEventListener('focus', () => {
      this.#stopHints();
      this.#menuDismissed = false;
      this.#updateMenu();
    });
    this.#input.addEventListener('blur', () => {
      this.#closeMenu();
      this.#startHints();
    });
    this.#clear.addEventListener('click', () => {
      this.clear();
      this.#input.focus();
    });

    // Keep focus in the input while using the menu.
    this.#menu.addEventListener('mousedown', (e) => e.preventDefault());
    this.#list.addEventListener('click', (e) => {
      const li = (e.target as HTMLElement).closest('li');
      if (li) this.#choose(Number(li.dataset.index));
    });
    this.#menuClear.addEventListener('click', () => {
      this.clearRecent();
      this.#input.focus();
    });
  }

  connectedCallback(): void {
    if (Object.prototype.hasOwnProperty.call(this, 'value')) {
      const v = (this as unknown as { value: string }).value;
      delete (this as unknown as { value?: string }).value;
      this.value = v;
    }
    document.addEventListener('keydown', this.#onDocumentKeydown);
    this.#render();
    this.#startHints();
  }

  disconnectedCallback(): void {
    document.removeEventListener('keydown', this.#onDocumentKeydown);
    this.#stopHints();
    this.#closeMenu();
    clearTimeout(this.#liveTimer);
  }

  attributeChangedCallback(name: string): void {
    if (name === 'value' && !this.#dirty) this.#input.value = this.getAttribute('value') ?? '';
    if (name === 'hints') {
      this.#stopHints();
      this.#hintIndex = 0;
    }
    this.#render();
    if (name === 'hints' && this.isConnected) this.#startHints();
  }

  // ---- Form-associated callbacks ---------------------------------------

  formResetCallback(): void {
    this.#dirty = false;
    this.#input.value = this.getAttribute('value') ?? '';
    this.#sync();
  }

  formDisabledCallback(disabled: boolean): void {
    this.#formDisabled = disabled;
    this.#input.disabled = disabled || this.disabled;
  }

  formStateRestoreCallback(state: string | null): void {
    if (typeof state === 'string') {
      this.#input.value = state;
      this.#dirty = true;
      this.#sync();
    }
  }

  // ---- Public API -------------------------------------------------------

  /** The current text. Setting it does not fire `input`, `change` or `search`. */
  get value(): string { return this.#input.value; }
  set value(v: string) {
    this.#dirty = true;
    this.#input.value = v ?? '';
    this.#sync();
  }

  get defaultValue(): string { return this.getAttribute('value') ?? ''; }
  set defaultValue(v: string) { this.setAttribute('value', v); }

  get label(): string { return this.getAttribute('label') ?? 'Search'; }
  set label(v: string) { this.setAttribute('label', v); }

  get theme(): SearchInputTheme {
    const t = this.getAttribute('theme') as SearchInputTheme | null;
    return t && THEMES.includes(t) ? t : 'outline';
  }
  set theme(v: SearchInputTheme) { this.setAttribute('theme', v); }

  get name(): string { return this.getAttribute('name') ?? ''; }
  set name(v: string) { this.setAttribute('name', v); }

  get disabled(): boolean { return this.hasAttribute('disabled'); }
  set disabled(v: boolean) { this.toggleAttribute('disabled', !!v); }

  get searchOnEmpty(): boolean { return this.hasAttribute('search-on-empty'); }
  set searchOnEmpty(v: boolean) { this.toggleAttribute('search-on-empty', !!v); }

  get hints(): string[] { return parseHints(this.getAttribute('hints')); }
  set hints(v: string[]) { this.setAttribute('hints', JSON.stringify(v)); }

  get shortcut(): string { return this.getAttribute('shortcut') ?? ''; }
  set shortcut(v: string) { this.setAttribute('shortcut', v); }

  /** Debounce in ms for live search, or null when live search is off. */
  get live(): number | null {
    const raw = this.getAttribute('live');
    if (raw === null) return null;
    const n = Number(raw);
    return raw.trim() === '' || !Number.isFinite(n) || n < 0 ? 300 : n;
  }
  set live(v: number | null) {
    if (v === null) this.removeAttribute('live');
    else this.setAttribute('live', String(v));
  }

  get busy(): boolean { return this.hasAttribute('busy'); }
  set busy(v: boolean) { this.toggleAttribute('busy', !!v); }

  get prompt(): string { return this.getAttribute('prompt') ?? '$'; }
  set prompt(v: string) { this.setAttribute('prompt', v); }

  get form(): HTMLFormElement | null { return this.#internals?.form ?? null; }

  /** Recent searches, newest first. Empty unless the `recent` attribute is set. */
  get recentSearches(): string[] {
    const key = this.#storageKey;
    if (!key) return [];
    try {
      const v: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      return Array.isArray(v) ? v.map(String) : [];
    } catch {
      return [];
    }
  }

  /** Forget the recent searches for this field's `recent` key. */
  clearRecent(): void {
    const key = this.#storageKey;
    if (key) {
      try {
        localStorage.removeItem(key);
      } catch {
        /* storage unavailable */
      }
    }
    this.#updateMenu();
  }

  select(): void { this.#input.select(); }

  /** Empty the field and fire `clear` and `input`. */
  clear(): void {
    const previousValue = this.value;
    if (!previousValue) return;
    this.value = '';
    this.#input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    this.dispatchEvent(new CustomEvent('clear', { detail: { previousValue }, bubbles: true, composed: true }));
  }

  /**
   * Fire `search` as if Enter was pressed. Returns false if the field was
   * empty (without `search-on-empty`) or a listener called preventDefault().
   */
  search(source: SearchSource = 'api'): boolean {
    clearTimeout(this.#liveTimer);
    const value = this.value;
    if (!value.trim() && !this.searchOnEmpty && source !== 'live') return false;
    const detail: SearchDetail = { value, source };
    const ok = this.dispatchEvent(
      new CustomEvent('search', { detail, bubbles: true, composed: true, cancelable: source !== 'live' }),
    );
    if (ok && source !== 'live') {
      this.#remember(value);
      this.#closeMenu();
      this.form?.requestSubmit();
    }
    return ok;
  }

  // ---- Keyboard --------------------------------------------------------

  #onKeydown(e: KeyboardEvent): void {
    const open = this.#menuOpen;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!open) {
        this.#menuDismissed = false;
        this.#updateMenu();
        if (!this.#menuOpen) return;
      }
      e.preventDefault();
      const n = this.#menuItems.length;
      this.#setActive(e.key === 'ArrowDown' ? (this.#active + 1) % n : (this.#active - 1 + n) % n);
    } else if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      if (open && this.#active >= 0) this.#choose(this.#active);
      else this.search('enter');
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        this.#menuDismissed = true;
        this.#closeMenu();
      } else if (this.value) {
        e.preventDefault();
        this.clear();
      } else {
        this.#input.blur();
      }
    } else if (e.key === 'Tab') {
      this.#closeMenu();
    }
  }

  #onDocumentKeydown = (e: KeyboardEvent): void => {
    const s = this.#shortcut;
    if (!s || this.#input.disabled || e.defaultPrevented || e.repeat) return;
    if (e.key.toLowerCase() !== s.key) return;
    const bare = !s.ctrl && !s.meta && !s.alt;
    if (e.ctrlKey !== s.ctrl || e.metaKey !== s.meta || e.altKey !== s.alt) return;
    // Shift is strict for modifier shortcuts (ctrl+k must not fire on ctrl+shift+k), but a bare
    // key like "?" or "/" may need Shift on some keyboard layouts, so only require it when asked.
    if (bare ? s.shift && !e.shiftKey : e.shiftKey !== s.shift) return;
    // A bare key like "/" must not steal typing from other fields.
    if (bare && isEditable(e.composedPath()[0])) return;
    if (this.matches(':focus-within')) return;
    if (!this.checkVisibility?.() && this.getClientRects().length === 0) return;
    e.preventDefault();
    this.#input.focus();
    this.#input.select();
  };

  // ---- Live search ----------------------------------------------------

  #scheduleLive(): void {
    const ms = this.live;
    if (ms === null) return;
    clearTimeout(this.#liveTimer);
    this.#liveTimer = setTimeout(() => this.search('live'), ms);
  }

  // ---- Typewriter hints -----------------------------------------------

  #startHints(): void {
    this.#stopHints();
    const hints = this.hints;
    if (!hints.length || !this.isConnected) {
      this.#label.textContent = this.label;
      return;
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.#label.textContent = hints[0];
      return;
    }
    const idle = () => !this.matches(':focus-within') && !this.value;
    const word = () => hints[this.#hintIndex % hints.length];
    let shown = 0;
    const type = () => {
      if (!idle()) return;
      shown++;
      this.#label.textContent = word().slice(0, shown);
      this.#hintTimer = shown < word().length ? setTimeout(type, HINT_TYPE_MS) : setTimeout(erase, HINT_HOLD_MS);
    };
    const erase = () => {
      if (!idle()) return;
      shown--;
      this.#label.textContent = word().slice(0, shown);
      if (shown > 0) {
        this.#hintTimer = setTimeout(erase, HINT_DELETE_MS);
      } else {
        this.#hintIndex++;
        this.#hintTimer = setTimeout(type, 350);
      }
    };
    this.#label.textContent = '';
    this.#hintTimer = setTimeout(type, 400);
  }

  #stopHints(): void {
    clearTimeout(this.#hintTimer);
    this.#hintTimer = undefined;
    if (this.hints.length) this.#label.textContent = this.label;
  }

  // ---- Recent searches -------------------------------------------------

  get #storageKey(): string | null {
    const key = this.getAttribute('recent');
    return key === null ? null : `search-input:recent:${key || 'default'}`;
  }

  get #recentMax(): number {
    const n = parseInt(this.getAttribute('recent-max') ?? '', 10);
    return Number.isFinite(n) && n > 0 ? n : 5;
  }

  #remember(value: string): void {
    const key = this.#storageKey;
    const v = value.trim();
    if (!key || !v) return;
    const list = [v, ...this.recentSearches.filter((s) => s.toLowerCase() !== v.toLowerCase())].slice(0, this.#recentMax);
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch {
      /* storage full or unavailable: skip */
    }
  }

  get #menuOpen(): boolean {
    return this.#menu.matches(':popover-open') || this.#menu.classList.contains('open');
  }

  #updateMenu(): void {
    if (!this.#storageKey || this.#menuDismissed || !this.matches(':focus-within') || this.#input.disabled) {
      this.#closeMenu();
      return;
    }
    const q = this.value.trim().toLowerCase();
    const items = this.recentSearches.filter((s) => s.toLowerCase().includes(q) && s.toLowerCase() !== q);
    if (!items.length) {
      this.#closeMenu();
      return;
    }
    this.#menuItems = items;
    this.#active = -1;
    this.#list.replaceChildren(
      ...items.map((text, i) => {
        const li = document.createElement('li');
        li.id = `${this.#uid}-opt-${i}`;
        li.setAttribute('role', 'option');
        li.setAttribute('part', 'option');
        li.setAttribute('aria-selected', 'false');
        li.dataset.index = String(i);
        li.innerHTML = HISTORY_ICON;
        li.append(text);
        return li;
      }),
    );
    this.#openMenu();
  }

  #openMenu(): void {
    this.#input.setAttribute('aria-expanded', 'true');
    this.#input.removeAttribute('aria-activedescendant');
    if (!this.#menuOpen) {
      if (typeof this.#menu.showPopover === 'function') this.#menu.showPopover();
      else this.#menu.classList.add('open');
      window.addEventListener('scroll', this.#position, true);
      window.addEventListener('resize', this.#position);
    }
    this.#position();
  }

  #closeMenu(): void {
    this.#active = -1;
    this.#input.setAttribute('aria-expanded', 'false');
    this.#input.removeAttribute('aria-activedescendant');
    if (!this.#menuOpen) return;
    if (this.#menu.matches(':popover-open')) this.#menu.hidePopover();
    this.#menu.classList.remove('open');
    window.removeEventListener('scroll', this.#position, true);
    window.removeEventListener('resize', this.#position);
  }

  #position = (): void => {
    const r = this.#field.getBoundingClientRect();
    const st = this.#menu.style;
    st.left = `${r.left}px`;
    st.top = `${r.bottom + 6}px`;
    st.width = `${Math.max(r.width, 200)}px`;
  };

  #setActive(i: number): void {
    this.#active = i;
    this.#list.querySelectorAll('li').forEach((li, n) => li.setAttribute('aria-selected', String(n === i)));
    const li = this.#list.children[i] as HTMLElement | undefined;
    if (li) {
      this.#input.setAttribute('aria-activedescendant', li.id);
      li.scrollIntoView({ block: 'nearest' });
    }
  }

  #choose(i: number): void {
    const v = this.#menuItems[i];
    if (v === undefined) return;
    this.value = v;
    this.#input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    this.search('recent');
  }

  // ---- Rendering -------------------------------------------------------

  #sync(): void {
    this.#field.classList.toggle('filled', this.#input.value !== '');
    this.#internals?.setFormValue(this.#input.value, this.#input.value);
  }

  #render(): void {
    const label = this.label;
    // With hints, the typewriter owns the label text.
    if (!this.hints.length) this.#label.textContent = label;
    this.#input.setAttribute('aria-label', label);
    this.#input.disabled = this.disabled || this.#formDisabled;
    this.#prompt.textContent = this.prompt;
    this.#field.classList.toggle('busy', this.busy);
    if (this.busy) this.#input.setAttribute('aria-busy', 'true');
    else this.#input.removeAttribute('aria-busy');

    this.#shortcut = this.shortcut ? parseShortcut(this.shortcut) : null;
    this.#kbd.textContent = this.#shortcut ? formatShortcut(this.#shortcut) : '';
    if (this.#shortcut) this.#input.setAttribute('aria-keyshortcuts', this.shortcut.replace(/mod/i, isMac() ? 'Meta' : 'Control'));
    else this.#input.removeAttribute('aria-keyshortcuts');

    if (this.#storageKey) {
      this.#input.setAttribute('role', 'combobox');
      this.#input.setAttribute('aria-autocomplete', 'list');
      this.#input.setAttribute('aria-controls', this.#list.id);
      if (!this.#input.hasAttribute('aria-expanded')) this.#input.setAttribute('aria-expanded', 'false');
    } else {
      for (const a of ['role', 'aria-autocomplete', 'aria-controls', 'aria-expanded', 'aria-activedescendant']) {
        this.#input.removeAttribute(a);
      }
      this.#closeMenu();
    }
    this.#sync();
  }
}

if (!customElements.get(SearchInput.tagName)) {
  customElements.define(SearchInput.tagName, SearchInput);
}

declare global {
  interface HTMLElementTagNameMap {
    'search-input': SearchInput;
  }
}
