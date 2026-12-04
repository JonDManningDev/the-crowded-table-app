# Supabase development and verification

## Local development

Follow [database setup](../docs/operations/database.md#local-setup) and the [development runbook](../docs/operations/development.md). Keep existing local credentials and loopback fixture targets separate from hosted development.

## Hosted development and schema changes

Use [database operations](../docs/operations/database.md) for schema work, restricted runtime connection and authorized hosted migration procedures; [Auth and deployment](../docs/operations/auth-and-deployment.md) owns Auth and release settings. See [verification](../docs/operations/verification.md) for actual-runtime and SQL gates and [current status](../docs/status.md) for the latest recorded local and hosted evidence. Database deployment is not application deployment.
