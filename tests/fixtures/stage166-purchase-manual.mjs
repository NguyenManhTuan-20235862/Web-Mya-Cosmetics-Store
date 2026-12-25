import assert from 'node:assert/strict';
import {expect} from '@playwright/test';
import {zipParts} from '../../apps/server/src/modules/common-export/zip-parts.ts';

// Real UI only, in the isolated synthetic trial opened by run-stage166-browser.
// An aborted browser request simulates loss of connection; no replies are mocked.
export async function runPurchaseManual({admin,staff,store,proof}){
 const out=[],money=['stock','cash','customerDebt','supplierDebt'];
 const home='/warehouse/receipts',ret='/warehouse/purchase-returns',sup='/purchase/suppliers';
 const open=async(path,page=admin)=>{const leave=d=>d.accept();page.once('dialog',leave);try{return await page.goto(store.origin+path,{timeout:30000});}finally{page.off('dialog',leave);}};
 const noMoney=(pre,post)=>{for(const key of money)assert.equal(post[key],pre[key],key+' changed in nonposting manual test');};
 const manual=async(keys,work)=>{
  const before=proof();
  let result;
  try{const v=await work();result=typeof v==='string'?{status:'Đạt',detail:v}:v??{status:'Đạt',detail:'Đã thao tác UI.'};}
  catch(e){result={status:'Vướng',detail:String(e.message??e).split(/\r?\n/u)[0].slice(0,200)};}
  noMoney(before,proof());out.push({keys,...result});
 };
 const partial=detail=>({status:'Chưa kiểm',detail});
 const key=(s)=>s; // full exact matrix keys, not a shorthand
 const pn=()=>admin.getByRole('button',{name:/^PN[0-9]+$/u});
 const thn=()=>admin.getByRole('button',{name:/^THN[0-9]+$/u});
 const supplier=(name)=>admin.getByRole('button',{name,exact:true});
 const qty=(i=1)=>admin.getByLabel('Số lượng '+i,{exact:true});
 const price=(i=1)=>admin.getByLabel('Đơn giá '+i+' (₫)',{exact:true});
 const pick=async(sku='TRIAL-001',unit)=>{
  const search=admin.getByRole('searchbox',{name:'Tìm SKU, tên hoặc mã vạch'});
  await search.fill(sku);let item=admin.getByRole('button',{name:new RegExp('^'+sku)});
  if(unit)item=item.filter({hasText:unit});else item=item.first();
  await item.click();
 };
 const supplierA=async()=>{
  await admin.getByRole('button',{name:'Chọn nhà cung cấp',exact:true}).click();
  await admin.getByLabel('Tìm nhà cung cấp').fill('Nhà cung cấp mẫu A');
  await admin.getByRole('button',{name:/Nhà cung cấp mẫu A/u}).click();
 };
 const discard=async()=>{
  // Anchor handler asks before losing a dirty unsaved draft.
  const handler=d=>d.accept();
  admin.once('dialog',handler);
  try{await admin.getByRole('link',{name:'Quay lại',exact:true}).click();}finally{admin.off('dialog',handler);}
 };
 const receiptDetail=()=>admin.getByRole('region',{name:'Chi tiết phiếu nhập'});
 const returnDetail=()=>admin.getByRole('region',{name:'Chi tiết phiếu trả'});
 const workbook=async(rows)=>{
  const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const pkg='http://schemas.openxmlformats.org/package/2006/relationships';
  const all=[['Mã đơn vị hàng','Số lượng','Đơn giá','Loại giảm giá','Giá trị giảm giá','Ghi chú'],...rows];
  const xml=v=>String(v).replace(/&/gu,'&amp;').replace(/</gu,'&lt;').replace(/>/gu,'&gt;');
  const lines=all.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((v,j)=>{
   const ref=String.fromCharCode(65+j)+String(i+1);
   return typeof v==='number'?'<c r="'+ref+'"><v>'+v+'</v></c>':'<c r="'+ref+'" t="inlineStr"><is><t>'+xml(v)+'</t></is></c>';
  }).join('')+'</row>').join('');
  const buffer=await zipParts([
    ['[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'],
    ['_rels/.rels','<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml','<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="Nhập hàng" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels','<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'],
    ['xl/worksheets/sheet1.xml','<worksheet xmlns="'+ns+'"><sheetData>'+lines+'</sheetData></worksheet>']
  ]);
  return {name:'NhapHang_Mau.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer};
 };
 admin.setDefaultTimeout(6000);
 const viewport=admin.viewportSize();
 const madeSupplier='Nhà cung cấp kiểm mẫu 166';
 try{
  // P-M01: actual history and tabs from trial NCC with posted sources.
  await manual([key('SUP-AC08 / TC08'),key('SUP-AC11 / TC11')],async()=>{
   await open(sup);await supplier('Nhà cung cấp mẫu A').click();
   const info=admin.getByRole('tab',{name:'Thông tin',exact:true});
   const history=admin.getByRole('tab',{name:'Lịch sử nhập/trả hàng'});
   const debt=admin.getByRole('tab',{name:'Nợ cần trả NCC'});
   await expect(info).toBeVisible();await info.focus();await info.press('ArrowRight');await expect(history).toBeFocused();
   await history.press('ArrowRight');await expect(debt).toBeFocused();await expect(admin.getByRole('tabpanel')).toBeVisible();
   await supplier('Nhà cung cấp mẫu B').click();await expect(supplier('Nhà cung cấp mẫu A')).toHaveAttribute('aria-expanded','false');
   await expect(admin.getByRole('region',{name:'Chi tiết nhà cung cấp'})).toHaveCount(1);
   await admin.setViewportSize({width:390,height:850});await expect(admin.getByRole('tab',{name:'Thông tin',exact:true})).toBeVisible();
   if(viewport)await admin.setViewportSize(viewport);
   // Check a true failed fetch: abort one actual history request, not fabricate a response.
   const pattern=/\/api\/v1\/suppliers\/[^/]+\/receipts(?:\?|$)/u;
   const handler=route=>route.abort('failed');await admin.route(pattern,handler);
   try{await admin.getByRole('tab',{name:'Lịch sử nhập/trả hàng'}).click();await expect(admin.getByRole('tabpanel').getByRole('alert').first()).toBeVisible();await expect(supplier('Nhà cung cấp mẫu A')).toBeVisible();}
   finally{await admin.unroute(pattern,handler);}
   await admin.getByRole('tabpanel').getByRole('button',{name:'Thử lại'}).first().click();
   return partial('Đã mở A/B chỉ một inline, điều hướng bàn phím qua 3 tab và viewport nhỏ, ngắt request lịch sử vẫn giữ danh sách và Thử lại; chưa lỗi riêng cả 3 tab/focus đóng toàn bộ.');
  });
  await manual(['SUP-AC09 / TC09'],async()=>{
   await open(sup);await supplier('Nhà cung cấp mẫu A').click();
   const history=admin.getByRole('tab',{name:'Lịch sử nhập/trả hàng'});await history.click();
   const button=pn().first();await expect(button).toBeVisible();const pnCode=await button.textContent();await button.click();
   const dialog=admin.getByRole('dialog',{name:'Phiếu nhập '+pnCode});await expect(dialog).toBeVisible();await expect(dialog.getByText('Nhà cung cấp mẫu A',{exact:true})).toBeVisible();
   await dialog.getByRole('button',{name:'Đóng',exact:true}).click();
   const rr=admin.getByRole('link',{name:/^THN[0-9]+$/u}).first();await expect(rr).toBeVisible();const returnCode=await rr.textContent();await rr.click();
   await expect(returnDetail()).toContainText(returnCode);
   await open(sup);await supplier('Nhà cung cấp mẫu A').click();await admin.getByRole('button',{name:/thông tin xuất hóa đơn/u}).click();
   const edit=admin.getByRole('dialog',{name:'Sửa nhà cung cấp'});await expect(edit.getByLabel('Tên công ty')).toBeFocused();
   await edit.getByRole('button',{name:'Bỏ qua'}).click();
   return 'Lịch sử mở '+pnCode+' và '+returnCode+' đúng mã; link hóa đơn focus Tên công ty.';
  });
  // P-M02: malformed fields stay local, no write; exact long list unavailable.
  await manual(['SUP-AC17 / TC17'],async()=>{
   await open(sup);await admin.getByRole('button',{name:'Thêm nhà cung cấp',exact:true}).click();
   const form=admin.getByRole('dialog',{name:'Thêm nhà cung cấp'});
   await form.getByLabel('Tên nhà cung cấp').fill('Mẫu lỗi 166');
   for(const [label,value] of [['Email','bad'],['Điện thoại','bad'],['Mã số thuế','bad'],['Số CCCD/CMND','a-1']])await form.getByLabel(label,{exact:true}).fill(value);
   await form.getByRole('button',{name:'Lưu',exact:true}).click();
   for(const label of ['Email','Điện thoại','Mã số thuế','Số CCCD/CMND'])await expect(form.getByLabel(label,{exact:true})).toHaveAttribute('aria-invalid','true');
   await expect(form.getByLabel('Tên nhà cung cấp')).toHaveValue('Mẫu lỗi 166');
   await form.getByRole('button',{name:'Bỏ qua'}).click();
   await form.getByRole('button',{name:'Bỏ thay đổi'}).click().catch(()=>{});
   return partial('4 trường sai đều báo riêng/giữ tên; chưa lưu hồ sơ mã giấy tờ ngắn trong lượt này (HTTP đã kiểm).');
  });
  await manual(['SUP-AC12 / TC12'],async()=>{
   await open(sup);await supplier('Nhà cung cấp mẫu A').waitFor();await admin.getByRole('checkbox',{name:'Chọn Nhà cung cấp mẫu A',exact:true}).check();
   const q=admin.getByRole('searchbox'),pattern=/\/api\/v1\/suppliers\?/u;
   let release,entered;const gate=new Promise(resolve=>release=resolve);const seen=new Promise(resolve=>entered=resolve);
   const handler=async route=>{const term=new URL(route.request().url()).searchParams.get('q');if(term==='Nhà cung cấp mẫu A'){entered();await gate;}await route.continue().catch(()=>{});};
   await admin.route(pattern,handler);
   try{await q.fill('Nhà cung cấp mẫu A');await Promise.race([seen,new Promise((_,reject)=>setTimeout(()=>reject(Error('Không thấy request q=A')),6000))]);
    await expect(admin.getByRole('button',{name:'Xuất file',exact:true})).toBeDisabled();
    await q.fill('Nhà cung cấp mẫu B');await expect(supplier('Nhà cung cấp mẫu B')).toBeVisible();release();
    await expect(supplier('Nhà cung cấp mẫu A')).toHaveCount(0);await expect(admin.getByText(/Đã chọn 1 nhà cung cấp/u)).toHaveCount(0);}
   finally{release();await admin.unroute(pattern,handler);}
   return partial('Giữ request q=A chậm rồi đổi B, nút Xuất disabled lúc chờ, selection bị xóa và chỉ B hiện; chưa thử xuất file thực khi bản ghi bị sửa đồng thời.');
  });
  await manual(['SUP-AC21 / TC21'],async()=>{
   await open(sup);
   if(viewport)await admin.setViewportSize({width:390,height:850});
   const pattern=/\/api\/v1\/suppliers$/u;
   let original;
   const abort=route=>{if(route.request().method()==='POST'){original=route.request().postDataJSON();return route.abort('failed');}return route.continue();};
   await admin.getByRole('button',{name:'Thêm nhà cung cấp',exact:true}).click();
   const form=admin.getByRole('dialog',{name:'Thêm nhà cung cấp'});await form.getByLabel('Tên nhà cung cấp').fill('Nhà cung cấp retry mẫu 166');
   await admin.route(pattern,abort);
   try{await form.getByRole('button',{name:'Lưu',exact:true}).click();await expect(form.getByRole('button',{name:'Thử lại'})).toBeVisible();}
   finally{await admin.unroute(pattern,abort);}
   await expect(form.getByLabel('Tên nhà cung cấp')).toHaveValue('Nhà cung cấp retry mẫu 166');
   const req=admin.waitForRequest(r=>pattern.test(r.url())&&r.method()==='POST');
   await form.getByRole('button',{name:'Thử lại'}).click();assert.deepEqual((await req).postDataJSON(),original);await expect(form).toHaveCount(0);
   await expect(supplier('Nhà cung cấp retry mẫu 166')).toHaveCount(1);
   if(viewport)await admin.setViewportSize(viewport);
   return partial('390px lỗi gửi thật (abort trước server), giữ tên, retry cùng requestId/payload chỉ một NCC; chưa mô phỏng mất phản hồi sau commit (test integration replay đã có).');
  });
  await manual(['SUP-AC34 / TC34'],async()=>{
   await open(sup);
   for(const name of ['Nhóm mẫu kiểm 166A','Nhóm mẫu kiểm 166B']){
    await admin.getByRole('button',{name:'Tạo nhóm nhà cung cấp',exact:true}).click();const dlg=admin.getByRole('dialog',{name:'Tạo nhóm nhà cung cấp'});await dlg.getByLabel('Tên nhóm nhà cung cấp').fill(name);await dlg.getByRole('button',{name:'Lưu',exact:true}).click();await expect(dlg).toHaveCount(0);
   }
   await supplier('Nhà cung cấp mẫu A').click();
   const edit=admin.getByRole('button',{name:'Chỉnh sửa',exact:true});
   const dlg=admin.getByRole('dialog',{name:'Sửa nhà cung cấp'});
   await edit.click();const original=await dlg.getByLabel('Nhóm nhà cung cấp').inputValue();await dlg.getByRole('button',{name:'Bỏ qua'}).click();
   const change=async label=>{await edit.click();await dlg.getByLabel('Nhóm nhà cung cấp').selectOption(label);await dlg.getByRole('button',{name:'Lưu',exact:true}).click();await expect(dlg).toHaveCount(0);};
   const showHistory=async()=>{await admin.getByRole('tab',{name:'Lịch sử nhập/trả hàng'}).click();await pn().first().waitFor();const docs=await pn().allTextContents();await admin.getByRole('tab',{name:'Thông tin'}).click();return docs.sort();};
   const before=await showHistory();
   try{await change({label:'Nhóm mẫu kiểm 166A'});await expect(admin.getByRole('region',{name:'Chi tiết nhà cung cấp'})).toContainText('Nhóm mẫu kiểm 166A');
    await change({label:'Nhóm mẫu kiểm 166B'});await expect(admin.getByRole('region',{name:'Chi tiết nhà cung cấp'})).toContainText('Nhóm mẫu kiểm 166B');assert.deepEqual(await showHistory(),before);}
   finally{await change(original);}
   return partial('Đổi NCC mẫu có lịch sử A rồi B, các mã nhập giữ nguyên và phục hồi nhóm ban đầu. Chưa lọc riêng hai nhóm sau khi đổi.');
  });
  // P-M04: open empty draft, increment one SKU and preserve manual price.
  await manual(['AC-IMP2-01 / TC-IMP2-01','AC-IMP2-04 / TC-IMP2-04'],async()=>{
   await open(home+'/new');
   await expect(admin.getByText('Chưa cấp mã phiếu',{exact:true})).toBeVisible();
   for(const label of ['Chi nhánh','Mã đặt hàng nhập','Số hóa đơn đầu vào'])await expect(admin.getByLabel(label,{exact:true})).toHaveCount(0);
   await pick('TRIAL-001','Hộp');await price().fill('12345');await pick('TRIAL-001','Hộp');
   await expect(qty()).toHaveValue('2');assert.equal((await price().inputValue()).replace(/\D/gu,''),'12345');
   await pick('TRIAL-001','Lốc mẫu');await expect(qty(2)).toHaveValue('1');
   await expect(admin.getByRole('row',{name:'Dòng 1'})).toContainText('Hộp');await expect(admin.getByRole('row',{name:'Dòng 2'})).toContainText('Lốc mẫu');
   await discard();await expect(admin.getByRole('heading',{name:'Nhập hàng',exact:true})).toBeVisible();
   return 'Form mới không cấp mã/chi nhánh/mã đặt/số hóa đơn; base thêm lặp qty 2 giữ giá 12.345, lốc là dòng riêng, bỏ nháp không thay tồn/nợ/quỹ.';
  });
  await manual(['AC-IMP2-05 / TC-IMP2-05'],async()=>{
   await open(home+'/new');await pick();
   await admin.getByRole('button',{name:'Tạo hàng hóa',exact:true}).click();
   const form=admin.getByRole('dialog',{name:'Tạo hàng hóa'});
   await form.getByLabel('Tên hàng',{exact:true}).fill('Hàng thử lập phiếu 166');
   await form.getByRole('combobox',{name:'Nhóm hàng',exact:true}).selectOption({label:'Chăm sóc da mẫu'});
   await form.getByRole('combobox',{name:'Đơn vị cơ bản',exact:true}).selectOption({label:'Hộp'});
   await form.getByRole('button',{name:'Lưu hàng hóa',exact:true}).click();await expect(form).toHaveCount(0);
   await expect(admin.getByRole('row',{name:'Dòng 1'})).toContainText('TRIAL-001');await expect(admin.getByRole('row',{name:'Dòng 2'})).toContainText('Hàng thử lập phiếu 166');
   await discard();await expect(admin.getByRole('heading',{name:'Nhập hàng',exact:true})).toBeVisible();
   return partial('Tạo hàng mẫu từ trong draft giữ dòng cũ và thêm hàng mới; tổng tồn không đổi, chưa mở riêng thẻ tồn hàng mới để xác nhận đúng 0.');
  });
  // P-M03: create new synthetic NCC from existing unsaved lines. Trùng/lỗi không đổi draft.
  await manual(['SUP-AC19 / TC19','AC-IMP2-02 / TC-IMP2-02'],async()=>{
   await open(home+'/new');await pick();await pick('TRIAL-002');await price().fill('8000');await qty().fill('3');await supplierA();
   await admin.getByRole('button',{name:'Thêm nhà cung cấp',exact:true}).click();
   const form=admin.getByRole('dialog',{name:'Thêm nhà cung cấp'});
   await form.getByLabel('Tên nhà cung cấp').fill('Nhà cung cấp mẫu A');await form.getByRole('button',{name:'Lưu',exact:true}).click();
   await expect(form.getByRole('alert')).toContainText(/tồn tại/u);
   await form.getByLabel('Tên nhà cung cấp').fill(madeSupplier);await form.getByRole('button',{name:'Lưu',exact:true}).click();await expect(form).toHaveCount(0);
   await expect(admin.locator('.receipt-entry-chosen')).toContainText(madeSupplier);
   await expect(qty()).toHaveValue('3');assert.equal((await price().inputValue()).replace(/\D/gu,''),'8000');
   await expect(admin.getByRole('row',{name:'Dòng 2'})).toContainText('TRIAL-002');
   await discard();await expect(admin.getByRole('heading',{name:'Nhập hàng',exact:true})).toBeVisible();
   return 'Báo trùng NCC, sau đó tạo/chọn NCC mẫu mới, giữ 2 dòng, qty3 và giá 8.000; bỏ phiếu chưa lưu, không ghi tiền/tồn.';
  });
  // P-M05 dirty draft, break the real browser request before it reaches Store and retry.
  await manual(['AC-IMP2-24 / TC-IMP2-24'],async()=>{
   await open(home+'/new');await pick();await qty().fill('3');
   const keep=d=>d.dismiss();admin.once('dialog',keep);
   try{await admin.getByRole('link',{name:'Quay lại',exact:true}).click();}finally{admin.off('dialog',keep);}
   await expect(qty()).toHaveValue('3');
   const pattern=/\/api\/v1\/purchase-receipts\/workspace$/u;
   let request;
   const abort=route=>{if(route.request().method()==='POST'){request=route.request().postDataJSON();return route.abort('failed');}return route.continue();};
   await admin.route(pattern,abort);
   try{await admin.getByRole('button',{name:'Lưu tạm',exact:true}).click();await expect(admin.getByRole('button',{name:'Kiểm tra lại',exact:true})).toBeVisible();}
   finally{await admin.unroute(pattern,abort);}
   await expect(qty()).toHaveValue('3');
   const again=admin.waitForRequest(r=>pattern.test(r.url())&&r.method()==='POST');
   await admin.getByRole('button',{name:'Kiểm tra lại',exact:true}).click();
   assert.deepEqual((await again).postDataJSON(),request);
   await expect(receiptDetail()).toBeVisible();await expect(receiptDetail()).toContainText('Phiếu tạm');
   await receiptDetail().getByRole('button',{name:'Hủy phiếu tạm'}).click();
   const dialog=admin.getByRole('dialog');await dialog.getByLabel('Lý do hủy').fill('Kết thúc dữ liệu kiểm tay 166');await dialog.getByRole('button',{name:'Xác nhận hủy phiếu'}).click();await expect(dialog).toHaveCount(0);await expect(receiptDetail()).toContainText('Đã hủy');
   return 'Rời dirty chọn ở lại, lỗi gửi browser giữ qty3, kiểm tra lại cùng requestId/payload tạo một phiếu tạm; hủy tạm không ghi tiền/tồn.';
  });
  await manual(['AC-IMP2-26 / TC-IMP2-26'],async()=>{
   await open(home+'/new');await pick('TRIAL-001','Hộp');await qty().fill('2');await price().fill('12345');
   const row=['TRIAL-001',4,'56789','VND','0','Excel mẫu kiểm tay'];
   const start=()=>admin.getByRole('button',{name:'Nhập dòng từ Excel'}).click();
   const dlg=admin.getByRole('dialog',{name:'Nhập dòng từ Excel'});
   const upload=async rows=>{await dlg.getByLabel('Tệp Excel (.xlsx)').setInputFiles(await workbook(rows));await dlg.getByRole('button',{name:'Kiểm tra tệp'}).click();};
   await start();await upload([row,row]);await expect(dlg.getByRole('alert')).toContainText('trùng trong tệp');await expect(dlg.getByRole('button',{name:'Áp vào bản nháp'})).toBeDisabled();
   await upload([row]);await expect(dlg.getByLabel('Xử lý dòng 2 đã có')).toHaveValue('skip');await dlg.getByRole('button',{name:'Áp vào bản nháp'}).click();await expect(qty()).toHaveValue('2');
   await start();await upload([row]);await dlg.getByLabel('Xử lý dòng 2 đã có').selectOption('overwrite');await dlg.getByRole('button',{name:'Áp vào bản nháp'}).click();
   await expect(qty()).toHaveValue('4');assert.equal((await price().inputValue()).replace(/\D/gu,''),'56789');await expect(admin.getByLabel('Ghi chú dòng 1')).toHaveValue('Excel mẫu kiểm tay');
   await discard();return 'XLSX thực trùng dòng báo lỗi/không áp; file hợp lệ gặp dòng draft Bỏ qua giữ qty2, Ghi đè qty4/giá56789/ghi chú; bỏ draft, không post.';
  });
  // P-M06: available real receipt list, 4 sizes, selection and inline.
  await manual(['AC-IMP-01 / TC-IMP-01','AC-IMP-03 / TC-IMP-03'],async()=>{
   await open(home);
   const size=admin.getByLabel('Hiển thị số dòng mỗi trang');await expect(size).toHaveValue('20');
   for(const v of ['10','50','100']){await size.selectOption(v);await expect(size).toHaveValue(v);}
   await pn().first().waitFor();const codes=await pn().allTextContents();assert.equal(new Set(codes).size,codes.length);
   const first=admin.getByRole('checkbox',{name:'Chọn '+codes[0],exact:true});await first.check();
   await size.selectOption('10');await expect(first).toBeChecked();
   await admin.getByRole('searchbox',{name:'Tìm theo mã phiếu nhập'}).fill('KHONG-CO-166');await expect(admin.getByText('Không tìm thấy phiếu nhập phù hợp.',{exact:true})).toBeVisible();await expect(admin.getByText(/Đã chọn \d+ phiếu/u)).toHaveCount(0);
   return partial('Kiểm default20, 10/50/100, không trùng mã trong trang, giữ selection khi đổi cỡ và reset khi tìm, kết quả rỗng. Fixture ít phiếu nên chưa chuyển trang và tie.');
  });
  await manual(['AC-IMP-04 / TC-IMP-04'],async()=>{
   await open(home);await pn().first().waitFor();const codes=await pn().allTextContents();assert.ok(codes.length>=2);
   await admin.getByRole('button',{name:codes[0],exact:true}).click();await expect(receiptDetail()).toContainText(codes[0]);
   await admin.getByRole('button',{name:codes[1],exact:true}).click();await expect(receiptDetail()).toHaveCount(1);await expect(receiptDetail()).toContainText(codes[1]);
   const marked=admin.getByRole('checkbox',{name:'Chọn '+codes[0],exact:true});await marked.check();await expect(receiptDetail()).toContainText(codes[1]);await marked.uncheck();
   const star=admin.getByRole('button',{name:new RegExp('^(Bỏ đánh dấu|Đánh dấu) '+codes[0]+'$','iu')});
   const before=await star.getAttribute('aria-pressed');await star.click();await expect(star).toHaveAttribute('aria-pressed',before==='true'?'false':'true');
   await expect(receiptDetail()).toContainText(codes[1]);await star.click();await expect(star).toHaveAttribute('aria-pressed',before);
   return 'Mở A rồi B chỉ B, chọn bỏ chọn sao/checkbox A không tự đổi chi tiết; phục hồi sao.';
  });
  await manual(['AC-IMP-10 / TC-IMP-10'],async()=>{
   await open(home);const toggle=admin.getByRole('button',{name:'Tìm nâng cao',exact:true});await toggle.click();
   await admin.getByLabel('Theo ghi chú phiếu').fill('mẫu 166');await admin.getByLabel('Theo ghi chú dòng').fill('mẫu');
   await admin.getByRole('button',{name:'Tìm kiếm',exact:true}).click();await toggle.click();
   await expect(admin.getByLabel('Theo ghi chú phiếu')).toHaveValue('mẫu 166');await expect(admin.getByLabel('Theo ghi chú dòng')).toHaveValue('mẫu');
   return 'Hai trường ghi chú còn đúng sau tìm và mở nâng cao lần nữa.';
  });
  await manual(['AC-IMP-26 / TC-IMP-26'],async()=>{
   await open(home);await pn().first().waitFor();const codes=await pn().allTextContents();assert.ok(codes.length>=2);
   const pattern=/\/api\/v1\/purchase-receipts\/[^/]+\/workspace$/u;
   let release,entered,old=true;const gate=new Promise(resolve=>release=resolve),seen=new Promise(resolve=>entered=resolve);
   const handler=async route=>{if(old){old=false;entered();await gate;}await route.continue().catch(()=>{});};
   await admin.route(pattern,handler);
   try{await admin.getByRole('button',{name:codes[0],exact:true}).click();await Promise.race([seen,new Promise((_,reject)=>setTimeout(()=>reject(Error('Không thấy chi tiết cũ')),6000))]);
    await admin.getByRole('searchbox',{name:'Tìm theo mã phiếu nhập'}).fill(codes[1]);await expect(admin.getByRole('button',{name:codes[1],exact:true})).toBeVisible();
    await admin.getByRole('button',{name:codes[1],exact:true}).click();await expect(receiptDetail()).toContainText(codes[1]);release();
    await expect(receiptDetail()).not.toContainText(codes[0]);await expect(receiptDetail()).toHaveCount(1);}
   finally{release();await admin.unroute(pattern,handler);}
   return partial('Giữ request chi tiết cũ rồi đổi tìm/mở PN mới, release cũ không đè detail mới, chỉ một inline. Chưa bấm xuất khi lỗi mạng.');
  });
  await manual(['AC-IMP-14 / TC-IMP-14'],async()=>{
   await open(home);await admin.getByLabel('Trạng thái',{exact:true}).selectOption('COMPLETED');await pn().first().click();const detail=receiptDetail();
   const id=await detail.getByRole('link',{name:/Nhà cung cấp mẫu/u}).getAttribute('href');assert.match(id??'',/profile=[a-f0-9-]+/u);
   await detail.getByRole('link',{name:/Nhà cung cấp mẫu/u}).click();await expect(admin.getByRole('region',{name:'Hồ sơ từ phiếu nhập'})).toBeVisible();
   await open(home);await admin.getByLabel('Trạng thái',{exact:true}).selectOption('COMPLETED');await pn().first().click();
   await detail.getByRole('link',{name:/TRIAL-/u}).first().click();assert.match(admin.url(),/inspect=/u);
   await open(home,staff);await expect(staff.getByRole('heading',{name:'Nhập hàng',exact:true})).toHaveCount(0);
   return partial('Admin bấm link NCC mở profile ID, SKU mở inspect ID; Staff quầy không có màn phiếu nhập. Chưa thử Staff có purchase.view nhưng thiếu quyền đích và SKU inactive.');
  });
  await manual(['AC-IMP-21 / TC-IMP-21'],async()=>{
   await open(home);await admin.getByLabel('Trạng thái',{exact:true}).selectOption('COMPLETED');await pn().first().click();await receiptDetail().getByRole('link',{name:'Sao chép thành nháp'}).click();
   await expect(admin.getByText('Chưa cấp mã phiếu',{exact:true})).toBeVisible();await expect(admin.getByText(/Bản sao giữ nhà cung cấp/u)).toBeVisible();await expect(price()).toHaveValue('');await expect(admin.getByLabel(/Tiền trả NCC/u)).toHaveValue('0');
   await discard();await expect(admin.getByRole('heading',{name:'Nhập hàng',exact:true})).toBeVisible();
   return partial('Sao chép PN đã nhập mẫu giữ NCC/dòng, giá và tiền trả trống/0, bỏ bản nháp chưa lưu. Nguồn mẫu trả 0 nên chưa kiểm nguồn đã thanh toán.');
  });
  // Return list and editor.
  await manual(['RET-AC01 / RET-TC01','RET-AC02 / RET-TC02'],async()=>{
   await open(ret);await thn().first().waitFor();const size=admin.getByLabel('Hiển thị số dòng mỗi trang');await expect(size).toHaveValue('20');
   const codes=await thn().allTextContents();const select=admin.getByRole('checkbox',{name:'Chọn '+codes[0],exact:true});await select.check();
   for(const v of ['10','50','100']){await size.selectOption(v);await expect(size).toHaveValue(v);}
   await expect(select).toBeChecked();await admin.getByRole('searchbox',{name:'Tìm theo mã phiếu trả'}).fill('KHONG-CO-166');
   await expect(admin.getByText('Không tìm thấy phiếu trả phù hợp.',{exact:true})).toBeVisible();await expect(admin.getByText(/Đã chọn \d+ phiếu/u)).toHaveCount(0);
   return partial('Default20, đổi 10/50/100, giữ checkbox và reset tìm, rỗng đúng. Fixture không đủ hai trang; sao riêng đã có integration.');
  });
  await manual(['RET-AC03 / RET-TC03'],async()=>{
   await open(ret);await thn().first().click();await expect(returnDetail()).toBeVisible();
   await admin.getByRole('button',{name:'Cấu hình cột'}).click();const form=admin.getByRole('dialog',{name:'Cấu hình cột phiếu trả'});
   for(const box of await form.getByRole('checkbox').all())if(await box.isChecked())await box.uncheck();
   await expect(form.getByRole('button',{name:'Lưu cột'})).toBeDisabled();
   await form.getByRole('button',{name:'Khôi phục mặc định'}).click();await expect(form).toHaveCount(0);
   await expect(admin.getByRole('columnheader',{name:'Mã trả hàng nhập'})).toBeVisible();
   return partial('Đã mở inline, bỏ hết cột chặn Lưu và khôi phục mặc định. Fixture chỉ 1 phiếu trả đã ghi nên chưa chuyển A/B.');
  });
  await manual(['RET-AC06 / RET-TC06','RET-AC08 / RET-TC08'],async()=>{
   await open(ret);await thn().first().waitFor();const code=await thn().first().textContent();
   await admin.getByRole('searchbox',{name:'Tìm theo mã phiếu trả'}).fill(code??'');await expect(thn()).toHaveCount(1);await thn().first().click();
   await expect(returnDetail()).toContainText(code);
   await admin.getByRole('searchbox',{name:'Tìm theo mã phiếu trả'}).fill('KHONG-CO-166');await expect(admin.getByText('Không tìm thấy phiếu trả phù hợp.',{exact:true})).toBeVisible();
   return partial('Tìm mã đúng/mã không có, mở inline và empty đúng. Chưa kết hợp đủ 6 tìm nâng cao và simulate lỗi mạng.');
  });
  await manual(['RET-AC12 / RET-TC12','RET-AC31 / RET-TC31'],async()=>{
   await open(ret+'/new');
   const source=admin.getByRole('region',{name:'Phiếu nhập có thể trả'}).getByRole('button',{name:/^PN/u}).first();await source.click();
   const search=admin.getByRole('searchbox',{name:'Tìm hàng trong phiếu gốc'});await search.fill('KHONG-CO-166');
   await expect(admin.getByText('Không tìm thấy dòng phù hợp trong phiếu nhập.',{exact:true})).toBeVisible();await search.clear();
   const item=admin.getByRole('button',{name:/^TRIAL-/u}).first();const label=await item.textContent();assert.ok(label);await item.click();
   await search.click();await admin.getByRole('button',{name:new RegExp('^'+label.match(/TRIAL-[0-9]+/u)[0])}).first().click();
   const quantity=admin.getByRole('spinbutton',{name:/Số lượng trả/u});await expect(quantity).toHaveValue('2');
   await admin.getByLabel('Ghi chú dòng 1').fill('Dòng kiểm tay 166');await admin.getByLabel('Ghi chú phiếu').fill('Phiếu kiểm tay 166');
   const h=d=>d.dismiss();admin.once('dialog',h);try{await admin.getByRole('link',{name:'Quay lại',exact:true}).click();}finally{admin.off('dialog',h);}
   await expect(admin.getByLabel('Ghi chú dòng 1')).toHaveValue('Dòng kiểm tay 166');
   await admin.getByRole('button',{name:'Lưu tạm',exact:true}).click();await expect(returnDetail()).toContainText('Phiếu kiểm tay 166');
   await returnDetail().getByRole('button',{name:'Hủy phiếu tạm'}).click();const dialog=admin.getByRole('dialog');
   await dialog.getByLabel('Lý do hủy').fill('Kết thúc kiểm tay 166');await dialog.getByRole('button',{name:'Xác nhận hủy phiếu'}).click();await expect(dialog).toHaveCount(0);
   return partial('Ngoài nguồn không thấy, thêm trùng tăng qty2, note dòng/phiếu giữ sau rời dirty, lưu và hủy tạm; chưa giả lập lỗi lưu return.');
  });
  await manual(['RET-AC27 / RET-TC27'],async()=>{
   await open(ret);await admin.getByLabel('Trạng thái',{exact:true}).selectOption('RETURNED');await thn().first().click();
   await returnDetail().getByRole('link',{name:'Sao chép thành nháp'}).click();await expect(admin.getByText(/Bản sao chỉ giữ các dòng/u)).toBeVisible();
   const q=admin.getByRole('spinbutton',{name:/Số lượng trả/u}).first();await q.fill('1000000');
   await admin.getByRole('button',{name:'Lưu tạm',exact:true}).click();await expect(admin.getByRole('alert')).toContainText('vượt lượng còn trả');
   await expect(q).toHaveValue('1000000');await discard();
   return partial('Copy phiếu trả đã ghi, số lượng vượt không bị tự cắt, hệ thống chặn lưu, bỏ bản sao; không phát sinh hoàn tiền/stock. Chưa kiểm trường hợp copy sau một lần trả thêm thực tế vì không được tự ghi tiền/tồn trong manual.');
  });
 }finally{
  admin.setDefaultTimeout(15000);
  if(viewport)await admin.setViewportSize(viewport);
 }
 return out;
}