// Builds ui/saman-ui.css: HeroUI's compiled styles (the component library saman itself is built with),
// saman's own theme on top, and the few rules in ui/src/kit.css.
//
//   node scripts/build-ui.mjs ../work      (a checkout of saman with its node_modules installed)
//
// Run it again after saman changed its theme or its HeroUI version; the result is committed.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { themeRules } from './theme-rules.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const saman = resolve(process.argv[2] ?? join(root, '..', 'saman'));
const heroui = join(saman, 'node_modules', '@heroui', 'styles');

const { version } = JSON.parse(readFileSync(join(heroui, 'package.json'), 'utf8'));
const styles = readFileSync(join(heroui, 'dist', 'heroui.min.css'), 'utf8');
const theme = themeRules(readFileSync(join(saman, 'apps', 'frontend', 'src', 'app', 'global.css'), 'utf8'));
const kit = readFileSync(join(root, 'ui', 'src', 'kit.css'), 'utf8');

const header = `/* saman UI kit. Built by scripts/build-ui.mjs, do not edit.
 * Contains @heroui/styles ${version} (Apache-2.0) and Tailwind CSS (MIT), see LICENSE-heroui.txt and LICENSE-tailwindcss.txt next to this file, and saman's theme. */\n`;
const css = [header, styles.trim(), '\n/* saman theme */', theme, '\n/* kit */', kit].join('\n');
writeFileSync(join(root, 'ui', 'saman-ui.css'), css.replace(/\r\n/g, '\n'));
console.log(`ui/saman-ui.css written (${Math.round(css.length / 1024)} KiB, HeroUI ${version})`);
