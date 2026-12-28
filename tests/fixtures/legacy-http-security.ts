import type {Kysely} from 'kysely';
import {up as installReauth} from '../../apps/server/migrations/134-reauth.js';
import {up as installExportSecurity} from '../../apps/server/migrations/136-export-security.js';
import {up as installStaffMfa} from '../../apps/server/migrations/137-staff-mfa-policy.js';

// Legacy fixtures stop before future business migrations but run the current
// HTTP app. Apply its actual identity/export prerequisites independently.
export async function installCurrentHttpSecurity(db:Kysely<unknown>){
 await installReauth(db); await installExportSecurity(db); await installStaffMfa(db);
}
