import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';

type Input = components['schemas']['CatalogExportInput'];
type Format = Input['format'];
type DownloadResponse = { data?: unknown; error?: { detail?: string }; response: Response };

export function ProductCatalogExport({ filters }: { filters: Input['filters'] }) {
  return <TableExport title="Xuất danh sách hàng hóa"
    description="Xuất tất cả SKU khớp bộ lọc, theo các cột đang bật và quyền xem của bạn. Tối đa 50.000 dòng."
    prefix="HangHoa_TongQuan" success="Đã tạo tệp danh sách hàng hóa."
    request={format => api.POST('/api/v1/product-catalog/export', { body: { format, filters }, parseAs: 'blob' })} />;
}

export function StockLedgerExport({ productId, sku }: { productId: string; sku: string }) {
  return <TableExport title="Xuất Thẻ kho"
    description={'Xuất toàn bộ lịch sử của SKU ' + sku + ', theo quyền xem của bạn. Tối đa 50.000 dòng; vượt giới hạn sẽ không xuất tệp.'}
    prefix="TheKho_ChiTiet" success="Đã tạo tệp Thẻ kho."
    request={format => api.POST('/api/v1/products/{id}/stock-ledger/export', {
      params: { path: { id: productId } }, body: { format }, parseAs: 'blob',
    })} />;
}

export function TableExport({ title, description, prefix, success, request, disabled = false }: {
  title: string; description: string; prefix: 'HangHoa_TongQuan' | 'TheKho_ChiTiet' | 'NhaCungCap' | 'PhieuNhap_DanhSach' | 'TraHangNhap_DanhSach' | 'KhachHang' | 'VanDon' | 'SoQuy' | 'DatHang' | 'HoaDon' | 'TraHangBan' | 'TongQuanGiaoHang'; success: string; disabled?: boolean;
  request: (format: Format) => Promise<DownloadResponse>;
}) {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<Format>('xlsx');
  const [saved, setSaved] = useState('');
  const download = useMutation({
    mutationFn: async (chosen: Format) => {
      const { data, error, response } = await request(chosen);
      if (!(data instanceof Blob)) throw new Error(error?.detail ?? 'Không tạo được tệp xuất.');
      const name = /^attachment; filename="([A-Za-z0-9_]+_\d{8}-\d{4}\.(?:xlsx|csv))"$/u
        .exec(response.headers.get('content-disposition') ?? '')?.[1];
      const url = URL.createObjectURL(data);
      try {
        const link = document.createElement('a');
        link.href = url;
        link.download = name?.startsWith(prefix + '_') && name.endsWith('.' + chosen) ? name : prefix + '.' + chosen;
        document.body.append(link);
        link.click();
        link.remove();
      } finally { window.setTimeout(() => URL.revokeObjectURL(url), 2000); }
    },
    onSuccess: () => { setOpen(false); setSaved(success); },
  });
  return <>
    <Dialog.Root open={open} onOpenChange={value => {
      if (download.isPending) return;
      if (value) { download.reset(); setSaved(''); }
      setOpen(value);
    }}>
      <Dialog.Trigger asChild><button type="button" className="button secondary work-export" disabled={disabled}><ListToolbarIcon name="export" /> <span>Xuất file</span></button></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{description}</Dialog.Description>
          <form className="form-fields dialog-form" aria-busy={download.isPending} onSubmit={event => {
            event.preventDefault();
            if (!download.isPending) download.mutate(format);
          }}>
            <label className="field">Định dạng
              <select aria-label="Định dạng" value={format} disabled={download.isPending}
                onChange={event => setFormat(event.target.value === 'csv' ? 'csv' : 'xlsx')}>
                <option value="xlsx">Excel (.xlsx)</option><option value="csv">CSV (.csv)</option>
              </select>
            </label>
            {download.error && <p role="alert" className="status-error">{download.error.message}</p>}
            <div className="actions">
              <button type="submit" className="button" disabled={download.isPending}>{download.isPending ? 'Đang tạo tệp…' : 'Tải xuống'}</button>
              <Dialog.Close asChild><button type="button" className="button secondary" disabled={download.isPending}>Bỏ qua</button></Dialog.Close>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    {saved && <span role="status" className="sr-only">{saved}</span>}
  </>;
}