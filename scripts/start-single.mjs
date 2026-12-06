import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const rootDir = path.resolve(import.meta.dirname, '..');
const backendDir = path.join(rootDir, 'backend');
const frontendDir = path.join(rootDir, 'frontend');

const apiPort = String(process.env.API_PORT || '4000');
const frontendPort = String(process.env.PORT || '3000');

if (apiPort === frontendPort) {
  console.error(`[aura] API_PORT (${apiPort}) and PORT (${frontendPort}) must be different.`);
  process.exit(1);
}

const require = createRequire(path.join(frontendDir, 'package.json'));
const nextBin = require.resolve('next/dist/bin/next');

let shuttingDown = false;
let backend = null;
let frontend = null;

function stopChild(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  try {
    child.kill('SIGTERM');
  } catch {}
}

function shutdown(exitCode) {
  if (shuttingDown) return;
  shuttingDown = true;
  stopChild(frontend);
  stopChild(backend);
  const forceTimer = setTimeout(() => {
    try { frontend?.kill('SIGKILL'); } catch {}
    try { backend?.kill('SIGKILL'); } catch {}
    process.exit(exitCode);
  }, 8000);
  forceTimer.unref();

  const maybeExit = () => {
    const backendDone = !backend || backend.exitCode !== null || backend.signalCode !== null;
    const frontendDone = !frontend || frontend.exitCode !== null || frontend.signalCode !== null;
    if (backendDone && frontendDone) {
      clearTimeout(forceTimer);
      process.exit(exitCode);
    }
  };

  backend?.once('exit', maybeExit);
  frontend?.once('exit', maybeExit);
  maybeExit();
}

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    console.log(`[aura] Received ${signal}, shutting down...`);
    shutdown(0);
  });
}

console.log(`[aura] Starting backend on 127.0.0.1:${apiPort}`);
backend = spawn(process.execPath, ['src/server.js'], {
  cwd: backendDir,
  env: { ...process.env, PORT: apiPort, API_PORT: apiPort },
  stdio: 'inherit'
});

backend.on('error', (err) => {
  console.error('[aura] Backend failed to start:', err.message);
  shutdown(1);
});

backend.on('exit', (code, signal) => {
  if (shuttingDown) return;
  console.error(`[aura] Backend exited unexpectedly (code=${code}, signal=${signal}).`);
  shutdown(code || 1);
});

async function waitForBackend(timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  const healthUrl = `http://127.0.0.1:${apiPort}/api/health`;
  while (Date.now() < deadline) {
    if (shuttingDown || backend.exitCode !== null || backend.signalCode !== null) {
      return false;
    }
    try {
      const res = await fetch(healthUrl, { signal: AbortSignal.timeout(1500) });
      if (res.ok) return true;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return false;
}

const ready = await waitForBackend();
if (!ready) {
  console.error('[aura] Backend did not become healthy in time.');
  shutdown(1);
} else {
  console.log(`[aura] Backend healthy. Starting frontend on 0.0.0.0:${frontendPort}`);
  frontend = spawn(
    process.execPath,
    [nextBin, 'start', '--hostname', '0.0.0.0', '--port', frontendPort],
    {
      cwd: frontendDir,
      env: {
        ...process.env,
        PORT: frontendPort,
        HOSTNAME: '0.0.0.0',
        API_URL: `http://127.0.0.1:${apiPort}`
      },
      stdio: 'inherit'
    }
  );

  frontend.on('error', (err) => {
    console.error('[aura] Frontend failed to start:', err.message);
    shutdown(1);
  });

  frontend.on('exit', (code, signal) => {
    if (shuttingDown) return;
    console.error(`[aura] Frontend exited unexpectedly (code=${code}, signal=${signal}).`);
    shutdown(code || 1);
  });
}

