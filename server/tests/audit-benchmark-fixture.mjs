import assert from 'node:assert/strict'
import { randomUUID, createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'

const container='supabase_db_the-crowded-table-app', baseline='4935def'
const root=new URL('../../',import.meta.url)
const migrations=new URL('supabase/migrations/',root)
const output=new URL('server/test-results/audit-latency/',root)
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const run=(command,args,input)=>execFileSync(command,args,{cwd:root,input,stdio:['pipe','pipe','pipe'],maxBuffer:32*1024*1024})

export function replayBenchmarkDatabase(variant, localUrl) {
  const endpoint=new URL(localUrl)
  assert.ok(['127.0.0.1','localhost'].includes(endpoint.hostname))
  assert.equal(endpoint.pathname,'/postgres')
  const name='audit_bench_'+randomUUID().replaceAll('-','')
  assert.match(name,/^audit_bench_[a-f0-9]{32}$/)
  const sql=statement=>run('docker',['exec','-i',container,'psql','-X','-q','-U','postgres','-d',name,'-v','ON_ERROR_STOP=1'],statement)
  const cleanup=()=>run('docker',['exec',container,'dropdb','-U','postgres','--if-exists','--force',name])
  run('docker',['exec',container,'createdb','-U','postgres',name])
  try {
    sql(`create schema if not exists extensions; grant usage on schema extensions to public; create schema auth;
      create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false,banned_until timestamptz);
      create function auth.uid() returns uuid language sql stable as $fn$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $fn$;
      grant usage on schema auth to authenticated,anon;`)
    const files=readdirSync(migrations).filter(file=>file.endsWith('.sql')&&(variant!=='baseline'||file<'20261130000100')).sort()
    const hashes={}
    for(const file of files) {
      const bytes=readFileSync(new URL(file,migrations)); hashes[file]=hash(bytes); sql(bytes)
    }
    endpoint.pathname='/'+name
    return { endpoint, cleanup, hashes }
  } catch(error) { cleanup(); throw error }
}

export async function baselineApplication() {
  mkdirSync(output,{recursive:true})
  const source=pathToFileURL(mkdtempSync(fileURLToPath(new URL('baseline-source-',output)))+'/')
  const files=run('git',['ls-tree','-r','--name-only',baseline,'--','server/src']).toString('utf8').trim().split(/\r?\n/)
  for(const file of files) {
    const destination=new URL(file.slice('server/src/'.length),source)
    mkdirSync(new URL('./',destination),{recursive:true})
    writeFileSync(destination,run('git',['show',baseline+':'+file]))
  }
  return (await import(new URL('app.ts',source))).buildApi
}
