import { stocktakeHref } from './stocktake-navigation.js';
import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { api, type components } from '@mya/api-client';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { MoneyInput } from '../../app/MoneyInput.js';
import { formatStocktakeVnd, stocktakeNumber } from './StocktakeDirectory.js';

type Detail = components['schemas']['StocktakeDetail'];
type Cost = { productId: string; unitCost: string };
const issues = {
  UNCOUNTED: 'Chưa đếm',
  RECOUNT: 'Tồn đã thay đổi, cần kiểm đếm lại',
  UNIT_CHANGED: 'Đơn vị cơ bản đã thay đổi',
  COST_REQUIRED: 'Thiếu giá vốn đầu tiên',
  COST_INVALID: 'Giá vốn không áp dụng được',
} as const;

/** Hàng nút cuối chi tiết: Hủy và các nút phụ bên trái, Cân bằng kho cùng nhóm `end` bên phải. */
export function StocktakeFinalize({ draft, accountId, children, end }: { draft: Detail; accountId: string; children?: ReactNode; end?: ReactNode }) {
  const [params, setParams] = useSearchParams();
  const cache = useQueryClient();
  const [mode, setMode] = useState<'balance' | 'cancel' | null>(() => params.get('balance') === '1' && draft.canBalance ? 'balance' : null);
  /** Phiếu lưu bằng nút Hoàn thành mang theo `balance=1` để mở sẵn hộp xác nhận; đóng hộp thì bỏ. */
  function close() {
    setMode(null);
    if (params.has('balance')) setParams(previous => { const next = new URLSearchParams(previous); next.delete('balance'); return next; }, { replace: true });
  }
  const [reason, setReason] = useState('');
  const [costs, setCosts] = useState<Record<string, string>>({});
  const [usedCosts, setUsedCosts] = useState<Cost[]>([]);
  const [operationId, setOperationId] = useState(() => crypto.randomUUID());
  const costsInput = Object.entries(costs).filter(([, amount]) => amount.trim()).map(([productId, amount]) =>
    ({ productId, unitCost: amount.trim().replace(',', '.') }));
  const costDirty = JSON.stringify(costsInput) !== JSON.stringify(usedCosts);
  const preview = useQuery({
    queryKey: ['stocktake-preview', accountId, draft.id, draft.version, operationId, usedCosts],
    enabled: mode === 'balance' && draft.canBalance,
    retry: false,
    queryFn: async ({ signal }) => {
      const { data, error } = await api.POST('/api/v1/stocktakes/{id}/balance-preview', {
        params: { path: { id: draft.id } }, body: { expectedVersion: draft.version, initialCosts: usedCosts }, signal,
      });
      if (!data) throw new Error(error?.detail ?? 'Không xem trước được chênh lệch.');
      return data;
    },
  });
  const save = useMutation({
    mutationFn: async (action: 'balance' | 'cancel') => {
      const params = { path: { id: draft.id } };
      const previewToken = preview.data?.previewToken;
      if (action === 'balance' && (!previewToken || !preview.data?.canBalance || preview.isFetching || costDirty)) {
        throw new Error('Hãy xem trước chênh lệch trước khi cân bằng.');
      }
      const result = action === 'balance'
        ? await api.POST('/api/v1/stocktakes/{id}/balance', { params,
          body: { initialCosts: usedCosts, expectedVersion: draft.version, operationId,
            previewToken: previewToken! } })
        : await api.POST('/api/v1/stocktakes/{id}/cancel', { params,
          body: { reason: reason.trim(), expectedVersion: draft.version, operationId } });
      if (!result.data) throw new Error(result.error?.detail ?? 'Không xử lý được phiếu kiểm kho.');
      return result.data;
    },
    onSuccess: data => {
      cache.setQueryData(['stocktake-draft', accountId, data.id], data);
      for (const queryKey of [['stocktakes', accountId], ['stock-balance-cost'], ['ledger'], ['products'], ['dashboard']]) {
        void cache.invalidateQueries({ queryKey });
      }
      close();
    },
  });
  function start(next: 'balance' | 'cancel') {
    save.reset();
    setUsedCosts([]);
    setCosts({});
    setReason('');
    setOperationId(crypto.randomUUID());
    setMode(next);
  }
  const recount = preview.data?.lines.filter(line => line.issue === 'RECOUNT' || line.issue === 'UNIT_CHANGED') ?? [];
  const costing = preview.data?.lines.filter(line => line.requiresInitialCost || line.issue === 'COST_INVALID' || Object.hasOwn(costs, line.productId)) ?? [];
  const canSubmit = !!preview.data?.canBalance && !!preview.data.previewToken && !preview.isFetching && !costDirty;
  return <Dialog.Root open={mode !== null} onOpenChange={open => { if (!open && !save.isPending) close(); }}>
    <div className="work-detail-actions stocktake-detail-foot">
      {draft.canCancel && <button type="button" className="button secondary" data-stocktake-cancel onClick={() => start('cancel')}><ListToolbarIcon name="trash" /> Hủy</button>}
      {children}
      <div className="stocktake-foot-end">
        {draft.canBalance && <button type="button" className="button" data-stocktake-balance onClick={() => start('balance')}><ListToolbarIcon name="check" /> Cân bằng kho</button>}
        {end}
      </div>
    </div>
    {mode && <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content
      className="dialog-content stocktake-confirm" onCloseAutoFocus={event => {
        event.preventDefault();
        document.querySelector<HTMLButtonElement>(mode === 'balance' ? '[data-stocktake-balance]' : '[data-stocktake-cancel]')?.focus();
      }}>
      <Dialog.Title>{mode === 'balance' ? 'Xác nhận cân bằng kho' : 'Xác nhận hủy phiếu tạm'}</Dialog.Title>
      <Dialog.Description>{mode === 'balance'
        ? 'Khi xác nhận, tồn kho sẽ đổi theo số thực tế. Phiếu đã cân bằng không được hủy.'
        : 'Hủy không thay đổi tồn kho. Phiếu vẫn được lưu để đối chiếu.'}</Dialog.Description>
      <form className="stocktake-stack" aria-busy={save.isPending} onSubmit={event => {
        event.preventDefault();
        if (save.isPending) return;
        if (mode === 'cancel') { if (reason.trim()) save.mutate(mode); }
        else if (costDirty) { save.reset(); setUsedCosts(costsInput); }
        else if (canSubmit) save.mutate(mode);
      }}>
        {mode === 'balance' ? <>
          {preview.isPending && <p role="status">Đang kiểm tra tồn hiện tại…</p>}
          {preview.isError && <p className="status-error" role="alert">{preview.error.message}</p>}
          {preview.data && <>
            <p>SL lệch tăng: {stocktakeNumber.format(preview.data.totalIncrease)} · SL lệch giảm: {stocktakeNumber.format(preview.data.totalDecrease)}
              {' · Tổng chênh lệch: '}{stocktakeNumber.format(preview.data.netDelta)}</p>
            <p>Giá trị lệch: {preview.data.valueVnd === null ? '—' : formatStocktakeVnd(preview.data.valueVnd)}</p>
            {preview.data.reason && <p className="status-error" role="alert">{preview.data.reason}</p>}
            {preview.data.lines.some(line => line.issue) && <ul className="stocktake-issues">
              {preview.data.lines.filter(line => line.issue).map(line => <li key={line.productId}>
                {line.sku}: {line.issue ? issues[line.issue] : ''}
                {line.issue === 'RECOUNT' && ' (' + stocktakeNumber.format(line.onHand) + ' → ' + stocktakeNumber.format(line.currentOnHand) + ' ' + line.unit + ')'}
              </li>)}
            </ul>}
            {draft.canEdit && (recount.length > 0 || preview.data.lines.some(line => line.issue === 'UNCOUNTED')) &&
              <Link className="button secondary stocktake-recount" to={stocktakeHref(params,{edit:draft.id,...(recount[0]?{recount:recount[0].sku}:{})})}>Quay lại phiếu để kiểm đếm</Link>}
            {costing.length > 0 && <fieldset className="stocktake-costs" disabled={save.isPending}>
              <legend>Nhập giá vốn cho SKU tăng tồn chưa có giá vốn</legend>
              <p>Chỉ nhập 0 khi có căn cứ SKU thực sự không có chi phí.</p>
              {costing.map(row => <label key={row.productId} className="field">Giá vốn ban đầu {row.sku}
                <MoneyInput maxDigits={12} decimals={6}
                  value={costs[row.productId] ?? ''} onValueChange={value => setCosts(old => ({ ...old, [row.productId]: value }))} />
              </label>)}
            </fieldset>}
          </>}
        </> : <label className="field">Lý do hủy
          <textarea required maxLength={1000} disabled={save.isPending} value={reason} onChange={event => setReason(event.target.value)} />
        </label>}
        {save.error && <p className="status-error" role="alert">{save.error.message}</p>}
        <div className="dialog-foot">
          <Dialog.Close asChild><button type="button" className="button secondary" disabled={save.isPending}>Bỏ qua</button></Dialog.Close>
          {mode === 'balance' && !preview.isFetching && (preview.isError || save.isError) &&
            <button className="button secondary" type="button" disabled={save.isPending}
              onClick={() => { save.reset(); void preview.refetch(); }}>Cập nhật xem trước</button>}
          <button type="submit" className={'button' + (mode === 'cancel' ? ' danger' : '')} disabled={save.isPending || (mode === 'cancel'
            ? !reason.trim() : preview.isFetching || (!costDirty && !canSubmit))}>
            {save.isPending ? 'Đang xử lý…' : mode === 'cancel' ? 'Xác nhận hủy' : costDirty ? 'Tính lại chênh lệch' : 'Xác nhận cân bằng'}
          </button>
        </div>
      </form>
    </Dialog.Content></Dialog.Portal>}
  </Dialog.Root>;
}
