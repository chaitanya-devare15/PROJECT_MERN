import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp } from '../../src/app.js';
import type { DbClient } from '../../src/config/database.js';
import { loadEnv, type NodeEnv } from '../../src/config/env.js';

export interface TestHarness {
  baseUrl: string;
  demoPassword: string;
  uploadDir: string;
  db: DbClient;
  request: <T = unknown>(
    method: string,
    pathUrl: string,
    options?: { token?: string; body?: unknown; headers?: Record<string, string> }
  ) => Promise<{ status: number; json: { success: boolean; data?: T; message?: string; code?: string; errors?: unknown[] } }>;
  cleanup: () => Promise<void>;
}

export async function startTestApp(opts: {
  nodeEnv?: NodeEnv;
  seedDemoData?: boolean;
} = {}): Promise<TestHarness> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reloop-test-'));
  const uploadDir = path.join(tmpDir, 'uploads');
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const nodeEnv = opts.nodeEnv || 'test';

  const config = loadEnv({
    NODE_ENV: nodeEnv,
    JWT_SECRET: 'test-jwt-secret-key-at-least-32-chars-long',
    DB_PATH: dbPath,
    UPLOAD_DIR: uploadDir,
    SEED_DEMO_DATA: opts.seedDemoData === false ? 'false' : 'true',
    DEMO_PASSWORD: 'TestDemoPassword#2026',
  });

  const { app, db, close } = createApp(config);

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    demoPassword: config.demoPassword,
    uploadDir,
    db,
    request: async (method, pathUrl, options = {}) => {
      const headers: Record<string, string> = {
        ...(options.headers || {}),
      };
      if (options.token) {
        headers.Authorization = `Bearer ${options.token}`;
      }
      let bodyToSend: string | undefined;
      if (options.body !== undefined) {
        headers['Content-Type'] = 'application/json';
        bodyToSend = JSON.stringify(options.body);
      }

      const res = await fetch(`${baseUrl}${pathUrl}`, {
        method,
        headers,
        body: bodyToSend,
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: unknown;
        message?: string;
        code?: string;
        errors?: unknown[];
      };
      return { status: res.status, json: json as never };
    },
    cleanup: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}
