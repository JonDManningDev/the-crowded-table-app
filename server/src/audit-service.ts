import { withEligibleActorTransaction, type AppDatabase, type AuthenticatedContext } from './database.ts'
import type { Transaction } from 'kysely'
import type { DB } from './database.types.ts'

export const auditCategories = ['community_account', 'staff_account', 'community_lifecycle', 'community_configuration'] as const
export type AuditCategory = typeof auditCategories[number]
type AuditEvent = {
  tenant_id: string
  target_user_id: string | null
  action: string
  categories: [AuditCategory, ...AuditCategory[]]
  details: string
  reason: string | null
  content_key: string | null
}
export type AuditBatch = AuditEvent[]
type Tx = Transaction<DB>

export async function withAuditBatch<T>(tx: Tx, work: (events: AuditBatch) => Promise<T>): Promise<T> {
  const events: AuditBatch = []
  const result = await work(events)
  if (events.length) await tx.insertInto('tenant_admin_actions').values(events).execute()
  return result
}

export function createAuditService(db: AppDatabase) {
  return {
    transaction<T>(context: AuthenticatedContext, work: (tx: Tx, events: AuditBatch) => Promise<T>, options?: { initialTenantId: string }) {
      return withEligibleActorTransaction(db, context, tx => withAuditBatch(tx, events => work(tx, events)), options)
    },
  }
}

export type AuditService = ReturnType<typeof createAuditService>
