# &lt;search-input&gt;

A themeable search field web component with no dependencies. It ships eight looks, including an animated magnifier that turns into the search box. It also has typewriter hints, a keyboard shortcut, live search, and recent searches. It works in any page or framework and takes part in forms like a native input.

[![npm](https://img.shields.io/npm/v/@vic10us/search-input)](https://www.npmjs.com/package/@vic10us/search-input)
[![CI](https://github.com/vic10us/paper-search-input/actions/workflows/ci.yml/badge.svg)](https://github.com/vic10us/paper-search-input/actions/workflows/ci.yml)

This is the successor to `@vic10us/paper-search-input`. Polymer is gone, and the old orange "flood" look lives on as `theme="flood"`. See [Migrating from paper-search-input](#migrating-from-paper-search-input).

## Install

```sh
npm install @vic10us/search-input
```

```js
import '@vic10us/search-input';
```

Or without a build step:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@vic10us/search-input/dist/search-input.min.js"></script>
```

## Use

```html
<search-input label="Search the docs" shortcut="/"></search-input>
```

Listen for `search`:

```js
document.querySelector('search-input').addEventListener('search', (e) => {
  console.log(e.detail.value); // what was searched
  console.log(e.detail.source); // "enter", "live", "recent" or "api"
});
```

### In a form

Give it a `name` and it submits like an `<input>`. Pressing Enter fires `search` and then submits the form, unless a listener calls `preventDefault()`. Reset restores the `value` attribute, and a disabled `<fieldset>` disables it.

```html
<form action="/search">
  <search-input name="q" label="Search"></search-input>
</form>
```

## Themes

Set `theme` to one of:

| Theme | Look |
| --- | --- |
| `outline` | The default. A bordered box with an accent focus ring. |
| `flood` | The 3.x look. A solid accent box. On focus, a white fill grows outward from the magnifier to fill the box. |
| `material` | A Material 3 filled text field with a floating label and an underline that grows from the center. |
| `minimal` | A soft, borderless pill. |
| `expand` | A drawn magnifier. When opened, the handle retracts and the ring stretches into the full box. It closes again when it's empty and loses focus. |
| `terminal` | A shell prompt with monospace text, a `prompt`, and a blinking block cursor. |
| `spotlight` | A large command-palette field with a shadow. Pairs well with `shortcut="mod+k"`. |
| `underline` | An editorial look: just a baseline that thickens in the accent color. |

Every theme respects `prefers-reduced-motion` and forced-colors (high contrast) mode.

## Attributes and properties

| Attribute | Property | Default | Description |
| --- | --- | --- | --- |
| `theme` | `theme` | `outline` | One of the themes above. |
| `label` | `label` | `Search` | Placeholder text and accessible name. |
| `value` | `defaultValue` | `""` | Initial value, restored on form reset. Read the current text from the `value` property. |
| `name` | `name` | | Form field name. |
| `disabled` | `disabled` | `false` | Disables the field. |
| `search-on-empty` | `searchOnEmpty` | `false` | Fire `search` on Enter even when the field is empty. |
| `hints` | `hints` | | Example searches typed into the empty field one after another, given as a JSON array (`'["date picker","modal"]'`) or separated with `\|`. The label returns on focus. With reduced motion, the first hint is shown without typing. |
| `shortcut` | `shortcut` | | A key that focuses the field from anywhere, shown as a key cap. Examples: `/`, `s`, `mod+k` (⌘ on Apple, Ctrl elsewhere), `ctrl+shift+f`. A key without a modifier never fires while you're typing in another field. |
| `live` | `live` | off | Fire `search` while typing, this many ms after the last keystroke. An empty attribute means 300 ms. Live searches can't be canceled and don't submit forms. |
| `busy` | `busy` | `false` | Shows a spinner in place of the magnifier, for example while results load. |
| `recent` | | off | Remembers recent searches in `localStorage` under this key and offers them in a dropdown on focus (↑/↓, Enter, Esc). |
| `recent-max` | | `5` | How many recent searches to keep. |
| `prompt` | `prompt` | `$` | Prompt text for the terminal theme. |

The `value` property holds the current text; setting it doesn't fire any events. `form` returns the owning form and `recentSearches` lists recent searches, newest first.

### Methods

| Method | Description |
| --- | --- |
| `search()` | Fire `search` (source `"api"`), and submit the form unless canceled. Returns `false` if nothing was fired or it was canceled. |
| `clear()` | Empty the field and fire `clear` and `input`. |
| `select()` | Select the text. |
| `clearRecent()` | Forget the recent searches. |
| `focus()` | Focus the input. |

### Events

| Event | Detail | When |
| --- | --- | --- |
| `search` | `{ value, source }` | Enter, picking a recent search, a live-search pause, or `search()`. Cancelable, except for live searches. |
| `clear` | `{ previousValue }` | Cleared with the × button or Escape. |
| `input` | | Every edit (native event). |
| `change` | | The value was committed (native semantics). |

### Keyboard

| Key | Action |
| --- | --- |
| Enter | Search, or pick the highlighted recent search. |
| Escape | Close the recent-searches menu, then clear the text, then blur. |
| ↑ / ↓ | Move through recent searches. |
| `shortcut` | Focus the field from anywhere on the page. |

## Styling

### Custom properties

| Property | Description |
| --- | --- |
| `--search-input-accent` | Focus and highlight color. In the flood theme, also the box color (default `#fe7701`). |
| `--search-input-background` | Field background. In the flood theme, the fill that grows on focus. |
| `--search-input-color` | Text color. |
| `--search-input-label-color` | Label color. In the flood theme, the text color on the accent box. |
| `--search-input-border-color` | Border color. |
| `--search-input-radius` | Corner radius. |
| `--search-input-height` | Field height. |
| `--search-input-expanded-width` | Width of the `expand` theme when open. Default `16em`. |
| `--search-input-lens-size` | Size of the `expand` theme's closed magnifier. Default `1.3em`. |
| `--search-input-menu-background` | Background of the recent-searches dropdown. |

The field sizes in `em`, so `font-size` on the element scales everything. Set `width` on the element to change its width.

```css
search-input {
  width: 100%;
  font-size: 1.1rem;
  --search-input-accent: rebeccapurple;
}
```

### Parts

`field`, `icon`, `spinner`, `prompt`, `input`, `label`, `shortcut`, `clear-button`, `handle`, `menu`, `option` and `menu-clear-button`.

```css
search-input::part(field) {
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.1);
}
```

## Migrating from paper-search-input

| 3.x | 4.x |
| --- | --- |
| `<paper-search-input>` | `<search-input theme="flood">` |
| `@vic10us/paper-search-input` | `@vic10us/search-input` |
| `paper-search-input-execute` event, `detail.value` | `search` event, `detail.value` |
| `execute-on-empty` / `executeOnEmpty` | `search-on-empty` / `searchOnEmpty` |
| `value-cleared` event | `clear` event |
| `value-changed` event | `input` event (read `el.value`) |
| `executeSearch()` / `clearValue()` | `search()` / `clear()` |
| Input always named `q` | Set `name="q"` yourself; it is now a real form field |
| Default label `Search...` | Default label `Search` |
| `scale` | Removed. The flood fill now sizes itself. |
| `--search-background-color` | `--search-input-accent` |
| `--search-text-color` | `--search-input-color` |
| `--search-label-color` | `--search-input-label-color` |
| `--search-height`, `--search-border-radius` | `--search-input-height`, `--search-input-radius` |
| `--search-width`, `--search-margin` | Set `width` / `margin` on the element. |

Polymer, the iron/paper dependencies and HTML imports are gone. The element is plain ES2022 with no dependencies.

## Browser support

Current Chrome, Edge, Firefox and Safari. The recent-searches dropdown uses the Popover API, and the styles use `color-mix()`.

## Develop

```sh
npm install
npm run dev        # demo at http://localhost:5173
npm test           # Vitest in headless Chromium (run `npx playwright install chromium` once)
npm run typecheck
npm run build      # dist/: ESM + .d.ts + minified bundle
```

Releases are published to npm by GitHub Actions when a GitHub release is created. The tag must match `package.json` (for example `v4.0.0`).

## License

[BSD-3-Clause](LICENSE)
