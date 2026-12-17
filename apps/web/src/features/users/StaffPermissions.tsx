import { useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';

type Matrix = components['schemas']['StaffPermissionMatrix'];
type Account = components['schemas']['UserDirectoryAccount'];
const endpoint = '/api/v1/users/{id}/permissions';

export function StaffPermissions({ account, viewerId }: { account: Account; viewerId: string }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const params = { path: { id: account.id } };
  const query = useQuery({
    queryKey: ['staff-permission-matrix', viewerId, account.id],
    enabled: open, gcTime: 0, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false,
    queryFn: async ({ signal }) => {
      const { data, error } = await api.GET(endpoint, { params, signal, cache: 'no-store' });
      if (!data) throw new Error(error?.detail ?? 'Không tải được ma trận quyền.');
      return data;
    },
  });
  return <Dialog.Root open={open} onOpenChange={next => { if (!saving) { setOpen(next); setNotice(''); } }}>
    <Dialog.Trigger asChild><button type="button" className="button secondary">Phân quyền</button></Dialog.Trigger>
    {notice && <span role="status">{notice}</span>}
    {open && <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content user-detail-dialog staff-permissions-dialog">
        <Dialog.Title>Phân quyền Staff</Dialog.Title>
        <Dialog.Description>{account.displayName} · Quyền xem chứng từ chỉ áp dụng cho phiếu do nhân viên tạo hoặc được giao, trừ khi cấp thêm quyền xem của người khác.</Dialog.Description>
        {query.isFetching ? <p role="status">Đang tải ma trận quyền…</p>
          : query.isError ? <div><p role="alert">{query.error.message}</p><button type="button" className="button secondary" onClick={() => void query.refetch()}>Thử lại</button></div>
          : query.data && <PermissionForm key={query.data.version} matrix={query.data} saving={saving} setSaving={setSaving}
              reload={() => void query.refetch()} onSaved={() => {
                setOpen(false);
                setNotice('Đã cập nhật quyền.');
                void query.refetch();
              }} />}
        {!query.data && <Dialog.Close asChild><button className="button secondary" type="button">Đóng</button></Dialog.Close>}
      </Dialog.Content>
    </Dialog.Portal>}
  </Dialog.Root>;
}

function PermissionForm({ matrix, reload, saving, setSaving, onSaved }: {
  matrix: Matrix; reload: () => void; saving: boolean; setSaving: (saving: boolean) => void; onSaved: () => void;
}) {
  const [selected, setSelected] = useState(() => new Set(matrix.permissions));
  const [error, setError] = useState('');
  const [stale, setStale] = useState(false);
  const rules = matrix.groups.flatMap(group => group.permissions);
  const labels = new Map(rules.map(rule => [rule.code, rule.label]));
  const dirty = selected.size !== matrix.permissions.length || matrix.permissions.some(code => !selected.has(code));
  function change(code: string, checked: boolean) {
    const next = new Set(selected);
    if (checked) next.add(code);
    else {
      next.delete(code);
      // Clear dependent rights when a prerequisite is removed, including across modules.
      let previousSize: number;
      do {
        previousSize = next.size;
        for (const rule of rules) if (rule.requires.some(dependency => !next.has(dependency))) next.delete(rule.code);
      } while (next.size !== previousSize);
    }
    setSelected(next);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty || saving || stale) return;
    setSaving(true);
    setError('');
    try {
      const { data, error, response } = await api.PUT(endpoint, {
        params: { path: { id: matrix.userId } },
        body: { permissions: [...selected].sort(), version: matrix.version },
      });
      if (!data) {
        setStale(response.status === 409);
        setError(error?.detail ?? 'Không lưu được quyền.');
      } else onSaved();
    } catch {
      setStale(true);
      setError('Chưa xác nhận được kết quả. Hãy tải lại quyền trước khi thử lại.');
    } finally {
      setSaving(false);
    }
  }
  return <form onSubmit={submit} aria-busy={saving}>
    {matrix.unmanagedPermissions > 0 && <p className="user-hint">Có quyền ngoài ma trận này. Các quyền đó không thay đổi khi lưu.</p>}
    <div className="staff-permissions-grid">
      {matrix.groups.map(group => <fieldset key={group.key} disabled={saving || stale}>
        <legend>{group.label}</legend>
        {group.permissions.map(rule => {
          const missing = rule.requires.filter(code => !selected.has(code));
          return <label className="staff-permission-option" key={rule.code}>
            <input type="checkbox" checked={selected.has(rule.code)} disabled={missing.length > 0 && !selected.has(rule.code)}
              onChange={event => change(rule.code, event.target.checked)} />
            <span>{rule.label}{missing.length > 0 && <small>Cần: {missing.map(code => labels.get(code) ?? code).join(', ')}.</small>}</span>
          </label>;
        })}
      </fieldset>)}
    </div>
    {error && <p role="alert" className="status-error">{error}</p>}
    <div className="actions">
      <Dialog.Close asChild><button type="button" className="button secondary" disabled={saving}>Hủy</button></Dialog.Close>
      {stale ? <button type="button" className="button" onClick={reload}>Tải lại quyền</button>
        : <button type="submit" className="button" disabled={!dirty || saving}>{saving ? 'Đang lưu…' : 'Lưu quyền'}</button>}
    </div>
  </form>;
}
