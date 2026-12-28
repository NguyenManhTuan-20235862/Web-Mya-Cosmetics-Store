import { useId, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type paths, type components } from '@mya/api-client';
import { CheckList } from '../../app/CheckList.js';
import { ListPagination } from '../../app/ListPagination.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { WorkColumns } from '../../app/WorkColumns.js';
import { WorkFilterButton, WorkSearch } from '../../app/WorkSearch.js';
import { formatVnd } from '../../shared/vnd-format.js';
import { PriceCell } from './PriceListItems.js';
import { PriceOperationDialog, type PriceAction, type PriceOperationTarget } from './PriceOperationDialog.js';

type List = components['schemas']['SalePriceList'];
type Item = components['schemas']['SalePriceListItem'];
type MatrixQuery = NonNullable<paths['/api/v1/price-list-matrix']['get']['parameters']['query']>;
type Column = 'sku'|'name'|'unit'|'stock';
const columnNames:Record<Column,string>={sku:'SKU',name:'Tên hàng',unit:'Đơn vị',stock:'Tồn kho'};
const columns:readonly Column[]=['sku','name','unit','stock'];
const pageSizes=[10,20,50,100] as const;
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
  const [pageSize,setPageSize]=useState<typeof pageSizes[number]>(20);
  const [notice,setNotice]=useState<{text:string;failed?:boolean}|null>(null);
  const [operation,setOperation]=useState<{list:List;action:PriceAction;target:PriceOperationTarget;launcher:HTMLElement|null}|null>(null);
  const [filtersOpen,setFiltersOpen]=useState(()=>window.matchMedia('(width >= 75rem)').matches);
  const filterId=useId();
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
  async function saveColumns(next:Column[]|null){
    const cols=next??defaults;
    if(!identifies(cols))throw Error('Giữ lại SKU hoặc Tên hàng.');
    const {data,error}=await api.PUT('/api/v1/price-list-matrix/columns',{body:{columns:cols}});
    if(!data)throw Error(error?.detail??'Không lưu được cột.');
    cache.setQueryData(preferences,data.columns);
  }
  const categories=useQuery({queryKey:['price-matrix-categories'],retry:false,queryFn:async({signal})=>{
    const {data,error}=await api.GET('/api/v1/catalog-settings/{kind}',{params:{path:{kind:'categories'}},signal});
    if(!data)throw Error(error?.detail??'Không tải được nhóm hàng.');
    return data;
  }});
  function closeOperation(){const launcher=operation?.launcher;setOperation(null);requestAnimationFrame(()=>launcher?.focus());}
  async function refresh(){await cache.invalidateQueries({queryKey:key},{throwOnError:true});}
  function clearFilters(){setPage(1);setCategories([]);setStock(undefined);setSource(undefined);}
  const activeFilters=[categoryId.length,stock,source].filter(Boolean).length;
  return <section className="price-matrix" aria-label="Danh sách giá chung và bảng phụ">
    <div className="work-bar">
      <h2 className="price-lists-title">Danh sách giá</h2>
      <WorkFilterButton open={filtersOpen} count={activeFilters} controls={filterId} onToggle={()=>setFiltersOpen(open=>!open)}/>
      <WorkSearch label="Tìm SKU hoặc tên hàng" placeholder="Theo SKU, tên hàng" value={search} onChange={setSearch}
        onSearch={()=>{setPage(1);setQ(search.trim());}}/>
      <div className="work-bar-actions">
        {selected.map(list=><button type="button" className="button secondary" key={list.id} aria-label={'Bỏ so sánh bảng '+list.name} onClick={()=>onRemoveList(list.id)}>{list.name} <ListToolbarIcon name="close"/></button>)}
        {prefs.error?<button type="button" className="button secondary" onClick={()=>void prefs.refetch()}>Tải lại cấu hình cột</button>
          :prefs.data&&<WorkColumns title="Cấu hình cột danh sách giá" labels={columnNames} available={columns} columns={visible} onSave={saveColumns}/>}
      </div>
    </div>
    <div className="work-body">
    <aside className="work-filter" id={filterId} hidden={!filtersOpen} aria-label="Bộ lọc danh sách giá">
      <div className="work-filter-group">
        <CheckList label="Nhóm hàng" options={(categories.data??[]).map(row=>({id:row.id,label:row.name}))} value={categoryId}
          onChange={value=>{setPage(1);setCategories(value);}}/>
        <p className="work-hint">Chọn nhóm cha sẽ gồm cả nhóm con.</p>
        {categories.error&&<button type="button" className="button secondary" onClick={()=>void categories.refetch()}>Tải lại nhóm hàng</button>}
      </div>
      <div className="work-filter-group">
        <label className="field">Tồn kho<select value={stock??''} onChange={e=>{setPage(1);setStock(e.target.value as MatrixQuery['stock']||undefined);}}>
          <option value="">Tất cả</option><option value="below-min">Dưới định mức</option><option value="above-max">Vượt định mức</option>
          <option value="in">Còn hàng</option><option value="out">Hết hàng</option>
        </select></label>
        <p className="work-hint">Tính theo đơn vị cơ bản.</p>
      </div>
      <div className="work-filter-group">
        <label className="field">So sánh giá chung với<select value={source??''} onChange={e=>{setPage(1);setSource(e.target.value as MatrixQuery['source']||undefined);}}>
          <option value="">Không so sánh</option><option value="COST">Giá vốn</option><option value="LAST_RECEIPT">Giá nhập cuối</option>
        </select></label>
        {source&&<><label className="field">Phép so sánh<select value={comparison} onChange={e=>{setPage(1);setComparison(e.target.value as MatrixQuery['comparison']);}}>
          <option value="LT">Nhỏ hơn</option><option value="LTE">Nhỏ hơn hoặc bằng</option><option value="EQ">Bằng</option>
          <option value="GTE">Lớn hơn hoặc bằng</option><option value="GT">Lớn hơn</option>
        </select></label><p className="work-hint">So theo đơn vị bán, bỏ hàng thiếu giá nguồn.</p></>}
      </div>
      {activeFilters>0&&<button type="button" className="text-link" onClick={clearFilters}>Xóa bộ lọc</button>}
    </aside>
    <div className="work-frame price-items">
    {notice&&<p className="work-notice" role={notice.failed?'alert':'status'} data-tone={notice.failed?'error':'success'}>{notice.text}</p>}
    {operation&&<PriceOperationDialog list={operation.list} action={operation.action} target={operation.target} close={closeOperation}
      done={async count=>{setNotice({text:'Đã cập nhật '+count+' dòng.'});await refresh().catch(()=>undefined);}}/>}
    {result.isPending&&<p role="status" className="work-state">Đang tải danh sách giá…</p>}
    {result.error&&<div className="work-notice" data-tone="error"><p role="alert">{result.error.message}</p>
      <button type="button" className="button secondary" disabled={result.isFetching} onClick={()=>void result.refetch()}>Tải lại danh sách giá</button>
    </div>}
    {result.data&&<>
      <div className="work-scroll price-matrix-scroll" role="region" aria-label="Bảng so sánh giá" tabIndex={0}>
        {!result.data.items.length?<p className="work-state">Không có mặt hàng phù hợp.</p>:<table className="work-table price-matrix-table" data-cards>
          <thead><tr>{visible.map(c=><th key={c} scope="col" className={c===pinned?'price-matrix-pinned':c==='stock'?'numeric':undefined}>{columnNames[c]}</th>)}
            <th scope="col" className="numeric">Giá chung (₫)</th>{selected.map(l=><th key={l.id} scope="col">{l.name} (₫)</th>)}</tr></thead>
          <tbody>{result.data.items.map(row=><tr key={rowKey(row)}>
            {visible.map(c=>{
              const value=c==='sku'?row.sku:c==='unit'?row.unitName:c==='stock'?row.stock.toLocaleString('vi-VN')
                :<>{row.name}{!row.active&&<small> · Ngừng bán</small>}</>;
              return c===pinned?<th key={c} scope="row" className="price-matrix-pinned">{value}</th>
                :c==='name'?<td key={c} className="work-text work-wide work-line-name">{value}</td>
                :<td key={c} className={c==='stock'?'numeric':undefined} data-label={columnNames[c]}>{value}</td>;
            })}
            <td className="numeric" data-label="Giá chung (₫)">{row.commonPriceVnd===null?'Chưa có giá':formatVnd(row.commonPriceVnd,'')}</td>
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
      <ListPagination label="Phân trang danh sách giá" itemLabel="dòng" page={page} pageCount={Math.max(1,Math.ceil(result.data.total/pageSize))}
        pageSize={pageSize} pageSizes={pageSizes} total={result.data.total} onPage={setPage}
        onPageSize={size=>{setPageSize(size as typeof pageSize);setPage(1);}}/>
    </>}
    </div>
    </div>
  </section>;
}
