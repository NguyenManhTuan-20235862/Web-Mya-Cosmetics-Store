import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@mya/api-client';
import './product-images.css';

const maxImages = 5;
const maxBytes = 2 * 1024 * 1024;
export const productPhotoUrl = (id: string) => '/api/v1/product-images/' + encodeURIComponent(id);
const imageKey = (productId: string) => ['products', 'images', productId] as const;
type Photo = { id: string; url: string; draft?: boolean };
type Commands = { onChange: (ids: string[] | undefined) => void; onBusy: (busy: boolean) => void };

async function listImages(id: string, signal: AbortSignal) {
  const { data, error } = await api.GET('/api/v1/products/{id}/images', { params: { path: { id } }, signal });
  if (!data) throw new Error(error?.detail ?? 'Không tải được ảnh hàng hóa.');
  return data.map(row => ({ id: row.id, url: productPhotoUrl(row.id) }));
}

export function ProductPhotoIcon() {
  return <svg className="product-photo-icon" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="9.5" cy="8.5" r="2.25" opacity=".55" /><path d="m4 18 5-6 2.5 2.75L15 10l5 8z" />
  </svg>;
}

/** Ảnh đầu tiên của SKU, dùng ở bảng và kết quả tìm. */
export function ProductThumb({ productId }: { productId: string }) {
  const { data } = useQuery({ queryKey: imageKey(productId), queryFn: ({ signal }) => listImages(productId, signal), retry: false, staleTime: 60_000 });
  return <span className="product-thumb">{data?.[0] ? <img src={data[0].url} alt="" loading="lazy" /> : <ProductPhotoIcon />}</span>;
}

export function ProductPhotoGallery({ productId, name }: { productId: string; name: string }) {
  const { data, isError, refetch } = useQuery({ queryKey: imageKey(productId),
    queryFn: ({ signal }) => listImages(productId, signal), retry: false });
  if (isError) return <button type="button" className="button secondary" onClick={() => void refetch()}>Tải lại ảnh</button>;
  if (!data?.length) return <span className="product-photo-empty"><ProductPhotoIcon /><span className="sr-only">{data ? 'Chưa có ảnh' : 'Đang tải ảnh'}</span></span>;
  return <ul className="product-photo-gallery" aria-label="Ảnh hàng hóa">{data.map((photo, index) => <li key={photo.id}>
    <a href={photo.url} target="_blank" rel="noreferrer"><img src={photo.url}
      alt={'Ảnh ' + (index + 1) + ' của ' + name} loading="lazy" /></a>
  </li>)}</ul>;
}

export function ExistingProductPhotos({ productId, ...commands }: Commands & { productId: string }) {
  const query = useQuery({ queryKey: imageKey(productId), queryFn: ({ signal }) => listImages(productId, signal), retry: false });
  if (query.isPending) return <p>Đang tải ảnh hàng hóa…</p>;
  if (query.isError) return <p>Không tải được ảnh. <button type="button" className="button secondary"
    onClick={() => void query.refetch()}>Thử tải lại ảnh</button></p>;
  return <ProductPhotoEditor original={query.data} {...commands} />;
}

export function ProductPhotoEditor({ original = [], onChange, onBusy, label = 'Ảnh hàng hóa' }: Commands & {
  original?: Photo[]; label?: string;
}) {
  const [initial] = useState(() => original.map(row => row.id));
  const [photos, setPhotos] = useState<Photo[]>(original);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const objects = urls.current;
    return () => { for (const url of objects) URL.revokeObjectURL(url); objects.clear(); };
  }, []);
  function change(next: Photo[]) {
    setPhotos(next);
    const ids = next.map(row => row.id);
    onChange(ids.length === initial.length && initial.every((id, i) => ids[i] === id) ? undefined : ids);
  }
  async function add(files: File[]) {
    if (busy || !files.length) return;
    if (photos.length + files.length > maxImages) { setError('Mỗi SKU chỉ được lưu tối đa 5 ảnh.'); return; }
    if (files.some(file => file.size > maxBytes)) { setError('Mỗi ảnh không được vượt quá 2 MB.'); return; }
    setError('');
    onBusy(true);
    setBusy(true);
    const next = [...photos];
    try {
      for (const file of files) {
        const { data, error } = await api.POST('/api/v1/product-image-uploads', {
          body: '', bodySerializer: () => file, headers: { 'content-type': 'application/octet-stream' },
        });
        if (!data) throw new Error(error?.detail ?? 'Không thêm được ảnh.');
        const url = URL.createObjectURL(file);
        urls.current.add(url);
        next.push({ id: data.id, url, draft: true });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thêm được ảnh.');
    } finally {
      change(next);
      setBusy(false);
      onBusy(false);
    }
  }
  function move(from: number, to: number) {
    const next = [...photos];
    [next[from], next[to]] = [next[to]!, next[from]!];
    change(next);
  }
  function remove(photo: Photo) {
    if (photo.draft) {
      URL.revokeObjectURL(photo.url);
      urls.current.delete(photo.url);
      void api.DELETE('/api/v1/product-image-uploads/{id}', { params: { path: { id: photo.id } } }).catch(() => undefined);
    }
    change(photos.filter(row => row.id !== photo.id));
    setError('');
  }
  return <fieldset className="product-photo-section" aria-busy={busy}>
    <legend>{label}</legend>
    <p className="dialog-description">JPEG, PNG hoặc WebP. Tối đa 5 ảnh, 2 MB mỗi ảnh.</p>
    {photos.length > 0 && <ol className="product-photo-list">{photos.map((photo, index) => <li key={photo.id}>
      <img src={photo.url} alt={'Ảnh ' + (index + 1)} />
      <div className="product-photo-actions">
        <button type="button" className="button secondary" aria-label={'Đưa ảnh ' + (index + 1) + ' lên trước'}
          disabled={busy || index === 0} onClick={() => move(index, index - 1)}>←</button>
        <button type="button" className="button secondary" aria-label={'Đưa ảnh ' + (index + 1) + ' xuống sau'}
          disabled={busy || index === photos.length - 1} onClick={() => move(index, index + 1)}>→</button>
        <button type="button" className="button secondary" aria-label={'Bỏ ảnh ' + (index + 1)}
          disabled={busy} onClick={() => remove(photo)}>Bỏ</button>
      </div>
    </li>)}</ol>}
    <label className="button secondary file-button">Thêm ảnh<input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" multiple
      disabled={busy || photos.length === maxImages} onChange={event => {
        const files = Array.from(event.currentTarget.files ?? []);
        event.currentTarget.value = '';
        void add(files);
      }} /></label>
    {busy && <p role="status">Đang tải ảnh…</p>}
    {error && <p className="status-error" role="alert">{error}</p>}
  </fieldset>;
}
