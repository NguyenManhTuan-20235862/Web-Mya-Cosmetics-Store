import * as Dialog from '@radix-ui/react-dialog';
import {useMutation} from '@tanstack/react-query';
import {useState} from 'react';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {api,type components} from '@mya/api-client';
import {readPartyXlsx,type PartyKind,type ImportIssue} from './party-import-xlsx.js';
type Input=components['schemas']['PartyImportInput'];
type Preview=components['schemas']['PartyImportPreview'];
type Result=components['schemas']['PartyImportResult'];
const empty:Preview={fingerprint:'',errors:[],ignoredDebtColumns:[],items:[]};
const names={customers:'khách hàng',suppliers:'nhà cung cấp'};
function Issues({errors}:{errors:ImportIssue[]}){
 return errors.length>0?<div className="status-error" role="alert"><p>Không nhập dòng nào vì tệp có lỗi.</p><ul>{errors.map((e,i)=><li key={i}>Dòng {e.row}, cột {e.column}: {e.message}</li>)}</ul></div>:null;
}
export function PartyImport({kind,onImported}:{kind:PartyKind;onImported:()=>void}){
 const [open,setOpen]=useState(false),[file,setFile]=useState<File>(),[requestId,setRequestId]=useState('');
 const template=kind==='customers'?'/api/v1/customers/import-template':'/api/v1/suppliers/import-template';
 const previewPath=kind==='customers'?'/api/v1/customers/import/preview':'/api/v1/suppliers/import/preview';
 const commitPath=kind==='customers'?'/api/v1/customers/import/commit':'/api/v1/suppliers/import/commit';
 const download=useMutation({mutationFn:async()=>{
  const {data,response}=await api.GET(template,{parseAs:'blob'});
  if(!response.ok||!(data instanceof Blob))throw new Error('Không tải được mẫu Excel.');
  const url=URL.createObjectURL(data),anchor=document.createElement('a');anchor.href=url;anchor.download=(kind==='customers'?'KhachHang':'NhaCungCap')+'_Mau.xlsx';
  document.body.append(anchor);anchor.click();anchor.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }});
 const preview=useMutation({mutationFn:async(chosen:File):Promise<{body:Input;result:Preview}>=>{
  const parsed=await readPartyXlsx(chosen,kind);
  if(parsed.errors.length)return {body:parsed.body,result:{...empty,errors:parsed.errors}};
  const {data,error}=await api.POST(previewPath,{body:parsed.body});
  if(!data)throw new Error(error?.detail??'Không thể kiểm tra tệp Excel.');
  return {body:parsed.body,result:data};
 }});
 const commit=useMutation({mutationFn:async():Promise<Result>=>{
  if(!preview.data||!requestId)throw new Error('Hãy kiểm tra tệp trước khi nhập.');
  const {body,result}=preview.data;
  const {data,error}=await api.POST(commitPath,{body:{...body,requestId,fingerprint:result.fingerprint,confirmed:true}});
  if(!data)throw new Error(error?.detail??'Không nhập được hồ sơ. Thử lại cùng yêu cầu để tránh ghi lặp.');
  return data;
 },onSuccess:data=>{if(data.count>0)onImported();}});
 const busy=download.isPending||preview.isPending||commit.isPending;
 const ready=Boolean(preview.data?.result.items.length&&!preview.data.result.errors.length&&!commit.data);
 const reset=()=>{preview.reset();commit.reset();setRequestId('');};
 return <Dialog.Root open={open} onOpenChange={next=>{if(busy)return;if(next){setFile(undefined);reset();download.reset();}setOpen(next);}}>
  <Dialog.Trigger asChild><button type="button" className="button secondary work-export"><ListToolbarIcon name="import" /> <span>Import file</span></button></Dialog.Trigger>
  <Dialog.Portal><Dialog.Overlay className="dialog-overlay"/><Dialog.Content className="dialog-content receipt-modal">
   <Dialog.Title>Nhập {names[kind]} từ Excel</Dialog.Title>
   <Dialog.Description>Chỉ thêm mới, tối đa 1.000 dòng .xlsx theo mẫu, mọi cột hồ sơ để dạng văn bản. Mã trống sẽ được cấp tự động. Có bất kỳ lỗi nào thì không nhập dòng nào.{kind==='suppliers'?' Mã NCC nếu nhập phải có dạng NCC000001. Cột công nợ (nếu có) không được nhập.':''}</Dialog.Description>
   <div className="dialog-form party-import">
    <p><button type="button" className="text-link" disabled={busy} onClick={()=>download.mutate()}>Tải mẫu Excel</button></p>
    {download.error&&<p role="alert" className="status-error">{download.error.message}</p>}
    <div className="field"><span>Tệp Excel (.xlsx)</span><div className="file-row">
     <label className="button secondary file-button">Chọn tệp<input type="file" className="sr-only" accept=".xlsx" disabled={busy} aria-label="Tệp Excel (.xlsx)" onChange={e=>{setFile(e.target.files?.item(0)??undefined);reset();}}/></label>
     <span>{file?.name??'Chưa chọn tệp'}</span>
     <button className="button secondary" type="button" disabled={busy||!file} onClick={()=>{if(file){reset();setRequestId(crypto.randomUUID());preview.mutate(file);}}}>Kiểm tra tệp</button></div></div>
   </div>
   {preview.isPending&&<p role="status">Đang kiểm tra tệp…</p>}
   {preview.error&&<p role="alert" className="status-error">{preview.error.message}</p>}
   <Issues errors={preview.data?.result.errors??[]}/>
   {!!preview.data?.result.ignoredDebtColumns.length&&<p role="status">Không nhập cột: {preview.data.result.ignoredDebtColumns.join(', ')}. Công nợ giữ nguyên.</p>}
   {!!preview.data?.result.items.length&&<>
    <p role="status">{preview.data.result.items.length} dòng hợp lệ. Kiểm tra thông tin trước khi xác nhận.</p>
    <div className="work-inset party-import-rows" role="region" aria-label="Xem trước hồ sơ" tabIndex={0}><table className="work-table" data-cards=""><thead><tr><th scope="col">Dòng</th><th scope="col">Mã</th><th scope="col">Tên</th><th scope="col">Điện thoại</th></tr></thead>
    <tbody>{preview.data.result.items.map(item=><tr key={item.row}><td data-label="Dòng">{item.row}</td><td className="work-code" data-label="Mã">{item.code||'Cấp tự động'}</td><td className="work-wide work-line-name">{item.name}</td><td className="work-code" data-label="Điện thoại">{item.phone||'—'}</td></tr>)}</tbody></table></div>
   </>}
   {commit.error&&<p role="alert" className="status-error">{commit.error.message}</p>}
   <Issues errors={commit.data?.errors??[]}/>
   {!!commit.data?.count&&<p role="status">Đã nhập {commit.data.count} hồ sơ mới.</p>}
   <div className="dialog-foot">
    <Dialog.Close asChild><button type="button" className="button secondary" disabled={busy}>Đóng</button></Dialog.Close>
    <button type="button" className="button" disabled={!ready||busy} onClick={()=>commit.mutate()}>{commit.isPending?'Đang nhập…':'Xác nhận nhập'}</button>
   </div>
  </Dialog.Content></Dialog.Portal>
 </Dialog.Root>;
}
