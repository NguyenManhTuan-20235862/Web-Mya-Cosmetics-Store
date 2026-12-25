import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { DiscardNotice, useDraftDismiss } from '../attributes/catalog-form.js';

type Matrix = components['schemas']['StaffPermissionMatrix'];
type Account = components['schemas']['UserDirectoryAccount'];
const endpoint = '/api/v1/users/{id}/permissions';

export function StaffPermissions({ account, viewerId }: { account: Account; viewerId: string }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  // Dùng ref để phím Esc bấm ngay sau khi tích vẫn thấy thay đổi mới nhất.
  const dirty = useRef(false);
  const setDirty = useCallback((value: boolean) => { dirty.current = value; }, []);
  const dismiss = useDraftDismiss();
  const close = () => { dismiss.reset(); setDirty(false); setOpen(false); };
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
  return <Dialog.Root open={open} onOpenChange={next => {
    if (saving) return;
    if (next) { setNotice(''); setOpen(true); } else dismiss.request(dirty.current, close);
  }}>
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
              asking={dismiss.confirming} onDirty={setDirty}
              reload={() => void query.refetch()} onSaved={() => {
                close();
                setNotice('Đã cập nhật quyền.');
                void query.refetch();
              }} />}
        {dismiss.confirming && <DiscardNotice onKeep={dismiss.keep} onDiscard={close} />}
        {!query.data && <div className="dialog-foot"><Dialog.Close asChild><button className="button secondary" type="button">Đóng</button></Dialog.Close></div>}
      </Dialog.Content>
    </Dialog.Portal>}
  </Dialog.Root>;
}

function PermissionForm({ matrix, reload, saving, asking, setSaving, onDirty, onSaved }: {
  asking: boolean; onDirty: (dirty: boolean) => void;
  matrix: Matrix; reload: () => void; saving: boolean; setSaving: (saving: boolean) => void; onSaved: () => void;
}) {
  const [selected, setSelected] = useState(() => new Set(matrix.permissions));
  const [error, setError] = useState('');
  const [stale, setStale] = useState(false);
  const rules = matrix.groups.flatMap(group => group.permissions);
  const homes = new Map(matrix.groups.flatMap(group => group.permissions.map(rule => [rule.code, { group: group.label, label: rule.label }] as const)));
  // Quyền cần có nằm ở nhóm khác thì nêu tên nhóm, vì nhiều nhóm dùng chung một tên quyền.
  const need = (code: string, group: string) => {
    const home = homes.get(code);
    return !home ? code : home.group === group ? home.label : home.group + ': ' + home.label;
  };
  const changed = (codes: Set<string>) => codes.size !== matrix.permissions.length || matrix.permissions.some(code => !codes.has(code));
  const dirty = changed(selected);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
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
    onDirty(changed(next));
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty || saving || stale || asking) return;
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
      {matrix.groups.map(group => <fieldset key={group.key} disabled={saving || stale || asking}>
        <legend>{group.label}</legend>
        {group.permissions.map(rule => {
          const missing = rule.requires.filter(code => !selected.has(code));
          return <label className="staff-permission-option" key={rule.code}>
            <input type="checkbox" checked={selected.has(rule.code)} disabled={missing.length > 0 && !selected.has(rule.code)}
              onChange={event => change(rule.code, event.target.checked)} />
            <span>{rule.label}{missing.length > 0 && <small>Cần: {missing.map(code => need(code, group.label)).join(', ')}.</small>}</span>
          </label>;
        })}
      </fieldset>)}
    </div>
    <div className="dialog-foot">
      {error && <p role="alert" className="status-error">{error}</p>}
      <Dialog.Close asChild><button type="button" className="button secondary" disabled={saving}>Bỏ qua</button></Dialog.Close>
      {stale ? <button type="button" className="button" onClick={reload}>Tải lại quyền</button>
        : <button type="submit" className="button" disabled={!dirty || saving}>{saving ? 'Đang lưu…' : 'Lưu quyền'}</button>}
    </div>
  </form>;
}
