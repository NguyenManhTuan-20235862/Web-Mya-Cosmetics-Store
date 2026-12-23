import { forecastAvailable } from './product-forecast-source.js';
import { canReadBookingDemand } from './booking-demand.js';
import { randomUUID } from 'node:crypto';
import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { parse, Problem } from '../../platform/problem.js';
import { exportLimit, renderExportName, renderTableExport, type ExportCell } from '../common-export/table-export.js';
import { hasPermission, type Access } from '../identity/permissions.js';
import { getProductListColumns } from './product-list-columns.js';
import { listProductExportRows, productCatalogQuery, type ProductExportRow } from './products-page.js';

const value=z.string().max(137);
export const catalogExportInput=z.strictObject({
  format:z.enum(['xlsx','csv']),
  filters:z.record(z.string().regex(/^[a-zA-Z]{1,32}$/u),z.union([value,z.array(value).min(1).max(100)]))
    .refine(filters=>Object.keys(filters).length<=24),
});
type Actor=Access&{id:string};
const columns={
  image:{label:'Hình ảnh',cell:(row:ProductExportRow)=>row.has_image?'Có ảnh':null},
  sku:{label:'Mã hàng',cell:(row:ProductExportRow)=>row.sku},
  barcode:{label:'Mã vạch',cell:(row:ProductExportRow)=>row.barcode},
  name:{label:'Tên hàng',cell:(row:ProductExportRow)=>row.name},
  category:{label:'Nhóm hàng',cell:(row:ProductExportRow)=>row.category},
  salePrice:{label:'Giá bán',cell:(row:ProductExportRow)=>row.sale_price_vnd===null?null:Number(row.sale_price_vnd)},
  brand:{label:'Thương hiệu',cell:(row:ProductExportRow)=>row.brand},
  stock:{label:'Tồn thực tế',cell:(row:ProductExportRow)=>row.on_hand},
  reserved:{label:'Khách đặt',cell:(row:ProductExportRow)=>row.booked_quantity === null ? null :
    row.booked_quantity.length <= 15 ? Number(row.booked_quantity) : row.booked_quantity},
  location:{label:'Vị trí',cell:(row:ProductExportRow)=>row.locations},
  expectedOut:{label:'Dự kiến hết hàng',cell:(row:ProductExportRow)=>row.forecast_date??'N/A'},
  createdAt:{label:'Thời gian tạo',cell:(row:ProductExportRow)=>row.created_at},
  minStock:{label:'Định mức tồn ít nhất',cell:(row:ProductExportRow)=>row.min_stock},
  maxStock:{label:'Định mức tồn nhiều nhất',cell:(row:ProductExportRow)=>row.max_stock},
  status:{label:'Trạng thái tồn',cell:(row:ProductExportRow)=>row.on_hand>0?'Còn hàng':'Hết hàng'},
} satisfies Record<string,{label:string;cell:(row:ProductExportRow)=>ExportCell}>;
function allowedColumn(key:string):key is keyof typeof columns {return Object.hasOwn(columns,key);}
const defaults=['sku','name','stock','status'] as const;
let inFlight=0;
export async function exportProductCatalog(db:Kysely<Schema>,actor:Actor,request:z.infer<typeof catalogExportInput>){
  if(inFlight>=2)throw new Problem(429,'EXPORT_BUSY','Đang có lượt xuất khác. Vui lòng thử lại.');
  inFlight++;
  try{
    const parsed=parse(productCatalogQuery,{...request.filters,page:1,pageSize:'20',includeFilters:undefined,includePrimaryImage:undefined});
    const auditFilters=Object.fromEntries(Object.entries(parsed).filter(([key])=>!['page','pageSize','includeFilters','includePrimaryImage'].includes(key)));
    const {keys,rows}=await db.transaction().setIsolationLevel('repeatable read').execute(async trx=>{
      const prefs=await getProductListColumns(trx,actor.id,hasPermission(actor,'product.saleprice.view'));
      const withDemand=await canReadBookingDemand(trx,actor,true);
      const withForecast=await forecastAvailable(trx);
      const visible=prefs.columns.filter(allowedColumn).filter(key=>(withDemand||key!=='reserved')&&(withForecast||key!=='expectedOut'));
      const keys:readonly (keyof typeof columns)[]=visible.length ? visible : defaults;
      return {keys,rows:await listProductExportRows(trx,parsed,actor,keys.includes('image'),exportLimit,keys.includes('reserved'),keys.includes('expectedOut'))};
    });
    if(rows.length>exportLimit)throw new Problem(422,'EXPORT_ROW_LIMIT','Kết quả vượt quá 50.000 dòng. Hãy thu hẹp bộ lọc rồi thử lại.');
    if(!rows.length)throw new Problem(422,'EXPORT_EMPTY','Không có hàng hóa phù hợp để xuất.');
    const generated=await renderTableExport(request.format,keys.map(key=>columns[key].label),rows.map(row=>keys.map(key=>columns[key].cell(row))));
    await db.insertInto('audit_logs').values({actor_id:actor.id,action:'product.catalog_export',
      entity_id:randomUUID(),details:JSON.stringify({scope:'catalog',format:request.format,filters:auditFilters,columns:keys,rowCount:rows.length})}).execute();
    return {...generated,name:renderExportName('HangHoa_TongQuan',request.format)};
  }finally{inFlight--;}
}
