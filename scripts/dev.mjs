import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const distIndex = path.resolve(process.cwd(), 'dist', 'index.html');

// If a cloud host (e.g., Render) runs `npm run dev` after building `dist/`,
// serve the production Express backend + static `dist/` on $PORT.
if (
  (process.env.RENDER === 'true' || process.env.NODE_ENV === 'production') &&
  fs.existsSync(distIndex)
) {
  const child = spawn(
    process.execPath,
    ['--import', 'tsx', 'backend/src/server.ts'],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        SERVE_STATIC: process.env.SERVE_STATIC ?? 'true',
      },
    }
  );

  const forward = (sig) => child.kill(sig);
  process.on('SIGINT', () => forward('SIGINT'));
  process.on('SIGTERM', () => forward('SIGTERM'));
  child.on('exit', (code) => process.exit(code ?? 0));
} else {
  const backend = spawn(
    process.execPath,
    ['--import', 'tsx', '--watch', 'backend/src/server.ts'],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        PORT: process.env.BACKEND_PORT || '4000',
      },
    }
  );

  const viteBin = path.resolve(
    process.cwd(),
    'node_modules',
    'vite',
    'bin',
    'vite.js'
  );
  const frontend = spawn(
    process.execPath,
    [viteBin, '--port=3000', '--host=0.0.0.0'],
    {
      stdio: 'inherit',
      env: process.env,
    }
  );

  let exiting = false;
  const shutdown = (code = 0) => {
    if (exiting) return;
    exiting = true;
    backend.kill('SIGTERM');
    frontend.kill('SIGTERM');
    process.exit(code);
  };

  backend.on('exit', (code) => {
    if (!exiting && code && code !== 0) shutdown(code);
  });
  frontend.on('exit', (code) => {
    if (!exiting) shutdown(code ?? 0);
  });

  process.on('SIGINT', () => shutdown(0));
  process.on('SIGTERM', () => shutdown(0));
}
