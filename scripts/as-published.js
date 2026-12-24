import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const isFile = (path) => existsSync(path) && statSync(path).isFile();

// A Vite plugin. "vite preview", which the browser tests use, answers the way
// Vercel does: a page from its own file, status 404 for anything else, and the
// headers from vercel.json.
export function asPublished() {
  return {
    name: 'as-published',
    configurePreviewServer({ config, middlewares }) {
      const folder = resolve(config.root, config.build.outDir);
      const { headers = [] } = JSON.parse(
        readFileSync(join(config.root, 'vercel.json'), 'utf8'),
      );
      middlewares.use((request, response, next) => {
        for (const { key, value } of headers.flatMap((rule) => rule.headers)) {
          response.setHeader(key, value);
        }
        const path = request.url.split(/[?#]/)[0];
        if (isFile(join(folder, path))) return next();
        if (isFile(join(folder, path, 'index.html'))) {
          request.url = `${path.replace(/\/+$/, '')}/index.html`;
          return next();
        }
        response.statusCode = 404;
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        return response.end(readFileSync(join(folder, '404.html')));
      });
    },
  };
}
