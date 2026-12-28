import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { SettingsSidebar } from '../attributes/SettingsSidebar.js';
import '../attributes/goods-settings.css';

type Field = components['schemas']['CustomerProfilePolicy']['required'][number];
const fields: Record<Field, string> = {
  primaryPhone: 'Điện thoại chính', email: 'Email', gender: 'Giới tính', birthDate: 'Ngày sinh',
  profileAddress: 'Địa chỉ hồ sơ (địa chỉ, tỉnh/thành và phường/xã)', facebook: 'Facebook',
};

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
    <SettingsSidebar label="Thiết lập" /><article>
      <header className="page-heading"><p>Thiết lập / Khách hàng</p><h1>Thiết lập Khách hàng</h1>
        <p>Áp dụng toàn cửa hàng khi thêm hoặc sửa hồ sơ. Không tự sửa khách hàng hiện có.</p></header>
      <section aria-labelledby="customer-required"><h2 id="customer-required">Thông tin bắt buộc</h2>
        <p className="settings-note">Tự lưu ngay khi tích hoặc bỏ tích.</p>
        {policy.isPending && <p role="status">Đang tải thiết lập…</p>}
        {policy.isError && <p role="alert">{policy.error.message}{' '}
          <button type="button" className="button secondary" onClick={() => void policy.refetch()}>Thử lại</button></p>}
        {policy.data && !policy.isError && <div className="goods-policy-list">
          <p><strong>Tên khách hàng</strong>: Luôn bắt buộc</p>
          {(Object.entries(fields) as [Field, string][]).map(([field, label]) => <p key={field}>
            <label><input type="checkbox" checked={policy.data.required.includes(field)} disabled={busy}
              onChange={event => void toggle(field, event.target.checked)} /> {label}</label>
          </p>)}
        </div>}
        {notice && <p role="status">{notice}</p>}
        {issue && <p role="alert" className="status-error">{issue}</p>}
      </section>
    </article>
  </div>;
}
