import { useQuery } from '@tanstack/react-query';
import { api } from '@mya/api-client';
import { formatVnd } from './cashbook-request.js';

export function CashbookReconciliation() {
  const report=useQuery({queryKey:['cashbook','reconciliation'],enabled:false,queryFn:async()=>{
    const r=await api.GET('/api/v1/cashbook/reconciliation');
    if(!r.data)throw new Error(r.error?.detail??'Không đối soát được Sổ quỹ.');
    return r.data;
  }});
  return <section className="cash-tool" aria-label="Đối soát Sổ quỹ">
    <button className="button secondary" type="button" disabled={report.isFetching} onClick={()=>void report.refetch()}>
      {report.isFetching?'Đang đối soát…':'Đối soát nội bộ'}
    </button>
    {report.error&&<p role="alert">{report.error.message}</p>}
    {report.data&&<div role="status">
      <p>{report.data.ok?'Không thấy lệch trong các kiểm tra dưới đây.':'Phát hiện khoản cần đối chiếu.'}</p>
      <ul><li>Chuyển quỹ thiếu hoặc lệch vế: {report.data.checks.brokenTransfers}</li>
        <li>Phiếu hủy không khớp phiếu gốc: {report.data.checks.brokenReversals}</li>
        <li>Tiền cọc hoặc phân bổ không khớp: {report.data.checks.brokenDeposits}</li>
        <li>Hóa đơn có cọc lệch số thực thu: {report.data.checks.brokenInvoices}</li>
        <li>Trả hàng bán lệch tiền hoặc công nợ: {report.data.checks.brokenSalesReturns}</li>
        <li>Quỹ ngừng còn số dư: {report.data.checks.inactiveNonzero}</li></ul>
      <p>Cọc còn giữ ở phiếu đã hủy: {formatVnd(report.data.retainedDepositVnd)}.</p>
      <p>Kết quả không xác minh số dư ngân hàng và không ghi thêm phiếu nào.</p>
    </div>}
  </section>;
}
