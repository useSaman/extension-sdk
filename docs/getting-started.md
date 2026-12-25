# Your first app

The quickest way is to copy the
[example repository](https://github.com/usesaman/marketplace-example). It has three apps: an issue panel, a page
with every component of the UI kit, and an app with its own server.

## 1. Get the sources

```sh
git clone https://github.com/usesaman/extension-sdk.git
git clone https://github.com/usesaman/marketplace-example.git
cd marketplace-example
npm install
```

The two folders sit next to each other: the example reads the schemas and the UI kit from the SDK.

## 2. Make it yours

Create a [signing key](./signing.md), put its public half into `repository.config.json` and set your own `id`, `name`
and `maintainer`. Keep the private half out of the repository. The example's `README.md` has the commands.

## 3. Write the app

A folder in `apps/` with a [`manifest.json`](./manifest.md), an icon and, for pages, a `ui/` folder:

```js
import { connect } from './bridge.js';
import * as ui from './saman-ui.js';

const bridge = await connect();
const context = await ui.mount(bridge);
document.body.append(ui.text(`Hello, ${context.user.displayName}!`));
bridge.ready();
```

`npm run sync-ui` copies the [bridge](./bridge.md) and the [UI kit](./ui.md) into your app.

## 4. Build, publish, install

```sh
SAMAN_EXT_SIGNING_KEY_FILE=../my-repo-key.pem npm run build
npm run verify
```

[Publish](./repository.md) the folder over `https`, then add the address of `repository.json` in saman under
**Marketplace → Repositories**.
