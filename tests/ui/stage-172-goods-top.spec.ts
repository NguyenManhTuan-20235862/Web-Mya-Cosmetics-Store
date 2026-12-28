import {expect,test,type Page} from '@playwright/test';

const id=(n:number)=>'37000000-0000-4000-8000-'+String(n).padStart(12,'0');
const at='2026-12-20T08:00:00Z';
const child=id(30),parent=id(31);
const session={id:id(99),displayName:'Kiểm thử',role:'ADMIN',permissions:[],enabledModules:['goods','stocktake','sales','reports'],cashbookWorkspace:true};
async function routes(page:Page,replies:Record<string,unknown>={}){
  const all:Record<string,unknown>={session,sellers:[],...replies};
  await page.route('**/api/v1/**',route=>{
    const value=all[new URL(route.request().url()).pathname.replace('/api/v1/','')];
    return value?route.fulfill({json:value}):route.fulfill({status:404,json:{detail:'Không có dữ liệu mẫu'}});
  });
}

test('172.3 AC-RGOODS-016 AC-RGOODS-018: equal Top ranks retain order, money hover matches, filter and grouping refresh both projections',async({page})=>{
  const a={id:id(1),code:'TOP172-A',label:'Chai A',qty:'2',amountVnd:'20000'},
    b={id:id(2),code:'TOP172-B',label:'Chai B',qty:'2',amountVnd:'20000'},
    c={id:id(3),code:'TOP172-C',label:'Chai C',qty:'1',amountVnd:'10000'},
    d={id:id(4),code:'TOP172-D',label:'Chai D',qty:'3',amountVnd:'30000'},
    g={id:id(5),code:'',label:'Nhóm con thử',qty:'4',amountVnd:'40000'},
    h={id:id(6),code:'',label:'Nhóm cha thử',qty:'1',amountVnd:'10000'},
    noGroup={id:id(7),code:'',label:'Chưa nhóm',qty:'3',amountVnd:'30000'};
  const inputs:{report:string;categoryIds?:string[];groupBy?:string}[]=[];
  await routes(page,{'reports/filter-options':{truncated:false,customers:[],sellers:[],creators:[],categories:[{id:parent,label:'Nhóm cha thử'},{id:child,label:'Nhóm con thử'}]}});
  const snapshot=()=>{
    const filters=inputs.at(-1)!;
    const selected=filters.categoryIds?.includes(child),grouped=filters.groupBy==='GROUP';
    const rows=grouped?(selected?[g]:[g,noGroup,h]):selected?[a,b]:[d,a,b,c];
    // Exact projection shape emitted by the accompanying PostgreSQL report test.
    // The money tie order is independently supplied by the snapshot, not sorted by the quantity list.
    const money=!grouped&&!selected?[d,b,a,c]:!grouped&&selected?[b,a]:rows;
    return {id:id(70+inputs.length),filters,asOf:at,expiresAt:at,coverage:'POSTED_TEST',page:1,pageSize:20,count:rows.length,matched:rows.length,
      totalVnd:String(rows.reduce((sum,r)=>sum+Number(r.amountVnd),0)),storeName:'Mya Cosmetics',
      rows:rows.map(r=>({...r,at,values:['Chai',r.qty,r.amountVnd,'0','0']})),series:[],
      top10:money.map(r=>({id:r.id,label:[r.code,r.label].filter(Boolean).join(' · '),amountVnd:r.amountVnd,unit:'Chai'})),
      projection:{money:true,amountLabel:'Doanh thu thuần (VND)',columns:[],notes:[],quantityTop:rows.map(r=>({label:[r.code,r.label].filter(Boolean).join(' · '),unit:'Chai',quantity:r.qty}))}};
  };
  await page.route('**/api/v1/reports/snapshots',route=>{
    inputs.push(route.request().postDataJSON());
    return route.fulfill({status:201,json:snapshot()});
  });
  await page.route('**/api/v1/reports/snapshots/*',route=>route.fulfill({json:snapshot()}));
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/reports?report=GOODS_SALES');
  const money=page.getByRole('region',{name:'Biểu đồ Top 10'}),quantity=page.getByRole('region',{name:'Top 10 số lượng'});
  const top=async()=>{
    await page.getByRole('button',{name:'Top 10',exact:true}).click();
    await expect(money).toBeVisible();await expect(quantity).toBeVisible();
    await expect(page.getByRole('button',{name:'Xuất Excel'})).toHaveCount(0);
    await expect(page.getByRole('button',{name:'Chuẩn bị bản in'})).toHaveCount(0);
  };
  const refresh=async()=>{
    const before=inputs.length;
    await page.getByRole('button',{name:'Lập / Làm mới báo cáo'}).click();
    await expect.poll(()=>inputs.length).toBe(before+1);
    await top();
  };
  await top();
  const original=['TOP172-D · Chai D (Chai): 30.000 ₫','TOP172-B · Chai B (Chai): 20.000 ₫','TOP172-A · Chai A (Chai): 20.000 ₫','TOP172-C · Chai C (Chai): 10.000 ₫'];
  const moneyLabels=()=>money.getByRole('button');
  await expect(moneyLabels()).toHaveCount(4);
  for(const [i,label] of original.entries())await expect(moneyLabels().nth(i)).toHaveAccessibleName(label);
  await expect(quantity.getByRole('listitem')).toHaveText(['TOP172-D · Chai D: 3 Chai','TOP172-A · Chai A: 2 Chai','TOP172-B · Chai B: 2 Chai','TOP172-C · Chai C: 1 Chai']);
  await money.getByRole('button',{name:original[2]}).hover();
  await expect(money.locator('[aria-live=polite]')).toHaveText(original[2]);
  await refresh();
  for(const [i,label] of original.entries())await expect(moneyLabels().nth(i)).toHaveAccessibleName(label);
  await expect(quantity.getByRole('listitem')).toHaveText(['TOP172-D · Chai D: 3 Chai','TOP172-A · Chai A: 2 Chai','TOP172-B · Chai B: 2 Chai','TOP172-C · Chai C: 1 Chai']);
  await page.getByText('Nhóm hàng (gồm nhóm con)',{exact:true}).click();
  await page.getByRole('checkbox',{name:'Nhóm con thử',exact:true}).check();
  await refresh();
  expect(inputs.at(-1)).toMatchObject({report:'GOODS_SALES',categoryIds:[child],groupBy:'SKU'});
  await expect(moneyLabels()).toHaveCount(2);
  await expect(moneyLabels().nth(0)).toHaveAccessibleName(original[1]);
  await expect(moneyLabels().nth(1)).toHaveAccessibleName(original[2]);
  await expect(quantity.getByRole('listitem')).toHaveText(['TOP172-A · Chai A: 2 Chai','TOP172-B · Chai B: 2 Chai']);
  await page.getByLabel('Gộp theo').selectOption('GROUP');
  await refresh();
  expect(inputs.at(-1)).toMatchObject({categoryIds:[child],groupBy:'GROUP'});
  await expect(moneyLabels()).toHaveCount(1);
  await expect(moneyLabels().nth(0)).toHaveAccessibleName('Nhóm con thử (Chai): 40.000 ₫');
  await expect(quantity.getByRole('listitem')).toHaveText(['Nhóm con thử: 4 Chai']);
  await page.getByRole('checkbox',{name:'Nhóm con thử',exact:true}).uncheck();
  await refresh();
  await expect(moneyLabels()).toHaveCount(3);
  await expect(money.getByRole('button',{name:'Chưa nhóm (Chai): 30.000 ₫'})).toBeVisible();
  await expect(quantity.getByRole('listitem')).toHaveText(['Nhóm con thử: 4 Chai','Chưa nhóm: 3 Chai','Nhóm cha thử: 1 Chai']);
});

test('172.3 AC-RSALES-029 DEC-CXL-001: both completed returns on one invoice have no cancellation action',async({page})=>{
  const make=(n:number,value:string)=>({id:id(n),code:'TH00000'+n,invoiceId:id(20),invoiceCode:'HD000020',completedAt:at,status:'COMPLETED',
    customerCode:'KH-R172',customerName:'Khách mẫu',returnValueVnd:value,paidRefundVnd:value,sellerId:null,sellerName:null,sourceKind:'POS',createdByName:'Admin mẫu',
    starred:false,note:null,metadataVersion:1,createdBy:id(99),customerId:id(90),shipmentId:null,reason:'Hàng nguyên vẹn',hasPosting:true,lines:[],payments:[{id:id(n+40),code:'PC00000'+n,method:'CASH',postedAt:at,amountVnd:value}]});
  const rows=[make(1,'9000'),make(2,'17999')];
  await routes(page,{'sales-returns':{items:rows,total:2,page:1,pageSize:20,totals:{returnValueVnd:'26999',paidRefundVnd:'26999'}},
    'sales-returns/filter-options':{creators:[]},
    ...Object.fromEntries(rows.flatMap(r=>[
      ['sales-returns/'+r.id,r],['sales-returns/'+r.id+'/refund-options',{debtOffsetVnd:'0',paidRefundVnd:r.paidRefundVnd,remainingVnd:'0',receipts:[],funds:[]}]
    ]))});
  const writes:string[]=[];
  page.on('request',r=>{if(r.method()!=='GET')writes.push(r.url());});
  await page.goto('/orders/sales-returns');
  for(const row of rows){
    await page.getByRole('button',{name:row.code,exact:true}).click();
    const detail=page.getByRole('region',{name:'Chi tiết phiếu trả'});
    await expect(detail.getByRole('button',{name:'Sao chép phiếu trả'})).toBeVisible();
    await expect(detail.getByText(row.invoiceCode,{exact:true}).first()).toBeVisible();
    await expect(detail.getByRole('button',{name:/hủy phiếu|hủy chứng từ|xóa phiếu/i})).toHaveCount(0);
    await expect(detail.getByRole('link',{name:/hủy phiếu|hủy chứng từ|xóa phiếu/i})).toHaveCount(0);
    await detail.getByRole('button',{name:'Hoàn tiền',exact:true}).click();
    await expect(detail.getByRole('region',{name:'Xác nhận khoản đã hoàn'})).toContainText('Còn phải hoàn');
    await expect(detail.getByRole('region',{name:'Phiếu chi hoàn tiền'})).toContainText(row.payments[0]!.code);
    await expect(detail.getByRole('button',{name:'Ghi phiếu chi'})).toHaveCount(0);
    await expect(detail.getByRole('button',{name:/hủy phiếu|hủy chứng từ|xóa phiếu/i})).toHaveCount(0);
    await page.getByRole('button',{name:row.code,exact:true}).click();
  }
  expect(writes).toEqual([]);
});
