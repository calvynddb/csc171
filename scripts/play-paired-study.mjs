import { readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { build, preview } from 'vite';

const host = '127.0.0.1';
const port = 5197;
const route = '/paired-study';
const url = `http://${host}:${port}${route}`;

try {
  await new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(port, host, () => probe.close(resolve));
  });

  const schedulePath = join(process.env.LOCALAPPDATA, 'BelowTheBell', 'approved-paired-schedule.json');
  process.env.NODE_ENV = 'production';
  process.env.VITE_BTB_PAIRED_LAUNCHER = '1';
  process.env.VITE_BTB_PAIRED_SCHEDULE = await readFile(schedulePath, 'utf8').then(data => data.replace(/^\uFEFF/, '')).catch(error => {
    if (error.code === 'ENOENT') return '';
    throw error;
  });
  const config = {
    mode: 'production',
    build: { outDir: 'node_modules/.cache/below-the-bell-5197', emptyOutDir: true },
  };

  console.log('Building Paired Study protocol 2 / director-20...');
  await build(config);
  await preview({ ...config, preview: { host, port, strictPort: true, open: route } });
  console.log(`Paired Study: ${url}\nKeep this window open. Ctrl+C stops the server.`);
} catch (error) {
  const detail = error.code === 'EADDRINUSE' || error.message === `Port ${port} is already in use`
    ? `Port ${port} is busy. Use the existing Paired Study browser tab if you already opened one. Existing servers were left running.`
    : error.message;
  console.error(`Paired Study could not start: ${detail}`);
  process.exit(1);
}
