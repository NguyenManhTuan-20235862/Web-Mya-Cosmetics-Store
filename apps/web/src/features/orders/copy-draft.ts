import {api,type paths} from '@mya/api-client';

type Operation=paths['/api/v1/sales-documents/{kind}/{id}/copy-draft']['get'];
type Kind=Operation['parameters']['path']['kind'];
type Draft=Operation['responses'][200]['content']['application/json'];
export type SaleDraft=Extract<Draft,{kind:'BOOKING'|'INVOICE'}>;
export type ReturnDraft=Extract<Draft,{kind:'RETURN'}>;

/** Đọc khách và hàng của chứng từ cũ để mở nháp mới. Không tạo chứng từ, không mang theo tiền hay vận đơn. */
export async function fetchCopyDraft(kind:Kind,id:string,signal?:AbortSignal):Promise<Draft> {
  const r=await api.GET('/api/v1/sales-documents/{kind}/{id}/copy-draft',{...(signal&&{signal}),params:{path:{kind,id}}});
  if(!r.data)throw new Error(r.error?.detail??'Không sao chép được chứng từ.');
  return r.data;
}
/** Số lượng trả điền sẵn theo dòng hóa đơn gốc. */
export const returnQuantities=(draft:ReturnDraft|undefined)=>Object.fromEntries((draft?.lines??[]).map(l=>[l.invoiceLineId,String(l.quantity)]));
export const returnCopyNotice=(draft:ReturnDraft)=>draft.adjusted?'Đã chép phiếu trả, số lượng giảm theo phần còn trả được. Kiểm tra lại trước khi ghi nhận.'
  :'Đã chép số lượng từ phiếu trả. Kiểm tra lại trước khi ghi nhận.';
