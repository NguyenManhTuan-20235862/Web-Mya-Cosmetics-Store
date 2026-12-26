import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, type paths, type components } from '@mya/api-client';
import { formatVnd } from '../../shared/vnd-format.js';
import { PriceCell } from './PriceListItems.js';
import { PriceOperationDialog, type PriceAction, type PriceOperationTarget } from './PriceOperationDialog.js';

type List = components['schemas']['SalePriceList'];
type Item = components['schemas']['SalePriceListItem'];
type MatrixQuery = NonNullable<paths['/api/v1/price-list-matrix']['get']['parameters']['query']>;
type Column = 'sku'|'name'|'unit'|'stock';
const columns: {key:Column;name:string}[] = [
  {key:'sku',name:'SKU'},{key:'name',name:'Tên hàng'},{key:'unit',name:'Đơn vị'},{key:'stock',name:'Tồn kho'},
];
const key=['price-matrix'];
const preferences=['price-matrix-columns'];
const defaults:Column[]=['sku','name','unit'];
const rowKey = (row:Pick<Item,'productId'|'unitId'>) => row.productId+':'+row.unitId;
function currentPrice(row:{prices:{listId:string;priceVnd:number|null}[]},id:string) {return row.prices.find(p=>p.listId===id)?.priceVnd??null;}

/** Dòng phải luôn nhận ra được là hàng nào: giữ ít nhất SKU hoặc Tên hàng. */
const identifies=(cols:Column[])=>cols.includes('sku')||cols.includes('name');

export function PriceMatrix({lists,listIds,onRemoveList}:{lists:List[];listIds:string[];onRemoveList:(id:string)=>void}) {
  const cache=useQueryClient();
  const [search,setSearch]=useState('');
  const [q,setQ]=useState('');
  const [categoryId,setCategories]=useState<string[]>([]);
  const [stock,setStock]=useState<MatrixQuery['stock']>();
  const [source,setSource]=useState<MatrixQuery['source']>();
  const [comparison,setComparison]=useState<MatrixQuery['comparison']>('LT');
  const [page,setPage]=useState(1);
  const [pageSize,setPageSize]=useState<10|20|50|100>(20);
  const [notice,setNotice]=useState<{text:string;failed?:boolean}|null>(null);
  const [operation,setOperation]=useState<{list:List;action:PriceAction;target:PriceOperationTarget;launcher:HTMLElement|null}|null>(null);
  const selected=lists.filter(l=>listIds.includes(l.id));
  const query:MatrixQuery={q,page,pageSize,...(selected.length?{listId:selected.map(l=>l.id)}:{}),
    ...(categoryId.length?{categoryId}:{}),...(stock?{stock}:{}),...(source&&comparison?{source,comparison}:{})};
  const queryKey=[...key,query];
  const result=useQuery({queryKey,refetchOnWindowFocus:false,retry:false,queryFn:async({signal})=>{
    const {data,error}=await api.GET('/api/v1/price-list-matrix',{params:{query},signal});
    if(!data)throw Error(error?.detail??'Không tải được danh sách giá.');
    return data;
  }});
  const prefs=useQuery({queryKey:preferences,retry:false,queryFn:async({signal})=>{
    const {data,error}=await api.GET('/api/v1/price-list-matrix/columns',{signal});
    if(!data)throw Error(error?.detail??'Không tải được cột giá.');
    return data.columns;
  }});
  const visible=prefs.data??defaults;
  // Cột nhận diện đứng yên khi kéo ngang, để không nhập giá nhầm dòng.
  const pinned:Column=visible.includes('sku')?'sku':'name';
  const changePrefs=useMutation({mutationFn:async(cols:Column[])=>{
    const {data,error}=await api.PUT('/api/v1/price-list-matrix/columns',{body:{columns:cols}});
    if(!data)throw Error(error?.detail??'Không lưu được cột.');
    return data.columns;
  },onSuccess:cols=>cache.setQueryData(preferences,cols)});
  const categories=useQuery({queryKey:['price-matrix-categories'],retry:false,queryFn:async({signal})=>{
    const {data,error}=await api.GET('/api/v1/catalog-settings/{kind}',{params:{path:{kind:'categories'}},signal});
    if(!data)throw Error(error?.detail??'Không tải được nhóm hàng.');
    return data;
  }});
  function toggleColumn(col:Column) {
    changePrefs.mutate(visible.includes(col)?visible.filter(c=>c!==col):columns.map(c=>c.key).filter(c=>c===col||visible.includes(c)));
  }
  function closeOperation(){const launcher=operation?.launcher;setOperation(null);requestAnimationFrame(()=>launcher?.focus());}
  async function refresh(){await cache.invalidateQueries({queryKey:key},{throwOnError:true});}
  return <section className="work-frame price-items" aria-label="Danh sách giá chung và bảng phụ">
    <div className="price-items-bar">
      <h2 className="price-lists-title">Danh sách giá</h2>
      {!!selected.length&&<div className="price-matrix-options" aria-label="Bảng đang so sánh">{selected.map(list=><button type="button" className="button secondary" key={list.id} aria-label={'Bỏ so sánh bảng '+list.name} onClick={()=>onRemoveList(list.id)}>{list.name} ×</button>)}</div>}
      <form onSubmit={event=>{event.preventDefault();setPage(1);setQ(search.trim());}}>
        <label className="field">SKU hoặc tên hàng<input type="search" value={search} maxLength={100} onChange={e=>setSearch(e.target.value)}/></label>
        <button type="submit" className="button secondary">Lọc giá</button>
        <label className="field">Tồn kho<select value={stock??''} onChange={e=>{setPage(1);setStock(e.target.value as MatrixQuery['stock']||undefined);}}>
          <option value="">Tất cả</option><option value="below-min">Dưới định mức</option><option value="above-max">Vượt định mức</option>
          <option value="in">Còn hàng</option><option value="out">Hết hàng</option>
        </select></label>
        <label className="field">So sánh giá chung với<select value={source??''} onChange={e=>{setPage(1);setSource(e.target.value as MatrixQuery['source']||undefined);}}>
          <option value="">Không so sánh</option><option value="COST">Giá vốn</option><option value="LAST_RECEIPT">Giá nhập cuối</option>
        </select></label>
        {source&&<label className="field">Phép so sánh<select value={comparison} onChange={e=>{setPage(1);setComparison(e.target.value as MatrixQuery['comparison']);}}>
          <option value="LT">Nhỏ hơn</option><option value="LTE">Nhỏ hơn hoặc bằng</option><option value="EQ">Bằng</option>
          <option value="GTE">Lớn hơn hoặc bằng</option><option value="GT">Lớn hơn</option>
        </select></label>}
      </form>
      <div className="price-matrix-options">
        <details><summary>Nhóm hàng ({categoryId.length})</summary>
          <p className="work-hint">Chọn nhóm cha gồm cả nhóm con; chọn nhiều nhóm.</p>
          {categories.error&&<button className="button secondary" onClick={()=>void categories.refetch()}>Tải lại nhóm hàng</button>}
          <div className="price-matrix-choices">
            {(categories.data??[]).map(row=><label className="work-choice" key={row.id}>
              <input type="checkbox" checked={categoryId.includes(row.id)} onChange={e=>{
                setPage(1);setCategories(old=>e.target.checked?[...old,row.id]:old.filter(id=>id!==row.id));
              }}/>{row.name}
            </label>)}
          </div>
          <button type="button" className="button secondary" onClick={()=>{setPage(1);setCategories([]);}}>Bỏ chọn nhóm</button>
        </details>
        <details><summary>Cột hiển thị</summary>
          <p className="work-hint">Luôn giữ SKU hoặc Tên hàng.</p>
          <div className="price-matrix-choices">{columns.map(c=><label className="work-choice" key={c.key}>
            <input type="checkbox" checked={visible.includes(c.key)} disabled={!prefs.data||changePrefs.isPending||(visible.includes(c.key)&&!identifies(visible.filter(v=>v!==c.key)))}
              onChange={()=>toggleColumn(c.key)}/>{c.name}
          </label>)}</div>
          {prefs.error&&<button className="button secondary" onClick={()=>void prefs.refetch()}>Tải lại cột</button>}
          {changePrefs.error&&<p role="alert" className="status-error">{changePrefs.error.message}</p>}
        </details>
        <button type="button" className="button secondary" onClick={()=>{setPage(1);setSearch('');setQ('');setCategories([]);setStock(undefined);setSource(undefined);}}>Xóa bộ lọc</button>
      </div>
      <p className="work-hint">Giá chung luôn hiển thị. Giá riêng không có thì để trống. Tồn kho theo đơn vị cơ bản. So sánh theo đơn vị bán, bỏ hàng thiếu giá nguồn.</p>
    </div>
    {notice&&<p className="work-notice" role={notice.failed?'alert':'status'} data-tone={notice.failed?'error':'success'}>{notice.text}</p>}
    {operation&&<PriceOperationDialog list={operation.list} action={operation.action} target={operation.target} close={closeOperation}
      done={async count=>{setNotice({text:'Đã cập nhật '+count+' dòng.'});await refresh().catch(()=>undefined);}}/>}
    {result.isPending&&<p role="status" className="work-state">Đang tải danh sách giá…</p>}
    {result.error&&<div className="work-notice" data-tone="error"><p role="alert">{result.error.message}</p>
      <button type="button" className="button secondary" disabled={result.isFetching} onClick={()=>void result.refetch()}>Tải lại danh sách giá</button>
    </div>}
    {result.data&&<>
      <div className="work-scroll price-matrix-scroll" role="region" aria-label="Bảng so sánh giá" tabIndex={0}>
        {!result.data.items.length?<p className="work-state">Không có mặt hàng phù hợp.</p>:<table className="work-table price-matrix-table">
          <thead><tr>{columns.filter(c=>visible.includes(c.key)).map(c=><th key={c.key} scope="col" className={c.key===pinned?'price-matrix-pinned':undefined}>{c.name}</th>)}
            <th scope="col">Giá chung (₫)</th>{selected.map(l=><th key={l.id} scope="col">{l.name} (₫)</th>)}</tr></thead>
          <tbody>{result.data.items.map(row=><tr key={rowKey(row)}>
            {visible.includes('sku')&&<th scope="row" className="price-matrix-pinned">{row.sku}</th>}
            {visible.includes('name')&&(pinned==='name'?<th scope="row" className="price-matrix-pinned">{row.name}{!row.active&&<small> · Ngừng bán</small>}</th>
              :<td>{row.name}{!row.active&&<small> · Ngừng bán</small>}</td>)}
            {visible.includes('unit')&&<td>{row.unitName}</td>}
            {visible.includes('stock')&&<td className="numeric">{row.stock.toLocaleString('vi-VN')}</td>}
            <td className="numeric">{row.commonPriceVnd===null?'Chưa có giá':formatVnd(row.commonPriceVnd,'')}</td>
            {selected.map(list=><PriceCell key={list.id} item={{...row,specialPriceVnd:currentPrice(row,list.id)}} listId={list.id} matrixLabel={list.name}
              editable={row.active&&list.active&&Date.now()>=Date.parse(list.startsAt)&&Date.now()<Date.parse(list.endsAt)}
              hasFormula={!!list.formula}
              onOperation={action=>setOperation({list,action,target:{kind:'one',productId:row.productId,unitId:row.unitId},launcher:document.activeElement instanceof HTMLElement?document.activeElement:null})}
              onSaved={message=>setNotice({text:message+' Bảng '+list.name+'.'})}
              onFailed={message=>setNotice(message?{text:message,failed:true}:null)}
              reload={async()=>{
                await refresh();
                const rows=cache.getQueryData<typeof result.data>(queryKey)?.items;
                const found=rows?.find(candidate=>rowKey(candidate)===rowKey(row));
                return found?{...found,specialPriceVnd:currentPrice(found,list.id)}:undefined;
              }}/>)}
          </tr>)}</tbody>
        </table>}
      </div>
      <div className="price-items-pages">
        <label className="field">Số dòng<select value={pageSize} onChange={e=>{setPageSize(Number(e.target.value) as typeof pageSize);setPage(1);}}>
          {[10,20,50,100].map(size=><option key={size} value={size}>{size}</option>)}
        </select></label>
        <span>{result.data.total} dòng · Trang {page}</span>
        <button type="button" className="button secondary" disabled={page===1||result.isFetching} onClick={()=>setPage(page-1)}>Trang trước</button>
        <button type="button" className="button secondary" disabled={page*pageSize>=result.data.total||result.isFetching} onClick={()=>setPage(page+1)}>Trang sau</button>
      </div>
    </>}
  </section>;
}
