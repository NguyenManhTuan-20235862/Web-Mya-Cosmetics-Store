import {expect,test} from '@playwright/test';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
for(const width of [390,1440])test('177.5/177.6 Other party picker stays in voucher form and accounting is editable/filterable '+width, async({page})=>{
 await page.setViewportSize({width,height:900});
 await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:id(1),displayName:'Admin',role:'ADMIN',permissions:[],cashbookWorkspace:true}}));
 await page.route('**/api/v1/sales-list-preferences/CASHBOOK',r=>r.fulfill({json:{columns:['code','postedAt','accountName','categoryName','amountVnd'],availableColumns:['code','postedAt','accountName','categoryName','amountVnd','accounted'],defaultColumns:['code','postedAt','accountName','categoryName','amountVnd']}}));
 await page.route('**/api/v1/print-documents/source/CASH_RECEIPT/*',r=>r.fulfill({json:[]}));
 const categories=[{id:'OTHER_RECEIPT',name:'Thu nhập khác',direction:'receipt',active:true,system:true,manual:true,accounted:true},{id:'CAPITAL_IN',name:'Chủ shop bổ sung vốn',direction:'receipt',active:true,system:true,manual:true,accounted:false}];
 await page.route('**/api/v1/cashbook/categories',r=>r.fulfill({json:{items:categories}}));
 await page.route('**/api/v1/customer-administrative-areas*',r=>r.fulfill({json:{items:[{code:'01',name:'Hà Nội'}],catalogVersion:'fixture'}}));
 const party={id:id(4),name:'Người thử cũ',phone:'0900123456',address:'',provinceCode:null,wardCode:null,note:'',version:1};
 const parties=[party];
 let voucher:Record<string,unknown>|undefined,posted:Record<string,unknown>|undefined,renamed:unknown,accountPatch:unknown,lastFilter:string|null=null,exportBody:unknown;
 await page.route('**/api/v1/cashbook/other-parties*',async r=>{
  if(r.request().method()==='POST'){
   const p=r.request().postDataJSON();
   const copy={...party,...p,id:id(5),version:1};parties.push(copy);
   return r.fulfill({status:201,json:copy});
  }
  return r.fulfill({json:{items:parties}});
 });
 await page.route('**/api/v1/cashbook/other-parties/'+id(5),r=>{
  renamed=r.request().postDataJSON();parties[1]={...parties[1]!,...renamed as object,version:2};return r.fulfill({json:parties[1]});
 });
 await page.route('**/api/v1/cashbook/vouchers',r=>{
  posted=r.request().postDataJSON();voucher={id:id(8),code:'PT00177',accountId:id(2),accountName:'Quỹ mẫu',amountVnd:'10000',
   categoryId:'OTHER_RECEIPT',categoryName:'Thu nhập khác',postedAt:new Date().toISOString(),sourceKind:'MANUAL',sourceId:id(8),sourceCode:null,
   counterparty:parties.find(p=>p.id===posted!.otherPartyId)?.name,otherPartyId:posted!.otherPartyId,accounted:posted!.accounted,accountingVersion:1,canEditAccounting:true,
   note:posted!.note,hasAccountSnapshot:true,cancelled:false,createdBy:id(1),creatorName:'Admin',starred:false,metadataVersion:0};
  return r.fulfill({status:201,json:{id:id(8),code:'PT00177',amountVnd:'10000',accountId:id(2)}});
 });
 await page.route('**/api/v1/cashbook/vouchers?*',r=>{
  lastFilter=new URL(r.request().url()).searchParams.get('accounted');
  const items=voucher&&(lastFilter===null||lastFilter===String(voucher.accounted))?[voucher]:[];
  return r.fulfill({json:{items,total:items.length,page:1,pageSize:20,
   funds:[{id:id(2),name:'Quỹ mẫu',active:true,kind:'CASH'}],defaultCashAccountId:id(2),
   totals:{openingVnd:'0',receivedVnd:voucher?'10000':'0',paidVnd:'0',balanceVnd:voucher?'10000':'0'}}});
 });
 await page.route('**/api/v1/cashbook/vouchers/'+id(8),r=>r.fulfill({json:voucher}));
 await page.route('**/api/v1/cashbook/vouchers/'+id(8)+'/accounting',r=>{
  accountPatch=r.request().postDataJSON();voucher={...voucher,accounted:false,accountingVersion:2};return r.fulfill({json:{id:id(8),accounted:false,version:2}});
 });
 await page.route('**/api/v1/cashbook/vouchers/export',r=>{exportBody=r.request().postDataJSON();return r.fulfill({contentType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',body:'fixture'});});
 await page.goto('/cashbook');
 const trigger=page.getByRole('button',{name:'Phiếu thu',exact:true});await trigger.click();
 const entry=page.getByRole('dialog',{name:/^Tạo phiếu thu/}),accounted=entry.getByRole('checkbox',{name:'Hạch toán kết quả kinh doanh'}),kind=entry.getByRole('combobox',{name:'Loại thu',exact:true}),person=entry.getByLabel('Tên người nộp',{exact:true});
 await kind.selectOption('CAPITAL_IN');await expect(accounted).toBeDisabled();
 await expect(accounted).not.toBeChecked();
 await kind.selectOption('OTHER_RECEIPT');await expect(accounted).toBeChecked();
 await entry.getByRole('combobox',{name:'Quỹ thu',exact:true}).selectOption(id(2));
 await entry.getByLabel('Số tiền (₫)').fill('10000');await entry.getByLabel('Ghi chú').fill('Phiếu mẫu');
 await entry.getByRole('button',{name:'Chọn từ danh bạ'}).click();
 const picker=page.getByRole('dialog',{name:'Danh bạ người nộp/nhận khác'});await expect(picker.getByText('Người thử cũ', {exact:false})).toBeVisible();
 // Bàn phím: Esc chỉ đóng danh bạ, trả focus về nút mở và giữ nội dung phiếu; Tab từ ô tìm tới nút Chọn.
 const openPicker=entry.getByRole('button',{name:'Chọn từ danh bạ'});
 await page.keyboard.press('Escape');await expect(picker).toHaveCount(0);await expect(openPicker).toBeFocused();
 await expect(entry.getByLabel('Số tiền (₫)')).toHaveValue('10.000');await page.keyboard.press('Enter');
 await expect(picker.getByLabel('Tìm tên, điện thoại hoặc mã')).toBeFocused();await expect(picker.getByText('Người thử cũ', {exact:false})).toBeVisible();
 await page.keyboard.press('Tab');await expect(picker.getByRole('button',{name:'Chọn',exact:true}).first()).toBeFocused();
 // Mã ngắn chỉ hiện khi trùng tên.
 await expect(picker.getByText(/Mã /u)).toHaveCount(0);
 parties.push({...party,id:'abcdef12-0000-4000-8000-000000000006',phone:'0900999888'});
 await picker.getByLabel('Tìm tên, điện thoại hoặc mã').fill('Người');
 await expect(picker.getByText('0900999888 · Mã abcdef12',{exact:true})).toBeVisible();parties.pop();
 await picker.getByRole('button',{name:'Thêm mới'}).click();
 const add=page.getByRole('dialog',{name:'Thêm người nộp/nhận khác'});
 await add.getByLabel('Tên người nộp/nhận').fill('Người mới');await add.getByLabel('Điện thoại').fill('0911111222');
 await add.getByRole('button',{name:'Lưu và chọn'}).click();await expect(add).toHaveCount(0);expect(posted).toBeUndefined();
 await expect(person).toHaveValue('Người mới');
 await expect(entry.getByLabel('Số tiền (₫)')).toHaveValue('10.000');
 await entry.getByRole('button',{name:'Chọn từ danh bạ'}).click();
 await picker.getByRole('listitem').filter({hasText:'Người mới'}).getByRole('button',{name:'Đổi tên'}).click();
 const rename=page.getByRole('dialog',{name:'Đổi tên người nộp/nhận'});
 await rename.getByLabel('Tên người nộp/nhận').fill('Tên mới');await rename.getByRole('button',{name:'Lưu và chọn'}).click();
 expect(renamed).toMatchObject({name:'Tên mới',expectedVersion:1});
 await expect(person).toHaveValue('Tên mới');
 await entry.getByRole('checkbox',{name:'Xác nhận khoản tiền đã thực thu'}).check();await entry.getByRole('button',{name:'Lưu',exact:true}).click();
 await expect(page.getByRole('status').filter({hasText:'Đã ghi phiếu PT00177'})).toBeVisible();
 expect(posted).toMatchObject({otherPartyId:id(5),accounted:true,amountVnd:'10000'});expect(posted).not.toHaveProperty('counterparty');
 await page.getByRole('button',{name:'PT00177',exact:true}).click();
 const detail=page.getByRole('region',{name:'Chi tiết phiếu'});
 await expect(detail.getByRole('heading',{name:'Phiếu thu PT00177'})).toBeVisible();
 await detail.getByRole('button',{name:'Chỉnh sửa'}).click();
 const change=page.getByRole('dialog',{name:/^Sửa /});
 await change.getByRole('checkbox',{name:'Hạch toán kết quả kinh doanh'}).uncheck();
 await change.getByRole('button',{name:'Lưu',exact:true}).click();
 await expect.poll(()=>accountPatch).toMatchObject({accounted:false,expectedVersion:1});
 if(width===390)await page.getByRole('button',{name:/^Bộ lọc/}).click();
 await page.getByRole('group',{name:'Hạch toán kết quả kinh doanh'}).getByRole('button',{name:'Không',exact:true}).click();
 await expect.poll(()=>lastFilter).toBe('false');
 await expect(page.getByRole('button',{name:'PT00177',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Xuất file'}).click();
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Tải xuống'}).click();await download;
 expect(exportBody).toMatchObject({scope:'filtered',filters:{accounted:false}});
 await expect(page.locator('html')).toHaveJSProperty('scrollWidth',width);
});
