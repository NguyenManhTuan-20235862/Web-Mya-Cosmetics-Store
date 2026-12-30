import { useEffect, useRef, useState } from 'react';
import { api } from '@mya/api-client';
import { SettingsCard } from '../attributes/SettingsRows.js';
import type { components } from '@mya/api-client';
type Profile = components['schemas']['StoreProfile'];
type Mime = 'image/jpeg' | 'image/png' | 'image/webp';
const logoPath = '/api/v1/settings/store-profile/logo';
const maxBytes = 2 * 1024 * 1024;
const types: Record<string, Mime> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export function StoreLogoEditor({ profile, onSaved, onReload }: {
  profile: Profile; onSaved: (profile: Profile) => void; onReload: () => Promise<Profile | undefined>;
}) {
  const [picked, setPicked] = useState<{ file: File; type: Mime; url: string; logoId: string | undefined }>();
  const [conflict, setConflict] = useState(false);
  const stale = conflict || (picked && picked.logoId !== profile.logo?.id);
  const [decoded, setDecoded] = useState(false);
  const [confirmedVersion, setConfirmedVersion] = useState<number>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (picked) URL.revokeObjectURL(picked.url); }, [picked]);
  function pick(file: File | undefined) {
    if (!file || running.current) return;
    setError(''); setConfirmedVersion(undefined); setDecoded(false); setPicked(undefined);
    const type = types[file.name.split('.').at(-1)?.toLowerCase() ?? ''];
    if (type === undefined || (file.type && file.type !== type)) { setError('Chỉ hỗ trợ JPG, JPEG, PNG hoặc WebP.'); return; }
    if (!file.size || file.size > maxBytes) { setError('Ảnh phải có dữ liệu và không vượt quá 2 MB.'); return; }
    setPicked({ file, type, url: URL.createObjectURL(file), logoId: profile.logo?.id });
  }
  async function reload() {
    if (running.current) return;
    running.current = true; setBusy(true);
    try {
      const latest = await onReload();
      if (!latest) { setError('Chưa tải được hồ sơ. Hãy thử lại.'); return; }
      setPicked(current => current && { ...current, logoId: latest.logo?.id });
      setConfirmedVersion(undefined); setConflict(false); setError('');
    } finally { running.current = false; setBusy(false); }
  }
  async function save(remove = false) {
    if (running.current || stale || (remove ? confirmedVersion === undefined : (!picked || !decoded))) return;
    running.current = true; setBusy(true); setError('');
    try {
      // A contact edit can advance the profile version without replacing the displayed logo.
      const params = { query: { expectedVersion: remove ? confirmedVersion! : profile.version } };
      const result = remove ? await api.DELETE(logoPath, { params }) : await api.PUT(logoPath, {
        params, body: '', bodySerializer: () => picked!.file, headers: { 'content-type': picked!.type },
      });
      if (!result.data) {
        setConflict(result.response.status === 409);
        setError(result.error?.detail ?? 'Không cập nhật được logo. Logo hiện tại vẫn được giữ.');
        return;
      }
      setPicked(undefined); setConfirmedVersion(undefined); setDecoded(false);
      onSaved(result.data);
    } catch { setError('Không kết nối được. Hãy kiểm tra logo hiện tại trước khi thử lại.'); }
    finally { running.current = false; setBusy(false); }
  }
  return <SettingsCard titleId="store-logo-title" title="Logo cửa hàng"><div className="settings-card-body">
    <div className="store-logo-previews">
      {profile.logo ? <img className="store-logo-preview" src={logoPath + '?v=' + profile.logo.id} alt="Logo hiện tại" />
        : <div className="store-logo-placeholder" aria-label="Chưa có logo">Mya</div>}
      {picked && <img key={picked.url} className="store-logo-preview" src={picked.url} alt="Logo xem trước"
        onLoad={() => setDecoded(true)} onError={() => { setDecoded(false); setError('Không đọc được ảnh logo.'); }} />}
    </div>
    <p id="store-logo-hint" className="work-hint">JPG, JPEG, PNG hoặc WebP, tối đa 2 MB.</p>
    <input ref={input} type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" hidden
      aria-label="Tệp logo cửa hàng" aria-describedby="store-logo-hint" onChange={event => {
        pick(event.currentTarget.files?.[0]);
        event.currentTarget.value = '';
      }} />
    {(error || stale) && <p role="alert" className="status-error">{error || 'Logo hiện tại đã thay đổi.'}</p>}
    <div className="actions">
      {stale && <button type="button" className="button secondary" disabled={busy} onClick={() => void reload()}>
        {picked ? 'Tải bản mới và giữ ảnh đã chọn' : 'Tải lại hồ sơ cửa hàng'}
      </button>}
      <button type="button" className="button secondary" disabled={busy} onClick={() => input.current?.click()}>
        {profile.logo ? 'Chọn logo thay thế' : 'Chọn logo'}
      </button>
      {picked && <>
        <button type="button" className="button" disabled={busy || !decoded || stale} onClick={() => void save()}>Lưu logo</button>
        <button type="button" className="button secondary" disabled={busy} onClick={() => {
          setPicked(undefined); setDecoded(false); setError('');
        }}>Bỏ ảnh đã chọn</button>
      </>}
      {profile.logo && !picked && !stale && (confirmedVersion !== undefined ? <>
        <span>Gỡ logo hiện tại? Phiếu đã chốt vẫn giữ logo cũ.</span>
        <button type="button" className="button secondary" disabled={busy} onClick={() => setConfirmedVersion(undefined)}>Giữ logo</button>
        <button type="button" className="button danger" disabled={busy} onClick={() => void save(true)}>Xác nhận gỡ logo</button>
      </> : <button type="button" className="button secondary" disabled={busy} onClick={() => setConfirmedVersion(profile.version)}>Gỡ logo</button>)}
    </div>
    {busy && <p role="status">Đang cập nhật logo…</p>}
  </div></SettingsCard>;
}
