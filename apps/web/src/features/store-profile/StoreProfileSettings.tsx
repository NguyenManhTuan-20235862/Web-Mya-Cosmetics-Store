import { useEffect, useRef, useState, type FormEvent, useId } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useBlocker } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@mya/api-client';
import { SettingsCard, SettingsRow } from '../attributes/SettingsRows.js';
import { SettingsSidebar } from '../attributes/SettingsSidebar.js';
import '../attributes/goods-settings.css';
import { StoreLogoEditor } from './StoreLogoEditor.js';
import './store-profile.css';

const profilePath = '/api/v1/settings/store-profile';
const areasPath = '/api/v1/settings/store-profile/administrative-areas';
const phonePattern = /^(?:0|\+84)(?:[35789][0-9]{8}|2[0-9]{9})$/u;

async function readProfile(signal: AbortSignal) {
  const { data, error } = await api.GET(profilePath, { signal });
  if (!data) throw new Error(error?.detail ?? 'Không tải được thông tin cửa hàng.');
  return data;
}
type Profile = Awaited<ReturnType<typeof readProfile>>;
type Fields = Pick<Profile, 'name' | 'phone' | 'addressLine' | 'provinceCode' | 'wardCode'>;
const initialFields = (profile: Profile): Fields => ({
  name: profile.name, phone: profile.phone, addressLine: profile.addressLine, provinceCode: profile.provinceCode, wardCode: profile.wardCode,
});
const trim = (value: string) => value.trim().normalize('NFC');
function normalized(fields: Fields): Fields {
  return {
    ...fields, name: trim(fields.name),
    phone: fields.phone ? trim(fields.phone).replace(/[ .-]/gu, '').replace(/^\+84/u, '0') || null : null,
    addressLine: fields.addressLine ? trim(fields.addressLine) || null : null,
  };
}

function useAreas(accountId: string, province?: string | null) {
  return useQuery({
    queryKey: ['store-profile-areas', accountId, province],
    enabled: province !== null, retry: false, staleTime: Infinity,
    queryFn: async ({ signal }) => {
      const { data, error } = await api.GET(areasPath, { signal, params: { query: province ? { provinceCode: province } : {} } });
      if (!data) throw new Error(error?.detail ?? 'Không tải được danh mục địa giới.');
      return data.items;
    },
  });
}

const fold = (s: string) => s.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/gu, 'd').trim();
function AreaPicker({ title, value, change, query, disabled = false }: {
  title: string; value: string | null; change: (code: string | null) => void;
  query: ReturnType<typeof useAreas>; disabled?: boolean;
}) {
  const [search, setSearch] = useState('');
  const term = fold(search);
  const options = query.data?.filter(area => area.code === value || fold(area.name).includes(term)) ?? [];
  const label = useId();
  const find = 'Tìm ' + title.toLocaleLowerCase('vi');
  return <div className="store-area-picker">
    <span id={label}>{title}</span>
    <div className="store-area-row">
      <input type="search" aria-label={find} placeholder="Tìm nhanh" value={search} onChange={e => setSearch(e.target.value)} disabled={disabled || !query.data} />
      <select aria-labelledby={label} value={value ?? ''} onChange={e => change(e.target.value || null)} disabled={disabled || !query.data}>
        <option value="">Chưa chọn</option>
        {value && !options.some(item => item.code === value) && <option value={value}>{value}</option>}
        {options.map(area => <option key={area.code} value={area.code}>{area.name}</option>)}
      </select>
    </div>
    {!disabled && query.isPending && <p role="status">Đang tải {title.toLocaleLowerCase('vi')}…</p>}
    {!disabled && query.isError && <p role="alert">{query.error.message}{' '}
      <button type="button" className="button secondary" onClick={() => void query.refetch()}>Thử lại {title.toLocaleLowerCase('vi')}</button>
    </p>}
    {!disabled && term && query.data && !options.some(area => fold(area.name).includes(term)) && <p role="status">Không có kết quả.</p>}
  </div>;
}

function ProfileEditor({ accountId, initial, onSaved, onReload, onClose }: {
  accountId: string; initial: Profile; onSaved: (data: Profile) => void; onReload: () => Promise<boolean>; onClose: () => void;
}) {
  const [draft, setDraft] = useState(() => initialFields(initial));
  const [message, setMessage] = useState<{ text: string; conflict?: boolean } | null>(null);
  const [closing, setClosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const provinces = useAreas(accountId);
  const wards = useAreas(accountId, draft.provinceCode);
  const clean = normalized(draft);
  const dirty = Object.keys(clean).some(key => clean[key as keyof Fields] !== initial[key as keyof Fields]);
  const blocker = useBlocker(dirty);
  const confirm = closing || (blocker.state === 'blocked' && !busy);
  function resume() {
    setClosing(false);
    blocker.reset?.();
  }
  function discard() {
    if (blocker.state === 'blocked') blocker.proceed();
    else onClose();
  }
  const hasInput = Boolean(draft.phone?.trim());
  const phoneValid = !hasInput || phonePattern.test(trim(draft.phone!).replace(/[ .-]/gu, ''));
  const safeText = /^[^\p{Cc}]*$/u;
  const valid = Boolean(clean.name) && clean.name.length <= 150 && (clean.addressLine?.length ?? 0) <= 500
    && safeText.test(clean.name) && safeText.test(clean.addressLine ?? '') && phoneValid;
  const discardButton = useRef<HTMLButtonElement>(null);
  const ignoreButton = useRef<HTMLButtonElement>(null);
  const restoring = useRef(false);
  useEffect(() => {
    if (confirm) {
      restoring.current = true;
      discardButton.current?.focus();
    } else if (restoring.current) {
      ignoreButton.current?.focus();
    }
  }, [confirm]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  function close() {
    if (inFlight.current) return;
    if (dirty) setClosing(true);
    else onClose();
  }
  function change<K extends keyof Fields>(key: K, value: Fields[K]) {
    setDraft(previous => ({ ...previous, [key]: value,
      ...(key === 'provinceCode' && previous.provinceCode !== value ? { wardCode: null } : {}) }));
    setMessage(previous => previous?.conflict ? previous : null);
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!valid || !dirty || confirm || inFlight.current || message?.conflict) return;
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const { data, error, response } = await api.PATCH(profilePath, { body: { ...clean, expectedVersion: initial.version } });
      if (!data) {
        setMessage({ text: error?.detail ?? 'Không lưu được thông tin. Vui lòng thử lại.', conflict: response.status === 409 });
        return;
      }
      onSaved(data);
      onClose();
    } catch { setMessage({ text: 'Mất kết nối. Nội dung đang nhập vẫn được giữ, hãy thử lại.' }); }
    finally { inFlight.current = false; setBusy(false); }
  }
  async function replaceDraft() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      if (await onReload()) onClose();
      else setMessage({ text: 'Chưa tải được bản mới. Nội dung đang nhập vẫn được giữ.', conflict: true });
    } catch { setMessage({ text: 'Chưa tải được bản mới. Nội dung đang nhập vẫn được giữ.', conflict: true }); }
    finally { inFlight.current = false; setBusy(false); }
  }
  return <Dialog.Portal>
    <Dialog.Overlay className="dialog-overlay" />
    <Dialog.Content className="dialog-content store-profile-dialog" onEscapeKeyDown={event => {
      event.preventDefault();
      if (confirm) resume();
      else close();
    }} onPointerDownOutside={event => { event.preventDefault(); close(); }}>
      <Dialog.Title>Chỉnh sửa thông tin cửa hàng</Dialog.Title>
      <Dialog.Description className="dialog-description">Thông tin liên hệ cửa hàng không thay đổi tài khoản đăng nhập.</Dialog.Description>
      <form className="work-form" onSubmit={event => void save(event)}>
        <fieldset disabled={busy || confirm}>
          <label className="field">Tên cửa hàng
            <input required maxLength={150} value={draft.name} onChange={e => change('name', e.target.value)} />
          </label>
          <label className="field">Số điện thoại
            <input type="tel" maxLength={32} value={draft.phone ?? ''} onChange={e => change('phone', e.target.value)}
              aria-invalid={!phoneValid} aria-describedby="store-phone-help" />
            <small id="store-phone-help" className="work-hint">Không bắt buộc. Nhập số Việt Nam bắt đầu bằng 0 hoặc +84.</small>
          </label>
          <label className="field">Địa chỉ chi tiết
            <input maxLength={500} value={draft.addressLine ?? ''} onChange={e => change('addressLine', e.target.value)} />
          </label>
          <AreaPicker title="Tỉnh/Thành phố" value={draft.provinceCode} change={code => change('provinceCode', code)} query={provinces} />
          <AreaPicker key={draft.provinceCode ?? ''} title="Phường/Xã" value={draft.wardCode} change={code => change('wardCode', code)}
            query={wards} disabled={!draft.provinceCode} />
        </fieldset>
        {confirm ? <section aria-label="Xác nhận bỏ thay đổi" className="store-profile-confirm">
          <p>Bỏ các thay đổi chưa lưu?</p>
          <div className="actions">
            <button ref={discardButton} type="button" className="button secondary" onClick={resume}>Tiếp tục chỉnh sửa</button>
            <button type="button" className="button" onClick={discard}>Bỏ thay đổi</button>
          </div>
        </section> : <div className="dialog-foot">
          {message && <p role="alert" className="status-error">{message.text}</p>}
          {message?.conflict && <button type="button" className="button secondary" disabled={busy}
            onClick={() => void replaceDraft()}>Tải bản mới và bỏ nháp</button>}
          <button ref={ignoreButton} type="button" className="button secondary" disabled={busy} onClick={close}>Bỏ qua</button>
          <button type="submit" className="button" disabled={!dirty || !valid || busy || message?.conflict}>{busy ? 'Đang xử lý…' : 'Lưu'}</button>
        </div>}
      </form>
    </Dialog.Content>
  </Dialog.Portal>;
}

export function StoreProfileSettings({ accountId }: { accountId: string }) {
  const queryKey = ['store-profile', accountId] as const;
  const profile = useQuery({ queryKey, queryFn: ({ signal }) => readProfile(signal), retry: false });
  const cache = useQueryClient();
  const data = profile.data;
  async function reloadProfile() {
    const result = await profile.refetch();
    return result.isSuccess ? result.data : undefined;
  }
  const [editing, setEditing] = useState<Profile>();
  const [saved, setSaved] = useState(false);
  const provinces = useAreas(accountId);
  const wards = useAreas(accountId, data?.provinceCode ?? null);
  const name = (code: string | null | undefined, items?: { code: string; name: string }[]) =>
    code ? items?.find(item => item.code === code)?.name ?? ('Mã ' + code) : 'Chưa có';
  return <div className="goods-settings-layout">
    <SettingsSidebar label="Thiết lập" />
    <article className="settings-cards"><h1 className="sr-only">Thông tin cửa hàng</h1>
      {!data && (profile.isPending ? <p role="status">Đang tải hồ sơ…</p> : <p role="alert">{profile.error?.message}{' '}
        <button type="button" className="button secondary" onClick={() => void profile.refetch()}>Thử lại</button>
      </p>)}
      {saved && <p className="settings-done" role="status">Đã lưu thông tin cửa hàng.</p>}
      {data && <SettingsCard titleId="store-contact" title="Hồ sơ cửa hàng" end={<Dialog.Root open={Boolean(editing)} onOpenChange={open => { if (open) { setSaved(false); setEditing(data); } }}>
          <Dialog.Trigger asChild><button type="button" className="button secondary">Chỉnh sửa</button></Dialog.Trigger>
          {editing && <ProfileEditor accountId={accountId} initial={editing}
            onSaved={profile => { cache.setQueryData(queryKey, profile); setSaved(true); }}
            onReload={async () => Boolean(await reloadProfile())} onClose={() => setEditing(undefined)} />}
        </Dialog.Root>}>
        <SettingsRow name="Tên cửa hàng">{data.name}</SettingsRow>
        <SettingsRow name="Số điện thoại">{data.phone ?? 'Chưa có'}</SettingsRow>
        <SettingsRow name="Địa chỉ chi tiết">{data.addressLine ?? 'Chưa có'}</SettingsRow>
        <SettingsRow name="Tỉnh/Thành phố">{name(data.provinceCode, provinces.data)}</SettingsRow>
        <SettingsRow name="Phường/Xã">{name(data.wardCode, wards.data)}</SettingsRow>
        <SettingsRow name="Quốc gia">Việt Nam</SettingsRow>
        <SettingsRow name="Địa chỉ truy cập">{data.accessUrl}</SettingsRow>
      </SettingsCard>}
      {data && <StoreLogoEditor profile={data} onSaved={next => cache.setQueryData(queryKey, next)} onReload={reloadProfile} />}
    </article>
  </div>;
}
