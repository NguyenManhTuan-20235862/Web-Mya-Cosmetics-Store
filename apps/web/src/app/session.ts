import { useQuery } from '@tanstack/react-query';
import { api } from '@mya/api-client';

async function loadSession() {
  const result = await api.GET('/api/v1/session');
  if (result.response.status === 401) return null;
  if (!result.data) throw new Error('Không thể kiểm tra phiên đăng nhập.');
  return result.data;
}

export type WorkspaceSession = NonNullable<Awaited<ReturnType<typeof loadSession>>>;

export function useSession() {
  return useQuery({ queryKey: ['session'], queryFn: loadSession });
}

export function getWorkspaceAccess(role: WorkspaceSession['role']) {
  const canWriteInventory = role === 'ADMIN' || role === 'WAREHOUSE';
  return {
    canWriteInventory,
    canManageUnits: role === 'ADMIN',
    canSeeReceipts: canWriteInventory || role === 'ACCOUNTING',
    canSeeLedger: canWriteInventory || role === 'ACCOUNTING',
  };
}

export async function signOut() {
  const response = await fetch('/auth/logout', { method: 'POST' });
  if (!response.ok) throw new Error('Không thể đăng xuất. Vui lòng thử lại.');
}
