import { task } from '@renderinc/sdk/workflows';

async function check (origin, path, status, verify) {
  const url = new URL(path, origin);
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(30000) });
  if (response.status !== status || !await verify(response)) {
    throw new Error(`${url.hostname}${path} did not match expected HTTP ${status} response`);
  }
  return response.status;
}

task({
  name: 'smoke-test',
  timeoutSeconds: 75,
  retry: { maxRetries: 1, waitDurationMs: 10000 },
}, async function smokeTest () {
  const { BACKEND_ORIGIN, FRONTEND_ORIGIN } = process.env;
  const ready = async response => (await response.json()).data?.status === 'ready';

  const backend = await check(BACKEND_ORIGIN, '/api/v4/ready', 200, ready);
  const [frontend, proxy, suggestionsAuth] = await Promise.all([
    check(FRONTEND_ORIGIN, '/login', 200, async response => (await response.text()).includes('id="app"')),
    check(FRONTEND_ORIGIN, '/api/v4/ready', 200, ready),
    check(FRONTEND_ORIGIN, '/api/v4/focus/suggestions', 401, async response => !(await response.json()).success),
  ]);
  return { backend, frontend, proxy, suggestionsAuth };
});
