/**
 * Prepares the third-party files in client/vendor so the game runs without a build step
 * (and without downloading anything from other websites).
 *
 *   npm run vendor
 *
 * Only needed after changing a version in package.json.
 */
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

const VENDOR = 'client/vendor';
const FONTS = 'client/assets/fonts';
await mkdir(VENDOR, { recursive: true });
await mkdir(FONTS, { recursive: true });

const shared = { bundle: true, minify: true, format: 'esm', target: 'es2022', legalComments: 'none', logLevel: 'warning' };

await build({ ...shared, entryPoints: ['node_modules/three/build/three.module.js'], outfile: `${VENDOR}/three.min.js` });

/** Extra parts of Three.js that the game uses. */
const ADDONS = `
  export { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
  export { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
  export { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
  export { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
  export { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
  export { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
  export { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
`;
await build({ ...shared, stdin: { contents: ADDONS, resolveDir: '.' }, external: ['three'], outfile: `${VENDOR}/three-addons.min.js` });

await build({ ...shared, stdin: { contents: "export { Peer } from 'peerjs';", resolveDir: '.' }, outfile: `${VENDOR}/peerjs.min.js` });

for (const weight of [500, 700, 800]) {
  await copyFile(`node_modules/@fontsource/baloo-2/files/baloo-2-latin-${weight}-normal.woff2`, `${FONTS}/baloo-2-${weight}.woff2`);
}

const version = async (name) => JSON.parse(await readFile(`node_modules/${name}/package.json`, 'utf8')).version;
await writeFile(`${VENDOR}/README.md`, `# Third-party files

Created by \`npm run vendor\`. Do not edit by hand.

| File | Package | Version | Licence |
| --- | --- | --- | --- |
| three.min.js, three-addons.min.js | three | ${await version('three')} | MIT |
| peerjs.min.js | peerjs | ${await version('peerjs')} | MIT |
| ../assets/fonts/baloo-2-*.woff2 | @fontsource/baloo-2 | ${await version('@fontsource/baloo-2')} | SIL Open Font License 1.1 |
`);
console.log('Vendor files are ready.');
