import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { SettingsSidebar } from '../attributes/SettingsSidebar.js';
import { SettingsCard, SettingsToc } from '../attributes/SettingsRows.js';

type Field = components['schemas']['CustomerProfilePolicy']['required'][number];
const fields: Record<Field, string> = {
  primaryPhone: 'Điện thoại chính', email: 'Email', gender: 'Giới tính', birthDate: 'Ngày sinh',
  profileAddress: 'Địa chỉ', facebook: 'Facebook',
};

const sections = [{ id: 'quan-ly-khach-hang', name: 'Quản lý khách hàng' }] as const;

export function CustomerSettings() {
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [issue, setIssue] = useState('');
  const policy = useQuery({ queryKey: ['customer-settings-admin'], retry: false, queryFn: async ({ signal }) => {
    const answer = await api.GET('/api/v1/settings/customers', { signal });
    if (answer.response.status === 403) window.dispatchEvent(new Event('mya:permission-denied'));
    if (!answer.data) throw new Error('Không tải được thiết lập Khách hàng.');
    return answer.data;
  } });
  async function toggle(field: Field, enabled: boolean) {
    const old = policy.data;
    if (!old || busy) return;
    const required = enabled ? [...old.required, field] : old.required.filter(value => value !== field);
    setBusy(true); setIssue(''); setNotice('');
    try {
      const response = await api.PATCH('/api/v1/settings/customers', { body: { required, expectedVersion: old.version } });
      if (response.data) {
        cache.setQueryData(['customer-settings-admin'], response.data);
        void cache.invalidateQueries({ queryKey: ['customer-form-policy'] });
        setNotice('Đã lưu thiết lập.');
      } else {
        if (response.response.status === 403) window.dispatchEvent(new Event('mya:permission-denied'));
        setIssue(response.error?.detail ?? 'Không lưu được thiết lập.');
        if (response.response.status === 409) await policy.refetch();
      }
    } catch { setIssue('Mất kết nối. Thiết lập hiển thị chưa thay đổi.'); }
    finally { setBusy(false); }
  }
  return <div className="goods-settings-layout">
    <SettingsSidebar label="Thiết lập" /><article className="settings-cards"><h1 className="sr-only">Thiết lập Khách hàng</h1>
      <SettingsCard id="quan-ly-khach-hang" titleId="customer-management" title="Quản lý khách hàng"
        end={notice && <p role="status">{notice}</p>}>
        {issue && <p role="alert" className="status-error settings-card-body">{issue}</p>}
        {policy.isPending && <p role="status" className="settings-card-body">Đang tải thiết lập…</p>}
        {policy.isError && <p role="alert" className="settings-card-body">{policy.error.message}{' '}
          <button type="button" className="button secondary" onClick={() => void policy.refetch()}>Thử lại</button></p>}
        {policy.data && !policy.isError && <div className="settings-card-body" role="group" aria-labelledby="customer-required" aria-describedby="customer-required-note">
          <strong id="customer-required">Thiết lập thông tin bắt buộc</strong>
          <p id="customer-required-note" className="settings-muted">Áp dụng khi thêm hoặc sửa hồ sơ, không tự sửa khách hàng hiện có. Tự lưu ngay khi bật hoặc tắt. Địa chỉ gồm cả tỉnh/thành và phường/xã.</p>
          <div className="settings-switches">
            <label>Tên khách hàng <input className="settings-switch" type="checkbox" checked disabled title="Luôn bắt buộc" /></label>
            {(Object.entries(fields) as [Field, string][]).map(([field, label]) => <label key={field}>{label}
              <input className="settings-switch" type="checkbox" checked={policy.data.required.includes(field)} disabled={busy}
                onChange={event => void toggle(field, event.target.checked)} /></label>)}
          </div>
        </div>}
      </SettingsCard>
    </article>
    <SettingsToc sections={sections} />
  </div>;
}
