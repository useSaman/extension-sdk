import { cpSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vitepress';

// What apps and tools load from the published site; the schemas' addresses are their `$id`.
const FILES = ['schemas', 'bridge', 'ui', 'wit'];
const REPO = 'https://github.com/usesaman/extension-sdk';

export default defineConfig({
  title: 'saman SDK',
  description: 'Build apps for saman: manifest, repository, packaging, signing, bridge and UI kit.',
  lang: 'en',
  base: '/extension-sdk/',
  srcExclude: ['README.md', 'ui/**'],
  head: [['link', { rel: 'icon', type: 'image/svg+xml', href: '/extension-sdk/logo.svg' }]],
  lastUpdated: true,
  markdown: {
    // Placeholders such as {{settings.url}} are part of the format, not Vue expressions.
    config(md) {
      const inline = md.renderer.rules.code_inline;
      md.renderer.rules.code_inline = (tokens, i, ...rest) => {
        tokens[i].attrSet('v-pre', '');
        return inline(tokens, i, ...rest);
      };
    },
  },
  themeConfig: {
    logo: '/logo.svg',
    nav: [
      { text: 'Guide', link: '/docs/getting-started' },
      { text: 'UI kit', link: '/docs/ui' },
      { text: 'Example repository', link: 'https://github.com/usesaman/marketplace-example' },
    ],
    sidebar: [
      {
        text: 'Start',
        items: [
          { text: 'Overview', link: '/docs/overview' },
          { text: 'Your first app', link: '/docs/getting-started' },
        ],
      },
      {
        text: 'Build an app',
        items: [
          { text: 'Manifest', link: '/docs/manifest' },
          { text: 'UI kit', link: '/docs/ui' },
          { text: 'Bridge', link: '/docs/bridge' },
          { text: 'WASM apps', link: '/docs/wasm' },
        ],
      },
      {
        text: 'Publish',
        items: [
          { text: 'Packaging', link: '/docs/packaging' },
          { text: 'Repository', link: '/docs/repository' },
          { text: 'Signing', link: '/docs/signing' },
          { text: 'Install flow', link: '/docs/install-flow' },
        ],
      },
    ],
    outline: [2, 3],
    search: { provider: 'local' },
    socialLinks: [{ icon: 'github', link: REPO }],
    editLink: { pattern: `${REPO}/edit/main/:path`, text: 'Edit this page on GitHub' },
  },
  buildEnd({ srcDir, outDir }) {
    for (const dir of FILES) cpSync(join(srcDir, dir), join(outDir, dir), { recursive: true });
  },
});
