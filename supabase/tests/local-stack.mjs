import { spawnSync } from 'node:child_process'

const statusTimeoutMs = 60_000

function statusFailure(result) {
  if (result.error?.code === 'ETIMEDOUT') {
    return new Error('Local Supabase status timed out after 60 seconds. Check Docker and the local CLI, then retry.')
  }

  // Classify diagnostics without including subprocess output or exceptions in
  // the error: either stream may contain database URLs and credentials.
  const diagnostic = result.stderr ?? ''
  if (/docker|npipe/i.test(diagnostic)) {
    if (/permission denied|access is denied|\bEACCES\b|\bEPERM\b/i.test(diagnostic)) {
      return new Error('Docker access denied. Check local Docker permissions; if sandboxed, rerun the unchanged command with authorized local access.')
    }
    if (/cannot connect|could not connect|error during connect|connection refused|daemon is not running|cannot find the file specified/i.test(diagnostic)) {
      return new Error('Docker is unavailable. Ensure Docker is running and accessible, then retry.')
    }
  }
  if (/supabase start.*not running|local (?:supabase|development) (?:stack|setup).*not running|no such container|container .* is not running/i.test(diagnostic)) {
    return new Error('Local Supabase is not running. Check the local stack and start it using the documented local setup instructions.')
  }
  return new Error('Local Supabase CLI status failed. Check that the CLI and local Docker stack are available; inspect the status in a local terminal without sharing credentials.')
}

export function interpretLocalStackStatus(result, env) {
  if (result.error || result.status !== 0) throw statusFailure(result)

  let config, db, api, issuer
  try {
    config = JSON.parse(result.stdout)
    if (typeof config?.DB_URL !== 'string' || typeof config?.API_URL !== 'string') throw new Error()
    db = new URL(config.DB_URL)
    api = new URL(config.API_URL)
    issuer = new URL('/auth/v1', api).href
  } catch {
    throw new Error('Local Supabase CLI returned invalid or incomplete status. Expected valid DB_URL and API_URL values; check local stack readiness and CLI output in a local terminal.')
  }

  for (const url of [db, api]) {
    if (!['localhost', '127.0.0.1'].includes(url.hostname)) {
      throw new Error('Local Supabase status rejected a non-local database or API endpoint. Fixture tests require loopback endpoints.')
    }
  }
  if (db.pathname !== '/postgres') throw new Error('Local Supabase status rejected an unexpected database name. Fixture tests require /postgres.')

  // Optional forwarded ports change transport only. Identity remains bound to
  // the issuer of the original local Auth stack.
  if (env.CT_LOCAL_DB_PORT) db.port = env.CT_LOCAL_DB_PORT
  if (env.CT_LOCAL_API_PORT) api.port = env.CT_LOCAL_API_PORT
  return { ...config, DB_URL: db.href, API_URL: api.origin, issuer }
}

export function localStack() {
  const result = spawnSync('npx --yes supabase status --output json', {
    cwd: new URL('../../', import.meta.url), encoding: 'utf8', shell: true,
    stdio: ['ignore', 'pipe', 'pipe'], timeout: statusTimeoutMs,
  })
  return interpretLocalStackStatus(result, process.env)
}
