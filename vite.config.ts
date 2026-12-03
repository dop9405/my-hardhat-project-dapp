import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  plugins: [react(), {
    name: 'survey-dev-api',
    configureServer(server) {
      return attachApi(server, { ...loadEnv(mode, process.cwd(), ''), ...process.env });
    },
  }],
  server: { host: '0.0.0.0', allowedHosts: true },
}));

function attachApi(server: import('vite').ViteDevServer, env: NodeJS.ProcessEnv) {
  let api: Promise<ReturnType<typeof import('@hono/node-server').getRequestListener>> | undefined;
  server.middlewares.use((req, res, next) => {
    if (!req.url?.startsWith('/api/')) return next();
    api ??= Promise.all([server.ssrLoadModule('/server/app.ts'), import('@hono/node-server')])
      .then(([module, adapter]) => adapter.getRequestListener(module.createApi(env).fetch));
    void api.then(handler => handler(req, res)).catch(error => { api = undefined; next(error); });
  });
}
