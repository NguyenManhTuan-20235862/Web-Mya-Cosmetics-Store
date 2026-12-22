import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { GoodsSettingsLink } from '../attributes/GoodsSettingsNav.js';
import { goodsUnitsPath } from '../units/unit-catalog.js';
import { listPriceLists, priceListKey } from './PriceListPicker.js';
import { PriceListItems } from './PriceListItems.js';
import { initialDraft, initialFormula, PriceFormulaFields } from './PriceFormula.js';

export const priceSettingsPath='/settings/goods/price-lists';
const localTime = (value: string) => value ? new Date(value + '+07:00').toISOString() : undefined;
const time = new Intl.DateTimeFormat('vi-VN', { dateStyle:'short', timeStyle:'short', timeZone:'Asia/Ho_Chi_Minh' });
export function PriceListSettings() {
  const [selectedId,setSelectedId]=useState('');
  const [name,setName]=useState('');
  const [active,setActive]=useState(false);
  const [start,setStart]=useState('');
  const [end,setEnd]=useState('');
  const [withFormula,setWithFormula]=useState(false);
  const [formulaDraft,setFormulaDraft]=useState(initialDraft);
  const formula=initialFormula(formulaDraft);
  const cache=useQueryClient();
  const lists=useQuery({ queryKey:[...priceListKey,'all'],queryFn:({signal})=>listPriceLists(false,signal) });
  const selected=lists.data?.find(row=>row.id===selectedId);
  const add=useMutation({
    mutationFn:async()=>{
      const startsAt=localTime(start),endsAt=localTime(end);
      const body: components['schemas']['CreateSalePriceList']={ name, active,
        ...(startsAt?{startsAt}:{}),...(endsAt?{endsAt}:{}),...(withFormula&&formula?{formula}:{}) };
      const {data,error}=await api.POST('/api/v1/price-lists',{body});
      if(!data)throw new Error(error?.detail??'Không tạo được bảng giá.');
      return data;
    },
    onSuccess:async()=>{setName('');setStart('');setEnd('');setActive(false);setWithFormula(false);setFormulaDraft(initialDraft);await cache.invalidateQueries({queryKey:priceListKey});},
  });
  return <>
    <header className="page-heading"><h1>Thiết lập giá</h1><p>Quản lý bảng phụ. Giá bán chung vẫn được lưu trên hàng hóa và đơn vị bán.</p></header>
    <div className="actions"><GoodsSettingsLink /><Link to={goodsUnitsPath}>Đơn vị tính</Link></div>
    <section className="card">
      <h2>Tạo bảng giá phụ</h2>
      <form className="form-fields" onSubmit={event=>{event.preventDefault();if(name.trim()&&!add.isPending&&(!withFormula||formula))add.mutate();}}>
        <fieldset className="form-fields" disabled={add.isPending}>
          <label className="field">Tên bảng giá<input required maxLength={100} value={name} onChange={event=>setName(event.target.value)} /></label>
          <div className="form-row">
            <label className="field">Bắt đầu (giờ Việt Nam)<input type="datetime-local" value={start} onChange={event=>setStart(event.target.value)} /></label>
            <label className="field">Kết thúc (giờ Việt Nam)<input type="datetime-local" value={end} onChange={event=>setEnd(event.target.value)} /></label>
          </div>
          <p className="dialog-description">Bỏ trống thời gian để dùng mặc định: bắt đầu lúc tạo, kết thúc một năm sau thời điểm bắt đầu.</p>
          <label><input type="checkbox" checked={active} onChange={event=>setActive(event.target.checked)} /> Áp dụng</label>
          <label><input type="checkbox" checked={withFormula} onChange={event=>setWithFormula(event.target.checked)} /> Dùng công thức khởi tạo</label>
          {withFormula && <><p>Bảng mới vẫn rỗng. Công thức chỉ tính khi thêm hàng hóa.</p><PriceFormulaFields creation draft={formulaDraft} change={setFormulaDraft} lists={lists.data??[]} /></>}
          <div className="actions"><button className="button" type="submit" disabled={withFormula&&!formula}>{add.isPending?'Đang lưu…':'Tạo bảng giá'}</button></div>
        </fieldset>
      </form>
      {add.error && <p role="alert" className="status-error">{add.error.message}</p>}
    </section>
    <section className="card"><h2>Bảng giá phụ</h2>
      {lists.isPending && <p role="status">Đang tải bảng giá…</p>}
      {lists.error && <p role="alert" className="status-error">{lists.error.message}</p>}
      {lists.data?.length===0 && <p>Chưa có bảng giá phụ.</p>}
      {!!lists.data?.length && <div className="table-scroll"><table className="data-table">
        <thead><tr><th scope="col">Tên bảng</th><th scope="col">Bắt đầu</th><th scope="col">Kết thúc</th><th scope="col">Trạng thái</th><th scope="col">Mặt hàng</th></tr></thead>
        <tbody>{lists.data.map(row=><tr key={row.id}>
          <th scope="row">{row.name}</th><td>{time.format(new Date(row.startsAt))}</td><td>{time.format(new Date(row.endsAt))}</td>
          <td>{!row.active?'Chưa áp dụng':Date.now()>=Date.parse(row.endsAt)?'Hết hiệu lực':Date.now()<Date.parse(row.startsAt)?'Chưa đến hiệu lực':'Đang áp dụng'}</td>
          <td><button className="button secondary" type="button" aria-pressed={selectedId===row.id}
            onClick={()=>setSelectedId(selectedId===row.id?'':row.id)}>{selectedId===row.id?'Đóng mặt hàng':'Xem mặt hàng'}</button></td>
        </tr>)}</tbody>
      </table></div>}
    </section>
    {selected && <PriceListItems key={selected.id} list={selected} />}
  </>;
}
