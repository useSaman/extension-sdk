---
layout: home
hero:
  name: saman SDK
  text: Build apps for saman
  tagline: Panels, pages and integrations in your saman instance, published from a repository you control.
  image:
    src: /logo.svg
    alt: saman
  actions:
    - theme: brand
      text: Your first app
      link: /docs/getting-started
    - theme: alt
      text: How it works
      link: /docs/overview
    - theme: alt
      text: Example repository
      link: https://github.com/usesaman/marketplace-example
features:
  - title: Looks like the product
    details: The UI kit ships saman's own component styles and theme, in light and dark. No framework, no build step.
    link: /docs/ui
  - title: Sandboxed by design
    details: A page has no token and no network. It asks through the bridge, and saman decides on every call.
    link: /docs/bridge
  - title: One manifest
    details: Declare panels, pages, events and the scopes you need. People see them before they install.
    link: /docs/manifest
  - title: Your own repository
    details: Static files, signed with your key. No server needed to publish.
    link: /docs/repository
---

The format is at **schema version 1** and still a draft. The schemas are the source of truth:
<a href="./schemas/manifest.schema.json" target="_self">manifest.schema.json</a> and
<a href="./schemas/repository.schema.json" target="_self">repository.schema.json</a>.
