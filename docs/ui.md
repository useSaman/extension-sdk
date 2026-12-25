# The UI kit

Pages that look like part of saman. The kit is the component styling saman itself is built with
([HeroUI](https://heroui.com) with saman's theme) plus small functions that build the elements. No framework and no
build step.

<script setup>
import { withBase } from 'vitepress';
</script>

<iframe class="demo-frame" :src="withBase('/demo.html')" title="Components of the UI kit"></iframe>

## Use it

Copy these files into your package (a package must carry its own code):

```
ui/bridge.js      from bridge/bridge.js
ui/saman-ui.js     from ui/saman-ui.js
ui/saman-ui.css    from ui/saman-ui.css
ui/LICENSE-*.txt  from ui/ (the licences of what the stylesheet contains)
```

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>My app</title>
    <link rel="stylesheet" href="saman-ui.css" />
  </head>
  <body>
    <script type="module" src="page.js"></script>
  </body>
</html>
```

```js
import { connect } from './bridge.js';
import * as ui from './saman-ui.js';

const bridge = await connect();
const context = await ui.mount(bridge); // theme, language, frame height
document.body.append(
  ui.card({
    title: 'Hello',
    content: ui.textField({ label: 'Name', value: context.user.displayName }),
    footer: ui.button({ label: 'Save', onClick: () => bridge.toast('success', 'Saved') }),
  }),
);
bridge.ready();
```

`mount` follows light and dark mode and the accent colour, and keeps the frame as high as the content, up to the
`height` your manifest asks for. The page stays invisible until the theme is set, so show errors after
`ui.applyTheme()` too:

```js
try {
  await start();
} catch (error) {
  ui.applyTheme();
  document.body.append(ui.alert({ status: 'danger', title: error.message }));
}
```

## Components

| Function                          | What it makes                                                               |
| --------------------------------- | --------------------------------------------------------------------------- |
| `button`, `link`                  | Buttons (`primary`, `secondary`, `tertiary`, `outline`, `ghost`, `danger`); busy while `onClick`'s promise runs |
| `textField`, `select`             | Labelled input, text area, list; read `.value`                              |
| `checkbox`, `switchToggle`        | Read `.input.checked`                                                       |
| `card`, `chip`, `alert`, `table`  | Content blocks                                                              |
| `spinner`                         | Loading                                                                     |
| `stack`, `row`, `grid`            | Layout                                                                      |
| `heading`, `text`, `eyebrow`      | Type                                                                        |
| `h`                               | Any other element                                                           |

All text goes in as text, never as markup.

## Your own markup

The stylesheet has every HeroUI component class (`button button--secondary`, `chip chip--accent chip--soft`,
`tabs`, `progress-bar` ...), so you can write the markup yourself; see HeroUI's documentation for the structure.
It has no Tailwind utility classes such as `flex` or `gap-2`: use the `wui-*` helpers or your own stylesheet, with
saman's colour tokens (`var(--accent)`, `var(--muted)`, `var(--border)`, `var(--surface)`, `var(--danger)` ...) so
that it follows the theme.

A page built with React can use `@heroui/react` with the same `saman-ui.css` and `applyTheme`.

## Keeping it current

`saman-ui.css` is built from saman's sources: `node scripts/build-ui.mjs ../work`. Copy the new files into your apps
and release a new version.
