import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { WorkRetry } from '../../app/WorkSearch.js';
import { GoodsSettingsLink } from '../attributes/GoodsSettingsNav.js';
import { goodsUnitsPath } from '../units/unit-catalog.js';
import { listPriceLists, priceListKey } from './PriceListPicker.js';
import { PriceListItems } from './PriceListItems.js';
import { PriceMatrix } from './PriceMatrix.js';
import { initialDraft, initialFormula, PriceFormulaFields } from './PriceFormula.js';

import '../receiving/receipt-workspace.css';
import '../receiving/receipt-entry.css';
import './price-lists.css';

export const priceSettingsPath='/settings/goods/price-lists';
const localTime = (value: string) => value ? new Date(value + '+07:00').toISOString() : undefined;
const time = new Intl.DateTimeFormat('vi-VN', { dateStyle:'short', timeStyle:'short', timeZone:'Asia/Ho_Chi_Minh' });
export function PriceListSettings() {
  const [selectedId,setSelectedId]=useState('');
  const [matrixLists,setMatrixLists]=useState<string[]>([]);
  const [name,setName]=useState('');
  const [active,setActive]=useState(false);
  const [start,setStart]=useState('');
  const [end,setEnd]=useState('');
  const [creating,setCreating]=useState(false);
  const [created,setCreated]=useState('');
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
    onSuccess:async list=>{setCreated(list.name);setCreating(false);setName('');setStart('');setEnd('');setActive(false);setWithFormula(false);setFormulaDraft(initialDraft);await cache.invalidateQueries({queryKey:priceListKey});},
  });
  const state = (row: components['schemas']['SalePriceList']) => !row.active ? 'Chưa áp dụng' : Date.now() >= Date.parse(row.endsAt) ? 'Hết hiệu lực'
    : Date.now() < Date.parse(row.startsAt) ? 'Chưa đến hiệu lực' : 'Đang áp dụng';
  return <div className="work-page receipt-entry price-lists">
    <header className="work-bar"><h1>Thiết lập giá</h1>
      <p className="work-hint">Giá chung sửa ở Hàng hóa.</p>
      <div className="work-bar-actions"><Link className="button secondary" to={goodsUnitsPath}>Đơn vị tính</Link><GoodsSettingsLink />
        <Dialog.Root open={creating} onOpenChange={open=>{if(add.isPending)return;if(open){add.reset();setCreated('');}setCreating(open);}}>
          <Dialog.Trigger asChild><button type="button" className="button"><ListToolbarIcon name="plus" /> Tạo bảng giá</button></Dialog.Trigger>
          <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content price-list-dialog">
            <Dialog.Title>Tạo bảng giá phụ</Dialog.Title>
            <Dialog.Description className="dialog-description">Giá trong bảng phụ không đổi giá chung và giá website.</Dialog.Description>
            <form className="work-form" aria-label="Tạo bảng giá phụ"
              onSubmit={event=>{event.preventDefault();if(name.trim()&&!add.isPending&&(!withFormula||formula))add.mutate();}}>
              <fieldset disabled={add.isPending}>
                <label className="field">Tên bảng giá<input required maxLength={100} value={name} onChange={event=>setName(event.target.value)}/></label>
                <div className="work-fields">
                  <label className="field">Bắt đầu (giờ Việt Nam)<input type="datetime-local" value={start} onChange={event=>setStart(event.target.value)}/></label>
                  <label className="field">Kết thúc (giờ Việt Nam)<input type="datetime-local" value={end} onChange={event=>setEnd(event.target.value)}/></label>
                </div>
                <p className="work-hint">Bỏ trống thì bảng bắt đầu ngay và kết thúc sau một năm.</p>
                <label className="work-choice"><input type="checkbox" checked={active} onChange={event=>setActive(event.target.checked)}/> Áp dụng</label>
                <label className="work-choice"><input type="checkbox" checked={withFormula} onChange={event=>setWithFormula(event.target.checked)}/> Dùng công thức khởi tạo</label>
                {withFormula&&<><p className="work-hint">Bảng mới vẫn rỗng. Công thức chỉ tính khi thêm hàng hóa.</p>
                  <PriceFormulaFields creation draft={formulaDraft} change={setFormulaDraft} lists={lists.data??[]}/></>}
              </fieldset>
              <div className="dialog-foot">
                {add.error&&<p role="alert" className="status-error">{add.error.message}</p>}
                <Dialog.Close asChild><button type="button" className="button secondary" disabled={add.isPending}>Hủy</button></Dialog.Close>
                <button className="button" type="submit" disabled={add.isPending||withFormula&&!formula}>{add.isPending?'Đang lưu…':'Tạo bảng giá'}</button>
              </div>
            </form>
          </Dialog.Content></Dialog.Portal>
        </Dialog.Root>
      </div>
    </header>
    <div className="work-body">
      <div className="price-lists-main">
        <section className="work-frame price-lists-directory" aria-label="Bảng giá phụ">
          <p role="status" className={created?'work-notice':'sr-only'} data-tone="success">{created&&'Đã tạo bảng giá '+created+'.'}</p>
          {lists.isPending ? <p className="work-state" role="status">Đang tải bảng giá…</p>
            : lists.error ? <WorkRetry onRetry={() => void lists.refetch()}>{lists.error.message}</WorkRetry>
            : lists.data.length === 0 ? <div className="work-state"><p><strong>Chưa có bảng giá phụ.</strong></p><p>Bấm Tạo bảng giá ở đầu trang để bắt đầu.</p></div>
            : <div className="work-scroll" role="region" aria-label="Danh sách bảng giá phụ" tabIndex={0}><table className="work-table" data-cards>
              <thead><tr><th scope="col">Tên bảng</th><th scope="col">Bắt đầu</th><th scope="col">Kết thúc</th><th scope="col">Trạng thái</th><th scope="col">So sánh</th><th scope="col"><span className="sr-only">Mặt hàng</span></th></tr></thead>
              <tbody>{lists.data.map(row => <tr key={row.id} data-open={selectedId === row.id || undefined}>
                <th scope="row" className="price-lists-name">{row.name}</th><td className="work-code" data-label="Bắt đầu">{time.format(new Date(row.startsAt))}</td><td className="work-code" data-label="Kết thúc">{time.format(new Date(row.endsAt))}</td>
                <td data-label="Trạng thái"><span className="receipt-status" data-status={state(row) === 'Đang áp dụng' ? 'COMPLETED' : state(row) === 'Hết hiệu lực' ? 'CANCELLED' : 'DRAFT'}>{state(row)}</span></td>
                <td data-label="So sánh"><input type="checkbox" aria-label={'So sánh bảng '+row.name} checked={matrixLists.includes(row.id)} onChange={e=>{setSelectedId('');setMatrixLists(old=>e.target.checked?[...old,row.id]:old.filter(id=>id!==row.id));}} /></td>
                <td className="numeric price-lists-open"><button className="button secondary" type="button" aria-pressed={selectedId === row.id}
                  onClick={() => {setSelectedId(selectedId === row.id ? '' : row.id);setMatrixLists([]);}}>{selectedId === row.id ? 'Đóng mặt hàng' : 'Xem mặt hàng'}</button></td>
              </tr>)}</tbody>
            </table></div>}
        </section>
        {selected ? <PriceListItems key={selected.id} list={selected} /> : <PriceMatrix lists={lists.data??[]} listIds={matrixLists} onRemoveList={id=>setMatrixLists(old=>old.filter(item=>item!==id))} />}
      </div>
    </div>
  </div>;
}
