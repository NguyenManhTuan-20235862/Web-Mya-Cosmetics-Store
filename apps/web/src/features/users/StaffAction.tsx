import { useId, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { api, type components } from '@mya/api-client';

export const usernameRule = '3–64 chữ cái không dấu, chữ số, dấu chấm, gạch dưới hoặc gạch ngang';
type Account = components['schemas']['UserDirectoryAccount'];
type Props = { viewerId: string } & ({ mode: 'create'; account?: never }
  | { mode: 'edit' | 'status' | 'reset'; account: Account });

export function StaffAction({ mode, account, viewerId }: Props) {
  const cache = useQueryClient();
  const [open, setOpen] = useState(false);
  const [newProfile, setNewProfile] = useState(false);
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editVersion, setEditVersion] = useState<number>();
  const hintId = useId();
  const creating = mode === 'create';
  const title = { create: 'Tạo tài khoản', edit: 'Sửa thông tin', reset: 'Đặt lại mật khẩu',
    status: account?.active ? 'Ngừng hoạt động' : 'Kích hoạt lại' }[mode];
  const employees = useQuery({
    queryKey: ['available-employees', viewerId],
    enabled: open && creating && !newProfile,
    retry: false,
    queryFn: async ({ signal }) => {
      const { data, error } = await api.GET('/api/v1/users/available-employees', { signal });
      if (!data) throw new Error(error?.detail ?? 'Không tải được danh sách nhân viên.');
      return data;
    },
  });
  if (account && (account.role !== 'STAFF' || account.isSelf)) return null;
  const unavailable = creating && !newProfile && (!employees.data?.length || employees.isFetching || employees.isError);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || unavailable) return;
    if (mode === 'edit' && editVersion === undefined) {
      setError('Thiếu phiên bản hồ sơ. Đóng cửa sổ và tải lại tài khoản.');
      return;
    }
    const fields = new FormData(event.currentTarget);
    const value = (name: string) => String(fields.get(name) ?? '');
    const password = value('password');
    if (password !== value('confirm')) {
      setError('Hai mật khẩu không khớp.');
      return;
    }
    const displayName = value('displayName').trim();
    const phone = value('phone').trim();
    const email = value('email').trim();
    setError('');
    setSaving(true);
    try {
      const params = { path: { id: account?.id ?? '' } };
      const result = mode === 'create'
        ? await api.POST('/api/v1/users', { body: {
          username: value('username').trim(), password,
          ...(newProfile ? { displayName } : { employeeId: value('employeeId') }),
          ...(phone ? { phone } : {}), ...(email ? { email } : {}),
        } })
        : mode === 'edit'
          ? await api.PATCH('/api/v1/users/{id}', { params, body: { expectedVersion: editVersion!, displayName, phone: phone || null, email: email || null } })
          : mode === 'status'
            ? await api.POST('/api/v1/users/{id}/status', { params, body: { active: !account.active } })
            : await api.POST('/api/v1/users/{id}/reset-password', { params, body: { password } });
      if (!result.data) {
        setError(result.error?.detail ?? 'Không cập nhật được tài khoản. Hãy thử lại sau ít phút.');
        return;
      }
      cache.setQueryData(['user-directory', viewerId, 'detail', result.data.id], result.data);
      void cache.invalidateQueries({ queryKey: ['user-directory', viewerId, 'list'] });
      void cache.invalidateQueries({ queryKey: ['employees', viewerId] });
      if (creating) void cache.invalidateQueries({ queryKey: ['available-employees', viewerId], refetchType: 'none' });
      setOpen(false);
      setNotice(title + ' thành công.');
    } catch {
      setError('Chưa xác nhận được kết quả. Hãy tải lại thông tin tài khoản trước khi thử lại.');
    } finally {
      setSaving(false);
    }
  }
  return <Dialog.Root open={open} onOpenChange={next => {
    if (saving) return;
    if (!next && error && account) {
      void cache.invalidateQueries({ queryKey: ['user-directory', viewerId] });
    }
    // Keep the revision that populated the form, even if a background refresh updates the detail.
    if (next && mode === 'edit') setEditVersion(account.employee?.version);
    setOpen(next);
    if (next) { setVisible(false); setNewProfile(false); setError(''); setNotice(''); }
  }}>
    <Dialog.Trigger asChild><button type="button" className={creating ? 'button secondary work-create' : 'button secondary' + (mode === 'status' && account.active ? ' work-danger' : '')}>
      {creating && <ListToolbarIcon name="plus" />}{title}
    </button></Dialog.Trigger>
    {notice && <span role="status">{notice}</span>}
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content user-detail-dialog">
        <Dialog.Title>{title}</Dialog.Title>
        <Dialog.Description>{account ? account.displayName + ' · Staff' : 'Tài khoản Staff mới chưa có quyền nghiệp vụ.'}</Dialog.Description>
        <form onSubmit={submit} aria-busy={saving}>
          <fieldset disabled={saving} className="form-fields dialog-form">
            {creating && <>
              <label className="field">Hồ sơ nhân viên<select value={newProfile ? 'new' : 'existing'}
                onChange={event => { setNewProfile(event.target.value === 'new'); setError(''); }}>
                <option value="existing">Chọn nhân viên có sẵn</option><option value="new">Tạo hồ sơ mới</option>
              </select></label>
              {!newProfile && (employees.isError ? <>
                <p role="alert" className="status-error">{employees.error.message}</p>
                <button type="button" className="button secondary" onClick={() => void employees.refetch()}>Thử lại</button>
              </> : employees.isFetching ? <p role="status">Đang tải nhân viên…</p>
                : employees.data?.length ? <label className="field">Nhân viên<select name="employeeId" required defaultValue="">
                  <option value="" disabled>Chọn nhân viên chưa có tài khoản</option>
                  {employees.data.map(person => <option key={person.id} value={person.id}>{person.displayName}{person.code?' · '+person.code:''}</option>)}
                </select></label> : <p role="status">Chưa có nhân viên phù hợp. Bạn có thể tạo hồ sơ mới.</p>)}
              <label className="field">Tên đăng nhập<input name="username" required autoComplete="off" maxLength={64}
                pattern="[A-Za-z0-9._\-]{3,64}" title={usernameRule} aria-describedby={hintId} /></label>
              <p className="user-hint" id={hintId}>{usernameRule}.</p>
            </>}
            {(creating || mode === 'edit') && <div className="user-contact-fields" key={String(newProfile)}>
              {(newProfile || mode === 'edit') && <label className="field">Tên hiển thị<input name="displayName" required
                pattern=".*\S.*" maxLength={100} defaultValue={account?.employee?.displayName ?? account?.displayName} /></label>}
              <label className="field">Điện thoại<input type="tel" name="phone" minLength={7} maxLength={20} defaultValue={account?.phone ?? ''} /></label>
              <label className="field">Email<input type="email" name="email" maxLength={254} defaultValue={account?.email ?? ''} /></label>
            </div>}
            {(creating || mode === 'reset') && <>
              <label className="field">Mật khẩu tạm<input name="password" type={visible ? 'text' : 'password'} autoComplete="new-password" minLength={15} maxLength={128} required /></label>
              <label className="field">Nhập lại mật khẩu<input name="confirm" type={visible ? 'text' : 'password'} autoComplete="new-password" minLength={15} maxLength={128} required /></label>
              <button type="button" className="text-link" onClick={() => setVisible(!visible)}>{visible ? 'Ẩn' : 'Hiện'} mật khẩu</button>
              <p className="user-hint">Dùng 15–128 ký tự. Nhân viên phải đổi mật khẩu ở lần đăng nhập tiếp theo.</p>
            </>}
            {mode === 'status' && <p>{account.active ? 'Tất cả phiên đăng nhập của nhân viên sẽ bị thu hồi.' : 'Nhân viên sẽ có thể đăng nhập lại.'}</p>}
            {error && <p role="alert" className="status-error">{error}</p>}
            <div className="dialog-foot">
              <Dialog.Close asChild><button className="button secondary" type="button">Bỏ qua</button></Dialog.Close>
              <button type="submit" className={'button' + (mode === 'status' && account.active ? ' danger' : '')} disabled={unavailable}>{saving ? 'Đang lưu…' : mode === 'status' ? 'Xác nhận' : 'Lưu'}</button>
            </div>
          </fieldset>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
