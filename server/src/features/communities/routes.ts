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
        case 'listEntryRequests':
          return service.pendingRequests(context, { tenantId }, { after: command.after })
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
      }
    })()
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
  routes.get("/api/communities/:tenantId/staff-candidates", { schema: schemas.staffCandidatesSchema }, async request => {
    return await service.staffCandidates(getAuthenticatedContext(request), request.params, request.query)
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
  routes.patch("/api/communities/:tenantId/details", { schema: schemas.saveDetailsSchema }, request => service.saveDetails(getAuthenticatedContext(request), request.params, request.body))
  routes.get("/api/communities/:tenantId/settings", { schema: schemas.readSettingsSchema }, request => service.readSettings(getAuthenticatedContext(request), request.params))
  routes.patch("/api/communities/:tenantId/settings", { schema: schemas.saveSettingsSchema }, request => service.saveSettings(getAuthenticatedContext(request), request.params, request.body))
  routes.get("/api/communities/:tenantId/copy", { schema: schemas.readCopySchema }, request => service.readCopy(getAuthenticatedContext(request), request.params))
  routes.put("/api/communities/:tenantId/copy/:contentKey", { schema: schemas.saveCopySchema }, request => service.saveCopy(getAuthenticatedContext(request), request.params, request.body))
  routes.delete("/api/communities/:tenantId/copy/:contentKey", { schema: schemas.deleteCopySchema }, request => service.deleteCopy(getAuthenticatedContext(request), request.params))

  // Directories and account facts
  routes.get("/api/communities/:tenantId/directory", { schema: schemas.memberDirectorySchema }, request => service.memberDirectory(getAuthenticatedContext(request), request.params, request.query))
  routes.get("/api/communities/:tenantId/accounts", { schema: schemas.ownerAccountsSchema }, request => service.ownerAccounts(getAuthenticatedContext(request), request.params, request.query))
  routes.get("/api/communities/:tenantId/accounts/:userId", { schema: schemas.accountFactsSchema }, request => service.accountFacts(getAuthenticatedContext(request), request.params))

  // Staff and participant permissions
  routes.get("/api/communities/:tenantId/staff", { schema: schemas.listStaffSchema }, request => service.listStaff(getAuthenticatedContext(request), request.params, request.query))
  routes.get("/api/communities/:tenantId/staff/:userId", { schema: schemas.readStaffSchema }, request => service.readStaff(getAuthenticatedContext(request), request.params))
  routes.get("/api/communities/:tenantId/participant-permissions", { schema: schemas.listParticipantPermissionsSchema }, request => service.listParticipantPermissions(getAuthenticatedContext(request), request.params, request.query))
  routes.get("/api/communities/:tenantId/accounts/:userId/permissions", { schema: schemas.readParticipantPermissionsSchema }, request => service.readParticipantPermissions(getAuthenticatedContext(request), request.params))
  routes.patch("/api/communities/:tenantId/accounts/:userId/permissions", { schema: schemas.saveParticipantPermissionsSchema }, request => service.saveParticipantPermissions(getAuthenticatedContext(request), request.params, request.body))

  // Audit history
  routes.get("/api/communities/:tenantId/history", { schema: schemas.historySchema }, async request => {
    return await service.history(getAuthenticatedContext(request), request.params, request.query)
  })
}
