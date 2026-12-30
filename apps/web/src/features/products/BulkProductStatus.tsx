import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import './group-shared-edit.css';

type Input=components['schemas']['BulkStatusPreviewInput'];

export function BulkProductStatus({ids,pageQuery,canSeeInactive,onDone,focusResults}:{
  ids:string[];pageQuery:Input['pageQuery'];canSeeInactive:boolean;
  onDone:(input:Input,result?:components['schemas']['BulkStatusResult'])=>void;
  focusResults?: (()=>void)|undefined;
}){
  const [draft,setDraft]=useState<Input|null>(null);
  const cache=useQueryClient();
  const preview=useMutation({mutationFn:async(input:Input)=>{
    const {data,error,response}=await api.POST('/api/v1/product-business-status/bulk/preview',{body:input});
    if(!data)throw Object.assign(new Error(error?.detail??'Không xem được danh sách SKU.'),{stale:response.status===409});
    return data;
  }});
  const save=useMutation({
    mutationFn:async({input,version}:{input:Input;version:string})=>{
      const {data,error,response}=await api.PATCH('/api/v1/product-business-status/bulk',{
        body:{...input,confirmed:true,version},
      });
      if(!data)throw Object.assign(new Error(error?.detail??'Không đổi được trạng thái hàng hóa.'),{stale:response.status===409});
      return data;
    },
    onSuccess:async(data,{input})=>{
      setDraft(null);
      onDone(input,data);
      await Promise.all([
        cache.invalidateQueries({queryKey:['products']}),
        cache.invalidateQueries({queryKey:['product-business-status']}),
        cache.invalidateQueries({queryKey:['product-copy-source']}),
      ]);
      focusResults?.();
    },
  });
  const problem=save.error??preview.error;
  const stale=problem&&'stale' in problem&&problem.stale===true;
  function begin(active:boolean){
    if(!ids.length||ids.length>100)return;
    const input={ids:[...ids],pageQuery,active};
    save.reset();
    preview.reset();
    setDraft(input);
    preview.mutate(input);
  }

  return <div className="product-bulk-status" role="group" aria-label="Thao tác SKU đã chọn trên trang">
    <span>{ids.length} SKU đã chọn trên trang</span>
    <button type="button" className="button secondary" disabled={ids.length>100} onClick={()=>begin(false)}>Ngừng kinh doanh các SKU đã chọn</button>
    {canSeeInactive && <button type="button" className="button secondary" disabled={ids.length>100} onClick={()=>begin(true)}>
      Mở bán lại các SKU đã chọn
    </button>}
    {ids.length>100&&<p>Chọn tối đa 100 SKU trên trang cho mỗi lượt.</p>}
    <Dialog.Root open={draft!==null} onOpenChange={open=>{if(!open&&!save.isPending)setDraft(null);}}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content" onCloseAutoFocus={event=>{
          event.preventDefault();focusResults?.();
        }}>
          <Dialog.Title>{draft?.active?'Mở bán lại các SKU đã chọn':'Ngừng kinh doanh các SKU đã chọn'}</Dialog.Title>
          <Dialog.Description>Chỉ áp dụng cho SKU đã chọn trên trang hiện tại. Tồn kho, giá và chứng từ không đổi.</Dialog.Description>
          <div className="dialog-form" aria-busy={save.isPending||preview.isPending}>
            {preview.isPending && <p role="status">Đang kiểm danh sách SKU…</p>}
            {preview.data&&<><p><strong>Sẽ đổi {preview.data.updatedSkus} SKU · Bỏ qua {preview.data.skippedSkus} SKU đã đúng trạng thái</strong></p>
              <ul className="shared-edit-list" aria-label="SKU đã chọn">
                {preview.data.skus.map(row=><li key={row.id}><strong>{row.sku}</strong> · {row.name}{row.active===draft?.active?' · Bỏ qua':''}</li>)}
              </ul></>}
            <div className="dialog-foot">
              {problem&&<p role="alert" className="status-error">{problem.message}</p>}
              <Dialog.Close asChild><button type="button" className="button secondary" disabled={save.isPending}>Bỏ qua</button></Dialog.Close>
              {stale ? <button type="button" className="button" onClick={async()=>{
                if(!draft)return;
                const input=draft;
                setDraft(null);onDone(input);
                await cache.invalidateQueries({queryKey:['products']});
                focusResults?.();
              }}>Tải lại trang và chọn lại</button>
              : preview.isError ? <button type="button" className="button" disabled={preview.isPending}
                onClick={()=>{if(draft)preview.mutate(draft);}}>Thử lại xem trước</button>
              : <button type="button" className="button" disabled={!preview.data||preview.isPending||save.isPending}
                onClick={()=>{if(draft&&preview.data)save.mutate({input:draft,version:preview.data.version});}}>
                {save.isPending?'Đang lưu…':'Xác nhận'}
              </button>}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </div>;
}
