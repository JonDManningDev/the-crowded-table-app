import { directoryCursors } from '../src/directory-cursors.ts'
// Opted-in hosted development verification. The HTTP server runs on loopback.
import assert from 'node:assert/strict'
import { randomUUID, randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { sql } from 'kysely'
import { hostedTools, projectRef } from '../../supabase/tests/hosted-tools.mjs'
import { policyCatalog, applicationSnapshot, normalizedCatalog } from '../../supabase/tests/policy-catalog-data.mjs'
import { focusedPolicyChecks, observeRootQuery } from './helpers/hosted-policy-checks.mjs'
import { buildApi } from '../src/app.ts'
import { verifyBearer } from '../src/token-verifier.ts'
import { connectDatabase, checkRuntime } from '../src/database.ts'

const {cli,query}=hostedTools()
const projectUrl=`https://${projectRef}.supabase.co`
assert.equal(process.env.SUPABASE_URL,projectUrl)
const endpoint=new URL(process.env.DATABASE_URL)
assert.equal(endpoint.username,'ct_api.'+projectRef)
assert.equal(endpoint.port,'5432');assert.equal(endpoint.searchParams.get('sslmode'),'verify-full')
assert.ok(endpoint.hostname.endsWith('.pooler.supabase.com'))
const keys=cli(['projects','api-keys','--project-ref',projectRef,'--output','json'])
const anonKey=keys.find(k=>k.name==='anon').api_key,serviceKey=keys.find(k=>k.name==='service_role').api_key
const options={auth:{persistSession:false,autoRefreshToken:false}}
const authAdmin=createClient(projectUrl,serviceKey,options).auth.admin
const rootQueries=observeRootQuery(connectDatabase(endpoint.href))
const db=rootQueries.db
const app=buildApi({ db, verify: verifyBearer(projectUrl,anonKey), cursors: directoryCursors(randomBytes(32).toString('hex')), cleanup: () => db.destroy() })
const users=[],tenants=[]
let base,checks=0,verificationError,races
const baselineFiles=new URL('./fixtures/hosted-policy-baseline/',import.meta.url)
const results=new URL('../test-results/hosted-policy/',import.meta.url)
mkdirSync(results,{recursive:true})
function normalized(runtime){return {...runtime,relations:runtime.relations.map(row=>({...row,...Object.fromEntries(['select','insert','update'].map(k=>[k,Array.isArray(row[k])?row[k]:row[k].slice(1,-1).split(',').filter(Boolean)]))}))}}
async function capture(){return policyCatalog(query)}
const baseline=await applicationSnapshot(query)
assert.deepEqual(baseline,JSON.parse(readFileSync(new URL('before-data.json',baselineFiles))),'migration baseline must be preserved before fixtures')
async function actor(){
  const email=randomUUID()+'@example.test',password=randomUUID()+'Aa1!'
  const made=await authAdmin.createUser({email,password,email_confirm:true});assert.ifError(made.error);users.push(made.data.user.id)
  const client=createClient(projectUrl,anonKey,options),signed=await client.auth.signInWithPassword({email,password})
  assert.ifError(signed.error);checks++
  return {id:made.data.user.id,token:signed.data.session.access_token,client}
}
async function http(actor,path,method='GET',body,expected=200){
  const response=await fetch(base+path,{method,headers:{...(actor&&{Authorization:'Bearer '+actor.token}),...(body&&{'Content-Type':'application/json'})},...(body&&{body:JSON.stringify(body)})})
  assert.equal(response.status,expected,method+' '+path)
  if(actor) assert.equal(response.headers.get('cache-control'),'private, no-store')
  checks++;return response.json()
}
try {
  await checkRuntime(db)
  const catalog=await capture()
  const reviewed=JSON.parse(readFileSync(new URL('./fixtures/policy-catalog.json',import.meta.url)))
  for(const key of ['runtime','functions','relations','definitions','policies','triggers','column_defaults','function_dependencies','schema_permissions']) {
    assert.deepEqual(normalizedCatalog(catalog[key]),normalizedCatalog(reviewed[key]),key)
  }
  assert.deepEqual(normalized(catalog.runtime),normalized(JSON.parse(readFileSync(new URL('../access-runtime-manifest.json',import.meta.url),'utf8'))))
  assert.deepEqual(catalog.external_relation_grants,[]);assert.deepEqual(catalog.external_function_grants,[])
  assert.ok(catalog.relations.every(r=>r.owner==='postgres'&&r.rls))
  assert.ok(catalog.functions.every(f=>f.owner==='postgres'&&f.config?.includes('search_path=""')))
  assert.ok(catalog.role.every(r=>!r.rolsuper&&!r.rolbypassrls&&!r.rolinherit&&!r.rolcreaterole))
  assert.ok(!catalog.memberships.some(r=>r.member==='ct_api'))
  assert.ok(catalog.publications.every(p=>!p.puballtables&&p.tables.every(t=>!t.startsWith('public.')&&!t.startsWith('app_private.'))))
  assert.deepEqual(catalog.platform_policies,[])
  assert.deepEqual(catalog.migrations.map(m=>m.version),readdirSync(new URL('../../supabase/migrations/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort().map(f=>f.split('_')[0]))
  await assert.rejects(sql`select email from auth.users`.execute(db),e=>e.code==='42501')
  console.log('PASS hosted catalog, migration parity and restricted runtime')
  base=await app.listen({host:'127.0.0.1',port:0})
  const owner=await actor(),member=await actor(),other=await actor()
  const flags={user_is_discoverable:true,enable_matchmaking:true,allow_direct_messages:true}
  await http(null,'/api/user-accounts/me/preferences','GET',undefined,401)
  await http({token:'forged'},'/api/user-accounts/me/preferences','GET',undefined,401)
  for(let bits=0;bits<8;bits++){
    const expected={user_is_discoverable:!!(bits&1),enable_matchmaking:!!(bits&2),allow_direct_messages:!!(bits&4)}
    await http(owner,'/api/user-accounts/me/preferences','PUT',expected)
    assert.deepEqual(await http(owner,'/api/user-accounts/me/preferences'),expected)
    assert.deepEqual(await http(member,'/api/user-accounts/me/preferences'),flags)
  }
  await http(owner,'/api/user-accounts/me/preferences','PUT',{...flags,user_id:member.id},400)
  await http(owner,'/api/user-accounts/me/profile','PUT',{display_name:'Hosted owner',bio:'Fixture only'})
  await http(member,'/api/user-accounts/me/profile','PUT',{display_name:'Hosted member',bio:null})
  const slug='hosted-api-'+randomUUID()
  const made=await http(owner,'/api/communities','POST',{name:'Hosted cutover fixture',slug,country:'HN',timezone:'UTC',region:'',city:'',profile:{displayName:'Curated owner',bio:null}},201)
  tenants.push(made.tenantId);const path='/api/communities/'+made.tenantId
  await http(null,'/api/public/communities/'+slug)
  const joined=await http(member,path+'/accounts/me/entry-request','POST',{ profile:{displayName:'Curated member',bio:null}})
  assert.equal((await http(member,path+'/accounts/me/entry-request')).request.request_id,joined.requestId)
  await http(other,path+'/accounts/me/entry-request','GET',undefined,404)
  const review=await http(owner,path + '/staff/commands', 'POST', { kind: 'reviewAccount', target: member.id })
  await http(owner,path+'/staff/commands','POST',{kind:'approveJoinRequest',requestId:joined.requestId,revision:review.revision})
  assert.deepEqual(await http(member,path+'/accounts/me/entry-request'),{request:null})
  assert.equal((await http(member,path+'/directory')).rows.length,2)
  await http(member,path+'/staff/commands','POST',{kind:'updateSettings',allow_public_directory_visibility:true},403)
  await http(owner,path+'/staff/commands','POST',{kind:'updateSettings',allow_public_directory_visibility:true})
  assert.equal((await http(null,'/api/public/communities/'+slug+'/directory')).rows.length,2)
  await http(owner,path+'/staff/commands','POST',{kind:'grantStaffAssignment',target:member.id})
  await http(member,path+'/staff/commands','POST',{kind:'readStaff',userId:member.id})
  await http(other,path+'/staff/commands','POST',{kind:'readStaff',userId:member.id},404)
  await http(owner,path+'/staff/commands','POST',{kind:'updateParticipantPermissions',userId:member.id,can_post_public_events:true})
  assert.ok((await http(owner,path+'/staff/commands','POST',{kind:'audit'})).rows.length)
  assert.deepEqual(await http(other,path+'/staff/commands','POST',{kind:'audit'}),{rows:[],next:null})
  await http(owner,'/api/user-accounts/profiles/'+member.id)
  await http(owner,'/api/user-accounts/me/blocks/'+member.id,'PUT',{confirmed:true})
  assert.deepEqual(await http(owner,'/api/user-accounts/profiles/'+member.id),{status:'blocked'})
  assert.deepEqual(await http(member,'/api/user-accounts/profiles/'+owner.id),{status:'blocked'})
  assert.deepEqual(await http(member,path+'/accounts/'+owner.id+'/profile'),{status:'blocked'})
  await http(owner,'/api/user-accounts/me/blocks/'+member.id,'DELETE')
  await http(owner,'/api/user-accounts/profiles/'+member.id)
  await http(owner,path+'/staff/commands','POST',{kind: 'archiveCommunity'})
  await http(member,path+'/directory','GET',undefined,404)
  await http(owner,path+'/staff/commands','POST',{kind:'listAccounts'})
  await http(owner,path+'/staff/commands','POST',{kind: 'restoreCommunity'})
  races=await focusedPolicyChecks({db,endpoint:endpoint.href,owner,member,other,tenant:made.tenantId,slug,http,query,anonKey,projectUrl,nextRootQuery:rootQueries.nextRootQuery})
  console.log('PASS real Auth/local HTTP reads, writes, isolation, blocks and archive')
  for(const [key,token] of [[anonKey,anonKey],[anonKey,owner.token],[serviceKey,serviceKey]]){
    const headers={apikey:key,Authorization:'Bearer '+token}
    for(const relation of catalog.relations.filter(r=>r.relation.startsWith('public.'))){
      const response=await fetch(projectUrl+'/rest/v1/'+relation.relation.slice(7)+'?select=*&limit=0',{headers})
      assert.ok(!response.ok);assert.equal((await response.json()).code,'42501');checks++
    }
    const privateRead=await fetch(projectUrl+'/rest/v1/community_account_requests?select=*',{headers:{...headers,'Accept-Profile':'app_private'}})
    assert.equal(privateRead.status,406);checks++
    for(const name of ['lookup_tenant','join_community','save_user_account_profile','inspect_global_profile']) {
      const retired=await fetch(projectUrl+'/rest/v1/rpc/'+name,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:'{}'})
      assert.ok(!retired.ok,'retired RPC must remain unavailable');checks++
    }
    for(const [relation,filter,body] of [
      ['user_account_profiles','user_id=eq.'+owner.id,{display_name:'Denied external edit'}],
      ['tenants','id=eq.'+made.tenantId,{name:'Denied external edit'}],
    ]) {
      const denied=await fetch(projectUrl+'/rest/v1/'+relation+'?'+filter,{method:'PATCH',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(body)})
      assert.ok(!denied.ok);assert.equal((await denied.json()).code,'42501');checks++
    }
    const schemaResponse=await fetch(projectUrl+'/rest/v1/',{headers:{...headers,Accept:'application/openapi+json'}})
    // Hosted gateway reserves OpenAPI metadata for service_role; its metadata
    // mode lists relations independently of effective DML grants checked above.
    if(key===serviceKey){
      assert.equal(schemaResponse.status,200)
      const schema=await schemaResponse.json()
      assert.deepEqual(Object.keys(schema.paths).sort(),['/',...catalog.relations.filter(r=>r.relation.startsWith('public.')).map(r=>'/'+r.relation.slice(7))].sort())
    }else assert.equal(schemaResponse.status,401)
    checks++
  }
  const graphql=await fetch(projectUrl+'/graphql/v1',{method:'POST',headers:{apikey:anonKey,Authorization:'Bearer '+owner.token,'Content-Type':'application/json'},body:JSON.stringify({query:'{user_accountsCollection{edges{node{__typename}}}}'})})
  assert.ok((await graphql.json()).errors?.length);checks++
  const graphqlProbe=await fetch(projectUrl+'/graphql/v1',{method:'POST',headers:{apikey:anonKey,Authorization:'Bearer '+owner.token,'Content-Type':'application/json'},body:JSON.stringify({query:'{__typename}'})})
  assert.deepEqual(await graphqlProbe.json(),{errors:[{message:'pg_graphql extension is not enabled.'}]})
  assert.deepEqual(query("select extname from pg_extension where extname='pg_graphql'"),[]);checks++
  console.log('PASS hosted runtime manifest, verified TLS/session pooler, real Auth/local HTTP operations, projections, isolation, blocks/archive and REST/OpenAPI/GraphQL denials ('+checks+' checks)')
} catch(error) {
  verificationError=error
  throw error
} finally {
  try {
    const cleanupWarnings=[]
    if(users.length){
      const ids=users.map(id=>{assert.match(id,/^[0-9a-f-]{36}$/);return "'"+id+"'"}).join(',')
      const tenantIds=tenants.length?tenants.map(id=>"'"+id+"'").join(','):"'00000000-0000-0000-0000-000000000000'"
      try { query(`begin;set local session_replication_role=replica;
        delete from app_private.community_account_requests where tenant_id in (${tenantIds});
        ${['community_account_permissions','community_account_preferences','tenant_admin_actions','tenant_website_content_overrides','community_account_profiles','community_accounts','tenant_staff_assignments','tenant_settings'].map(t=>`delete from public.${t} where tenant_id in (${tenantIds});`).join('\n')}
        delete from public.tenants where id in (${tenantIds});
        delete from public.user_account_blocks where blocker_user_id in (${ids}) or blocked_user_id in (${ids});
        delete from public.user_account_profiles where user_id in (${ids});
        delete from public.user_accounts where user_id in (${ids});commit;select true as cleaned`,false) }
      catch(error) { cleanupWarnings.push(error.message) }
      // A CLI transport/response failure does not prove that COMMIT failed.
      // Attempt every recorded Auth deletion, then independently prove state.
      for(const id of users){
        const {error}=await authAdmin.deleteUser(id)
        if(error)cleanupWarnings.push('Recorded Auth fixture deletion failed: '+error.status)
      }
      assert.equal(query(`select count(*)::int as remaining from auth.users where id in (${ids})`)[0].remaining,0)
    }
    const finalData=await applicationSnapshot(query)
    assert.deepEqual(finalData,baseline,'all existing application data/history must survive fixture cleanup')
    const integrity=query(readFileSync(new URL('../../supabase/preflight/hosted_cutover_postflight.sql',import.meta.url),'utf8'))[0].postflight
    assert.deepEqual(integrity,JSON.parse(readFileSync(new URL('before-integrity.json',baselineFiles))))
    writeFileSync(new URL('after-cleanup-data.json',results),JSON.stringify(finalData,null,2)+'\n')
    writeFileSync(new URL('after-cleanup-integrity.json',results),JSON.stringify(integrity,null,2)+'\n')
    writeFileSync(new URL('cleanup.json',results),JSON.stringify({captured_at:new Date().toISOString(),fixtures_cleaned:true,original_data_preserved:true,scenarios_passed:!verificationError,cleanup_warnings:cleanupWarnings},null,2)+'\n')
  } catch(cleanupError) {
    if(verificationError) throw new AggregateError([verificationError,cleanupError],'Hosted verification and cleanup/preservation both failed')
    throw cleanupError
  } finally {await app.close()}
}
const final=await capture()
writeFileSync(new URL('hosted-catalog.json',results),JSON.stringify(final,null,2)+'\n')
writeFileSync(new URL('verification.json',results),JSON.stringify({captured_at:new Date().toISOString(),checks,races,project:projectRef,api:'loopback',frontend:'loopback',fixtures_cleaned:true},null,2)+'\n')
console.log('PASS fixture cleanup and final metadata capture')
