/**
 * Packs the whole game into one HTML file (dist/office-mayhem.html) that runs without a server.
 * Good for trying it out or for sites that accept a single file. Online play is switched off in it.
 * The voices are too big for that. They go into dist/voices, one file for each voice. Without that
 * folder the page takes them from the public website.
 *
 *   npm run single-file
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

const OUTPUT = 'dist/office-mayhem.html';
const PUBLIC_VOICES = 'https://claudejatin1.github.io/office/client/voices/';
const STYLES = ['base', 'screens', 'hud'];
const ABOUT = 'Office Mayhem: The Boss Is Coming! A 3D third-person stealth comedy game set in an office. The player pranks a grumpy boss with goat wallpapers, salty tea and squeaky chairs, and must not get caught. Story missions, single pranks, endless mode and sandbox, for phone and computer. Bright cartoon look with rounded characters, yellow and white office, folders and rubber stamps.';

const { outputFiles: [script] } = await build({
  entryPoints: ['client/src/main.js'],
  bundle: true,
  minify: true,
  write: false,
  format: 'esm',
  target: 'es2022',
  legalComments: 'none',
  alias: { 'three/addons': './client/vendor/three-addons.min.js', three: './client/vendor/three.min.js' },
  // Only needed for online rooms.
  external: ['*/peerjs.min.js'],
});

const fonts = {};
for (const weight of [500, 700, 800]) fonts[weight] = (await readFile(`client/assets/fonts/baloo-2-${weight}.woff2`)).toString('base64');
let css = (await Promise.all(STYLES.map((name) => readFile(`client/styles/${name}.css`, 'utf8')))).join('\n');
css = css.replace(/url\('\.\.\/assets\/fonts\/baloo-2-(\d+)\.woff2'\)/g, (_, weight) => `url('data:font/woff2;base64,${fonts[weight]}')`);

const page = (await readFile('index.html', 'utf8'))
  .replace(/^\s*<link .*\n/gm, '')
  .replace('<meta name="voices" content="client/voices/">', `<meta name="voices" content="voices/ ${PUBLIC_VOICES}">`)
  .replace('</title>', () => `</title>\n  <meta name="claude:search" content="${ABOUT}">`)
  .replace(/\s*<script type="importmap">[\s\S]*?<\/script>/, () => `\n  <style>\n${css}\n  </style>`)
  .replace(/<script type="module" src=.*<\/script>/, () => `<script>globalThis.OFFICE_MAYHEM_OFFLINE = true;</script>\n  <script type="module">${script.text.replaceAll('</script', '<\\/script')}</script>`);

/** Joins all clips of a voice. The index says where each of them is (see client/src/audio/VoiceLibrary.js). */
async function packVoices() {
  const index = JSON.parse(await readFile('client/voices/index.json', 'utf8'));
  const packed = {};
  let total = 0;
  await mkdir('dist/voices', { recursive: true });
  for (const [voice, clips] of Object.entries(index)) {
    const parts = [];
    let size = 0;
    packed[voice] = {};
    for (const [clip, seconds] of Object.entries(clips)) {
      const bytes = await readFile(`client/voices/${voice}/${clip}.mp3`);
      packed[voice][clip] = [seconds, size, size + bytes.length];
      parts.push(bytes);
      size += bytes.length;
    }
    await writeFile(`dist/voices/${voice}.mp3`, Buffer.concat(parts));
    total += size;
  }
  await writeFile('dist/voices/index.json', JSON.stringify(packed));
  return total;
}

const megabytes = (bytes) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;
await mkdir('dist', { recursive: true });
await writeFile(OUTPUT, page);
console.log(`${OUTPUT}: ${megabytes(page.length)}, voices: ${megabytes(await packVoices())}`);
