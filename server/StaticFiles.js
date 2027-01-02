import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
};
/** Recordings never change under the same name, so browsers may keep them for a day. */
const CACHE = { '.mp3': 'public, max-age=86400' };

/** Only these may be downloaded. The server's own files stay private. */
const PUBLIC_PATHS = [/^\/index\.html$/, /^\/client\//, /^\/shared\//, /^\/manifest\.webmanifest$/];

/** Serves the game's files to browsers. */
export class StaticFiles {
  constructor(rootFolder) {
    this.rootFolder = path.resolve(rootFolder);
  }

  async handle(request, response) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return this.#fail(response, 405, 'Method not allowed');

    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    } catch {
      return this.#fail(response, 400, 'Bad request');
    }
    if (pathname === '/') pathname = '/index.html';
    const file = path.resolve(this.rootFolder, `.${pathname}`);
    const isInside = file.startsWith(this.rootFolder + path.sep);
    if (!isInside || !PUBLIC_PATHS.some((pattern) => pattern.test(pathname))) return this.#fail(response, 404, 'Not found');

    const details = await stat(file).catch(() => null);
    if (!details?.isFile()) return this.#fail(response, 404, 'Not found');

    const tag = `"${details.size.toString(16)}-${Math.floor(details.mtimeMs).toString(16)}"`;
    const headers = {
      'Content-Type': CONTENT_TYPES[path.extname(file)] ?? 'application/octet-stream',
      'Cache-Control': CACHE[path.extname(file)] ?? 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      ETag: tag,
    };
    if (request.headers['if-none-match'] === tag) {
      response.writeHead(304, headers).end();
      return undefined;
    }
    response.writeHead(200, { ...headers, 'Content-Length': details.size });
    if (request.method === 'HEAD') { response.end(); return undefined; }
    createReadStream(file).on('error', () => response.destroy()).pipe(response);
    return undefined;
  }

  #fail(response, status, text) {
    response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' }).end(text);
  }
}
