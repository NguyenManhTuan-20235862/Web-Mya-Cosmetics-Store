import {expect,test} from '@playwright/test';
import {openDateRange,pickDateRange} from '../ui/filter-date.js';
import {reportScreen} from '../ui/report-panel.js';
import {zipEntry} from '../xlsx-zip-fixture.js';

const session=process.env.MYA_RETURN_E2E_SESSION;
test.skip(!session,'Requires an isolated browser database');

test('172.2 AC-REPORT-009: renamed store appears literally in live report, Excel, CSV and print',async({page,context,baseURL},testInfo)=>{
  await context.addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
  const headers={origin:baseURL!};
  const profile=await context.request.get('/api/v1/settings/store-profile');
  expect(profile.status()).toBe(200);
  const before=await profile.json();
  const name='Mỹ phẩm & <Thử> "Đẹp"';
  try {
    const rename=await context.request.patch('/api/v1/settings/store-profile',{headers,data:{expectedVersion:before.version,name}});
    expect(rename.status()).toBe(200);
    await page.goto('/reports');
    const {sheet}=reportScreen(page),store=sheet.getByText('Cửa hàng: '+name,{exact:true});
    await expect(store).toBeVisible();
    await expect(store.locator('*')).toHaveCount(0);
    await expect(sheet).toContainText('Ngày lập:');
    await expect(sheet).toContainText('Báo cáo cuối ngày về bán hàng');
    for(const [button,format] of [['Xuất Excel','xlsx'],['Xuất CSV','csv'],['In báo cáo','print']] as const){
      if(format!=='print')await page.getByRole('button',{name:'Xuất file'}).click();
      const [response]=await Promise.all([
        page.waitForResponse(r=>r.url().endsWith('/export')&&r.request().method()==='POST'&&r.request().postDataJSON().format===format),
        page.getByRole('button',{name:button,exact:true}).click(),
      ]);
      expect(response.status()).toBe(200);
      const bytes=await response.body();
      if(format==='xlsx')expect(zipEntry(bytes,'xl/worksheets/sheet1.xml')).toContain('Mỹ phẩm &amp; &lt;Thử&gt; &quot;Đẹp&quot;');
      if(format==='csv')expect(bytes.toString()).toContain('"Cửa hàng","Mỹ phẩm & <Thử> ""Đẹp"""');
      if(format==='print'){
        expect(bytes.subarray(0,4).toString()).toBe('%PDF');
        await testInfo.attach('172.2 sample print',{body:bytes,contentType:'application/pdf'});
        await expect(page.getByRole('link',{name:'Mở PDF để in'})).toBeVisible();
      }
    }
    for(const width of [390,768,1440]){
      await page.setViewportSize({width,height:850});
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }finally{
    const current=await (await context.request.get('/api/v1/settings/store-profile')).json();
    if(current.name!==before.name){
      const restored=await context.request.patch('/api/v1/settings/store-profile',{headers,data:{expectedVersion:current.version,name:before.name}});
      expect(restored.status()).toBe(200);
    }
  }
});

test('172.2 AC-REPORT-013: invalid dates, times and automatic report transitions never request a snapshot',async({page,context,baseURL})=>{
  await page.setViewportSize({width:1440,height:900});
  await context.addCookies([{name:'mya_session',value:session!,url:baseURL!}]);
  await page.goto('/reports');
  const {panel,sheet,built}=reportScreen(page);
  await expect(sheet).toContainText('Báo cáo cuối ngày về bán hàng');
  const start=panel.getByLabel('Từ giờ'),end=panel.getByLabel('Đến trước giờ');
  const requests:unknown[]=[];
  page.on('request',r=>{if(r.url().endsWith('/reports/snapshots')&&r.method()==='POST')requests.push(r.postDataJSON());});
  // Khoảng ngày sai thì hộp báo lỗi và không áp dụng.
  const range=await openDateRange(page,'Thời gian');
  for(const [from,to] of [['2001-01-02','2001-01-01'],['2001-01-01','2001-02-01'],['','2001-01-01']]){
    await range.from.fill(from!);await range.to.fill(to!);
    if(await range.apply.isEnabled())await range.apply.click();
    await expect(range.dialog).toBeVisible();expect(requests).toHaveLength(0);
  }
  await page.keyboard.press('Escape');
  await built(()=>pickDateRange(page,'Thời gian','2001-01-01','2001-01-01'));
  requests.length=0;
  // Giờ sai thì báo ở bộ lọc, che số cũ và không lập báo cáo.
  const invalid=panel.getByRole('alert').filter({hasText:'Giờ kết thúc phải sau giờ bắt đầu.'});
  await start.fill('10:00');await end.fill('09:00');
  await expect(invalid).toBeVisible();await expect(end).toHaveAttribute('aria-invalid','true');
  await expect(sheet).toContainText('Sửa giờ ở bộ lọc để xem báo cáo.');
  requests.length=0;
  await end.fill('10:00');await expect(invalid).toBeVisible();
  // Đổi nội dung khi giờ còn sai cũng không lập báo cáo; chờ quá nhịp tự lập 400 ms.
  await panel.getByLabel('Mối quan tâm').selectOption('DAILY_GOODS');
  await page.waitForTimeout(700);
  await expect(invalid).toBeVisible();expect(requests).toHaveLength(0);
  await start.fill('09:00');
  await expect.poll(()=>requests).toEqual([{report:'DAILY_GOODS',from:'2001-01-01',to:'2001-01-01',fromTime:'09:00',untilTime:'10:00'}]);
  await expect(invalid).toHaveCount(0);
  await expect(sheet).toContainText('Báo cáo cuối ngày về hàng hóa');
  await expect(sheet).toContainText('09:00 đến trước 10:00');
});
