import { randomUUID } from 'node:crypto'
import { loadCreateCommunityFacts, requireCanCreateCommunity, loadJoinCommunityFacts,
  loadReactivateCommunityAccountFacts, checkForExistingRequest, loadApproveJoinCommunityFacts, loadCommunityWithdrawalFacts,
  loadCommunityLifecycleTargetFacts, loadCommunityStaffFacts, lockStaffGrantAuthEligibility,
  requireActiveCommunity, requireCommunityLifecycleRoot, requireCommunityOwner, requireActiveStaffPermission,
  requireOwnActivationRequest, requireNotCommunityOwner, requireWithdrawableCommunityAccount,
  requireEligibleJoinRequest, requireInactiveCommunityAccount, requireCanDisciplineStaffAccount,
  requireSuspendableCommunityAccount, requireRestrictedCommunityAccount,
  requireNewStaffAssignment, requireEligibleStaffGrantTarget, requireResumableStaffAssignment,
  requireActiveOrPausedStaffAssignment, requireReappointableStaffAssignment, requireEditableStaffPermissions,
  loadCommunityManagementFacts, requireCanEditConfiguration, requireCanManageParticipantPermissions,
  selectHistoryViewerFacts, type Account, type PendingEntryRequest } from './policies.ts'
import { sql } from 'kysely'
import { jsonArrayFrom, jsonBuildObject } from 'kysely/helpers/postgres'
import { queueAuditEvent, type AuditEvent } from '../../shared/audit-event-recorder.ts'
import { type AppDatabase, withEligibleActorTransaction, withTransactionRetry, type AuthenticatedContext } from '../../database.ts'
import { ApplicationError } from '../../http-errors.ts'
import type { DirectoryCursors } from '../../directory-cursors.ts'
import {
  copySlots,
  settingFields,
  type CommunityLanding,
  type PublicCopy,
  type CommunityCopy,
  type CommunityDetails,
  type CommunityDetailsInput,
  type CommunitySettings,
  type CommunitySettingsRecord,
  type AccountFacts,
  type CommunityProfile,
  type CommunityProfileInput,
  type DirectoryPage,
  type DirectoryQuery,
  type MemberDirectoryRow,
  type PublicDirectoryRow,
  staffFlags,
  type CommunityDisciplineInput,
  type Staff,
  type StaffPermissions,
  type CommandResult,
  type CreateCommunityInput,
  type CuratedProfile,
  type AccountReview,
  type CommunityRequest,
  type OwnCommunityRequestResponse,
  type StaffCandidate,
  communityPreferenceFields,
  type CommunityPreferences,
  type RecordPage,
  type RecordQuery,
  type HistoryEntry,
  type HistoryPage,
  type HistoryQuery,
  type SlugParams,
  type CommunityTransactionContext,
  type ReviewParams,
  type AfterQuery,
  type MissingRequest,
  type AccountParams,
  type ConfigurationKind,
  type CopyParams,
  type CopyInput,
  type CopyChange,
  type RecordKind,
  type Records,
  type ParticipantPermissionInput,
  type Position,
  type Tx,
  type TenantParams,
  type CommunityRelationship,
  type CommunityDependencies,
} from './types.ts'

export function createCommunityService({ db, cursors }: CommunityDependencies) {
  return {
    // Public access and standing
    getCommunityStandingReference() {
      return getCommunityStandingReference(db)
    },
    readCommunityLanding(params: SlugParams) {
      return readCommunityLanding(db, params.slug)
    },
    getPublicCommunityDirectory(params: SlugParams, query: DirectoryQuery) {
      return getPublicCommunityDirectory(db, params.slug, query, cursors)
    },
    // Creation and lifecycle
    createCommunity(requestContext: AuthenticatedContext, input: CreateCommunityInput) {
      return createCommunity(db, requestContext, input)
    },
    joinCommunity(requestContext: AuthenticatedContext, tenant: string, profile: CuratedProfile) {
      return joinCommunity(db, requestContext, tenant, profile)
    },
    deactivateOwnCommunityAccount(requestContext: AuthenticatedContext, tenant: string) {
      return deactivateOwnCommunityAccount(db, requestContext, tenant)
    },
    reactivateOwnCommunityAccount(requestContext: AuthenticatedContext, tenant: string) {
      return reactivateOwnCommunityAccount(db, requestContext, tenant)
    },
    withdrawCommunityEntryRequest(requestContext: AuthenticatedContext, tenant: string, requestId: string) {
      return withdrawCommunityEntryRequest(db, requestContext, tenant, requestId)
    },
    approveJoinCommunityRequest(requestContext: AuthenticatedContext, tenant: string, requestId: string, revision: string) {
      return approveJoinCommunityRequest(db, requestContext, tenant, requestId, revision)
    },
    suspendCommunityAccount(requestContext: AuthenticatedContext, tenant: string, input: CommunityDisciplineInput) {
      return suspendCommunityAccount(db, requestContext, tenant, input)
    },
    removeUserFromCommunity(requestContext: AuthenticatedContext, tenant: string, input: CommunityDisciplineInput) {
      return removeUserFromCommunity(db, requestContext, tenant, input)
    },
    clearCommunityAccountRestriction(requestContext: AuthenticatedContext, tenant: string, input: CommunityDisciplineInput) {
      return clearCommunityAccountRestriction(db, requestContext, tenant, input)
    },
    grantCommunityStaffAssignment(requestContext: AuthenticatedContext, tenant: string, target: string) {
      return grantCommunityStaffAssignment(db, requestContext, tenant, target)
    },
    resumeCommunityStaffAssignment(requestContext: AuthenticatedContext, tenant: string, target: string) {
      return resumeCommunityStaffAssignment(db, requestContext, tenant, target)
    },
    revokeCommunityStaffAssignment(requestContext: AuthenticatedContext, tenant: string, target: string, reason?: string) {
      return revokeCommunityStaffAssignment(db, requestContext, tenant, target, reason)
    },
    reappointCommunityStaff(requestContext: AuthenticatedContext, tenant: string, target: string, permissions: StaffPermissions) {
      return reappointCommunityStaff(db, requestContext, tenant, target, permissions)
    },
    changeCommunityStaffPermissions(requestContext: AuthenticatedContext, tenant: string, target: string, permissions: Partial<StaffPermissions>) {
      return changeCommunityStaffPermissions(db, requestContext, tenant, target, permissions)
    },
    archiveCommunity(requestContext: AuthenticatedContext, tenant: string) {
      return archiveCommunity(db, requestContext, tenant)
    },
    restoreCommunity(requestContext: AuthenticatedContext, tenant: string) {
      return restoreCommunity(db, requestContext, tenant)
    },
    // Requests and reviews
    readOwnCommunityEntryRequest(requestContext: AuthenticatedContext, params: TenantParams) {
      return readOwnCommunityEntryRequest(db, requestContext, params)
    },
    reviewAccount(requestContext: AuthenticatedContext, params: ReviewParams) {
      return reviewAccount(db, requestContext, params)
    },
    staffCandidates(requestContext: AuthenticatedContext, params: TenantParams, query: AfterQuery) {
      return staffCandidates(db, requestContext, params, query)
    },
    pendingRequests(requestContext: AuthenticatedContext, params: TenantParams, query: AfterQuery) {
      return pendingRequests(db, requestContext, params, query)
    },
    // Profiles and preferences
    readProfile(requestContext: AuthenticatedContext, params: AccountParams) {
      return readProfile(db, requestContext, params)
    },
    saveOwnProfile(requestContext: AuthenticatedContext, params: TenantParams, input: CommunityProfileInput) {
      return withEligibleActorTransaction(db, requestContext, tx => ownCommunityProfile(tx, requestContext.actorId, params.tenantId, input), { initialTenantId: params.tenantId })
    },
    readOwnPreferences(requestContext: AuthenticatedContext, params: TenantParams) {
      return withEligibleActorTransaction(db, requestContext, tx => ownCommunityPreferences(tx, requestContext.actorId, params.tenantId))
    },
    saveOwnPreferences(requestContext: AuthenticatedContext, params: TenantParams, input: Partial<CommunityPreferences>) {
      return withEligibleActorTransaction(db, requestContext, tx => ownCommunityPreferences(tx, requestContext.actorId, params.tenantId, input), { initialTenantId: params.tenantId })
    },
    // Configuration and copy
    readDetails(requestContext: AuthenticatedContext, params: TenantParams) {
      return withEligibleActorTransaction(db, requestContext, tx => readConfigurationDetails(tx, requestContext.actorId, params.tenantId))
    },
    saveDetails(requestContext: AuthenticatedContext, params: TenantParams, input: Partial<CommunityDetailsInput>) {
      return withEligibleActorTransaction(db, requestContext, (tx, auditEvents) => configurationDetails(tx, requestContext.actorId, params.tenantId, input, auditEvents), { initialTenantId: params.tenantId })
    },
    readSettings(requestContext: AuthenticatedContext, params: TenantParams) {
      return withEligibleActorTransaction(db, requestContext, tx => readConfigurationSettings(tx, requestContext.actorId, params.tenantId))
    },
    saveSettings(requestContext: AuthenticatedContext, params: TenantParams, input: Partial<CommunitySettings>) {
      return withEligibleActorTransaction(db, requestContext, (tx, auditEvents) => configurationSettings(tx, requestContext.actorId, params.tenantId, input, auditEvents), { initialTenantId: params.tenantId })
    },
    readCopy(requestContext: AuthenticatedContext, params: TenantParams) {
      return withEligibleActorTransaction(db, requestContext, tx => readConfigurationCopy(tx, requestContext.actorId, params.tenantId))
    },
    saveCopy(requestContext: AuthenticatedContext, params: CopyParams, input: CopyInput) {
      return withEligibleActorTransaction(db, requestContext, (tx, auditEvents) => configurationCopy(tx, requestContext.actorId, params.tenantId, { key: params.contentKey, text: input.text_value }, auditEvents), { initialTenantId: params.tenantId })
    },
    deleteCopy(requestContext: AuthenticatedContext, params: CopyParams) {
      return withEligibleActorTransaction(db, requestContext, (tx, auditEvents) => configurationCopy(tx, requestContext.actorId, params.tenantId, { key: params.contentKey }, auditEvents), { initialTenantId: params.tenantId })
    },
    // Directories and account facts
    memberDirectory(requestContext: AuthenticatedContext, params: TenantParams, query: DirectoryQuery) {
      return withEligibleActorTransaction(db, requestContext, tx => readMemberDirectory(tx, requestContext.actorId, params.tenantId, query, cursors))
    },
    ownerAccounts(requestContext: AuthenticatedContext, params: TenantParams, query: DirectoryQuery) {
      return withEligibleActorTransaction(db, requestContext, tx => listOwnerAccounts(tx, requestContext.actorId, params.tenantId, query, cursors))
    },
    accountFacts(requestContext: AuthenticatedContext, params: AccountParams) {
      return withEligibleActorTransaction(db, requestContext, tx => readAccountFacts(tx, requestContext.actorId, params.tenantId, params.userId))
    },
    // Staff and participant permissions
    listStaff(requestContext: AuthenticatedContext, params: TenantParams, query: RecordQuery) {
      return withEligibleActorTransaction(db, requestContext, tx => listAccountRecords(tx, requestContext.actorId, params.tenantId, 'staff', query))
    },
    readStaff(requestContext: AuthenticatedContext, params: AccountParams) {
      return withEligibleActorTransaction(db, requestContext, tx => readAccountRecord(tx, requestContext.actorId, params.tenantId, 'staff', params.userId))
    },
    listParticipantPermissions(requestContext: AuthenticatedContext, params: TenantParams, query: RecordQuery) {
      return withEligibleActorTransaction(db, requestContext, tx => listAccountRecords(tx, requestContext.actorId, params.tenantId, 'participant', query))
    },
    readParticipantPermissions(requestContext: AuthenticatedContext, params: AccountParams) {
      return withEligibleActorTransaction(db, requestContext, tx => readAccountRecord(tx, requestContext.actorId, params.tenantId, 'participant', params.userId))
    },
    readOwnParticipantPermissions(requestContext: AuthenticatedContext, params: TenantParams) {
      return withEligibleActorTransaction(db, requestContext, tx => readOwnParticipantPermissions(tx, requestContext.actorId, params.tenantId))
    },
    saveParticipantPermissions(requestContext: AuthenticatedContext, params: AccountParams, input: ParticipantPermissionInput) {
      return withEligibleActorTransaction(db, requestContext, (tx, auditEvents) => setParticipantPermission(tx, requestContext.actorId, params.tenantId, params.userId, input.can_post_public_events, auditEvents), { initialTenantId: params.tenantId })
    },
    // Audit history
    history(requestContext: AuthenticatedContext, params: TenantParams, query: HistoryQuery) {
      return history(db, requestContext, params, query)
    }
  }
}

// Public access and standing
function getCommunityStandingReference(db: AppDatabase) {
  return withTransactionRetry(db, tx => tx.selectFrom('community_standing').selectAll().orderBy('standing').execute())
}

async function readCommunityLanding(db: AppDatabase, slug: string): Promise<CommunityLanding | undefined> {
  return withTransactionRetry(db, tx =>
    tx.withSchema('public').selectFrom('tenants as t').innerJoin('tenant_settings as s', 's.tenant_id', 't.id')
      .select(['t.id', 't.slug', 't.name', 't.country_code', 't.state_province', 't.city', 't.timezone',
        's.auto_approve_users', 's.allow_public_directory_visibility'])
      .select(eb => jsonArrayFrom(eb.selectFrom('tenant_website_content_overrides as o')
        .select(['o.tenant_id', 'o.content_key', 'o.text_value']).whereRef('o.tenant_id', '=', 't.id')
        .where('o.content_key', 'in', Object.keys(copySlots)).orderBy('o.content_key')
        .$narrowType<Pick<PublicCopy, 'content_key'>>()).as('overrides'))
      .where('t.slug', '=', slug).where('t.operational_status', '=', 'active').executeTakeFirst())
}
function getPublicCommunityDirectory(db: AppDatabase, slug: string, query: DirectoryQuery, cursors: DirectoryCursors): Promise<DirectoryPage<PublicDirectoryRow>> {
  return withTransactionRetry(db, async tx => {
    const scope = ['public-directory', slug], after = cursors.decode(scope, query.cursor), limit = Number(query.limit ?? 50)
    const page = await tx.selectFrom('tenants as t').innerJoin('tenant_settings as settings', 'settings.tenant_id', 't.id')
      .where('t.slug', '=', slug).where('t.operational_status', '=', 'active')
      .where('settings.allow_public_directory_visibility', '=', true)
      .select(eb => jsonArrayFrom(eb.selectFrom('community_accounts as c')
        .innerJoin('community_account_profiles as p', join => join.onRef('p.tenant_id', '=', 'c.tenant_id').onRef('p.user_id', '=', 'c.user_id'))
        .leftJoin('tenant_staff_assignments as s', join => join.onRef('s.tenant_id', '=', 'c.tenant_id').onRef('s.user_id', '=', 'c.user_id'))
        .select(['c.user_id', 'p.display_name'])
        .select(eb => eb.case().when(eb.and([eb('c.standing', '=', 'approved'), eb('s.status', '=', 'active')]))
          .then(eb.ref('s.role')).end().as('staff_role'))
        .whereRef('c.tenant_id', '=', 't.id').where('c.standing', 'in', ['approved', 'suspended'])
        .$if(after !== null, q => q.where('c.user_id', '>', after!))
        .orderBy('c.user_id').limit(limit + 1).$narrowType<Pick<PublicDirectoryRow, 'staff_role'>>()).as('rows'))
      .executeTakeFirst()
    if (!page) throw new ApplicationError(404, 'missing')
    const { rows } = page
    const visible = rows.slice(0, limit), last = visible.at(-1)
    return {
      rows: visible.map(({ display_name, staff_role }) => ({ display_name, staff_role })),
      next: rows.length > limit && last ? cursors.encode(scope, last.user_id) : null
    }
  })
}

// Creation and lifecycle
async function setStandingAndRestriction({ tx, tenant }: CommunityTransactionContext, user: string, newStanding: Account['standing'], restricted = false) {
  if (newStanding === 'inactive') {
    // For privacy reasons, show_global_profile must be set to false when a user leaves a community
    await tx.withSchema('public').updateTable('community_account_preferences').set({ show_global_profile: false })
      .where('tenant_id', '=', tenant).where('user_id', '=', user).where('show_global_profile', '=', true).execute()
  }
  // Staff changes also write this row to invalidate earlier discipline previews.
  return tx.withSchema('public').updateTable('community_accounts').set({ standing: newStanding, has_disciplinary_restriction: restricted })
    .where('tenant_id', '=', tenant).where('user_id', '=', user).executeTakeFirst()
}

async function createCommunityAccount(transactionContext: CommunityTransactionContext, standing: 'approved' | 'pending', profile: CuratedProfile) {
  const { tx, tenant, actor } = transactionContext
  await tx.withSchema('public').insertInto('community_accounts').values({ tenant_id: tenant, user_id: actor, standing }).execute()
  await tx.withSchema('public').insertInto('community_account_profiles').values({
    tenant_id: tenant, user_id: actor, display_name: profile.displayName.trim(), bio: profile.bio?.trim() || null,
  }).execute()
  await tx.withSchema('public').insertInto('community_account_preferences').values({ tenant_id: tenant, user_id: actor }).execute()
  await tx.withSchema('public').insertInto('community_account_permissions').values({ tenant_id: tenant, user_id: actor }).execute()
}

function createCommunity(db: AppDatabase, requestContext: AuthenticatedContext, input: CreateCommunityInput): Promise<CommandResult> {
  return withEligibleActorTransaction(db, requestContext, async (tx, auditEvents) => {
    const actor = requestContext.actorId
    requireCanCreateCommunity(await loadCreateCommunityFacts(tx, actor))
    const tenant = randomUUID(), c = { tx, actor, tenant, auditEvents }
    await tx.selectNoFrom(eb => eb.fn<string>('set_config', [eb.val('ct.tenant_id'), eb.val(tenant), eb.val(true)]).as('tenant_scope')).execute()

    // New community inserts
    await tx.withSchema('public').insertInto('tenants').values({
      id: tenant, name: input.name.trim(), slug: input.slug, country_code: input.country, timezone: input.timezone,
      state_province: input.region.trim() || null, city: input.city.trim() || null,
    }).execute()
    await tx.withSchema('public').insertInto('tenant_settings').values({ tenant_id: tenant }).execute()
    queueAuditEvent(c, ['community_lifecycle'], null, 'tenants.insert')
    queueAuditEvent(c, ['community_configuration'], null, 'tenant_settings.insert')

    // New community account and owner staff inserts
    await createCommunityAccount(c, 'approved', input.profile)
    const ownerPermissions = Object.fromEntries(staffFlags.map(key => [key, true])) as StaffPermissions
    await tx.withSchema('public').insertInto('tenant_staff_assignments').values({
      tenant_id: tenant, user_id: actor, role: 'owner', ...ownerPermissions,
    }).execute()
    queueAuditEvent(c, ['community_account'], actor, 'community_approved', { after_standing: 'approved' })
    queueAuditEvent(c, ['community_account', 'staff_account'], actor, 'staff_created', { after_status: 'active' })
    return { outcome: 'created', tenantId: tenant }
  })
}

async function createCommunityEntryRequest(transactionContext: CommunityTransactionContext, kind: PendingEntryRequest['kind']) {
  const { tx, tenant, actor } = transactionContext
  const id = randomUUID()
  await tx.insertInto('app_private.community_account_requests').values({
    id, tenant_id: tenant, user_id: actor, requested_by: actor, kind,
  }).execute()
  return id
}

async function clearCommunityEntryRequests({ tx, tenant }: CommunityTransactionContext, user: string) {
  return tx.deleteFrom('app_private.community_account_requests').where('tenant_id', '=', tenant).where('user_id', '=', user)
    .returning(['id', 'kind', 'user_id']).$narrowType<Pick<PendingEntryRequest, 'kind'>>().executeTakeFirst()
}

async function setStaffStatus({ tx, tenant }: CommunityTransactionContext, user: string, status: Staff['status']) {
  await tx.withSchema('public').updateTable('tenant_staff_assignments').set({ status })
    .where('tenant_id', '=', tenant).where('user_id', '=', user).execute()
}

async function lockCommunityLifecycleRoot(tx: Tx, tenant: string) {
  const row = await tx.withSchema('public').selectFrom('tenants').select('operational_status')
    .where('id', '=', tenant).forNoKeyUpdate().executeTakeFirst()
  return row?.operational_status
}

function joinCommunity(db: AppDatabase, requestContext: AuthenticatedContext, tenant: string, profile: CuratedProfile) {
  return withEligibleActorTransaction(db, requestContext, async (tx, auditEvents) => {
    const transactionContext = { tx, tenant, actor: requestContext.actorId, auditEvents }
    const { actor } = transactionContext

    const operationalStatus = await lockCommunityLifecycleRoot(tx, tenant);
    requireActiveCommunity(operationalStatus);

    const { existingStanding, autoApproveUsers } = await loadJoinCommunityFacts(tx, tenant, actor)
    if (existingStanding !== null) {
      return { outcome: existingStanding === 'inactive' ? 'reactivation_required' : 'already_applied', tenantId: tenant }
    }

    const standing = autoApproveUsers ? 'approved' : 'pending'
    await createCommunityAccount(transactionContext, standing, profile)

    if (standing === 'pending') {
      const requestId = await createCommunityEntryRequest(transactionContext, 'join')
      queueAuditEvent(transactionContext, ['community_account'], actor, 'community_join_requested', { request_id: requestId })
      return { outcome: standing, tenantId: tenant, requestId }

    } else if (standing === 'approved') {
      queueAuditEvent(transactionContext, ['community_account'], actor, 'community_approved', { after_standing: standing })
      return { outcome: standing, tenantId: tenant }
    }

  }, { initialTenantId: tenant })
}

function deactivateOwnCommunityAccount(db: AppDatabase, requestContext: AuthenticatedContext, tenant: string) {
  return withEligibleActorTransaction(db, requestContext, async (tx, auditEvents) => {
    const actor = requestContext.actorId
    const transactionContext = { tx, actor, tenant, auditEvents }

    const operationalStatus = await lockCommunityLifecycleRoot(tx, tenant);
    requireActiveCommunity(operationalStatus);

    const { account, assignment } = await loadCommunityLifecycleTargetFacts(tx, tenant, actor)
    requireNotCommunityOwner(account, assignment)

    if (account.standing === 'inactive') return { outcome: 'already_applied', tenantId: tenant }

    await setStandingAndRestriction(transactionContext, actor, 'inactive', account.restricted)

    if (assignment?.status === 'active') {
      await setStaffStatus(transactionContext, actor, 'paused')
      queueAuditEvent(transactionContext, ['staff_account'], actor, 'staff_paused', { before_status: assignment.status, after_status: 'paused' })
    }

    const clearedRequest = await clearCommunityEntryRequests(transactionContext, actor)
    const action = 'community_deactivated'
    queueAuditEvent(transactionContext, ['community_account'], actor, action, {
      before_standing: account.standing,
      after_standing: 'inactive',
      before_restricted: account.restricted,
      after_restricted: account.restricted,
      ...(clearedRequest && { request_id: clearedRequest.id }),
    })

    return { outcome: action, tenantId: tenant }
  }, { initialTenantId: tenant })
}

function reactivateOwnCommunityAccount(db: AppDatabase, requestContext: AuthenticatedContext, tenant: string) {
  return withEligibleActorTransaction(db, requestContext, async (tx, auditEvents) => {
    const actor = requestContext.actorId;
    const transactionContext = { tx, tenant, actor, auditEvents };

    const operationalStatus = await lockCommunityLifecycleRoot(tx, tenant);
    requireActiveCommunity(operationalStatus);

    const { account, community } = await loadReactivateCommunityAccountFacts(transactionContext);
    requireInactiveCommunityAccount(account);

    if (account.restricted) {
      // Read after the account lock so a withdrawal that committed during the wait is visible.
      const existingRequest = await checkForExistingRequest(transactionContext);

      if (existingRequest) {
        return { outcome: "review_requested", tenantId: tenant, requestId: existingRequest.id, };

      } else {
        await setStandingAndRestriction(transactionContext, actor, "inactive", true);
        const requestId = await createCommunityEntryRequest(transactionContext, "reactivation");
        queueAuditEvent(transactionContext, ['community_account'], actor, "community_reactivation_requested", { request_id: requestId });

        return { outcome: "review_requested", tenantId: tenant, requestId };
      }
    }

    if (!community)
      throw new Error("Query failed to return community settings");

    const standing = account.previouslyApproved || community.autoApproveUsers ? "approved" : "pending";
    await setStandingAndRestriction(transactionContext, actor, standing);

    if (standing === "pending") {
      const requestId = await createCommunityEntryRequest(transactionContext, "join");
      queueAuditEvent(transactionContext, ['community_account'], actor, "community_join_requested", { request_id: requestId });

      return { outcome: standing, tenantId: tenant, requestId };

    } else {
      queueAuditEvent(transactionContext, ['community_account'], actor, account.previouslyApproved ? "community_reactivated" : "community_approved", { after_standing: standing });
      
      return { outcome: standing, tenantId: tenant };
    }
  }, { initialTenantId: tenant })
}

async function deleteCommunityEntryRequest({ tx, tenant }: CommunityTransactionContext, user: string, requestId: string) {
  const deletedRequest = await tx.deleteFrom('app_private.community_account_requests')
    .where('tenant_id', '=', tenant).where('user_id', '=', user).where('id', '=', requestId)
    .returning(['id', 'kind', 'user_id']).$narrowType<Pick<PendingEntryRequest, 'kind'>>().executeTakeFirst()
  if (!deletedRequest) throw new ApplicationError(409, 'state_conflict')
  return deletedRequest
}

function withdrawCommunityEntryRequest(db: AppDatabase, requestContext: AuthenticatedContext, tenant: string, requestId: string) {
  return withEligibleActorTransaction(db, requestContext, async (tx, auditEvents) => {
    const actor = requestContext.actorId
    const transactionContext = { tx, tenant, actor, auditEvents }

    const facts = await loadCommunityWithdrawalFacts(tx, tenant, actor, requestId)
    requireActiveCommunity(facts?.operational_status)
    requireOwnActivationRequest(facts?.user_id, actor)
    requireWithdrawableCommunityAccount(facts?.standing)

    const deletedRequest = await deleteCommunityEntryRequest(transactionContext, actor, requestId)
    const wasReactivation = deletedRequest.kind === 'reactivation'
    const changedRows = await setStandingAndRestriction(transactionContext, actor, 'inactive', wasReactivation)

    if (changedRows.numUpdatedRows !== 1n) throw new ApplicationError(404, 'missing')

    const action = wasReactivation ? 'community_reactivation_withdrawn' : 'community_join_withdrawn'
    queueAuditEvent(transactionContext, ['community_account'], actor, action, { request_id: deletedRequest.id })

    return { outcome: action, tenantId: tenant }
  }, { initialTenantId: tenant })
}

function approveJoinCommunityRequest(db: AppDatabase, requestContext: AuthenticatedContext, tenant: string, requestId: string, revision: string) {
  return withEligibleActorTransaction(db, requestContext, async (tx, auditEvents) => {
    const transactionContext = { tx, tenant, actor: requestContext.actorId, auditEvents }

    const operationalStatus = await lockCommunityLifecycleRoot(tx, tenant)
    requireActiveCommunity(operationalStatus)

    const actorStaffRecord = await loadCommunityStaffFacts(transactionContext)
    requireActiveStaffPermission(actorStaffRecord, 'can_approve_users')

    const joinFacts = await loadApproveJoinCommunityFacts(tx, tenant, requestId)
    requireEligibleJoinRequest(joinFacts, revision)

    const { request } = joinFacts
    const deletedRequest = await deleteCommunityEntryRequest(transactionContext, request.user_id, request.id)

    await setStandingAndRestriction(transactionContext, request.user_id, 'approved')
    queueAuditEvent(transactionContext, ['community_account'], request.user_id, 'community_approved', { request_id: deletedRequest.id })

    return { outcome: 'community_approved', tenantId: tenant }
  }, { initialTenantId: tenant })
}

function suspendCommunityAccount(db: AppDatabase, requestContext: AuthenticatedContext, tenant: string, input: CommunityDisciplineInput) {
  return withEligibleActorTransaction(db, requestContext, async (tx, auditEvents) => {
    const c = { tx, tenant, actor: requestContext.actorId, auditEvents }
    const { target, revision, reason } = input
    requireActiveCommunity(await lockCommunityLifecycleRoot(tx, tenant))
    const staff = await loadCommunityStaffFacts(c)
    requireActiveStaffPermission(staff, 'can_discipline_users')
    const { account, assignment } = await loadCommunityLifecycleTargetFacts(tx, tenant, target)
    requireNotCommunityOwner(account, assignment, revision)
    requireCanDisciplineStaffAccount(staff, assignment)
    requireSuspendableCommunityAccount(account.standing)
    if (account.standing === 'suspended') return { outcome: 'already_applied', tenantId: tenant }

    const clearedRequest = await clearCommunityEntryRequests(c, target)
    await setStandingAndRestriction(c, target, 'suspended', true)
    if (assignment && assignment.status !== 'revoked') {
      await setStaffStatus(c, target, 'revoked')
      queueAuditEvent(c, assignment.status === 'active' ? ['community_account', 'staff_account'] : ['staff_account'], target, 'staff_revoked', { before_status: assignment.status, after_status: 'revoked' })
    }
    const action = 'community_suspended'
    queueAuditEvent(c, ['community_account'], target, action, {
      before_standing: account.standing,
      after_standing: 'suspended',
      before_restricted: account.restricted,
      after_restricted: true,
      ...(clearedRequest && { request_id: clearedRequest.id }),
    }, reason)
    return { outcome: action, tenantId: tenant }
  }, { initialTenantId: tenant })
}

function removeUserFromCommunity(db: AppDatabase, requestContext: AuthenticatedContext, tenant: string, input: CommunityDisciplineInput) {
  return withEligibleActorTransaction(db, requestContext, async (tx, auditEvents) => {
    const c = { tx, tenant, actor: requestContext.actorId, auditEvents }
    const { target, revision, reason } = input
    requireActiveCommunity(await lockCommunityLifecycleRoot(tx, tenant))
    const staff = await loadCommunityStaffFacts(c)
    requireActiveStaffPermission(staff, 'can_discipline_users')
    const { account, assignment } = await loadCommunityLifecycleTargetFacts(tx, tenant, target)
    requireNotCommunityOwner(account, assignment, revision)
    requireCanDisciplineStaffAccount(staff, assignment)
    if (account.standing === 'inactive' && account.restricted) return { outcome: 'already_applied', tenantId: tenant }

    const clearedRequest = await clearCommunityEntryRequests(c, target)
    await setStandingAndRestriction(c, target, 'inactive', true)
    if (assignment && assignment.status !== 'revoked') {
      await setStaffStatus(c, target, 'revoked')
      queueAuditEvent(c, assignment.status === 'active' ? ['community_account', 'staff_account'] : ['staff_account'], target, 'staff_revoked', { before_status: assignment.status, after_status: 'revoked' })
    }
    const action = 'community_removed'
    queueAuditEvent(c, ['community_account'], target, action, {
      before_standing: account.standing,
      after_standing: 'inactive',
      before_restricted: account.restricted,
      after_restricted: true,
      ...(clearedRequest && { request_id: clearedRequest.id }),
    }, reason)
    return { outcome: action, tenantId: tenant }
  }, { initialTenantId: tenant })
}

function clearCommunityAccountRestriction(db: AppDatabase, requestContext: AuthenticatedContext, tenant: string, input: CommunityDisciplineInput) {
  return withEligibleActorTransaction(db, requestContext, async (tx, auditEvents) => {
    const c = { tx, tenant, actor: requestContext.actorId, auditEvents }
    const { target, revision, reason } = input
    requireActiveCommunity(await lockCommunityLifecycleRoot(tx, tenant))
    requireActiveStaffPermission(await loadCommunityStaffFacts(c), 'can_discipline_users')
    const { account, assignment } = await loadCommunityLifecycleTargetFacts(tx, tenant, target)
    requireNotCommunityOwner(account, assignment, revision)
    requireRestrictedCommunityAccount(account.restricted)
    const standing = account.standing === 'suspended' ? 'approved' : 'inactive'
    const clearedRequest = await clearCommunityEntryRequests(c, target)
    await setStandingAndRestriction(c, target, standing)
    const action = 'community_restriction_cleared'
    queueAuditEvent(c, ['community_account'], target, action, {
      before_standing: account.standing,
      after_standing: standing,
      before_restricted: account.restricted,
      after_restricted: false,
      ...(clearedRequest && { request_id: clearedRequest.id }),
    }, reason)
    return { outcome: action, tenantId: tenant }
  }, { initialTenantId: tenant })
}

function grantCommunityStaffAssignment(db: AppDatabase, requestContext: AuthenticatedContext, tenant: string, target: string) {
  return withEligibleActorTransaction(db, requestContext, async (tx, auditEvents) => {
    const c = { tx, tenant, actor: requestContext.actorId, auditEvents }
    requireActiveCommunity(await lockCommunityLifecycleRoot(tx, tenant))
    requireActiveStaffPermission(await loadCommunityStaffFacts(c), 'can_grant_staff')
    const { account, assignment } = await loadCommunityLifecycleTargetFacts(tx, tenant, target)
    requireNotCommunityOwner(account, assignment)
    requireNewStaffAssignment(account.standing, assignment)
    requireEligibleStaffGrantTarget(await lockStaffGrantAuthEligibility(tx, target))
    await tx.withSchema('public').insertInto('tenant_staff_assignments').values({ tenant_id: tenant, user_id: target, role: 'admin' }).execute()
    queueAuditEvent(c, ['community_account', 'staff_account'], target, 'staff_created', { after_status: 'active' })
    await setStandingAndRestriction(c, target, account.standing, account.restricted)
    return { outcome: 'saved', tenantId: tenant }
  }, { initialTenantId: tenant })
}

function resumeCommunityStaffAssignment(db: AppDatabase, requestContext: AuthenticatedContext, tenant: string, target: string) {
  return withEligibleActorTransaction(db, requestContext, async (tx, auditEvents) => {
    const c = { tx, tenant, actor: requestContext.actorId, auditEvents }
    requireActiveCommunity(await lockCommunityLifecycleRoot(tx, tenant))
    requireActiveStaffPermission(await loadCommunityStaffFacts(c), 'can_grant_staff')
    const { account, assignment } = await loadCommunityLifecycleTargetFacts(tx, tenant, target)
    requireNotCommunityOwner(account, assignment)
    requireResumableStaffAssignment(account.standing, assignment, target === c.actor)
    await setStaffStatus(c, target, 'active')
    queueAuditEvent(c, ['staff_account'], target, 'staff_resumed', { before_status: assignment.status, after_status: 'active' })
    await setStandingAndRestriction(c, target, account.standing, account.restricted)
    return { outcome: 'saved', tenantId: tenant }
  }, { initialTenantId: tenant })
}

function revokeCommunityStaffAssignment(db: AppDatabase, requestContext: AuthenticatedContext, tenant: string, target: string, reason?: string) {
  return withEligibleActorTransaction(db, requestContext, async (tx, auditEvents) => {
    const c = { tx, tenant, actor: requestContext.actorId, auditEvents }
    requireActiveCommunity(await lockCommunityLifecycleRoot(tx, tenant))
    requireActiveStaffPermission(await loadCommunityStaffFacts(c), 'can_discipline_staff')
    const { account, assignment } = await loadCommunityLifecycleTargetFacts(tx, tenant, target)
    requireNotCommunityOwner(account, assignment)
    requireActiveOrPausedStaffAssignment(assignment)
    await setStaffStatus(c, target, 'revoked')
    queueAuditEvent(c, assignment.status === 'active' ? ['community_account', 'staff_account'] : ['staff_account'], target, 'staff_revoked', { before_status: assignment.status, after_status: 'revoked' }, reason)
    await setStandingAndRestriction(c, target, account.standing, account.restricted)
    return { outcome: 'saved', tenantId: tenant }
  }, { initialTenantId: tenant })
}

async function updateCommunityStaffAssignment(
  { tx, tenant }: CommunityTransactionContext, target: string,
  currentPermissions: StaffPermissions, changingPermissions: Partial<StaffPermissions>, status?: Staff['status'],
) {
  const changed = staffFlags.filter(key => Object.hasOwn(changingPermissions, key) && changingPermissions[key] !== currentPermissions[key])
  const updated = changed.length > 0 || status !== undefined
  if (updated) {
    const values: Partial<StaffPermissions> & { status?: Staff['status'] } = Object.fromEntries(changed.map(key => [key, changingPermissions[key]]))
    if (status !== undefined) values.status = status
    await tx.withSchema('public').updateTable('tenant_staff_assignments').set(values)
      .where('tenant_id', '=', tenant).where('user_id', '=', target).execute()
  }
  return {
    updated,
    audit: Object.fromEntries(changed.map(key => [key, { before: currentPermissions[key], after: changingPermissions[key] }])),
  }
}

function reappointCommunityStaff(db: AppDatabase, requestContext: AuthenticatedContext, tenant: string, target: string, permissions: StaffPermissions) {
  return withEligibleActorTransaction(db, requestContext, async (tx, auditEvents) => {
    const c = { tx, tenant, actor: requestContext.actorId, auditEvents }
    requireActiveCommunity(await lockCommunityLifecycleRoot(tx, tenant))
    requireCommunityOwner(await loadCommunityStaffFacts(c))
    const { account, assignment } = await loadCommunityLifecycleTargetFacts(tx, tenant, target)
    requireNotCommunityOwner(account, assignment)
    requireReappointableStaffAssignment(account.standing, assignment)
    const changes = await updateCommunityStaffAssignment(c, target, assignment.permissions, permissions, 'active')
    queueAuditEvent(c, ['community_account', 'staff_account'], target, 'staff_reappointed', { permissions: changes.audit, before_status: 'revoked', after_status: 'active' })
    await setStandingAndRestriction(c, target, account.standing, account.restricted)
    return { outcome: 'saved', tenantId: tenant }
  }, { initialTenantId: tenant })
}

function changeCommunityStaffPermissions(db: AppDatabase, requestContext: AuthenticatedContext, tenant: string, target: string, permissions: Partial<StaffPermissions>) {
  return withEligibleActorTransaction(db, requestContext, async (tx, auditEvents) => {
    const c = { tx, tenant, actor: requestContext.actorId, auditEvents }
    requireActiveCommunity(await lockCommunityLifecycleRoot(tx, tenant))
    const staff = await loadCommunityStaffFacts(c)
    requireActiveStaffPermission(staff, 'can_grant_staff')
    const { account, assignment } = await loadCommunityLifecycleTargetFacts(tx, tenant, target)
    requireNotCommunityOwner(account, assignment)
    requireActiveOrPausedStaffAssignment(assignment)
    requireEditableStaffPermissions(staff.role, permissions)
    const changes = await updateCommunityStaffAssignment(c, target, assignment.permissions, permissions)
    if (!changes.updated) return { outcome: 'already_applied', tenantId: tenant }
    queueAuditEvent(c, ['staff_account'], target, 'staff_permissions_changed', { permissions: changes.audit })
    await setStandingAndRestriction(c, target, account.standing, account.restricted)
    return { outcome: 'saved', tenantId: tenant }
  }, { initialTenantId: tenant })
}

async function setCommunityArchiveStatus(c: CommunityTransactionContext, status: 'active' | 'archived') {
  const { tx, tenant } = c
  const operationalStatus = await lockCommunityLifecycleRoot(tx, tenant)
  requireCommunityLifecycleRoot(operationalStatus)
  requireCommunityOwner(await loadCommunityStaffFacts(c))
  if (operationalStatus === status) return false
  await tx.withSchema('public').updateTable('tenants').set({ operational_status: status }).where('id', '=', tenant).execute()
  return true
}

function archiveCommunity(db: AppDatabase, requestContext: AuthenticatedContext, tenant: string) {
  return withEligibleActorTransaction(db, requestContext, async (tx, auditEvents) => {
    const c = { tx, tenant, actor: requestContext.actorId, auditEvents }
    if (!await setCommunityArchiveStatus(c, 'archived')) return { outcome: 'already_applied', tenantId: tenant }
    queueAuditEvent(c, ['community_lifecycle'], null, 'tenants.archive')
    return { outcome: 'archived', tenantId: tenant }
  }, { initialTenantId: tenant })
}

function restoreCommunity(db: AppDatabase, requestContext: AuthenticatedContext, tenant: string) {
  return withEligibleActorTransaction(db, requestContext, async (tx, auditEvents) => {
    const c = { tx, tenant, actor: requestContext.actorId, auditEvents }
    if (!await setCommunityArchiveStatus(c, 'active')) return { outcome: 'already_applied', tenantId: tenant }
    queueAuditEvent(c, ['community_lifecycle'], null, 'tenants.restore')
    return { outcome: 'active', tenantId: tenant }
  }, { initialTenantId: tenant })
}

// Requests and reviews
// Queue visibility does not confer command authority or expose applicant Auth.
function readOwnCommunityEntryRequest(db: AppDatabase, requestContext: AuthenticatedContext, params: TenantParams) {
  const actor = requestContext.actorId;
  const tenant = params.tenantId;
  return withEligibleActorTransaction<OwnCommunityRequestResponse | MissingRequest>(db, requestContext, async tx => {
    const row = await tx.withSchema('public').selectFrom('community_accounts as c')
      .innerJoin('tenants as t', 't.id', 'c.tenant_id')
      .leftJoin('app_private.community_account_requests as r', join => join
        .onRef('r.tenant_id', '=', 'c.tenant_id').onRef('r.user_id', '=', 'c.user_id'))
      .select(eb => eb.case().when('r.id', 'is not', null).then(jsonBuildObject({
        request_id: eb.ref('r.id'), kind: eb.ref('r.kind'), requested_at: eb.ref('r.requested_at'),
      })).end().as('request'))
      .where('c.tenant_id', '=', tenant).where('c.user_id', '=', actor).where('t.operational_status', '=', 'active')
      .$narrowType<OwnCommunityRequestResponse>().executeTakeFirst()
    return row ?? { status: 404 as const }
  })
}
function reviewAccount(db: AppDatabase, requestContext: AuthenticatedContext, params: ReviewParams) {
  const actor = requestContext.actorId;
  const tenantId = params.tenantId;
  const target = params.target;
  return withEligibleActorTransaction(db, requestContext, async tx => {
    const row = await tx.withSchema('public').selectFrom('community_accounts as c')
      .innerJoin('tenants as t', 't.id', 'c.tenant_id')
      .select(['c.standing', 'c.revision'])
      .where('c.tenant_id', '=', tenantId).where('c.user_id', '=', target).where('t.operational_status', '=', 'active')
      .where(eb => eb.exists(eb.selectFrom('tenant_staff_assignments as s').select('s.user_id')
        .whereRef('s.tenant_id', '=', 'c.tenant_id').where('s.user_id', '=', actor)
        .where('s.status', '=', 'active').where('s.can_discipline_users', '=', true)))
      .$narrowType<Pick<AccountReview, 'standing'>>().executeTakeFirst()
    return row ? { row } : { status: 404 as const }
  })
}
function staffCandidates(db: AppDatabase, requestContext: AuthenticatedContext, params: TenantParams, query: AfterQuery) {
  const tenantId = params.tenantId;
  return withEligibleActorTransaction(db, requestContext, async tx => {
    const after = query.after ?? null
    const rows = await tx.withSchema('public').selectFrom('community_accounts as c')
      .leftJoin('community_account_profiles as p', join => join.onRef('p.tenant_id', '=', 'c.tenant_id').onRef('p.user_id', '=', 'c.user_id'))
      .leftJoin('tenant_staff_assignments as s', join => join.onRef('s.tenant_id', '=', 'c.tenant_id').onRef('s.user_id', '=', 'c.user_id'))
      .select(['c.tenant_id', 'c.user_id', 'c.standing', 'p.display_name', 's.status as staff_status', 's.role as staff_role'])
      .where('c.tenant_id', '=', tenantId).where('c.standing', '=', 'approved')
      .where(eb => eb.exists(eb.selectFrom('tenant_staff_assignments as a').innerJoin('tenants as t', 't.id', 'a.tenant_id')
        .select('a.user_id').whereRef('a.tenant_id', '=', 'c.tenant_id').where('a.user_id', '=', requestContext.actorId)
        .where('a.status', '=', 'active').where('a.can_grant_staff', '=', true).where('t.operational_status', '=', 'active')))
      .where(eb => eb.fn<boolean>('app_private.auth_identity_eligible', [eb.ref('c.user_id'), eb.val(false)]))
      .$if(after !== null, q => q.where('c.user_id', '>', after!))
      .orderBy('c.user_id').limit(51).$narrowType<Pick<StaffCandidate, 'standing' | 'staff_status' | 'staff_role'>>().execute()
    return { rows: rows.slice(0, 50), next: rows.length > 50 ? rows[49].user_id : null }
  })
}
function pendingRequests(db: AppDatabase, requestContext: AuthenticatedContext, params: TenantParams, query: AfterQuery) {
  const actor = requestContext.actorId;
  const tenantId = params.tenantId;
  return withEligibleActorTransaction(db, requestContext, async tx => {
    const after = query.after ?? null
    const rows = await tx.withSchema('public').selectFrom('app_private.community_account_requests as r')
      .innerJoin('community_accounts as c', join => join.onRef('c.tenant_id', '=', 'r.tenant_id').onRef('c.user_id', '=', 'r.user_id'))
      .leftJoin('community_account_profiles as p', join => join.onRef('p.tenant_id', '=', 'r.tenant_id').onRef('p.user_id', '=', 'r.user_id'))
      .select(['r.id', 'r.kind', 'r.user_id', 'r.requested_at', 'c.revision', 'c.standing', 'c.first_approved_at',
        'c.has_disciplinary_restriction', 'p.display_name'])
      .where('r.tenant_id', '=', tenantId)
      .where(eb => eb.exists(eb.selectFrom('tenant_staff_assignments as s').innerJoin('tenants as t', 't.id', 's.tenant_id')
        .select('s.user_id').whereRef('s.tenant_id', '=', 'r.tenant_id').where('s.user_id', '=', actor)
        .where('s.status', '=', 'active').where('t.operational_status', '=', 'active')
        .where(eb => eb.or([eb('s.can_approve_users', '=', true), eb.and([
          eb('s.can_discipline_users', '=', true), eb('r.kind', '=', 'reactivation'), eb('c.standing', '=', 'inactive'),
          eb('c.has_disciplinary_restriction', '=', true),
        ])]))))
      .$if(after !== null, q => q.where('r.id', '>', after!))
      .orderBy('r.id').limit(51).$narrowType<Pick<CommunityRequest, 'kind' | 'standing'>>().execute()
    return { rows: rows.slice(0, 50), next: rows.length > 50 ? rows[49].id : null }
  })
}

// Profiles and preferences
function readProfile(db: AppDatabase, requestContext: AuthenticatedContext, params: AccountParams) {
  const actor = requestContext.actorId;
  const tenantId = params.tenantId;
  const userId = params.userId;
  return withEligibleActorTransaction(db, requestContext, async tx => {
    // Resolve viewer, target, lifecycle and curated profile in one snapshot.
    const profile = await tx.withSchema('public').selectFrom('community_account_profiles as p')
      .innerJoin('community_accounts as target', join => join
        .onRef('target.tenant_id', '=', 'p.tenant_id').onRef('target.user_id', '=', 'p.user_id'))
      .innerJoin('community_accounts as viewer', join => join
        .onRef('viewer.tenant_id', '=', 'p.tenant_id').on('viewer.user_id', '=', actor))
      .where('p.tenant_id', '=', tenantId).where('p.user_id', '=', userId)
      .innerJoin('tenants as t', 't.id', 'p.tenant_id')
      .innerJoinLateral(eb => tx.selectNoFrom(eb.exists(eb.selectFrom('user_account_blocks as b').select('b.blocker_user_id')
        .where(eb => eb.or([
          eb.and([eb('b.blocker_user_id', '=', actor), eb('b.blocked_user_id', '=', eb.ref('p.user_id'))]),
          eb.and([eb('b.blocked_user_id', '=', actor), eb('b.blocker_user_id', '=', eb.ref('p.user_id'))]),
        ]))).as('blocked')).as('block_status'), join => join.onTrue())
      .leftJoinLateral(eb => tx.selectNoFrom([
        eb.ref('p.tenant_id').as('tenant_id'), eb.ref('p.user_id').as('user_id'), eb.ref('p.display_name').as('display_name'),
        eb.ref('p.bio').as('bio'), eb.ref('p.created_at').as('created_at'), eb.ref('p.updated_at').as('updated_at'),
        eb.ref('p.created_by').as('created_by'), eb.ref('p.updated_by').as('updated_by'),
      ]).where(eb('block_status.blocked', '=', false)).as('details'), join => join.onTrue())
      .where(eb => eb.or([
        eb.and([eb('t.operational_status', '=', 'active'), eb.or([
          eb.and([eb('p.user_id', '=', actor), eb('viewer.standing', '=', 'pending')]),
          eb.and([eb('viewer.standing', 'in', ['approved', 'suspended']), eb('target.standing', 'in', ['approved', 'suspended', 'inactive'])]),
        ])]),
        eb.and([eb('t.operational_status', '=', 'archived'), eb.exists(eb.selectFrom('tenant_staff_assignments as owner_staff')
          .innerJoin('community_accounts as owner_account', join => join.onRef('owner_account.tenant_id', '=', 'owner_staff.tenant_id')
            .onRef('owner_account.user_id', '=', 'owner_staff.user_id')).select('owner_staff.user_id')
          .whereRef('owner_staff.tenant_id', '=', 't.id').where('owner_staff.user_id', '=', actor)
          .where('owner_staff.role', '=', 'owner').where('owner_staff.status', '=', 'active').where('owner_account.standing', '=', 'approved'))]),
      ]))
      .select('block_status.blocked').selectAll('details').executeTakeFirst()
    if (!profile) return { status: 404 as const }
    const { blocked, ...details } = profile
    if (blocked) return { status: 200 as const, profile: { status: 'blocked' as const } }
    // The lateral projection emits all profile columns when blocked is false.
    return { status: 200 as const, profile: details as CommunityProfile }
  })
}
// Both self-edit helpers require an authenticated transaction scoped to tenant.
export async function ownCommunityProfile(tx: Tx, actor: string, tenant: string, input: CommunityProfileInput) {
  // Independent self edits have statement-time lifecycle checks and no tenant lock.
  const result = await tx.withSchema('public').updateTable('community_account_profiles as p')
    .set({ display_name: input.display_name.trim(), bio: input.bio?.trim() || null })
    .where('p.tenant_id', '=', tenant).where('p.user_id', '=', actor)
    .where(eb => eb.exists(eb.selectFrom('community_accounts as c').innerJoin('tenants as t', 't.id', 'c.tenant_id')
      .select('c.user_id').whereRef('c.tenant_id', '=', 'p.tenant_id').whereRef('c.user_id', '=', 'p.user_id')
      .where('t.operational_status', '=', 'active').where('c.standing', 'in', ['pending', 'approved', 'suspended'])))
    .returning('p.tenant_id').executeTakeFirst()
  if (!result) throw new ApplicationError(404, 'missing')
  return { tenantId: tenant }
}
export async function ownCommunityPreferences(tx: Tx, actor: string, tenant: string, input?: Partial<CommunityPreferences>) {
  if (input) {
    // Account then preference is also the lifecycle writer's order. Do not take
    // a tenant lock: other members' independent saves must remain concurrent.
    const account = await tx.withSchema('public').selectFrom('community_accounts').select('standing')
      .where('tenant_id', '=', tenant).where('user_id', '=', actor).forUpdate().executeTakeFirst()
    if (!account) throw new ApplicationError(404, 'missing')
  }
  const result = input
    ? await tx.withSchema('public').updateTable('community_account_preferences').set(input)
      .where('tenant_id', '=', tenant).where('user_id', '=', actor)
      .where(eb => eb.exists(eb.selectFrom('community_accounts as c').innerJoin('tenants as t', 't.id', 'c.tenant_id')
        .select('c.user_id').whereRef('c.tenant_id', '=', 'community_account_preferences.tenant_id')
        .whereRef('c.user_id', '=', 'community_account_preferences.user_id')
        .where('t.operational_status', '=', 'active').where('c.standing', 'in', ['pending', 'approved'])))
      .returning(communityPreferenceFields).executeTakeFirst()
    : await tx.withSchema('public').selectFrom('community_account_preferences').select(communityPreferenceFields)
      .where('tenant_id', '=', tenant).where('user_id', '=', actor)
      .where(eb => eb.exists(eb.selectFrom('tenants as t').select('t.id').whereRef('t.id', '=', 'community_account_preferences.tenant_id')
        .where(eb => eb.or([eb('t.operational_status', '=', 'active'), eb.exists(eb.selectFrom('tenant_staff_assignments as owner_staff')
          .innerJoin('community_accounts as owner_account', join => join.onRef('owner_account.tenant_id', '=', 'owner_staff.tenant_id')
            .onRef('owner_account.user_id', '=', 'owner_staff.user_id')).select('owner_staff.user_id')
          .whereRef('owner_staff.tenant_id', '=', 't.id').where('owner_staff.user_id', '=', actor)
          .where('owner_staff.role', '=', 'owner').where('owner_staff.status', '=', 'active').where('owner_account.standing', '=', 'approved'))]))))
      .executeTakeFirst()
  if (!result) throw new ApplicationError(404, 'missing')
  return result
}

// Configuration and copy
const detailFields = ['id', 'slug', 'name', 'country_code', 'state_province', 'city', 'timezone', 'operational_status', 'created_at', 'updated_at', 'created_by', 'updated_by'] as const
const settingsFields = ['tenant_id', ...settingFields, 'created_at', 'updated_at', 'created_by', 'updated_by'] as const
const copyFields = ['tenant_id', 'content_key', 'text_value', 'created_at', 'updated_at', 'created_by', 'updated_by'] as const

export async function readConfigurationDetails(tx: Tx, actor: string, tenant: string): Promise<CommunityDetails> {
  const row = await tx.withSchema('public').selectFrom('tenants as t').select(detailFields).where('t.id', '=', tenant)
    .where(eb => eb.exists(eb.selectFrom('community_accounts as viewer').select('viewer.user_id')
      .whereRef('viewer.tenant_id', '=', 't.id').where('viewer.user_id', '=', actor)
      .where(eb => eb.or([
        eb.and([eb('t.operational_status', '=', 'active'), eb('viewer.standing', 'in', ['approved', 'suspended'])]),
        eb.and([eb('t.operational_status', '=', 'archived'), eb('viewer.standing', '=', 'approved'),
          eb.exists(eb.selectFrom('tenant_staff_assignments as s').select('s.user_id')
            .whereRef('s.tenant_id', '=', 't.id').whereRef('s.user_id', '=', 'viewer.user_id')
            .where('s.role', '=', 'owner').where('s.status', '=', 'active'))]),
      ]))))
    .$narrowType<Pick<CommunityDetails, 'operational_status'>>().executeTakeFirst()
  if (!row) throw new ApplicationError(404, 'missing')
  return row
}
export async function configurationDetails(tx: Tx, actor: string, tenant: string, input: Partial<CommunityDetailsInput>, auditEvents: AuditEvent[]) {
  await authorizeConfigurationWrite(tx, actor, tenant, 'details')
  if (['name', 'country_code', 'timezone'].some(key => key in input && !String(input[key as keyof CommunityDetailsInput]).trim())) {
    throw new ApplicationError(400, 'invalid_details')
  }
  const entries = (Object.entries(input) as [keyof CommunityDetailsInput, CommunityDetailsInput[keyof CommunityDetailsInput]][])
    .map(([key, value]) => [key, typeof value === 'string' ? value.trim() || null : value] as const)
  const values: Partial<CommunityDetailsInput> = Object.fromEntries(entries)
  const changed = await tx.withSchema('public').updateTable('tenants').set(values).where('id', '=', tenant)
    .where(eb => eb.or(entries.map(([key, value]) => eb(key, 'is distinct from', value)))).executeTakeFirst()
  if (changed.numUpdatedRows) queueAuditEvent({ auditEvents, tenant }, ['community_configuration'], null, 'tenants.update')
  return tx.withSchema('public').selectFrom('tenants').select(detailFields).where('id', '=', tenant)
    .$narrowType<Pick<CommunityDetails, 'operational_status'>>().executeTakeFirst()
}
async function readConfigurationSettings(tx: Tx, actor: string, tenant: string): Promise<CommunitySettingsRecord> {
  const row = await tx.withSchema('public').selectFrom('tenant_settings as settings').select(settingsFields)
    .where('settings.tenant_id', '=', tenant)
    .where(eb => eb.exists(eb.selectFrom('tenants as t').innerJoin('community_accounts as viewer', 'viewer.tenant_id', 't.id')
      .select('viewer.user_id').whereRef('t.id', '=', 'settings.tenant_id').where('viewer.user_id', '=', actor)
      .where(eb => eb.or([
        eb.and([eb('t.operational_status', '=', 'active'), eb('viewer.standing', 'in', ['approved', 'suspended'])]),
        eb.and([eb('t.operational_status', '=', 'archived'), eb('viewer.standing', '=', 'approved'),
          eb.exists(eb.selectFrom('tenant_staff_assignments as s').select('s.user_id')
            .whereRef('s.tenant_id', '=', 't.id').whereRef('s.user_id', '=', 'viewer.user_id')
            .where('s.role', '=', 'owner').where('s.status', '=', 'active'))]),
      ]))))
    .executeTakeFirst()
  if (!row) throw new ApplicationError(404, 'missing')
  return row
}
export async function configurationSettings(tx: Tx, actor: string, tenant: string, input: Partial<CommunitySettings>, auditEvents: AuditEvent[]) {
  await authorizeConfigurationWrite(tx, actor, tenant, 'settings')
  const entries = Object.entries(input) as [keyof CommunitySettings, boolean][]
  const changed = await tx.withSchema('public').updateTable('tenant_settings').set(input).where('tenant_id', '=', tenant)
    .where(eb => eb.or(entries.map(([key, value]) => eb(key, 'is distinct from', value)))).executeTakeFirst()
  if (changed.numUpdatedRows) queueAuditEvent({ auditEvents, tenant }, ['community_configuration'], null, 'tenant_settings.update')
  return tx.withSchema('public').selectFrom('tenant_settings').select(settingsFields).where('tenant_id', '=', tenant).executeTakeFirst()
}
async function readConfigurationCopy(tx: Tx, actor: string, tenant: string): Promise<{ rows: CommunityCopy[] }> {
  // The left join represents an authorized community with no overrides by a null row.
  const rows = await tx.withSchema('public').selectFrom('tenants as t')
    .leftJoinLateral(eb => eb.selectFrom('tenant_website_content_overrides').select(copyFields)
      .whereRef('tenant_id', '=', 't.id').$narrowType<Pick<CommunityCopy, 'content_key'>>().as('o'), join => join.onTrue())
    .selectAll('o').where('t.id', '=', tenant)
    .where(eb => eb.exists(eb.selectFrom('community_accounts as viewer').select('viewer.user_id')
      .whereRef('viewer.tenant_id', '=', 't.id').where('viewer.user_id', '=', actor)
      .where(eb => eb.or([
        eb.and([eb('t.operational_status', '=', 'active'), eb('viewer.standing', 'in', ['approved', 'suspended'])]),
        eb.and([eb('t.operational_status', '=', 'archived'), eb('viewer.standing', '=', 'approved'),
          eb.exists(eb.selectFrom('tenant_staff_assignments as s').select('s.user_id')
            .whereRef('s.tenant_id', '=', 't.id').whereRef('s.user_id', '=', 'viewer.user_id')
            .where('s.role', '=', 'owner').where('s.status', '=', 'active'))]),
      ]))))
    .orderBy('o.content_key').execute()
  if (!rows.length) throw new ApplicationError(404, 'missing')
  return { rows: rows.filter((row): row is CommunityCopy => row.tenant_id !== null) }
}
export async function configurationCopy(tx: Tx, actor: string, tenant: string, change: CopyChange, auditEvents: AuditEvent[]) {
  await authorizeConfigurationWrite(tx, actor, tenant, 'copy')
  if (change.text === undefined) {
    const deleted = await tx.withSchema('public').deleteFrom('tenant_website_content_overrides')
      .where('tenant_id', '=', tenant).where('content_key', '=', change.key).returning('content_key').executeTakeFirst()
    if (!deleted) throw new ApplicationError(404, 'missing')
    queueAuditEvent({ auditEvents, tenant }, ['community_configuration'], null, 'tenant_website_content_overrides.delete', {}, undefined, change.key)
  } else {
    if (!change.text.trim() || Array.from(change.text).length > copySlots[change.key]) throw new ApplicationError(400, 'invalid_copy')
    const existing = await tx.selectFrom('tenant_website_content_overrides').select('text_value')
      .where('tenant_id', '=', tenant).where('content_key', '=', change.key).forUpdate().executeTakeFirst()
    const changed = await tx.withSchema('public').insertInto('tenant_website_content_overrides')
      .values({ tenant_id: tenant, content_key: change.key, text_value: change.text })
      .onConflict(oc => oc.columns(['tenant_id', 'content_key'])
        .doUpdateSet(eb => ({ text_value: eb.ref('excluded.text_value') }))
        .whereRef('tenant_website_content_overrides.text_value', 'is distinct from', 'excluded.text_value'))
      .executeTakeFirst()
    if (changed.numInsertedOrUpdatedRows) queueAuditEvent({ auditEvents, tenant }, ['community_configuration'], null,
      existing ? 'tenant_website_content_overrides.update' : 'tenant_website_content_overrides.insert', {}, undefined, change.key)
  }
  return { rows: await tx.withSchema('public').selectFrom('tenant_website_content_overrides').select(copyFields)
    .where('tenant_id', '=', tenant).orderBy('content_key').$narrowType<Pick<CommunityCopy, 'content_key'>>().execute() }
}
// Configuration writes require tenant scope and fresh facts after the root lock.
async function authorizeConfigurationWrite(tx: Tx, actor: string, tenant: string, kind: ConfigurationKind) {
  const site = await tx.withSchema('public').selectFrom('tenants').select('id').where('id', '=', tenant).forNoKeyUpdate().executeTakeFirst()
  if (!site) throw new ApplicationError(404, 'missing')
  const facts = await loadCommunityManagementFacts(tx, actor, tenant)
  requireCanEditConfiguration(facts, kind)
}

// Directories and account facts
// Directory/account reads use explicit tenant filters and API authorization.
const factsFields = ['tenant_id', 'user_id', 'standing', 'first_approved_at', 'has_disciplinary_restriction', 'created_at', 'updated_at', 'created_by', 'updated_by'] as const
async function readMemberDirectory(tx: Tx, actor: string, tenant: string, query: DirectoryQuery, cursors: DirectoryCursors): Promise<DirectoryPage<MemberDirectoryRow>> {
  const cursorScope = ['member-directory', actor, tenant], limit = Number(query.limit ?? 50)
  let after: string | null = null
  let cursorError: ApplicationError | undefined
  try {
    after = cursors.decode(cursorScope, query.cursor)
  } catch (error) {
    if (!(error instanceof ApplicationError) || error.message !== 'invalid_cursor') throw error
    cursorError = error
  }

  const page = await tx.selectFrom('tenants as t')
    .innerJoin('community_accounts as viewer', join => join.onRef('viewer.tenant_id', '=', 't.id').on('viewer.user_id', '=', actor))
    .where('t.id', '=', tenant).where('t.operational_status', '=', 'active').where('viewer.standing', 'in', ['approved', 'suspended'])
    .select(eb => jsonArrayFrom(eb.selectFrom('community_accounts as c')
      .leftJoin('community_account_profiles as p', join => join.onRef('p.tenant_id', '=', 'c.tenant_id').onRef('p.user_id', '=', 'c.user_id'))
      .leftJoin('tenant_staff_assignments as s', join => join.onRef('s.tenant_id', '=', 'c.tenant_id').onRef('s.user_id', '=', 'c.user_id'))
      .select(eb => [
        jsonBuildObject({
          tenant_id: eb.ref('c.tenant_id'), user_id: eb.ref('c.user_id'), standing: eb.ref('c.standing'),
          first_approved_at: eb.ref('c.first_approved_at'), has_disciplinary_restriction: eb.ref('c.has_disciplinary_restriction'),
          created_at: eb.ref('c.created_at'), updated_at: eb.ref('c.updated_at'), created_by: eb.ref('c.created_by'), updated_by: eb.ref('c.updated_by'),
        }).as('account'),
        eb.case().when('p.user_id', 'is not', null).then(jsonBuildObject({ display_name: eb.ref('p.display_name') })).end().as('profile'),
        eb.case().when(eb.and([eb('c.standing', '=', 'approved'), eb('s.status', '=', 'active')]))
          .then(eb.ref('s.role')).end().as('staff_role'),
      ])
      .whereRef('c.tenant_id', '=', 't.id').where('c.standing', 'in', ['approved', 'suspended'])
      .$if(after !== null, q => q.where('c.user_id', '>', after!))
      .orderBy('c.user_id').limit(cursorError ? 0 : limit + 1).$narrowType<MemberDirectoryRow>()).as('rows'))
    .executeTakeFirst()
  // Preserve the member route's 404 before reporting a malformed cursor.
  if (!page) throw new ApplicationError(404, 'missing')
  if (cursorError) throw cursorError
  const { rows } = page
  const visible = rows.slice(0, limit), last = visible.at(-1)
  return { rows: visible, next: rows.length > limit && last ? cursors.encode(cursorScope, last.account.user_id) : null }
}
export async function listOwnerAccounts(tx: Tx, actor: string, tenant: string, query: DirectoryQuery, cursors: DirectoryCursors): Promise<DirectoryPage<AccountFacts>> {
  const scope = ['owner-accounts', actor, tenant], limit = Number(query.limit ?? 50)
  let after: string | null = null
  let cursorError: ApplicationError | undefined
  try {
    after = cursors.decode(scope, query.cursor)
  } catch (error) {
    if (!(error instanceof ApplicationError) || error.message !== 'invalid_cursor') throw error
    cursorError = error
  }

  const selected = await tx.selectFrom('tenants as t')
    .innerJoin('community_accounts as viewer', join => join.onRef('viewer.tenant_id', '=', 't.id').on('viewer.user_id', '=', actor))
    .innerJoin('tenant_staff_assignments as staff', join => join.onRef('staff.tenant_id', '=', 'viewer.tenant_id').onRef('staff.user_id', '=', 'viewer.user_id'))
    .where('t.id', '=', tenant).where('viewer.standing', '=', 'approved')
    .where('staff.role', '=', 'owner').where('staff.status', '=', 'active')
    .leftJoinLateral(eb => eb.selectFrom('community_accounts as c')
      .select(factsFields.map(field => `c.${field}` as const))
      .whereRef('c.tenant_id', '=', 't.id')
      .$if(after !== null, q => q.where('c.user_id', '>', after!))
      .orderBy('c.user_id').limit(cursorError ? 0 : limit + 1)
      .$narrowType<Pick<AccountFacts, 'standing'>>().as('page'), join => join.onTrue())
    .selectAll('page').orderBy('page.user_id').execute()
  // An authorized empty page has one null row. Keep the 404 ahead of cursor errors.
  if (!selected.length) throw new ApplicationError(404, 'missing')
  if (cursorError) throw cursorError
  const rows = selected.filter((row): row is AccountFacts => row.user_id !== null)
  const visible = rows.slice(0, limit), last = visible.at(-1)
  return { rows: visible, next: rows.length > limit && last ? cursors.encode(scope, last.user_id) : null }
}
export async function readAccountFacts(tx: Tx, actor: string, tenant: string, target: string): Promise<AccountFacts> {
  const row = await tx.selectFrom('community_accounts as c')
    .innerJoin('tenants as t', 't.id', 'c.tenant_id')
    .innerJoin('community_accounts as viewer', join => join.onRef('viewer.tenant_id', '=', 't.id').on('viewer.user_id', '=', actor))
    .leftJoin('tenant_staff_assignments as staff', join => join.onRef('staff.tenant_id', '=', 'viewer.tenant_id').onRef('staff.user_id', '=', 'viewer.user_id'))
    .where('c.tenant_id', '=', tenant).where('c.user_id', '=', target)
    .where(eb => eb.or([
      eb.and([eb('viewer.standing', '=', 'approved'), eb('staff.role', '=', 'owner'), eb('staff.status', '=', 'active')]),
      eb.and([eb('t.operational_status', '=', 'active'), eb.or([
        eb.val(target === actor),
        eb.and([eb('viewer.standing', 'in', ['approved', 'suspended']), eb('c.standing', 'in', ['approved', 'suspended', 'inactive'])]),
      ])]),
    ]))
    .select(factsFields.map(field => `c.${field}` as const))
    .$narrowType<Pick<AccountFacts, 'standing'>>().executeTakeFirst()
  if (!row) throw new ApplicationError(404, 'missing')
  return row
}

// Staff and participant permissions
const recordMetadataColumns = ['tenant_id', 'user_id', 'created_at', 'updated_at', 'created_by', 'updated_by'] as const
const recordTables = { staff: 'public.tenant_staff_assignments', participant: 'public.community_account_permissions' }
const columns = {
  staff: [...recordMetadataColumns, 'role', 'status', ...staffFlags],
  participant: [...recordMetadataColumns, 'can_post_public_events'],
} as const
async function readAccountRecord<K extends RecordKind>(tx: Tx, actor: string, tenant: string, kind: K, target: string): Promise<Records[K]> {
  // Keep the exact route and verified identity strings for self-access.
  const row = (await sql<Records[K]>`
    select ${sql.join(columns[kind].map(key => sql.ref(`r.${key}`)))}
    from ${sql.table(recordTables[kind])} r
    join public.tenants t on t.id=r.tenant_id
    left join public.community_accounts viewer on viewer.tenant_id=t.id and viewer.user_id=${actor}
    left join public.tenant_staff_assignments staff on staff.tenant_id=t.id and staff.user_id=${actor}
    where r.tenant_id=${tenant} and r.user_id=${target}
      and ((${kind === 'staff'} and t.operational_status='active' and ${target}::text=${actor}::text
          and viewer.standing='approved' and staff.status='active')
        or (viewer.standing='approved' and staff.status='active'
          and ${sql.ref(kind === 'staff' ? 'staff.can_grant_staff' : 'staff.can_manage_community_permissions')}
          and (t.operational_status='active' or staff.role='owner')))
  `.execute(tx)).rows[0]
  if (!row) throw new ApplicationError(404, 'missing')
  return row
}
async function readOwnParticipantPermissions(tx: Tx, actor: string, tenant: string): Promise<Records['participant']> {
  const row = await tx.withSchema('public').selectFrom('community_account_permissions as r')
    .innerJoin('tenants as t', 't.id', 'r.tenant_id')
    .leftJoin('community_accounts as viewer', join => join.onRef('viewer.tenant_id', '=', 't.id').on('viewer.user_id', '=', actor))
    .leftJoin('tenant_staff_assignments as staff', join => join.onRef('staff.tenant_id', '=', 't.id').on('staff.user_id', '=', actor))
    .where('r.tenant_id', '=', tenant).where('r.user_id', '=', actor)
    .where(eb => eb.or([
      eb('t.operational_status', '=', 'active'),
      eb.and([eb('viewer.standing', '=', 'approved'), eb('staff.status', '=', 'active'), eb('staff.role', '=', 'owner')]),
    ]))
    .select(columns.participant.map(column => `r.${column}` as const)).executeTakeFirst()
  if (!row) throw new ApplicationError(404, 'missing')
  return row
}
async function listAccountRecords<K extends RecordKind>(tx: Tx, actor: string, tenant: string, kind: K, query: RecordQuery): Promise<RecordPage<Records[K]>> {
  const scope = [actor, tenant, kind]
  let position: string | null = null
  let invalidCursor = false
  if (query.cursor) {
    try {
      const value: unknown = JSON.parse(Buffer.from(query.cursor, 'base64url').toString('utf8'))
      if (!Array.isArray(value) || value.length !== 4 || JSON.stringify(value.slice(0, 3)) !== JSON.stringify(scope)
        || typeof value[3] !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value[3])) throw new Error()
      position = value[3]
    } catch { invalidCursor = true }
  }
  const limit = query.limit ? Number(query.limit) : 50
  // The lateral join retains native timestamp values and a null row for an authorized empty page.
  const page = (await sql<Records[K] | { user_id: null }>`
    select page.*
    from public.tenants t
    join public.community_accounts viewer on viewer.tenant_id=t.id and viewer.user_id=${actor}
    join public.tenant_staff_assignments staff on staff.tenant_id=t.id and staff.user_id=${actor}
    left join lateral (
      select ${sql.join(columns[kind].map(key => sql.ref(`r.${key}`)))}
      from ${sql.table(recordTables[kind])} r
      where r.tenant_id=t.id and (${position}::uuid is null or r.user_id>${position}::uuid)
      order by r.user_id limit ${invalidCursor ? 0 : limit + 1}
    ) page on true
    where t.id=${tenant} and viewer.standing='approved' and staff.status='active'
      and ${sql.ref(kind === 'staff' ? 'staff.can_grant_staff' : 'staff.can_manage_community_permissions')}
      and (t.operational_status='active' or staff.role='owner')
    order by page.user_id
  `.execute(tx)).rows
  // Only an authorized requester gets an empty page or a cursor error.
  if (!page.length) throw new ApplicationError(404, 'missing')
  if (invalidCursor) throw new ApplicationError(400, 'invalid_cursor')
  const rows = page.filter(row => row.user_id !== null)
  const visible = rows.slice(0, limit), last = visible.at(-1)
  return { rows: visible, next: rows.length > limit && last ? Buffer.from(JSON.stringify([...scope, last.user_id])).toString('base64url') : null }
}
export async function setParticipantPermission(tx: Tx, actor: string, tenant: string, target: string, enabled: boolean, auditEvents: AuditEvent[]) {
  const site = await tx.withSchema('public').selectFrom('tenants').select('id').where('id', '=', tenant).forNoKeyUpdate().executeTakeFirst()
  if (!site) throw new ApplicationError(404, 'missing')
  requireCanManageParticipantPermissions(await loadCommunityManagementFacts(tx, actor, tenant))
  const before = await tx.withSchema('public').selectFrom('community_account_permissions').select(columns.participant)
    .where('tenant_id', '=', tenant).where('user_id', '=', target).forUpdate().executeTakeFirst()
  if (!before) throw new ApplicationError(404, 'missing')
  if (before.can_post_public_events === enabled) return before
  const changed = await tx.withSchema('public').updateTable('community_account_permissions').set({ can_post_public_events: enabled })
    .where('tenant_id', '=', tenant).where('user_id', '=', target).returning(columns.participant).executeTakeFirst()
  if (!changed) throw new ApplicationError(404, 'missing')
  queueAuditEvent({ auditEvents, tenant }, ['community_account'], target, 'community_permissions_changed',
    { before: before.can_post_public_events, after: changed.can_post_public_events })
  return changed
}

// Audit history
// History reads use explicit tenant filters and API authorization.
function history(db: AppDatabase, requestContext: AuthenticatedContext, params: TenantParams, query: HistoryQuery) {
  return withEligibleActorTransaction(db, requestContext, tx => accountHistory(tx, requestContext.actorId, params.tenantId, query))
}
function cursorScope(actor: string, tenant: string, query: HistoryQuery) {
  return [actor, tenant, query.target ?? null, query.category ?? null]
}
function decodeCursor(actor: string, tenant: string, query: HistoryQuery): Position | null {
  if (!query.cursor || query.eventId) return null
  try {
    const value: unknown = JSON.parse(Buffer.from(query.cursor, 'base64url').toString('utf8'))
    if (!Array.isArray(value) || value.length !== 6
      || JSON.stringify(value.slice(0, 4)) !== JSON.stringify(cursorScope(actor, tenant, query))
      || typeof value[4] !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(value[4])
      || value[4].startsWith('0000-')
      || !Number.isFinite(Date.parse(value[4]))
      || new Date(value[4]).toISOString().slice(0, 19) !== value[4].slice(0, 19)
      || typeof value[5] !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value[5])) {
      throw new Error('Invalid cursor')
    }
    return { time: value[4], id: value[5] }
  } catch { throw new ApplicationError(400, 'invalid_cursor') }
}
async function accountHistory(tx: Tx, actor: string, tenant: string, query: HistoryQuery): Promise<HistoryPage> {
  const position = decodeCursor(actor, tenant, query)
  const limit = query.eventId ? 1 : Number(query.limit ?? 50)
  const rows = (await sql<HistoryEntry>`
    select a.id,a.tenant_id,a.action,a.target_user_id,a.content_key,
      to_char(a.created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as created_at,
      a.created_by,a.operation_id,a.reason,a.details,
      array(select category from unnest(a.categories) category order by category) as categories
    from public.tenant_admin_actions a
    join (${selectHistoryViewerFacts(tx, actor)}) viewer on viewer.tenant_id=a.tenant_id
    where a.tenant_id=${tenant}
      and viewer.standing='approved' and viewer.status='active'
      and (viewer.role='owner' or (viewer.operational_status='active' and (('community_account'=any(a.categories) and viewer.can_audit_community_accounts)
          or ('staff_account'=any(a.categories) and viewer.can_audit_staff_accounts))))
      and (${query.target ?? null}::uuid is null or a.target_user_id=${query.target ?? null}::uuid)
      and (${query.eventId ?? null}::uuid is null or a.id=${query.eventId ?? null}::uuid)
      and (${query.category ?? null}::text is null or ${query.category ?? null}::text=any(a.categories))
      and (${position?.time ?? null}::timestamptz is null or (a.created_at,a.id)<(${position?.time ?? null}::timestamptz,${position?.id ?? null}::uuid))
    order by a.created_at desc,a.id desc limit ${query.eventId ? 1 : limit + 1}
  `.execute(tx)).rows
  const visible = rows.slice(0, limit), last = visible.at(-1)
  const next = rows.length > limit && last
    ? Buffer.from(JSON.stringify([...cursorScope(actor, tenant, query), last.created_at, last.id])).toString('base64url') : null
  return { rows: visible, next }
}

// Community-owned adapter for the explicitly retained archived-card projection.
// The database function binds the caller; personal summary filtering stays with
// user accounts. Returning a query keeps admission and projection in one statement.
export function myCommunityRelationships(tx: Tx) {
  return tx.selectFrom(sql<CommunityRelationship>`app_private.my_community_relationships()`.as('r'))
}
