import { useId,useState } from 'react';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation,useQuery,useQueryClient } from '@tanstack/react-query';
import { api } from '@mya/api-client';

const labels={
  NONZERO_STOCK:'Tồn kho khác 0.',
  HAS_DOCUMENTS:'SKU đã có trên chứng từ, kể cả phiếu nháp hoặc đã hủy.',
  HAS_MOVEMENTS:'SKU từng có biến động kho.',
};

export function ProductDeleteAction({id,onDeleted,focusResults}:{
  id:string;onDeleted:(sku:string)=>void;focusResults?: (()=>void)|undefined;
}){
  const [open,setOpen]=useState(false);
  const [typed,setTyped]=useState('');
  const descriptionId=useId();
  const cache=useQueryClient();
  const query=useQuery({
    queryKey:['products','delete-check',id],retry:false,refetchOnWindowFocus:false,refetchOnReconnect:false,
    queryFn:async({signal})=>{
      const {data,error,response}=await api.GET('/api/v1/products/{id}/delete-check',{params:{path:{id}},signal});
      if(!data)throw Object.assign(new Error(error?.detail??'Chưa kiểm được điều kiện xóa.'),{unavailable:response.status===404});
      return data;
    },
  });
  const mutation=useMutation({
    mutationFn:async({version,sku}:{version:string;sku:string})=>{
      const {error,response}=await api.DELETE('/api/v1/products/{id}',{
        params:{path:{id}},body:{confirmed:true,version,typedSku:sku},
      });
      if(response.status!==204)throw Object.assign(new Error(error?.detail??'Không xóa được SKU.'),{stale:response.status===409||response.status===404});
      return sku;
    },
    onSuccess:async sku=>{
      setOpen(false);
      onDeleted(sku);
      await Promise.all([
        cache.invalidateQueries({queryKey:['products']}),
        cache.invalidateQueries({queryKey:['product-business-status']}),
        cache.invalidateQueries({queryKey:['product-copy-source']}),
      ]);
      focusResults?.();
    },
  });
  if(query.error&&'unavailable' in query.error&&query.error.unavailable===true)return null;
  const blocked=query.data?.reasons.length;
  const stale=mutation.error&&'stale' in mutation.error&&mutation.error.stale===true;
  function show(value:boolean){
    if(mutation.isPending)return;
    setOpen(value);
    if(value){setTyped('');mutation.reset();void query.refetch();}
  }
  return <div className="product-delete-action">
    <Dialog.Root open={open} onOpenChange={show}>
      <Dialog.Trigger asChild>
        <button type="button" className="button secondary" disabled={!query.data?.version||query.isFetching||query.isError}
          aria-label="Xóa SKU" aria-describedby={blocked?descriptionId:undefined}><ListToolbarIcon name="trash" /> Xóa</button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <Dialog.Title>Xóa vĩnh viễn SKU?</Dialog.Title>
          <Dialog.Description>Chỉ xóa SKU được ghi bên dưới. Thao tác này không thể hoàn tác.</Dialog.Description>
          <form className="form-fields dialog-form" onSubmit={event=>{
            event.preventDefault();
            const row=query.data;
            if(row?.version&&typed.trim()===row.sku&&!stale&&!mutation.isPending&&!query.isFetching&&!query.isError){
              mutation.mutate({version:row.version,sku:typed.trim()});
            }
          }}>
            {query.isFetching&&<p role="status">Đang kiểm tra điều kiện xóa…</p>}
            {query.data&&<p><strong>{query.data.sku}</strong> · {query.data.name}</p>}
            {query.data?.reasons.map(reason=><p key={reason}>{labels[reason]}</p>)}
            {query.error&&<p role="alert" className="status-error">{query.error.message}</p>}
            <label className="field">Nhập lại mã SKU<input value={typed} maxLength={64} disabled={mutation.isPending}
                onChange={event=>setTyped(event.target.value)} /></label>
            {mutation.error&&<p role="alert" className="status-error">{mutation.error.message}</p>}
            <div className="actions">
              {stale?<button type="button" className="button secondary" disabled={query.isFetching} onClick={async()=>{
                setTyped('');await query.refetch();mutation.reset();
              }}>Kiểm tra lại</button>
                :<button type="submit" className="button" disabled={!query.data?.version||typed.trim()!==query.data.sku||
                  query.isFetching||query.isError||mutation.isPending}>{mutation.isPending?'Đang xóa…':'Xóa vĩnh viễn'}</button>}
              <Dialog.Close asChild><button className="button secondary" type="button" disabled={mutation.isPending}>Bỏ qua</button></Dialog.Close>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    {!!blocked&&<div id={descriptionId}>
      {query.data!.reasons.map(reason=><p key={reason}>{labels[reason]}</p>)}
      {query.data!.active&&<p>Dùng Ngừng kinh doanh để giữ lại lịch sử.</p>}
    </div>}
    {query.isError&&<button type="button" className="button secondary" onClick={()=>void query.refetch()}>Kiểm lại điều kiện xóa</button>}
  </div>;
}
