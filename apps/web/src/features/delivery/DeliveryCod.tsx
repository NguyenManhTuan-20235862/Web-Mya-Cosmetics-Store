import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Link} from 'react-router';
import {api} from '@mya/api-client';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {CodAccount,CodConfirm,codLimit,CodTable,CodTotals,useCodSettlement} from './cod-settlement.js';
export const deliveryCodPath='/orders/delivery/cod';
export function DeliveryCod() {
  const [term,search]=useState(''),cod=useCodSettlement();
  const options=useQuery({queryKey:['delivery-cod',term],queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/delivery/cod',{signal,params:{query:{q:term}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được vận đơn.');
    return r.data;
  }});
  return <div className="work-page cod-page">
    <header className="work-bar"><h1>Xác nhận COD thực nhận</h1>
      <div className="work-bar-actions"><Link className="button secondary" to="/orders/shipments">Vận đơn</Link><Link className="button secondary" to="/cashbook">Sổ quỹ</Link></div>
    </header>
    <div className="work-body">
      <section className="work-frame" aria-label="Vận đơn đối soát"><fieldset className="cod-lines" disabled={cod.locked}>
        <div className="cod-find">
          <label className="field">Tìm vận đơn cần thu<input value={term} maxLength={100} placeholder="Mã vận đơn hoặc hóa đơn" onChange={e=>search(e.target.value)}/></label>
          {options.isPending&&<p role="status">Đang tải vận đơn…</p>}
          {options.error&&<p role="alert">{options.error.message}</p>}
          {options.data?.shipments.length===0&&<p className="work-hint">Không tìm thấy vận đơn đã giao còn COD.</p>}
          {!!options.data?.shipments.length&&<ul className="cod-options">{options.data.shipments.map(s=>{
            const added=cod.entries.some(x=>x.shipment.id===s.id);
            return <li key={s.id}><button type="button" disabled={added||cod.entries.length>=codLimit} onClick={()=>cod.edit([...cod.entries,{shipment:s,net:'',fee:'0'}])}>
              <strong>{s.code}</strong><span>{s.invoiceCode}{BigInt(s.carrierDebtVnd??'0')>0n?' · Nợ hãng':''}</span>
              <span className="cod-remaining">Còn {formatVnd(s.remainingVnd)}</span><ListToolbarIcon name={added?'check':'plus'}/></button></li>;
          })}</ul>}
        </div>
        <div className="work-scroll" tabIndex={0} role="region" aria-label="Khoản COD ghi nhận">
          <CodTable cod={cod}/>
          {!cod.entries.length&&<p className="work-state">Chọn vận đơn ở trên để ghi số tiền đã nhận.</p>}
        </div>
      </fieldset></section>
      <aside className="work-filter cod-side" aria-label="Chứng từ đối soát">
        <fieldset disabled={cod.locked} className="cod-fields"><legend>Chứng từ đối soát</legend>
          <CodAccount cod={cod} accounts={options.data?.accounts}/><CodTotals cod={cod}/><CodConfirm cod={cod}/>
        </fieldset>
        {cod.error&&<p role="alert">{cod.error}</p>}{cod.message&&<p role="status" className="cod-done">{cod.message}</p>}
        <button type="button" className="button" disabled={cod.pending||(!cod.attempt&&!cod.valid)} onClick={()=>void cod.send()}>
          {cod.attempt?'Kiểm tra lại yêu cầu':'Ghi COD vào Sổ quỹ'}</button>
        <p className="work-hint">Chỉ ghi số đã vào quỹ và phí hãng thực tế đã trừ. Không chuyển tiền hoặc xác nhận thay ngân hàng.</p>
      </aside>
    </div>
  </div>;
}
