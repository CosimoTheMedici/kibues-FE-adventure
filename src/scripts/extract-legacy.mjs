// Splits each original single-file dashboard (src/legacy-src/<app>.html) into
// css / body markup / engine script that the React host mounts (written to src/legacy).
// Runs automatically before `npm run dev` and `npm run build`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); // .../src
const inDir = path.join(src, 'legacy-src');
const out = path.join(src, 'legacy');
fs.mkdirSync(out, { recursive: true });

for (const app of ['kibues']) {
  const html = fs.readFileSync(path.join(inDir, app + '.html'), 'utf8');
  const styles = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
  if (styles.length < 2) throw new Error(app + ': expected the dashboard stylesheet');
  const css = styles.slice(1).join('\n'); // first block is the host page reset
  const scriptStart = html.indexOf('<script>');
  const scriptEnd = html.lastIndexOf('</script>');
  if (scriptStart < 0 || scriptEnd < 0) throw new Error(app + ': script not found');
  const lastStyleEnd = html.lastIndexOf('</style>', scriptStart) + '</style>'.length;
  const body = html.slice(lastStyleEnd, scriptStart).trim();
  const js = html.slice(scriptStart + 8, scriptEnd);
  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || app;
  fs.writeFileSync(path.join(out, app + '.css'), css);
  fs.writeFileSync(path.join(out, app + '.body.html'), body);
  fs.writeFileSync(path.join(out, app + '.js'), js);
  fs.writeFileSync(path.join(out, app + '.title.txt'), title);
  console.log(`${app}: css ${css.length}b, markup ${body.length}b, script ${js.length}b`);
}
