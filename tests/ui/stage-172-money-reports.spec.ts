import {expect,test,type Locator,type Page} from '@playwright/test';
import {pickDateRange} from './filter-date.js';
import { reportScreen } from './report-panel.js';

const at='2025-12-04T03:00:00Z';
const id=(n:number)=>'17200000-0000-4000-8000-'+String(n).padStart(12,'0');
const session={id:id(99),role:'ADMIN',displayName:'Admin mẫu',permissions:[],enabledModules:['goods','stocktake','sales','reports'],cashbookWorkspace:true};
type Filters={report:string;from:string;to:string};
const columns=(...labels:string[])=>labels.map(label=>({label,money:label.includes('(VND)')}));

async function withSnapshot(page:Page,fixture:(filters:Filters)=>object){
  const snapshots=new Map<string,object>();
  await page.route('**/api/v1/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith('/session'))return route.fulfill({json:session});
    if(path.endsWith('/reports/filter-options'))return route.fulfill({json:{customers:[],sellers:[],creators:[],categories:[],truncated:false}});
    if(path.endsWith('/reports/snapshots')&&route.request().method()==='POST'){
      const filters=route.request().postDataJSON() as Filters;
      const snapshotId=id(snapshots.size+1);
      const snapshot={id:snapshotId,filters,storeName:'Cửa hàng mẫu',asOf:at,expiresAt:'2027-12-01T00:00:00Z',coverage:'POSTED_TEST',
        page:1,pageSize:20,...fixture(filters)};
      snapshots.set(snapshotId,snapshot);
      return route.fulfill({status:201,json:snapshot});
    }
    if(path.includes('/reports/snapshots/')){
      const snapshot=snapshots.get(path.split('/').at(-1)!);
      if(snapshot)return route.fulfill({json:snapshot});
    }
    return route.fulfill({status:404,json:{detail:'Không có dữ liệu thử'}});
  });
  await page.setViewportSize({width:1440,height:900});
}

// The live integration fixture asserts the exact same signed values and shape.
// This UI test checks geometry, accessible currency and hover content, not arithmetic.
/** Thanh ngang của Top 10: âm nằm bên trái vạch 0. */
async function signedBar(row:Locator){
  const bar=row.locator('.report-chart-track > i'),zero=row.locator('.report-chart-track > b');
  await expect(bar).toBeVisible();
  const z=(await zero.boundingBox())!,b=(await bar.boundingBox())!;
  expect(b.width).toBeGreaterThan(0);
  expect(b.x).toBeLessThan(z.x);expect(Math.abs(b.x+b.width-z.x)).toBeLessThanOrEqual(2);
}
/** Cột theo ngày: dương đứng trên vạch 0, âm chạy xuống dưới. */
async function signedColumn(chart:Locator,column:Locator,direction:'negative'|'positive'){
  const z=(await chart.locator('.report-guide[data-zero]').boundingBox())!,b=(await column.locator('i').boundingBox())!;
  expect(b.height).toBeGreaterThan(0);
  expect(Math.abs((direction==='negative'?b.y:b.y+b.height)-z.y)).toBeLessThanOrEqual(2);
}

test('172.3 AC-RSALES-011: chart keeps 04/12 negative on correct side of zero; hover exact VND and same table total',async({page})=>{
  await withSnapshot(page,()=>({count:2,matched:2,totalVnd:'10954300',projection:{money:true,notes:[],columns:[],amountLabel:'Doanh thu thuần (VND)'},
    rows:[{id:id(10),code:'HD000010',label:'Hóa đơn tại quầy',at:'2025-12-03T03:00:00Z',amountVnd:'13189300'},
      {id:id(11),code:'TH000011',label:'Trả hàng bán',at,amountVnd:'-2235000'}],
    series:[{day:'2025-12-03',amountVnd:'13189300'},{day:'2025-12-04',amountVnd:'-2235000'}],top10:[]}));
  await page.goto('/reports?report=SALES_TIME');
  await expect(page.getByRole('heading',{level:1,name:'Báo cáo bán hàng'})).toBeVisible();
  const {sheet,result,panel,total,view}=reportScreen(page);
  await pickDateRange(page,'Thời gian','2025-12-03','2025-12-04');
  await expect(sheet.getByRole('row',{name:/^HD000010/})).toContainText('13.189.300 ₫');
  await expect(sheet.getByRole('row',{name:/^TH000011/})).toContainText('-2.235.000 ₫');
  await expect(total).toContainText('2 dòng');
  await expect(total).toContainText('10.954.300 ₫');
  await view('Biểu đồ');
  const chart=result.getByRole('region',{name:'Biểu đồ theo ngày'});
  const negative=chart.getByRole('button',{name:'04/12/2025: -2.235.000 ₫',exact:true});
  const positive=chart.getByRole('button',{name:'03/12/2025: 13.189.300 ₫',exact:true});
  for(const width of [1440,768,390]){
    await page.setViewportSize({width,height:900});
    if(await panel.isVisible()&&width<1200)await page.getByRole('button',{name:/^Bộ lọc/}).click();
    await signedColumn(chart,negative,'negative');await signedColumn(chart,positive,'positive');
    await negative.hover();
    await expect(chart.locator('[aria-live="polite"]')).toHaveText('04/12/2025: -2.235.000 ₫');
    await positive.hover();
    await expect(chart.locator('[aria-live="polite"]')).toHaveText('03/12/2025: 13.189.300 ₫');
  }
  await page.getByRole('button',{name:/^Bộ lọc/}).click();
  await view('Báo cáo');
  await expect(sheet.getByRole('row',{name:/^TH000011/})).toContainText('-2.235.000 ₫');
  await expect(total).toContainText('10.954.300 ₫');
});

test('172.3 AC-RGOODS-017: one negative Goods row and both Top summaries retain negative value and unit',async({page})=>{
  await withSnapshot(page,()=>({count:1,matched:1,totalVnd:'-2235000',projection:{money:true,notes:[],amountLabel:'Doanh thu thuần (VND)',
    columns:columns('Đơn vị','SL bán','Doanh thu (VND)','SL trả','Giá trị trả (VND)'),
    quantityTop:[{label:'172-NEG · 172-NEG',unit:'Chai',quantity:'-1'}]},
    rows:[{id:id(20),code:'172-NEG',label:'172-NEG',at,amountVnd:'-2235000',values:['Chai','0','0','1','-2235000']}],
    series:[],top10:[{id:id(20),label:'172-NEG · 172-NEG',amountVnd:'-2235000',unit:'Chai'}]}));
  await page.goto('/reports?report=GOODS_SALES');
  await expect(page.getByRole('heading',{level:1,name:'Báo cáo hàng hóa'})).toBeVisible();
  const {sheet,result,panel,view}=reportScreen(page);
  await expect(sheet.getByRole('row',{name:/^172-NEG/})).toContainText('-2.235.000 ₫');
  await expect(sheet.getByRole('cell',{name:'Chai',exact:true})).toBeVisible();
  await view('Biểu đồ');
  const chart=result.getByRole('region',{name:'Biểu đồ Top 10'}),quantity=result.getByRole('region',{name:'Top 10 số lượng'});
  const negative=chart.getByRole('button',{name:'172-NEG · 172-NEG (Chai): -2.235.000 ₫',exact:true});
  for(const width of [1440,768,390]){
    await page.setViewportSize({width,height:900});
    if(await panel.isVisible()&&width<1200)await page.getByRole('button',{name:/^Bộ lọc/}).click();
    await signedBar(negative);
    await negative.hover();
    await expect(chart.locator('[aria-live="polite"]')).toHaveText('172-NEG · 172-NEG (Chai): -2.235.000 ₫');
    await expect(quantity.getByRole('button',{name:'172-NEG · 172-NEG: -1 Chai',exact:true})).toBeVisible();
  }
  await page.getByRole('button',{name:/^Bộ lọc/}).click();
  await view('Báo cáo');
  await expect(sheet.getByRole('row',{name:/^172-NEG/})).toContainText('-2.235.000 ₫');
});

test('172.3 AC-RSALES-031: return chart is currency only, no quantity sum of chai and hop',async({page})=>{
  await withSnapshot(page,()=>({count:1,matched:1,totalVnd:'260000',projection:{money:true,notes:[],amountLabel:'Giá trị hàng trả (VND)',
    columns:columns('Giảm công nợ (VND)','Đã hoàn (VND)','Còn phải hoàn (VND)','Người bán gốc')},
    rows:[{id:id(30),code:'TH000030',label:'Trả hàng bán',at,amountVnd:'260000',values:['0','100000','160000','Admin mẫu']}],
    series:[{day:'2025-12-04',amountVnd:'260000'}],top10:[{id:id(30),label:'TH000030 · Trả hàng bán',amountVnd:'260000'}]}));
  await page.goto('/reports?report=SALES_RETURNS');
  const {sheet,view}=reportScreen(page);
  await expect(sheet.getByRole('columnheader',{name:'Giá trị hàng trả',exact:true})).toBeVisible();
  await expect(sheet.getByRole('columnheader',{name:/số lượng|SL trả/i})).toHaveCount(0);
  const returned=sheet.getByRole('row',{name:/^TH000030/});
  for(const amount of ['260.000 ₫','100.000 ₫','160.000 ₫'])await expect(returned.getByRole('cell',{name:amount,exact:true})).toBeVisible();
  await pickDateRange(page,'Thời gian','2025-12-04','2025-12-04');
  await view('Biểu đồ');
  const chart=page.getByRole('region',{name:'Biểu đồ theo ngày'});
  const row=chart.getByRole('button',{name:'04/12/2025: 260.000 ₫',exact:true});
  await row.hover();
  await expect(chart.locator('[aria-live="polite"]')).toHaveText('04/12/2025: 260.000 ₫');
  await expect(chart.getByText(/3 Chai|3 Hộp/)).toHaveCount(0);
});


test('172.3 AC-RSALES-024: summary shows N/A for zero/negative revenue and -50k loss instead of hiding it',async({page})=>{
  await withSnapshot(page,filters=>{
    const kind=filters.from==='2025-11-03'?'zero':filters.from==='2025-11-04'?'negative':'loss';
    const values=kind==='zero'?['0','0.000000','0.000000','N/A']:kind==='negative'?['-100000','-60000.000000','-40000.000000','N/A']:['100000','150000.000000','-50000.000000','-50.00'];
    const rows=kind==='zero'?[{id:id(40),code:'HD000040',label:'Hóa đơn tại quầy',at:'2025-11-03T03:00:00Z',amountVnd:'100000',values:['100000','0','60000.000000','40000.000000','40.00']},
      {id:id(41),code:'TH000041',label:'Trả hàng bán',at:'2025-11-04T03:00:00Z',amountVnd:'-100000',values:[null,null,'-60000.000000','-40000.000000',null]}]:
      [{id:id(42),code:kind==='negative'?'TH000041':'HD000042',label:kind==='negative'?'Trả hàng bán':'Hóa đơn tại quầy',at:kind==='negative'?'2025-11-04T03:00:00Z':'2025-11-05T03:00:00Z',amountVnd:values[0],
        values:kind==='negative'?[null,null,values[1],values[2],null]:['100000','0',values[1],values[2],values[3]]}];
    return {count:rows.length,matched:rows.length,totalVnd:values[0],rows,series:[],top10:[],projection:{money:true,notes:[],amountLabel:'Doanh thu thuần (VND)',
      columns:[...columns('Đã thu tiền hàng (VND)','Còn phải thu tiền hàng (VND)'),{label:'Giá vốn ròng (VND)',money:false,numeric:true},
        {label:'Lợi nhuận gộp (VND)',money:false,numeric:true},{label:'Tỷ suất gộp (%)',money:false,numeric:true}],
      stats:[{label:'Giá vốn ròng (VND)',value:values[1]},{label:'Lợi nhuận gộp (VND)',value:values[2]},{label:'Tỷ suất gộp (%)',value:values[3]}]}};
  });
  await page.goto('/reports?report=SALES_GROSS_PROFIT');
  const {sheet}=reportScreen(page);
  for(const [from,to,label,stats] of [
    ['2025-11-03','2025-11-04','zero',['0 ₫','0 ₫','N/A']],
    ['2025-11-04','2025-11-04','negative',['-60.000 ₫','-40.000 ₫','N/A']],
    ['2025-11-05','2025-11-05','loss',['150.000 ₫','-50.000 ₫','-50,00']]
  ] as const){
    await pickDateRange(page,'Thời gian',from,to);
    for(const [i,name] of ['Giá vốn ròng','Lợi nhuận gộp','Tỷ suất gộp (%)'].entries())
      await expect(sheet.locator('tr.work-total td[data-label="'+name+'"]'),label+' '+name).toHaveText(stats[i]!);
  }
});
