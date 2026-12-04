import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp } from '../../src/app.js';
import { loadEnv, type NodeEnv } from '../../src/config/env.js';
import type { DbModels } from '../../src/models/mongoose.js';

export interface TestHarness {
  baseUrl: string;
  demoPassword: string;
  uploadDir: string;
  models: DbModels;
  request: <T = unknown>(
    method: string,
    pathUrl: string,
    options?: {
      token?: string;
      body?: unknown;
      headers?: Record<string, string>;
    }
  ) => Promise<{
    status: number;
    json: {
      success: boolean;
      data?: T;
      message?: string;
      code?: string;
      errors?: unknown[];
    };
  }>;
  cleanup: () => Promise<void>;
}

const DEFAULT_MONGOD_PATHS = [
  'C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
  'mongod',
];

function findMongodBinary(): string {
  for (const p of DEFAULT_MONGOD_PATHS) {
    if (p === 'mongod' || fs.existsSync(p)) return p;
  }
  return 'mongod';
}

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const port = (srv.address() as AddressInfo).port;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

let sharedMongod: {
  proc: ChildProcess;
  uriBase: string;
  dbDir: string;
} | null = null;
let sharedPromise: Promise<string> | null = null;
let activeHarnesses = 0;

async function ensureTestMongoBaseUri(): Promise<string> {
  if (process.env.TEST_MONGODB_URI) {
    return process.env.TEST_MONGODB_URI.replace(/\/+$/, '');
  }
  if (sharedMongod) return sharedMongod.uriBase;
  if (sharedPromise) return sharedPromise;

  sharedPromise = (async () => {
    const port = await getFreePort();
    const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reloop-mongod-'));
    const bin = findMongodBinary();
    const proc = spawn(
      bin,
      ['--dbpath', dbDir, '--port', String(port), '--bind_ip', '127.0.0.1'],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error('Timed out waiting for test mongod to start')),
        12000
      );
      proc.stdout?.on('data', (chunk: Buffer) => {
        if (chunk.toString().includes('Waiting for connections')) {
          clearTimeout(timer);
          resolve();
        }
      });
      proc.stderr?.on('data', (chunk: Buffer) => {
        if (chunk.toString().includes('Waiting for connections')) {
          clearTimeout(timer);
          resolve();
        }
      });
      proc.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
      proc.on('exit', (code) => {
        if (code !== null && code !== 0) {
          clearTimeout(timer);
          reject(new Error(`mongod exited early with code ${code}`));
        }
      });
    });

    const uriBase = `mongodb://127.0.0.1:${port}`;
    sharedMongod = { proc, uriBase, dbDir };
    const stop = () => {
      if (sharedMongod) {
        try {
          sharedMongod.proc.kill('SIGTERM');
        } catch {
          // Ignore
        }
      }
    };
    process.once('exit', stop);
    return uriBase;
  })();

  return sharedPromise;
}

export async function startTestApp(
  opts: {
    nodeEnv?: NodeEnv;
    seedDemoData?: boolean;
  } = {}
): Promise<TestHarness> {
  activeHarnesses += 1;
  const mongoBase = await ensureTestMongoBaseUri();
  const dbName = `reloop_test_${crypto.randomUUID().replace(/-/g, '')}`;
  const mongoUri = `${mongoBase}/${dbName}`;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reloop-uploads-'));
  const uploadDir = path.join(tmpDir, 'uploads');
  const nodeEnv = opts.nodeEnv || 'test';

  const config = loadEnv({
    NODE_ENV: nodeEnv,
    JWT_SECRET: 'test-jwt-secret-key-at-least-32-chars-long',
    MONGODB_URI: mongoUri,
    UPLOAD_DIR: uploadDir,
    SEED_DEMO_DATA: opts.seedDemoData === false ? 'false' : 'true',
    DEMO_PASSWORD: 'TestDemoPassword#2026',
  });

  const { app, connection, models, close } = await createApp(config);

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    demoPassword: config.demoPassword,
    uploadDir,
    models,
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
      try {
        await connection.dropDatabase();
      } catch {
        // Ignore
      }
      await close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
      activeHarnesses -= 1;
      if (activeHarnesses <= 0 && sharedMongod) {
        const ref = sharedMongod;
        sharedMongod = null;
        sharedPromise = null;
        ref.proc.kill('SIGTERM');
        await new Promise((r) => setTimeout(r, 250));
        try {
          fs.rmSync(ref.dbDir, { recursive: true, force: true });
        } catch {
          // Ignore Windows lock cleanup delay
        }
      }
    },
  };
}
