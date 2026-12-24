import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import {useQuery} from '@tanstack/react-query';
import {Link,useParams} from 'react-router';
import {api} from '@mya/api-client';
import {formatVnd} from '../cashbook/cashbook-request.js';
import './invoice-print.css';

export const invoicePrintPath='/orders/invoices/:id/print/:format';
const stamp=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
export function InvoicePrint() {
  const {id,format}=useParams();
  const valid=format==='k80'||format==='a4';
  const query=useQuery({queryKey:['invoice',id],enabled:!!id&&valid,queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/invoices/{id}',{signal,params:{path:{id:id!},query:{sourceKind:'POS'}}});
    if(!r.data) throw new Error(r.error?.detail??'Không đọc được hóa đơn để in.');
    return r.data;
  }});
  const invoice=query.data;
  return <main className="card invoice-print">
    <div className="invoice-print-controls"><Link to="/orders/invoices">Về danh sách</Link>{' '}
      {id&&valid&&invoice&&!query.error&&<PrintSnapshotLinks kind="POS_INVOICE" id={id} formats={[format==='k80'?'K80':'A4']} />}</div>
    {!valid&&<p role="alert">Mẫu in không hợp lệ.</p>}
    {query.error&&<p role="alert">{query.error.message}</p>}
    {valid&&query.isPending&&<p role="status">Đang tải hóa đơn…</p>}
    {valid&&invoice&&!query.error&&<article className={format==='k80'?'invoice-sheet invoice-sheet-k80':'invoice-sheet invoice-sheet-a4'}>
      <p>Chỉ xem thông tin, không phải bản PDF đã lưu.</p><header><h1>{invoice.store?.name??'Mya Cosmetics Store'}</h1>
        {invoice.store?.address&&<p>{invoice.store.address}</p>}{invoice.store?.phone&&<p>{invoice.store.phone}</p>}</header>
      <h2>Hóa đơn bán hàng {invoice.code}</h2>
      <p>Ghi nhận: {stamp.format(new Date(invoice.completedAt))}</p>
      <p>Khách: {invoice.customerName??'Không có hồ sơ khách'}</p>
      {invoice.bookingCode&&<p>Phiếu đặt: {invoice.bookingCode}</p>}
      {invoice.priceListName&&<p>Bảng giá: {invoice.priceListName}</p>}
      <table><thead><tr><th scope="col">Hàng hóa</th><th scope="col">SL</th><th scope="col">Đơn giá</th><th scope="col">Thành tiền</th></tr></thead>
      <tbody>{invoice.lines.map(l=><tr key={l.id}><td>{l.sku}<br/>{l.name}</td><td>{l.quantity} {l.unitName}</td>
        <td>{formatVnd(l.unitPriceVnd)}</td><td>{formatVnd(l.netVnd??String(BigInt(l.unitPriceVnd)*BigInt(l.quantity)))}</td></tr>)}</tbody></table>
      <p><strong>Tổng tiền: {formatVnd(invoice.totalVnd)}</strong></p>
      {invoice.receivableVnd&&<p>Còn phải thu theo hóa đơn: {formatVnd(invoice.receivableVnd)}</p>}
      <small>Không phải hóa đơn điện tử thuế.</small></article>}
  </main>;
}
