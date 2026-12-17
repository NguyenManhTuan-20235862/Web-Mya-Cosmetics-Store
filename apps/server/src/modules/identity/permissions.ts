import type { Role } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

export type Access = { role: Role; permissions?: readonly string[] };

export function hasPermission(actor: Access, permission: string) {
  return actor.role === 'ADMIN' || actor.permissions?.includes(permission) === true;
}

export function requirePermissions(actor: Access, ...permissions: string[]) {
  if (!permissions.every(permission => hasPermission(actor, permission))) throw forbidden();
}

export function requireAdmin(actor: Access) {
  if (actor.role !== 'ADMIN') throw forbidden();
}

export function forbidden() {
  return new Problem(403, 'FORBIDDEN', 'Bạn chưa được cấp quyền cho thao tác này');
}
