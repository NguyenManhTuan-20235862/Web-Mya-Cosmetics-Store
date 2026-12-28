import {expect,test} from '@playwright/test';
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
    await expect(page.getByRole('heading',{name:'Bán hàng · '+name,exact:true})).toBeVisible();
    const meta=page.locator('.report-meta');
    await expect(meta.locator('h2')).toHaveText('Bán hàng · '+name);
    await expect(meta.locator('h2 *')).toHaveCount(0);
    await expect(meta).toContainText('Lập lúc');
    await expect(meta).toContainText('Kỳ');
    await page.getByRole('button',{name:'Xuất tệp, in'}).click();
    for(const [button,format] of [['Xuất Excel','xlsx'],['Xuất CSV','csv'],['Chuẩn bị bản in','print']] as const){
      const [response]=await Promise.all([
        page.waitForResponse(r=>r.url().endsWith('/export')&&r.request().method()==='POST'&&r.request().postDataJSON().format===format),
        page.getByRole('button',{name:button}).click(),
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
  await expect(page.getByRole('heading',{name:/Bán hàng · /})).toBeVisible();
  const from=page.getByLabel('Từ ngày',{exact:true}),to=page.getByLabel('Đến ngày',{exact:true});
  const start=page.getByLabel('Từ giờ (không bắt buộc)'),end=page.getByLabel('Đến trước giờ');
  const build=page.getByRole('button',{name:'Lập / Làm mới báo cáo'});
  const invalid=page.getByRole('alert').filter({hasText:/không quá|ngày đầu|giờ/i});
  const requests:unknown[]=[];
  page.on('request',r=>{if(r.url().endsWith('/reports/snapshots')&&r.method()==='POST')requests.push(r.postDataJSON());});
  await from.fill('2001-01-02');await to.fill('2001-01-01');await build.click();
  await expect(invalid).toBeVisible();expect(requests).toHaveLength(0);
  await expect(to).toHaveAttribute('aria-invalid','true');
  await from.fill('2001-01-01');await to.fill('2001-02-01');await build.click();
  await expect(invalid).toBeVisible();expect(requests).toHaveLength(0);
  await from.fill('');await build.click();
  await expect(invalid).toBeVisible();expect(requests).toHaveLength(0);
  await from.fill('2001-01-01');await to.fill('2001-01-01');
  for(const [a,b] of [['10:00','09:00'],['09:00','09:00'],['09:00','25:00'],['09:00','09:61'],['09:00',''],['','12:00']]){
    await start.fill(a!);await end.fill(b!);await build.click();
    await expect(invalid).toBeVisible();expect(requests).toHaveLength(0);
    await expect(end).toHaveAttribute('aria-invalid','true');
  }
  await start.fill('09:00');await end.fill('10:00');await to.fill('2001-01-02');await build.click();
  await expect(invalid).toBeVisible();expect(requests).toHaveLength(0);
  await page.getByLabel('Nội dung').selectOption('DAILY_GOODS');
  await expect(invalid).toBeVisible();expect(requests).toHaveLength(0);
  await page.getByRole('combobox',{name:'Kỳ'}).selectOption('week');
  await expect(invalid).toBeVisible();expect(requests).toHaveLength(0);
  await expect(end).toHaveAttribute('aria-invalid','true');
  await from.fill('2001-01-01');await to.fill('2001-01-01');await end.fill('24:00');
  const [built]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/reports/snapshots')&&r.request().method()==='POST'),build.click()]);
  expect(built.status()).toBe(201);
  expect(requests).toEqual([{report:'DAILY_GOODS',from:'2001-01-01',to:'2001-01-01',fromTime:'09:00',untilTime:'24:00'}]);
  await expect(invalid).toHaveCount(0);
  await expect(page.getByRole('heading',{name:/Hàng hóa · /})).toBeVisible();
});
