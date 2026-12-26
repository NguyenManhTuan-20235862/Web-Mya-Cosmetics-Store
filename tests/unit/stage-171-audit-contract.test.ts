import {expect,it} from 'vitest';
import {bookingPosBody,confirmLocalPosInput,confirmLocalReturnInput,posCheckoutInput} from '../../apps/server/src/modules/sales/pos-source.js';
import {receiveSalesReturnInput} from '../../apps/server/src/modules/sales/return-post.js';
import {deliveryInput} from '../../apps/server/src/modules/delivery/create.js';
import {deliveredReturnInput} from '../../apps/server/src/modules/delivery/financial-returns.js';
import {codInput,returnInput} from '../../apps/server/src/modules/delivery/settlement.js';
import {invoiceQuery,invoiceExportInput} from '../../apps/server/src/modules/sales/invoice-directory.js';
import {salesReturnQuery} from '../../apps/server/src/modules/sales/return-directory.js';
import {customerSearchInput} from '../../apps/server/src/modules/parties/customers.js';
import {createPriceListSchema} from '../../apps/server/src/modules/pricing/product-prices.js';
import {purchaseReturnCreateInput,purchaseReturnUpdateInput} from '../../apps/server/src/modules/receiving/purchase-return-draft.js';
import {receiptWorkspaceCreateInput} from '../../apps/server/src/modules/receiving/receipt-draft.js';
import {stocktakeDraftInput} from '../../apps/server/src/modules/stocktake/drafts.js';

const id='00000000-0000-4000-8000-000000000171';
const line={productId:id,unitId:id,quantity:1};
const priced={...line,expectedFactor:1,expectedUnitPriceVnd:'10000'};
const sale={requestId:id,warehouseId:id,expectedTotalVnd:'10000',cashTenderVnd:'10000',bankVnd:'0',confirmed:true,lines:[priced]};
const delivery={requestId:id,warehouseId:id,customerId:id,recipient:'Mẫu',phone:'0900000000',address:'Mẫu',shippingVnd:'0',expectedTotalVnd:'10000',confirmed:true,lines:[priced]};
const returned={requestId:id,invoiceId:id,reason:'Mẫu',expectedValueVnd:'10000',confirmedSellable:true,lines:[{invoiceLineId:id,quantity:1}]};
const returnedDelivery={requestId:id,reason:'Mẫu',confirmedSellable:true,expectedValueVnd:'10000',lines:returned.lines};
const purchaseReturn={requestId:id,receiptId:id,lines:[{receiptLineId:id,quantity:1,note:''}]};
const receipt={requestId:id,supplierId:id,lines:[{...line,unitPriceMinor:'10000'}]};
const count={requestId:id,note:'',lines:[{productId:id,version:0,actual:1}]};

// Use valid base input first: a failing base fixture would mask unrecognized-field regressions.
type Parser={safeParse(input:unknown):{success:boolean}};
function rejectsFields(schema:Parser,base:object,fields:Record<string,unknown>){
 expect(schema.safeParse(base).success).toBe(true);
 for(const [key,value] of Object.entries(fields)){
   expect(schema.safeParse({...base,[key]:value}).success,key).toBe(false);
 }
}
it('171.1 DEC-PND-001: every invoice and return posting contract rejects caller-supplied business dates',()=>{
 const backdate='2000-01-01T00:00:00.000Z';
 const fields={createdAt:backdate,completedAt:backdate,postedAt:backdate,saleDate:backdate,returnDate:backdate};
 const contracts:[Parser,object][]=[
   [posCheckoutInput,sale],
   [confirmLocalPosInput,{requestId:id,warehouseId:id,receivedCashVnd:'10000',lines:[line]}],
   [bookingPosBody,{requestId:id,warehouseId:id,receivedCashVnd:'10000',expectedVersion:1}],
   [deliveryInput,delivery],
   [receiveSalesReturnInput,returned],
   [confirmLocalReturnInput,{requestId:id,invoiceId:id,refundedCashVnd:'0',reason:'Mẫu',lines:returned.lines}],
   [deliveredReturnInput,returnedDelivery],
   [returnInput,{requestId:id,expectedVersion:1,confirmed:true,lines:[{id,good:1}]}],
 ];
 for(const [schema,input] of contracts)rejectsFields(schema,input,fields);
 // The scheduled delivery date remains a permitted reference, not a posting override.
 expect(deliveryInput.safeParse({...delivery,expectedAt:'2027-01-01T00:00:00+07:00'}).success).toBe(true);
});
it('171.1 CUS-AC047 and SYS-AC-19: group and selling-channel fields are absent from live input contracts',()=>{
 rejectsFields(customerSearchInput,{status:'all'},{customerGroupId:id,groupId:id});
 rejectsFields(createPriceListSchema,{name:'Mẫu'},{customerGroupId:id,customerGroupIds:[id]});
 rejectsFields(posCheckoutInput,sale,{customerGroupId:id,salesChannel:'web'});
 rejectsFields(invoiceQuery,{},{salesChannel:'web'});
 rejectsFields(salesReturnQuery,{},{salesChannel:'web'});
 const base={scope:'filtered',format:'csv',filters:{}};
 expect(invoiceExportInput.safeParse(base).success).toBe(true);
 expect(invoiceExportInput.safeParse({...base,filters:{salesChannel:'web'}}).success).toBe(false);
});
it('171.1 SYS-AC-21: unsupported financial/multi-document actions cannot be smuggled into valid posting inputs',()=>{
 rejectsFields(posCheckoutInput,sale,{vatVnd:'1',taxDiscountVnd:'1',addProduct:{sku:'Mẫu'},repair:true});
 expect(posCheckoutInput.safeParse({...sale,lines:[priced,priced]}).success).toBe(false);
 rejectsFields(deliveryInput,delivery,{splitShipments:2,carrierReconciliationCode:'Mẫu',compensationVnd:'1'});
 rejectsFields(codInput,{requestId:id,accountId:id,reference:'Mẫu',confirmed:true,rows:[{shipmentId:id,expectedVersion:1,netVnd:'10000',feeVnd:'0'}]},{staffHeldVnd:'10000',handedOverVnd:'10000',compensationVnd:'1'});
 rejectsFields(invoiceQuery,{},{printStatus:'PRINTED'});
 rejectsFields(receiveSalesReturnInput,returned,{quickReturn:true,exchange:true,standaloneRefund:true});
 expect(receiveSalesReturnInput.safeParse({...returned,invoiceId:undefined}).success).toBe(false);
 rejectsFields(purchaseReturnCreateInput,purchaseReturn,{discountValue:'1',addLine:{productId:id}});
 expect(purchaseReturnCreateInput.safeParse({...purchaseReturn,receiptId:undefined}).success).toBe(false);
 expect(purchaseReturnUpdateInput.safeParse({expectedVersion:1,lines:[{...purchaseReturn.lines[0],unitPriceMinor:'1'}]}).success).toBe(false);
 rejectsFields(receiptWorkspaceCreateInput,receipt,{priceListIds:[id],updateSalePrice:true});
 rejectsFields(stocktakeDraftInput,count,{variants:[{sku:'Mẫu'}]});
});
