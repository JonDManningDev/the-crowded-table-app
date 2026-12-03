import { IneligibleActorError } from '../../database.ts'
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import type { PublicCommunityOperations, ProtectedCommunityOperations } from './types.ts'
import * as schemas from './json-schema.ts'
import { optionalAuthentication, verifyOptionalIdentity, getAuthenticatedContext } from '../../http-authentication.ts'
import type { BearerVerifier } from '../../token-verifier.ts'
import { ApplicationError } from '../../http-errors.ts'

export const publicCommunityRoutes: FastifyPluginAsyncTypebox<{ service: PublicCommunityOperations; verify: BearerVerifier }> = async (routes, { service, verify }) => {
  // Public access and standing
  routes.get("/api/public/community-standings", { schema: schemas.listStandingsSchema }, async (request, reply) => {
    if (!await verifyOptionalIdentity(request, reply, verify)) return reply
    return service.getCommunityStandingReference()
  })
  routes.get("/api/public/communities/:slug", { onRequest: optionalAuthentication(verify), schema: schemas.readCommunityLandingSchema }, async (request, reply) => {
    const row = await service.readCommunityLanding(request.params)
    return row ?? reply.code(404).send({ code: 'missing', requestId: request.id })
  })
  routes.get("/api/public/communities/:slug/directory", { onRequest: optionalAuthentication(verify), schema: schemas.getPublicCommunityDirectorySchema }, request => service.getPublicCommunityDirectory(request.params, request.query))
}

export const communityRoutes: FastifyPluginAsyncTypebox<{ service: ProtectedCommunityOperations }> = async (routes, { service }) => {
  // Creation and lifecycle
  routes.post("/api/communities", { bodyLimit: 32768, schema: schemas.createCommunitySchema }, async (request, reply) => {
    let result
    try {
      result = await service.createCommunity(getAuthenticatedContext(request), request.body)
    } catch (e) {
      if (e instanceof Error && 'code' in e && e.code === '23505') throw new ApplicationError(409, 'handle_taken')
      throw e
    }
    return reply.code(201).send(result)
  })
  routes.post("/api/communities/:tenantId/accounts/me/entry-request", { bodyLimit: 32768, schema: schemas.joinCommunitySchema }, request =>
    service.joinCommunity(getAuthenticatedContext(request), request.params.tenantId, request.body.profile))
  routes.post("/api/communities/:tenantId/accounts/me/deactivate", { bodyLimit: 32768, schema: schemas.deactivateOwnCommunityAccountSchema }, request => {
    if (request.body !== undefined) throw new ApplicationError(400, 'invalid_request')
    return service.deactivateOwnCommunityAccount(getAuthenticatedContext(request), request.params.tenantId)
  })
  routes.post("/api/communities/:tenantId/accounts/me/reactivate", { bodyLimit: 32768, schema: schemas.reactivateOwnCommunityAccountSchema }, request => {
    if (request.body !== undefined) throw new ApplicationError(400, 'invalid_request')
    return service.reactivateOwnCommunityAccount(getAuthenticatedContext(request), request.params.tenantId)
  })
  routes.delete("/api/communities/:tenantId/accounts/me/entry-request", { bodyLimit: 32768, schema: schemas.withdrawCommunityEntryRequestSchema }, request => {
    if (request.body !== undefined) throw new ApplicationError(400, 'invalid_request')
    return service.withdrawCommunityEntryRequest(getAuthenticatedContext(request), request.params.tenantId, request.query.requestId)
  })
  routes.post("/api/communities/:tenantId/staff/commands", { bodyLimit: 32768, schema: schemas.executeStaffCommandSchema }, async (request, reply) => {
    const context = getAuthenticatedContext(request)
    const { tenantId } = request.params
    const command = request.body
    const result = await (async () => {
      switch (command.kind) {
        // Creation and lifecycle
        case 'approveJoinRequest':
          return service.approveJoinCommunityRequest(context, tenantId, command.requestId, command.revision)
        case 'suspendAccount':
          return service.suspendCommunityAccount(context, tenantId, { target: command.target, revision: command.revision, reason: command.reason })
        case 'removeUserFromCommunity':
          return service.removeUserFromCommunity(context, tenantId, { target: command.target, revision: command.revision, reason: command.reason })
        case 'clearAccountRestriction':
          return service.clearCommunityAccountRestriction(context, tenantId, { target: command.target, revision: command.revision, reason: command.reason })
        case 'grantStaffAssignment':
          return service.grantCommunityStaffAssignment(context, tenantId, command.target)
        case 'resumeStaffAssignment':
          return service.resumeCommunityStaffAssignment(context, tenantId, command.target)
        case 'revokeStaffAssignment':
          return service.revokeCommunityStaffAssignment(context, tenantId, command.target, command.reason)
        case 'reappointStaff':
          return service.reappointCommunityStaff(context, tenantId, command.target, command.permissions)
        case 'updateStaffPermissions':
          return service.changeCommunityStaffPermissions(context, tenantId, command.target, command.permissions)
        case 'archiveCommunity':
          return service.archiveCommunity(context, tenantId)
        case 'restoreCommunity':
          return service.restoreCommunity(context, tenantId)
        // Requests and reviews
        case 'reviewAccount': {
          try {
            const reviewed = await service.reviewAccount(context, { tenantId, target: command.target })
            if (reviewed.status !== undefined) throw new ApplicationError(reviewed.status, 'unavailable')
            return reviewed.row
          } catch (error) {
            if (error instanceof IneligibleActorError) throw new ApplicationError(403, 'unavailable')
            throw error
          }
        }
        case 'listStaffCandidates':
          return service.staffCandidates(context, { tenantId }, { after: command.after })
        case 'listEntryRequests':
          return service.pendingRequests(context, { tenantId }, { after: command.after })
        // Configuration and copy
        case 'updateDetails': {
          const { name, country_code, state_province, city, timezone } = command
          return service.saveDetails(context, { tenantId }, {
            ...(name !== undefined && { name }),
            ...(country_code !== undefined && { country_code }),
            ...(state_province !== undefined && { state_province }),
            ...(city !== undefined && { city }),
            ...(timezone !== undefined && { timezone }),
          })
        }
        case 'updateSettings': {
          const { auto_approve_users, pause_community_events, allow_public_directory_visibility } = command
          return service.saveSettings(context, { tenantId }, {
            ...(auto_approve_users !== undefined && { auto_approve_users }),
            ...(pause_community_events !== undefined && { pause_community_events }),
            ...(allow_public_directory_visibility !== undefined && { allow_public_directory_visibility }),
          })
        }
        case 'saveCopy':
          return service.saveCopy(context, { tenantId, contentKey: command.contentKey }, { text_value: command.text_value })
        case 'deleteCopy':
          return service.deleteCopy(context, { tenantId, contentKey: command.contentKey })
        // Directories and account facts
        case 'listAccounts':
          return service.ownerAccounts(context, { tenantId }, { cursor: command.cursor, limit: command.limit })
        // Staff and participant permissions
        case 'listStaff':
          return service.listStaff(context, { tenantId }, { cursor: command.cursor, limit: command.limit })
        case 'readStaff':
          return service.readStaff(context, { tenantId, userId: command.userId })
        case 'listParticipantPermissions':
          return service.listParticipantPermissions(context, { tenantId }, { cursor: command.cursor, limit: command.limit })
        case 'readParticipantPermissions':
          return service.readParticipantPermissions(context, { tenantId, userId: command.userId })
        case 'updateParticipantPermissions':
          return service.saveParticipantPermissions(context, { tenantId, userId: command.userId }, { can_post_public_events: command.can_post_public_events })
        // Audit history
        case 'audit': {
          const { target, category, eventId, cursor, limit } = command
          return service.history(context, { tenantId }, { target, category, eventId, cursor, limit })
        }
      }
    })()
    if (result === undefined) throw new Error('Missing staff command result')
    // The operation, not possibly overlapping result shapes, selects the success serializer.
    const serialized = reply.serializeInput(result, schemas.staffCommandResponses[command.kind] as unknown as Record<string, unknown>)
    return reply.serializer(() => serialized).send(result)
  })

  // Requests and reviews
  routes.get("/api/communities/:tenantId/accounts/me/entry-request", { schema: schemas.readOwnActivationRequestSchema }, async (request, reply) => {
    const result = await service.readOwnCommunityEntryRequest(getAuthenticatedContext(request), request.params)
    if ('status' in result) return reply.code(result.status).send({ code: 'missing', requestId: request.id })
    return result
  })

  // Profiles and preferences
  routes.get("/api/communities/:tenantId/accounts/:userId/profile", { schema: schemas.readProfileSchema }, async (request, reply) => {
    const result = await service.readProfile(getAuthenticatedContext(request), request.params)
    if (result.status === 200) return result.profile
    return reply.code(result.status).send({ code: 'missing', requestId: request.id })
  })
  routes.patch("/api/communities/:tenantId/accounts/me/profile", { schema: schemas.saveOwnProfileSchema }, request => service.saveOwnProfile(getAuthenticatedContext(request), request.params, request.body))
  routes.get("/api/communities/:tenantId/accounts/me/preferences", { schema: schemas.readOwnPreferencesSchema }, request => service.readOwnPreferences(getAuthenticatedContext(request), request.params))
  routes.patch("/api/communities/:tenantId/accounts/me/preferences", { schema: schemas.saveOwnPreferencesSchema }, request => service.saveOwnPreferences(getAuthenticatedContext(request), request.params, request.body))

  // Configuration and copy
  routes.get("/api/communities/:tenantId/details", { schema: schemas.readDetailsSchema }, request => service.readDetails(getAuthenticatedContext(request), request.params))
  routes.get("/api/communities/:tenantId/settings", { schema: schemas.readSettingsSchema }, request => service.readSettings(getAuthenticatedContext(request), request.params))
  routes.get("/api/communities/:tenantId/copy", { schema: schemas.readCopySchema }, request => service.readCopy(getAuthenticatedContext(request), request.params))

  // Directories and account facts
  routes.get("/api/communities/:tenantId/directory", { schema: schemas.memberDirectorySchema }, request => service.memberDirectory(getAuthenticatedContext(request), request.params, request.query))
  routes.get("/api/communities/:tenantId/accounts/:userId", { schema: schemas.accountFactsSchema }, request => service.accountFacts(getAuthenticatedContext(request), request.params))

  // Staff and participant permissions
  routes.get("/api/communities/:tenantId/accounts/me/permissions", { schema: schemas.readOwnParticipantPermissionsSchema }, request => service.readOwnParticipantPermissions(getAuthenticatedContext(request), request.params))

}
