import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@mya/api-client';
import { formatVnd } from './cashbook-request.js';

type Check='brokenTransfers'|'brokenReversals'|'brokenDeposits'|'brokenInvoices'|'brokenSalesReturns'|'inactiveNonzero';
const checks:Record<Check,string>={brokenTransfers:'Chuyển quỹ thiếu hoặc lệch vế',brokenReversals:'Phiếu hủy không khớp phiếu gốc',brokenDeposits:'Tiền cọc hoặc phân bổ không khớp',
  brokenInvoices:'Hóa đơn có cọc lệch số thực thu',brokenSalesReturns:'Trả hàng bán lệch tiền hoặc công nợ',inactiveNonzero:'Quỹ ngừng còn số dư'};
/** Nút đối soát nằm ở dải số quỹ, kết quả mở thành khối riêng phía trên danh sách. */
export function useCashReconciliation() {
  const [shown,setShown]=useState(false);
  const report=useQuery({queryKey:['cashbook','reconciliation'],enabled:false,queryFn:async()=>{
    const r=await api.GET('/api/v1/cashbook/reconciliation');
    if(!r.data)throw new Error(r.error?.detail??'Không đối soát được Sổ quỹ.');
    return r.data;
  }});
  const found=report.data?(Object.keys(checks) as Check[]).filter(key=>report.data.checks[key]>0):[];
  const button=<button className="button secondary" type="button" disabled={report.isFetching} onClick={()=>{setShown(true);void report.refetch();}}>
      {report.isFetching?'Đang đối soát…':'Đối soát nội bộ'}
    </button>;
  const result=shown&&(report.error||report.data)&&<section className="cash-report" aria-label="Đối soát Sổ quỹ">
      {report.error?<p role="alert">{report.error.message}</p>:report.data&&<div role="status">
        <p><strong>{report.data.ok?'Không thấy lệch':'Phát hiện khoản cần đối chiếu'}</strong> · Cọc còn giữ ở phiếu đã hủy: {formatVnd(report.data.retainedDepositVnd)}</p>
        {found.length>0&&<ul>{found.map(key=><li key={key}>{checks[key]}: {report.data.checks[key]}</li>)}</ul>}
        <p className="work-hint">Đã kiểm chuyển quỹ, phiếu hủy, tiền cọc, hóa đơn, trả hàng và quỹ ngừng. Không xác minh số dư ngân hàng, không ghi thêm phiếu.</p>
      </div>}
      <button className="button secondary" type="button" onClick={()=>setShown(false)}>Đóng kết quả</button>
    </section>;
  return {button,result};
}
