import { useRef, useState } from 'react';
import { focusMoreMenu } from '../../app/MoreMenu.js';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@mya/api-client';
import './group-shared-edit.css';

export function ProductBusinessStatus({ scope, id, label, active, onSaved, focusResults }: {
  scope: 'sku' | 'group'; id: string; label: string; active: boolean;
  onSaved: (quantity: number, active: boolean) => void; focusResults?: (() => void) | undefined;
}) {
  const [open,setOpen]=useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const cache=useQueryClient();
  const title = active ? 'Kinh doanh trở lại' : 'Ngừng kinh doanh';
  const buttonLabel = scope === 'group' ? title + ' cả nhóm' : title;
  const query=useQuery({
    queryKey:['product-business-status',scope,id,active], enabled:open, retry:false,
    refetchOnWindowFocus:false,refetchOnReconnect:false,
    queryFn: async ({signal}) => {
      const {data,error}=await api.GET('/api/v1/product-business-status/{scope}/{id}',{
        params:{path:{scope,id},query:{active}},signal,
      });
      if(!data)throw new Error(error?.detail??'Không tải được danh sách SKU.');
      return data;
    },
  });
  const save=useMutation({
    mutationFn:async(version:string)=>{
      const {data,error,response}=await api.PATCH('/api/v1/product-business-status/{scope}/{id}',{
        params:{path:{scope,id}},body:{version,active,confirmed:true},
      });
      if(!data)throw Object.assign(new Error(error?.detail??'Không đổi được trạng thái hàng hóa.'),{stale:response.status===409});
      return data;
    },
    onSuccess:async(data)=>{
      const source=trigger.current;
      setOpen(false);
      onSaved(data.updatedSkus,active);
      await Promise.all([
        cache.invalidateQueries({queryKey:['products']}),
        cache.invalidateQueries({queryKey:['product-business-status']}),
        cache.invalidateQueries({queryKey:['product-copy-source']}),
      ]);
      if(!source?.isConnected) focusResults?.();
    },
  });
  const stale=save.error && 'stale' in save.error && save.error.stale===true;
  return <Dialog.Root open={open} onOpenChange={value=>{
    if(save.isPending)return;
    if(value){save.reset();void query.refetch();}
    setOpen(value);
  }}>
    <Dialog.Trigger asChild><button ref={opener} className={'button secondary'+(scope==='group'&&!active?' work-danger':'')} type="button">{buttonLabel}</button></Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content" onCloseAutoFocus={event=>focusMoreMenu(opener.current,event)}>
        <Dialog.Title>{buttonLabel}?</Dialog.Title>
        <Dialog.Description>{label}. Chỉ đổi trạng thái kinh doanh; không sửa tồn kho, giá vốn hoặc chứng từ.</Dialog.Description>
        <div className="dialog-form" aria-busy={query.isFetching||save.isPending}>
          {query.isFetching ? <p role="status">Đang tải danh sách SKU…</p>
            : query.error ? <p role="alert" className="status-error">{query.error.message}</p>
            : query.data?.skus.length ? <>
              <p><strong>{query.data.skus.length} SKU sẽ đổi trạng thái</strong></p>
              <ul className="shared-edit-list" aria-label="SKU sẽ đổi trạng thái">
                {query.data.skus.map(row=><li key={row.id}><strong>{row.sku}</strong> · {row.name}</li>)}
              </ul>
            </> : <p>Không có SKU nào cần đổi trạng thái.</p>}
          {save.error && <p role="alert" className="status-error">{save.error.message}</p>}
          <div className="actions">
            {stale || query.isError ? <button type="button" className="button" disabled={query.isFetching}
              onClick={async()=>{const result=await query.refetch();if(result.isSuccess)save.reset();}}>Tải lại danh sách</button>
              : <button type="button" className="button" disabled={!query.data?.skus.length||query.isFetching||save.isPending}
                  onClick={()=>save.mutate(query.data!.version)}>{save.isPending?'Đang lưu…':'Xác nhận'}</button>}
            <Dialog.Close asChild><button type="button" className="button secondary" disabled={save.isPending}>Bỏ qua</button></Dialog.Close>
          </div>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
