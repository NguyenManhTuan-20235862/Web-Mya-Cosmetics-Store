import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { formatVnd } from '../../shared/vnd-format.js';
import { initialDraft, manualFormula, PriceFormulaFields } from './PriceFormula.js';
import { returnFocus } from '../../app/return-focus.js';

export type PriceOperationTarget = components['schemas']['PriceOperationTarget'];
export type PriceAction = 'add' | 'formula';
type Input = components['schemas']['PriceOperation'];

/** Thêm hàng vào bảng, hoặc đặt giá theo công thức. Máy chủ tính giá trước; chỉ ghi khi bấm xác nhận. */
export function PriceOperationDialog({ list, action, target, q, close, done }: {
  list: components['schemas']['SalePriceList']; action: PriceAction; target: PriceOperationTarget;
  /** Từ khóa đang tìm: áp dụng cho cả bảng thì chỉ lấy hàng khớp từ khóa. */
  q: string; close: () => void; done: (count: number) => void;
}) {
  const [draft, setDraft] = useState(initialDraft);
  const [settled, setSettled] = useState(initialDraft);
  const [everyone, setEveryone] = useState(false);
  const [confirming, setConfirming] = useState(action === 'add');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(draft), 300);
    return () => window.clearTimeout(timer);
  }, [draft]);
  const formula = manualFormula(confirming ? draft : settled);
  const scope: PriceOperationTarget = confirming && everyone ? { kind: 'all', q, membership: 'member' } : target;
  const operation: Input | null = action === 'add' ? { action, target: scope } : formula ? { action, target: scope, formula } : null;
  const preview = useQuery({
    queryKey: ['price-operation-preview', list.id, operation], enabled: !!operation && !pending, gcTime: 0, retry: false,
    refetchOnWindowFocus: false, refetchOnReconnect: false,
    queryFn: async ({ signal }) => {
      const { data, error } = await api.POST('/api/v1/price-lists/{id}/operations/preview', { params: { path: { id: list.id } }, body: operation!, signal });
      if (!data) throw Error(error?.detail ?? 'Không tính được giá mới.');
      return { ...data, operation: operation! };
    },
  });
  const result = preview.data;
  const settling = !confirming && settled !== draft;
  async function apply() {
    if (!result || pending || preview.isFetching) return;
    setPending(true); setError('');
    try {
      const { data, error } = await api.POST('/api/v1/price-lists/{id}/operations/apply', {
        params: { path: { id: list.id } }, body: { operation: result.operation, token: result.token },
      });
      if (!data) throw Error(error?.detail ?? 'Không lưu được giá.');
      done(data.changed);
      close();
    } catch (e) {
      setError(e instanceof Error && !(e instanceof TypeError) ? e.message : 'Chưa xác nhận được kết quả. Xem lại giá trước khi thử lại.');
      setPending(false);
      void preview.refetch();
    }
  }
  const found = q ? 'khớp “' + q + '” ' : '';
  const ready = !!result && !preview.isFetching && !preview.error && !pending;
  const failure = error || (settling ? '' : preview.error?.message ?? '');
  return <Dialog.Root open onOpenChange={open => { if (!open && !pending) close(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content {...returnFocus} className="dialog-content price-operation">
        <Dialog.Title>{action === 'add' ? 'Thêm hàng vào bảng giá' : confirming ? 'Xác nhận' : 'Đặt giá theo công thức'}</Dialog.Title>
        <Dialog.Description className={confirming ? undefined : 'sr-only'}>
          {action === 'add' ? <>{target.kind === 'all' ? 'Thêm mọi hàng đang bán ' + found + 'chưa thuộc ' : 'Thêm hàng này vào '}<strong>{list.name}</strong>{', lấy giá theo '}
            {list.formula ? 'công thức của bảng' : 'giá chung'}. Giá đã có trong bảng giữ nguyên.</>
            : confirming ? <>Bạn có muốn cập nhật giá theo công thức cho hàng {found}trong <strong>{list.name}</strong> không?</>
              : 'Tính giá mới cho hàng trong ' + list.name}
        </Dialog.Description>
        {confirming ? <div className="price-operation-preview">
          {preview.isFetching ? <p role="status">Đang tính giá mới…</p> : result && <>
            <p role="status"><strong>{result.count} mặt hàng</strong> sẽ được {action === 'add' ? 'thêm' : 'cập nhật'}.</p>
            <div className="table-scroll" role="region" aria-label="Giá xem trước" tabIndex={0}>
              <table className="data-table"><thead><tr><th scope="col">Mã hàng / đơn vị</th><th scope="col" className="numeric">{action === 'add' ? 'Trong bảng' : 'Giá cũ'}</th><th scope="col" className="numeric">Giá mới</th></tr></thead>
                <tbody>{result.rows.map(row => <tr key={row.productId + '/' + row.unitId}>
                  <th scope="row">{row.sku} · {row.unitName}</th><td className="numeric">{row.beforePriceVnd === null ? '—' : formatVnd(row.beforePriceVnd, '')}</td>
                  <td className="numeric">{formatVnd(row.afterPriceVnd, '')}</td></tr>)}</tbody></table>
            </div>
            {result.count > result.rows.length && <p className="work-hint">Đang hiện {result.rows.length} dòng đầu.</p>}
          </>}
        </div> : <>
          <p className="price-operation-new">Giá mới <output>[{ready && !settling ? formatVnd(result.rows[0]?.afterPriceVnd, '') : '…'}]</output></p>
          <PriceFormulaFields draft={draft} change={next => { setDraft(next); setError(''); }} />
          <label className="work-choice"><input type="checkbox" checked={everyone} onChange={event => setEveryone(event.target.checked)} />
            <span>Áp dụng công thức này cho tất cả hàng {found}trong {list.name}</span></label>
          <p className="work-hint">Giá làm tròn đến đồng.{everyone && ' Không tính theo nhóm hàng, tồn kho và giá bán đang lọc.'}</p>
        </>}
        <div className="dialog-foot">
          {failure && <p className="status-error" role="alert">{failure}</p>}
          <button type="button" className="button secondary" disabled={pending} onClick={() => {
            if (action === 'formula' && confirming) { setError(''); setConfirming(false); } else close();
          }}>Bỏ qua</button>
          {confirming ? <button type="button" className="button" disabled={!ready} onClick={() => void apply()}>{pending ? 'Đang lưu…' : 'Đồng ý'}</button>
            : <button type="button" className="button" disabled={everyone ? !manualFormula(draft) : !ready || settling}
              onClick={() => { if (everyone) { setError(''); setConfirming(true); } else void apply(); }}>{pending ? 'Đang lưu…' : 'Xong'}</button>}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
