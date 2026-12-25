import assert from 'node:assert/strict';
import {expect} from '@playwright/test';

// Retry only the failed UI steps from the synthetic HTTPS trial.
// All writes occur through ordinary browser actions; return drafts never post.
export async function runPurchaseRetry({admin,store,proof}){
 const out=[],money=['stock','cash','customerDebt','supplierDebt'];
 const sup='/purchase/suppliers',ret='/warehouse/purchase-returns';
 const open=async path=>{const leave=d=>d.accept();admin.once('dialog',leave);try{await admin.goto(store.origin+path,{timeout:30000});}finally{admin.off('dialog',leave);}};
 const test=async(keys,fn)=>{const before=proof();let result;let step='';
  try{result=await fn(s=>step=s);}catch(e){result={status:'Vướng',detail:step+': '+String(e.message??e).split(/\r?\n/u)[0].slice(0,240)};}
  const after=proof();for(const k of money)assert.equal(after[k],before[k],k+' changed');out.push({keys,...result});};
 const exact=(name)=>admin.getByRole('button',{name,exact:true});
 const supplier=()=>exact('Nhà cung cấp mẫu A');
 const pass=detail=>({status:'Đạt',detail});
 const partial=detail=>({status:'Chưa kiểm',detail});
 admin.setDefaultTimeout(8000);
 await test(['SUP-AC17 / TC17'],async step=>{
  await open(sup);await exact('Thêm nhà cung cấp').click();
  const dlg=admin.getByRole('dialog',{name:'Thêm nhà cung cấp'});
  const field=k=>dlg.locator('#supplier-'+k);
  const name='NCC mẫu mã ngắn 166 '+Date.now();
  await field('name').fill(name);
  for(const [k,v] of [['email','bad'],['phone','bad'],['taxCode','bad'],['identityNumber','a-1']])await field(k).fill(v);
  step('Kiểm tra lỗi riêng theo ID cố định (label chứa thông báo sau submit)');
  await dlg.getByRole('button',{name:'Lưu',exact:true}).click();
  for(const k of ['email','phone','taxCode','identityNumber']){
   await expect(field(k)).toHaveAttribute('aria-invalid','true');
   await expect(dlg.locator('#supplier-error-'+k)).toBeVisible();
  }
  await expect(field('phone')).toBeFocused();await expect(field('name')).toHaveValue(name);
  step('Sửa thành mã thuế/CCCD ngắn hợp lệ rồi lưu');
  for(const [k,v] of [['email','sample@example.test'],['phone','0900000166'],['taxCode','12'],['identityNumber','34']])await field(k).fill(v);
  await dlg.getByRole('button',{name:'Lưu',exact:true}).click();await expect(dlg).toHaveCount(0);
  const q=admin.getByRole('searchbox').first();await q.fill(name);
  await expect(exact(name)).toHaveCount(1);await exact(name).click();
  const detail=admin.getByRole('region',{name:'Chi tiết nhà cung cấp'});
  await expect(detail.getByText('12',{exact:true})).toBeVisible();
  await expect(detail.getByText('34',{exact:true})).toBeVisible();
  return pass('4 lỗi đúng trường kèm focus Điện thoại; tên không mất. Sửa và lưu NCC mẫu mã thuế 12/CCCD 34, hồ sơ hiển thị đúng mã ngắn.');
 });
 await test(['SUP-AC34 / TC34'],async step=>{
  await open(sup);
  const groupFilter=admin.getByRole('combobox',{name:'Lọc theo nhóm'});
  const suffix=String(Date.now()).slice(-8);
  const groups=['Nhóm thử 166A '+suffix,'Nhóm thử 166B '+suffix];
  for(const name of groups){
   step('Tạo nhóm '+name);
   await exact('Tạo nhóm nhà cung cấp').click();
   const dlg=admin.getByRole('dialog',{name:'Tạo nhóm nhà cung cấp'});
   await dlg.getByLabel('Tên nhóm nhà cung cấp').fill(name);
   await dlg.getByRole('button',{name:'Lưu',exact:true}).click();await expect(dlg).toHaveCount(0);
   // New group automatically selects itself. Reset the filter before opening A.
   await groupFilter.selectOption('');
  }
  const detail=admin.getByRole('region',{name:'Chi tiết nhà cung cấp'});
  const editor=admin.getByRole('dialog',{name:'Sửa nhà cung cấp'});
  const openSupplier=async()=>{if(!await detail.isVisible())await supplier().click();await expect(detail).toBeVisible();};
  const edit=async()=>{await openSupplier();await detail.getByRole('button',{name:'Chỉnh sửa',exact:true}).click();await expect(editor).toBeVisible();};
  step('Đọc nhóm ban đầu và lịch sử');
  await edit();const original=await editor.locator('#supplier-groupId').inputValue();await editor.getByRole('button',{name:'Bỏ qua'}).click();
  const change=async value=>{await edit();await editor.locator('#supplier-groupId').selectOption(value);await editor.getByRole('button',{name:'Lưu',exact:true}).click();await expect(editor).toHaveCount(0);};
  const history=async()=>{await openSupplier();await detail.getByRole('tab',{name:'Lịch sử nhập/trả hàng'}).click();
   const docs=detail.getByRole('button',{name:/^PN[0-9]+$/u});await docs.first().waitFor();const values=[...await docs.allTextContents(),...await detail.getByRole('link',{name:/^THN[0-9]+$/u}).allTextContents()].sort();
   await detail.getByRole('tab',{name:'Thông tin'}).click();return values;};
  const before=await history();let changed=false;
  try{
   step('Gán nhóm A, kiểm lọc A');await change({label:groups[0]});changed=true;
   await groupFilter.selectOption({label:groups[0]});await expect(supplier()).toHaveCount(1);
   await groupFilter.selectOption('');
   step('Gán nhóm B, lọc A không còn và B có một NCC');await change({label:groups[1]});
   await groupFilter.selectOption({label:groups[0]});await expect(admin.getByText('Không tìm thấy nhà cung cấp phù hợp.',{exact:true})).toBeVisible();
   await groupFilter.selectOption({label:groups[1]});await expect(supplier()).toHaveCount(1);
   await groupFilter.selectOption('');step('Đọc lại mã phiếu và so sánh lịch sử');assert.deepEqual(await history(),before);
  }finally{
   await groupFilter.selectOption('');if(changed)await change(original);
  }
  return pass('Nhóm A/B tạo qua UI; lọc A có NCC rồi không còn sau chuyển B; B đúng 1 NCC; lịch sử PN/THN không đổi; khôi phục nhóm cũ, đối chiếu sổ không đổi.');
 });
 await test(['RET-AC12 / RET-TC12','RET-AC31 / RET-TC31'],async step=>{
  await open(ret+'/new');
  const sources=admin.getByRole('region',{name:'Phiếu nhập có thể trả'}).getByRole('button',{name:/^PN/u});
  await sources.first().waitFor();const sourceCodes=await sources.allTextContents();
  let candidate,sourceCode;
  // Choose actual source whose enabled line has enough remaining quantity to exercise duplicate.
  for(const code of sourceCodes){
   await open(ret+'/new');await exact(code).click();
   const search=admin.getByRole('searchbox',{name:'Tìm hàng trong phiếu gốc'});
   await expect(search).toBeVisible();
   const options=admin.locator('.receipt-entry-results button:enabled');
   if(await options.count()===0)continue;
   const texts=await options.allTextContents();
   const index=texts.findIndex(t=>Number(t.match(/Còn trả\s+(\d+)/u)?.[1]??0)>=2);
   if(index>=0){candidate=texts[index];sourceCode=code;break;}
  }
  if(!candidate)return partial('Fixture không có dòng nguồn còn trả >=2 để thử tăng số lượng, không ghi thêm chứng từ.');
  const search=admin.getByRole('searchbox',{name:'Tìm hàng trong phiếu gốc'});
  step('Tìm mã ngoài nguồn, chọn dòng còn trả >=2');
  await search.fill('KHONG-CO-166');await expect(admin.getByText('Không tìm thấy dòng phù hợp trong phiếu nhập.',{exact:true})).toBeVisible();await search.clear();
  const choice=()=>admin.locator('.receipt-entry-results button:enabled').filter({hasText:candidate});
  await choice().first().click();await search.click();await choice().first().click();
  const qty=admin.getByRole('spinbutton',{name:/Số lượng trả/u});await expect(qty).toHaveValue('2');
  const label='Phiếu kiểm retry 166 '+Date.now();
  await admin.getByLabel('Ghi chú dòng 1').fill('Dòng kiểm retry 166');await admin.getByLabel('Ghi chú phiếu').fill(label);
  step('Từ chối bỏ nội dung chưa lưu');
  const dismiss=d=>d.dismiss();admin.once('dialog',dismiss);try{await admin.getByRole('link',{name:'Quay lại',exact:true}).click();}finally{admin.off('dialog',dismiss);}
  await expect(admin.getByLabel('Ghi chú phiếu')).toHaveValue(label);await expect(qty).toHaveValue('2');
  step('Abort đúng POST nháp từ UI, kiểm form và yêu cầu thử lại');
  const pattern=/\/api\/v1\/purchase-returns$/u;let original;
  const abort=async route=>{if(route.request().method()==='POST'){original=route.request().postDataJSON();await route.abort('failed');}else await route.continue();};
  await admin.route(pattern,abort);
  try{await exact('Lưu tạm').click();await expect(exact('Kiểm tra lại')).toBeVisible();}finally{await admin.unroute(pattern,abort);}
  assert.ok(original);await expect(admin.getByLabel('Ghi chú phiếu')).toHaveValue(label);await expect(qty).toHaveValue('2');
  step('Retry với requestId/payload ban đầu; xác nhận nháp rồi hủy');
  const req=admin.waitForRequest(r=>pattern.test(r.url())&&r.method()==='POST');
  await exact('Kiểm tra lại').click();assert.deepEqual((await req).postDataJSON(),original);
  const detail=admin.getByRole('region',{name:'Chi tiết phiếu trả'});await expect(detail).toContainText(label);await expect(detail).toContainText('Dòng kiểm retry 166');await expect(detail).toContainText(sourceCode);
  await detail.getByRole('button',{name:'Hủy phiếu tạm'}).click();
  const dlg=admin.getByRole('dialog',{name:/^Hủy phiếu tạm /u});
  await dlg.getByLabel('Lý do hủy').fill('Kết thúc kiểm thử UI 166');await dlg.getByRole('button',{name:'Xác nhận hủy',exact:true}).click();await expect(dlg).toHaveCount(0);
  await expect(detail).toContainText('Đã hủy');
  return pass('Nguồn '+sourceCode+': tìm ngoài nguồn rỗng, thêm cùng dòng tăng 2, từ chối rời giữ note/qty, abort POST trước server báo giữ nháp, retry đúng payload/requestId, lưu đúng ghi chú và hủy nháp; không ghi tiền/tồn/nợ.');
 });
 return out;
}
