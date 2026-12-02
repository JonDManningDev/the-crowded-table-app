import { connectDatabase } from '../src/database.ts'
import { directoryCursors } from '../src/directory-cursors.ts'
import { verifyBearer } from '../src/token-verifier.ts'
import { experimentApplication } from './audit-outbox-experiment.mjs'
import pg from 'pg'

if(process.argv[2]==='api') {
  const build=await experimentApplication(), db=connectDatabase(process.env.CT_BENCH_DB)
  const app=build({db,cursors:directoryCursors('ab'.repeat(32)),
    verify:verifyBearer(process.env.CT_BENCH_AUTH_URL,process.env.CT_BENCH_AUTH_KEY,process.env.CT_BENCH_ISSUER),cleanup:()=>db.destroy()})
  process.send(await app.listen({host:'127.0.0.1',port:0}))
} else if(process.argv[2]==='delivery') {
  const worker=new pg.Client({connectionString:process.env.CT_BENCH_WORKER_DB})
  await worker.connect()
  await worker.query('begin')
  process.send((await worker.query('select * from app_private.publish_audit_outbox_batch()')).rows[0])
  // The parent terminates this process before COMMIT.
  process.on('message',()=>{})
}
