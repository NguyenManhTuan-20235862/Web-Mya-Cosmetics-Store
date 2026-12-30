import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@mya/api-client';
import { ReceiptDraftForm } from './ReceiptDraftForm.js';

export function Receipts({ accountId, canSelectSupplier, canCreateSupplier, canView, canCreate, canComplete, canPrint }: {
  accountId: string; canSelectSupplier: boolean; canCreateSupplier: boolean; canView: boolean; canCreate: boolean; canComplete: boolean; canPrint: boolean;
}) {
  const cache = useQueryClient();
  const [confirmation, setConfirmation] = useState<string>();
  const receipts = useQuery({
    queryKey: ['receipts'],
    enabled: canView,
    queryFn: async () => {
      const { data, error } = await api.GET('/api/v1/purchase-receipts');
      if (!data) throw new Error(error?.detail ?? 'Không tải được phiếu nhập');
      return data;
    },
    refetchInterval: query => query.state.data?.some(row => row.documentStatus === 'PENDING') ? 2000 : false,
  });
  const complete = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await api.POST('/api/v1/purchase-receipts/{id}/complete', { params: { path: { id } } });
      if (!data) throw new Error(error?.detail ?? 'Không hoàn thành được phiếu nhập');
      return data;
    },
    onSuccess: async () => {
      setConfirmation(undefined);
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['receipts'] }),
        cache.invalidateQueries({ queryKey: ['products'] }),
        cache.invalidateQueries({ queryKey: ['ledger'] }),
        cache.invalidateQueries({ queryKey: ['supplier-receipt-history'] }),
      ]);
    },
  });

  function cancelConfirmation() {
    complete.reset();
    setConfirmation(undefined);
  }

  return (
    <>
      <header className="page-heading"><h1>Nhập hàng</h1><p>Lập nhanh theo luồng cũ. <Link className="text-link" to="/warehouse/receipts">Quay về danh sách mới</Link></p></header>
      {canView && canCreate && <ReceiptDraftForm accountId={accountId} canSelectSupplier={canSelectSupplier} canCreateSupplier={canCreateSupplier} />}
      {canView && <section className="card">
        <h2>Danh sách phiếu nhập</h2>
        {receipts.isPending && <p role="status">Đang tải…</p>}
        {receipts.error && <p className="status-error" role="alert">{receipts.error.message}</p>}
        {receipts.data?.length === 0 && <p>Chưa có phiếu nhập.</p>}
        {!!receipts.data?.length && (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Mã phiếu</th>
                  <th scope="col">Nhà cung cấp</th>
                  <th scope="col">Ghi chú</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {receipts.data.map(row => (
                  <tr key={row.id}>
                    <td>{row.code}</td>
                    <td>{row.supplier}</td>
                    <td>{row.note}</td>
                    <td>{row.status === 'DRAFT' ? 'Phiếu tạm' : 'Đã nhập hàng'}</td>
                    <td>
                      {row.status === 'DRAFT' && canComplete && row.canComplete && (
                        confirmation === row.id ? (
                          <div className="actions">
                            <button type="button" className="button" disabled={complete.isPending}
                              onClick={() => complete.mutate(row.id)}>Xác nhận nhập kho</button>
                            <button type="button" className="button secondary" disabled={complete.isPending}
                              onClick={cancelConfirmation}>Quay lại</button>
                          </div>
                        ) : (
                          <button type="button" className="button secondary" disabled={complete.isPending}
                            onClick={() => setConfirmation(row.id)}>Hoàn thành</button>
                        )
                      )}
                      {canPrint && row.documentStatus === 'PENDING' && 'Đang tạo PDF'}
                      {canPrint && row.documentStatus === 'FAILED' && 'Tạo PDF thất bại'}
                      {canPrint && row.documentStatus === 'READY' && row.documentId && (
                        <a className="text-link" href={'/api/v1/documents/' + row.documentId + '/pdf'}
                          target="_blank" rel="noreferrer">Mở PDF</a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {complete.error && <p className="status-error" role="alert">{complete.error.message}</p>}
      </section>}
    </>
  );
}
