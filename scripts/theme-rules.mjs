// Picks the theme out of saman's global stylesheet: the colour tokens (light, dark, status colours and
// the colour of each of saman's apps) and the basic type rules. Everything else in that file styles
// saman's own screens and stays there.

const KEEP = /^(:root,\s*\.light\b|\.dark,\s*\[data-theme='dark'\]$|:root\[data-app=|:root\.dark\[data-app=|html$|body$|\.eyebrow$)/;

export function themeRules(source) {
  const css = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [];
  let depth = 0;
  let start = 0;
  let open = 0;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '{') {
      if (depth === 0) open = i;
      depth++;
    } else if (c === '}') {
      depth--;
      if (depth === 0) {
        const selector = css.slice(start, open).trim();
        if (KEEP.test(selector)) rules.push(`${selector} ${css.slice(open, i + 1)}`);
        start = i + 1;
      }
    } else if (c === ';' && depth === 0) {
      start = i + 1; // @import and friends
    }
  }
  return rules.join('\n');
}
