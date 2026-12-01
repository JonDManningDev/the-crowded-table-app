import type { Transaction } from 'kysely'
import type { DB } from '../database.types.ts'

export const auditCategories = ['community_account', 'staff_account', 'community_lifecycle', 'community_configuration'] as const
export type AuditCategory = typeof auditCategories[number]
export type AuditEvent = {
  tenant_id: string
  target_user_id: string | null
  action: string
  categories: [AuditCategory, ...AuditCategory[]]
  details: string
  reason: string | null
  content_key: string | null
}

export function queueAuditEvent({ auditEvents, tenant }: { auditEvents: AuditEvent[]; tenant: string },
  categories: [AuditCategory, ...AuditCategory[]], actor: string | null, action: string,
  details: Record<string, unknown> = {}, reason?: string, contentKey: string | null = null) {

  auditEvents.push({ tenant_id: tenant, target_user_id: actor, action, categories,
    details: JSON.stringify(details), reason: reason?.trim() || null, content_key: contentKey })
}

export async function recordAuditEvents(tx: Transaction<DB>, auditEvents: AuditEvent[]) {
  if (auditEvents.length) await tx.insertInto('tenant_admin_actions').values(auditEvents).execute()
}
