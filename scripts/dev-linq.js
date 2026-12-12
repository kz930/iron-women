// Local Linq testing without a public URL.
// Starts `linq webhooks listen` (a temporary subscription that forwards real iMessages to this
// machine and is deleted when you stop), reads its per-session signing secret without printing it,
// then starts the server with that secret so every forwarded webhook is still verified.
import { spawn } from 'node:child_process';

const port = process.env.PORT ?? '3000';
const target = `http://localhost:${port}/webhooks/linq`;
const [cmd, ...pre] = process.env.LINQ_CLI ? [process.env.LINQ_CLI] : ['npx', '--yes', '@linqapp/cli'];

const linq = spawn(cmd, [...pre, 'webhooks', 'listen', '--forward-to', target, '--events', 'message.received'], {
  stdio: ['inherit', 'pipe', 'pipe'],
});
let server = null;

function startServer(secret) {
  server = spawn(process.execPath, ['--env-file-if-exists=.env', 'src/server.js'], {
    env: { ...process.env, PORT: port, LINQ_WEBHOOK_SECRET: secret }, // this session's secret wins over .env
    stdio: 'inherit',
  });
  server.on('exit', (code) => { if (code) console.error(`[dev] server exited with code ${code}`); linq.kill('SIGINT'); });
}

function relay(stream, out) {
  stream.on('data', (buf) => {
    for (const line of buf.toString().replace(/\x1b\[[0-9;]*m/g, '').split('\n')) {
      const secret = line.match(/whsec_[A-Za-z0-9+/=]+/);
      if (secret) {
        console.log('[linq] Signing secret received (hidden). Starting the server…');
        if (!server) startServer(secret[0]);
        continue;
      }
      if (line.trim()) out(`[linq] ${line}`);
    }
  });
}
relay(linq.stdout, console.log);
relay(linq.stderr, console.error);

linq.on('exit', (code) => {
  if (!server) {
    console.error('[dev] The Linq listener stopped before it was ready.');
    console.error('[dev] Sign in first in your terminal:  npx @linqapp/cli login   (or: npx @linqapp/cli signup)');
  }
  server?.kill('SIGINT');
  process.exitCode = code ?? 0;
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { linq.kill('SIGINT'); server?.kill('SIGINT'); });
}
