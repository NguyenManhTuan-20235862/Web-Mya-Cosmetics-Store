import {useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {distinctLabels} from '../../shared/distinct-labels.js';

export function SellerSelect({value,change,filter=false,disabled=false}:{value:string;change:(id:string)=>void;filter?:boolean;disabled?:boolean}){
 const sellers=useQuery({queryKey:['seller-options'],queryFn:async({signal})=>{
   const r=await api.GET('/api/v1/sellers',{signal});if(!r.data)throw Error(r.error?.detail??'Không đọc được danh mục người bán.');return r.data;
 },retry:false,gcTime:0});
 const names=new Map(distinctLabels((sellers.data??[]).map(s=>({id:s.id,label:s.name}))).map(s=>[s.id,s.label]));
 return <label className="field">{filter?'Lọc theo người bán':'Người bán'}
   <select aria-label={filter?'Lọc theo người bán':'Người bán'} value={value} onChange={e=>change(e.target.value)} disabled={disabled}>
     <option value="">{filter?'Tất cả người bán':'Người lập (mặc định)'}</option>
     {sellers.data?.filter(s=>filter||s.active).map(s=><option key={s.id} value={s.id}>
       {s.code?s.name+' · '+s.code:names.get(s.id)}{s.active?'':s.code?' · Ngừng hoạt động':' · Chỉ tra cứu'}
     </option>)}
   </select>{sellers.isError&&<small className="field-error">Chưa tải được danh mục người bán.</small>}
 </label>;
}
type SellerDoc={sellerId?:string|null;sellerName?:string|null};
/** Một mục trong khối `work-facts`: tên người bán và lối sửa nằm ngay cạnh. */
export function SellerEdit({kind,id,current,allowed}:{kind:'booking'|'invoice'|'delivery';id:string;current:SellerDoc;allowed:boolean}){
 const [chosen,setChosen]=useState(''),[reason,setReason]=useState(''),[error,setError]=useState(''),[pending,setPending]=useState(false);
 const cache=useQueryClient();
 async function save(){
   setPending(true);setError('');
   try{
     const args={params:{path:{id}},body:{sellerId:chosen,expectedSellerId:current.sellerId??null,reason}};
     const r=kind==='booking'?await api.PATCH('/api/v1/bookings/{id}/seller',args):kind==='invoice'?await api.PATCH('/api/v1/invoices/{id}/seller',args):await api.PATCH('/api/v1/delivery-invoices/{id}/seller',args);
     if(!r.data){
       if(r.response.status===409)await Promise.all(['bookings','invoice','invoices','shipment','shipments'].map(key=>cache.invalidateQueries({queryKey:[key]})));
       throw Error(r.error?.detail??'Không sửa được người bán.');
     }
     setChosen('');setReason('');
     await Promise.all(['bookings','invoice','invoices','shipment','shipments','sales-returns','sales-return'].map(key=>cache.invalidateQueries({queryKey:[key]})));
   }catch(e){setError(e instanceof Error?e.message:'Không sửa được người bán.');}finally{setPending(false);}
 }
 return <div className="seller-edit"><dt>Người bán</dt><dd>{current.sellerName??'Chưa ghi nhận'}
 {allowed&&<details className="work-fold"><summary>Sửa người bán</summary><SellerSelect value={chosen} change={setChosen} disabled={pending}/>
 <label className="field">Lý do sửa người bán<input value={reason} onChange={e=>setReason(e.target.value)} maxLength={500}/></label>
 <button type="button" className="button secondary" disabled={!chosen||!reason.trim()||pending||chosen===current.sellerId} onClick={()=>void save()}>Lưu người bán</button>
 {error&&<p role="alert">{error}</p>}</details>}
 </dd></div>;
}
