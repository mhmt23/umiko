import { buildApp } from './app.js';

const app = buildApp({ logger: true });
const port = Number(process.env.PORT) || 3000;
await app.listen({ host: '0.0.0.0', port });
app.backup();
setInterval(() => app.backup(), 6 * 3600e3).unref();

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, async () => { await app.close(); process.exit(0); });
}
