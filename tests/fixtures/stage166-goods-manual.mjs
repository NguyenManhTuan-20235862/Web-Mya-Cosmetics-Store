// Chặng 166.4: only real synthetic-trial browser controls. No mutations by API/SQL.
// Price lists/location created here are explicitly synthetic and remain in the disposable trial.
import assert from 'node:assert/strict';
import {expect} from '@playwright/test';
const t=6000;
const goodKey='PRD-AC-02 / PRD-TC-02';
const conversionKey='PRD-AC-18 / PRD-TC-18';
const pricePickerKey='PRD-AC-22 / PRD-TC-22';
const formulaKey='AC-PRICE-06 / TC-PRICE-06';
const listA='G166 bảng thử A',listB='G166 bảng thử B',locationName='G166 kệ thử',childName='G166 nhóm con thử';
const normalizeCount=s=>Number(String(s).replace(/\D/gu,''));
const catalogPager=p=>p.getByRole('navigation',{name:'Phân trang hàng hóa'});
const skuCount=async p=>{
  const pager=catalogPager(p);
  await expect(pager).toBeVisible({timeout:t});
  const text=await pager.innerText({timeout:t});
  const match=text.match(/([\d., ]+)\s+SKU/u);
  assert.ok(match,'Không thấy tổng SKU: '+text);
  return normalizeCount(match[1]);
};
const expectSkuCount=async(p,n)=>expect.poll(()=>skuCount(p),{timeout:t}).toBe(n);
const search=p=>p.getByRole('searchbox',{name:'Tìm theo mã, tên hoặc mã vạch'});
const catalogRow=(p,sku)=>p.getByRole('row').filter({hasText:sku}).first();
const openSku=async(p,sku,name)=>{
  await search(p).fill(sku,{timeout:t});
  const row=catalogRow(p,sku);
  await expect(row).toBeVisible({timeout:t});
  const button=row.getByRole('button',{name:'Xem chi tiết '+sku,exact:true});
  if(await button.count())await button.click({timeout:t});
  else await row.getByRole('button',{name,exact:true}).click({timeout:t});
  const detail=p.getByRole('region',{name:'Chi tiết '+sku,exact:true});
  await expect(detail).toBeVisible({timeout:t});
  return detail;
};
const catalogFilter=(p,label)=>p.locator('details.catalog-filter').filter({has:p.locator('summary').getByText(label,{exact:true})});
function expectFinanceSame(before,after){
  for(const k of ['stock','cash','customerDebt','supplierDebt','customers','bookings','shipping','returns','stocktakes'])assert.deepEqual(after[k],before[k],k+' changed in a non-financial manual check');
}
export async function runGoodsManual({admin,staff,store,proof}){
  const records=[];
  const origin=store.origin??String(store).replace(/\/$/u,'');
  const open=(p,path)=>p.goto(origin+path,{timeout:15000});
  async function step(keys,p,fn){
    const before=proof();let status='Đạt',detail='';
    try{detail=await fn();}
    catch(e){status='Vướng';detail=String(e.message??e).split(/\r?\n/u)[0].slice(0,185);}
    try{expectFinanceSame(before,proof());}
    catch(e){status='Vướng';detail+=' | '+String(e.message??e).split(/\r?\n/u)[0];}
    records.push({keys,status,detail});
    console.log('GOODS_MANUAL '+JSON.stringify(records.at(-1)));
  }
  const cancelDraft=async(p,dialog)=>{
    await dialog.getByRole('button',{name:'Hủy',exact:true}).click({timeout:t});
    const discard=p.getByRole('alertdialog',{name:'Bỏ thay đổi chưa lưu?'});
    await expect(discard).toBeVisible({timeout:t});
    await discard.getByRole('button',{name:'Bỏ nháp',exact:true}).click({timeout:t});
    await expect(dialog).toHaveCount(0,{timeout:t});
  };
  async function createPrice(name){
    await open(admin,'/settings/goods/price-lists');
    const row=admin.getByRole('row').filter({has:admin.getByRole('rowheader',{name,exact:true})});
    // Wait until the real PriceListSettings list (empty or loaded) has settled.
    await expect(admin.getByRole('region',{name:'Bảng giá phụ'}).getByText('Đang tải bảng giá…')).toHaveCount(0,{timeout:t});
    if(await row.count())return;
    const form=admin.getByRole('form',{name:'Tạo bảng giá phụ'});
    await form.getByLabel('Tên bảng giá',{exact:true}).fill(name,{timeout:t});
    await form.getByLabel('Áp dụng',{exact:true}).check({timeout:t});
    await form.getByRole('button',{name:'Tạo bảng giá',exact:true}).click({timeout:t});
    await expect(row.getByText('Đang áp dụng',{exact:true})).toBeVisible({timeout:t});
  }
  async function editSku(p,sku,name){
    await open(p,'/products');
    const detail=await openSku(p,sku,name);
    await detail.getByRole('button',{name:'Sửa',exact:true}).click({timeout:t});
    const dialog=p.getByRole('dialog',{name:'Sửa hàng hóa',exact:true});
    await expect(dialog).toBeVisible({timeout:t});
    return dialog;
  }
  admin.setDefaultTimeout(t);staff.setDefaultTimeout(t);
  try{
    await step([goodKey],admin,async()=>{
      await open(admin,'/products');
      await expect(catalogPager(admin)).toBeVisible({timeout:t});
      const initial=await skuCount(admin);
      assert.ok(initial>=30,'Fixture không đủ hàng hóa để đối chiếu phân trang');
      const pager=catalogPager(admin);
      for(const size of ['10','20','50','100']){
        await pager.getByRole('combobox',{name:'Hiển thị số dòng mỗi trang'}).selectOption(size,{timeout:t});
        await expect(pager.getByRole('combobox',{name:'Hiển thị số dòng mỗi trang'})).toHaveValue(size,{timeout:t});
        const last=pager.getByRole('button',{name:'Trang cuối',exact:true});
        if(await last.isEnabled())await last.click({timeout:t});
        await expect(last).toBeDisabled({timeout:t});
        await expectSkuCount(admin,initial);
      }
      await search(admin).fill('Son môi mẫu – biến thể',{timeout:t});
      const grouped=admin.getByRole('button',{name:'Son môi mẫu – biến thể',exact:true});
      await expect(grouped).toBeVisible({timeout:t});
      if(await grouped.getAttribute('aria-expanded')==='false')await grouped.click({timeout:t});
      await expect(grouped).toHaveAttribute('aria-expanded','true',{timeout:t});
      await expect(catalogRow(admin,'TRIAL-021')).toBeVisible({timeout:t});
      await expect(catalogRow(admin,'TRIAL-023')).toBeVisible({timeout:t});
      return '10/20/50/100, trang cuối giữ tổng '+initial+' SKU; bung nhóm cuối thấy TRIAL-021 và 023.';
    });
    await step([conversionKey],admin,async()=>{
      await open(admin,'/products');
      await admin.getByRole('button',{name:'Tạo hàng hóa',exact:true}).click({timeout:t});
      const form=admin.getByRole('dialog',{name:'Tạo hàng hóa',exact:true});
      await expect(form.getByText('Chọn đơn vị cơ bản trước khi thêm đơn vị quy đổi.',{exact:true})).toBeVisible({timeout:t});
      await form.getByLabel('Đơn vị cơ bản',{exact:true}).selectOption({label:'Hộp'},{timeout:t});
      await form.getByLabel('Giá bán cơ bản (₫)',{exact:true}).fill('250000',{timeout:t});
      await form.getByRole('button',{name:'Thêm đơn vị quy đổi',exact:true}).click({timeout:t});
      await form.getByRole('combobox',{name:'Chọn đơn vị quy đổi 1',exact:true}).selectOption({label:'Lốc mẫu'},{timeout:t});
      await form.getByLabel('Hệ số 1',{exact:true}).fill('4',{timeout:t});
      await form.getByRole('button',{name:'Dùng giá gợi ý',exact:true}).click({timeout:t});
      await expect(form.getByLabel('Giá bán quy đổi 1 (₫)',{exact:true})).toHaveValue('1.000.000',{timeout:t});
      await form.getByLabel('Giá bán quy đổi 1 (₫)',{exact:true}).fill('950000',{timeout:t});
      await expect(form.getByLabel('Giá bán quy đổi 1 (₫)',{exact:true})).toHaveValue('950.000',{timeout:t});
      await cancelDraft(admin,form);
      return 'Cảnh báo thiếu ĐVT; Hộp ×4, gợi ý 1.000.000, sửa 950.000; hủy nháp không ghi.';
    });
    await step([pricePickerKey],admin,async()=>{
      await createPrice(listA);await createPrice(listB);
      const form=await editSku(admin,'TRIAL-002','Kem dưỡng');
      await form.getByRole('button',{name:'Chọn bảng giá',exact:true}).click({timeout:t});
      const dialog=admin.getByRole('dialog',{name:'Chọn bảng giá',exact:true});
      const a=dialog.getByLabel('Giá bảng '+listA,{exact:true}),b=dialog.getByLabel('Giá bảng '+listB,{exact:true});
      await expect(a).toHaveValue('',{timeout:t});await expect(b).toHaveValue('',{timeout:t});
      await a.fill('0',{timeout:t});
      await expect(a).toHaveValue('0',{timeout:t});await expect(b).toHaveValue('',{timeout:t});
      await dialog.getByRole('button',{name:'Bỏ qua',exact:true}).click({timeout:t});
      await expect(dialog).toHaveCount(0,{timeout:t});
      await form.getByRole('button',{name:'Chọn bảng giá',exact:true}).click({timeout:t});
      await expect(a).toHaveValue('',{timeout:t});await expect(b).toHaveValue('',{timeout:t});
      await dialog.getByRole('button',{name:'Bỏ qua',exact:true}).click({timeout:t});
      await form.getByRole('button',{name:'Hủy',exact:true}).click({timeout:t}).catch(()=>admin.keyboard.press('Escape'));
      return 'Hai bảng phụ mẫu; 0 khác ô trống, Bỏ qua và mở lại không lưu giá riêng; giá chung không đổi.';
    });
    await step([formulaKey],admin,async()=>{
      await createPrice(listA);
      await open(admin,'/settings/goods/price-lists');
      const row=admin.getByRole('row').filter({has:admin.getByRole('rowheader',{name:listA,exact:true})});
      await row.getByRole('button',{name:'Xem mặt hàng',exact:true}).click({timeout:t});
      const items=admin.getByRole('region',{name:'Mặt hàng bảng '+listA,exact:true});
      await items.getByRole('searchbox',{name:'SKU hoặc tên hàng'}).fill('TRIAL-001',{timeout:t});
      await items.getByRole('button',{name:'Lọc mặt hàng'}).click({timeout:t});
      const chosen=items.getByRole('row').filter({hasText:'TRIAL-001'}).filter({has:admin.getByRole('cell',{name:'Hộp',exact:true})});
      await expect(chosen).toBeVisible({timeout:t});
      const add=chosen.getByRole('button',{name:'Thêm theo giá chung',exact:true});
      if(await add.count())await add.click({timeout:t});
      const amount=chosen.getByLabel('Giá riêng TRIAL-001 · Hộp',{exact:true});
      await expect(amount).toHaveValue('100.000',{timeout:t});
      await chosen.getByRole('button',{name:'Công thức',exact:true}).click({timeout:t});
      const formula=admin.getByRole('dialog',{name:'Đặt giá theo công thức',exact:true});
      await expect(formula.getByLabel('Nguồn giá').locator('option')).toHaveText(['Giá hiện tại','Giá vốn','Giá nhập cuối','Giá chung'],{timeout:t});
      await formula.getByLabel('Nguồn giá').selectOption('CURRENT',{timeout:t});
      await formula.getByLabel('Cách tính').selectOption('DECREASE',{timeout:t});
      await formula.getByLabel('Đơn vị công thức').selectOption('PERCENT',{timeout:t});
      await formula.getByLabel('Giá trị',{exact:true}).fill('10',{timeout:t});
      await formula.getByRole('button',{name:'Xem trước giá',exact:true}).click({timeout:t});
      await expect(formula.getByRole('region',{name:'Giá xem trước'})).toContainText('90.000',{timeout:t});
      await formula.getByRole('button',{name:'Bỏ qua',exact:true}).click({timeout:t});
      await expect(formula).toHaveCount(0,{timeout:t});
      await expect(amount).toHaveValue('100.000',{timeout:t});
      return '4 nguồn; giảm10% từ100.000 → preview90.000, bỏ qua giữ100.000; không sửa giá chung/sổ.';
    });
    await step(['AC-SGO-021'],admin,async()=>{
      await open(admin,'/settings/goods/units');
      const table=admin.getByRole('table');
      await expect(table.getByRole('columnheader',{name:'Tên đơn vị tính'})).toBeVisible({timeout:t});
      await expect(table.getByRole('columnheader',{name:'Số SKU'})).toBeVisible({timeout:t});
      const row=table.getByRole('row').filter({has:admin.getByRole('rowheader',{name:'Hộp',exact:true})});
      await expect(row.getByRole('button',{name:'Đổi tên Hộp',exact:true})).toBeVisible({timeout:t});
      const count=normalizeCount(await row.getByRole('cell').first().innerText({timeout:t}));
      await open(admin,'/products');
      await admin.getByLabel('Trạng thái hàng hóa',{exact:true}).selectOption('all',{timeout:t});
      await expectSkuCount(admin,count);
      return 'Đơn vị Hộp hiển thị '+count+' SKU và tác vụ; tổng SKU fixture dùng Hộp trùng danh sách tất cả trạng thái.';
    });
    await step(['AC-SGO-054'],admin,async()=>{
      const brand='Mya mẫu A';
      await open(admin,'/settings/goods/brands');
      const table=admin.getByRole('table');
      const row=table.getByRole('row').filter({has:admin.getByRole('rowheader',{name:brand,exact:true})});
      await expect(row.getByRole('button',{name:'Sửa '+brand,exact:true})).toBeVisible({timeout:t});
      await expect(table.getByRole('columnheader',{name:'SL hàng hóa'})).toBeVisible({timeout:t});
      const count=normalizeCount(await row.getByRole('cell').first().innerText({timeout:t}));
      await open(admin,'/products');
      await admin.getByLabel('Trạng thái hàng hóa',{exact:true}).selectOption('all',{timeout:t});
      const group=catalogFilter(admin,'Thương hiệu');
      await group.locator('summary').click({timeout:t});
      await group.getByRole('checkbox',{name:new RegExp(brand)}).check({timeout:t});
      await group.getByRole('button',{name:'Áp dụng',exact:true}).click({timeout:t});
      await expectSkuCount(admin,count);
      return brand+' có '+count+' SKU; lọc danh sách tất cả trạng thái cùng số.';
    });
    await step(['AC-SGO-062'],admin,async()=>{
      await open(admin,'/settings/goods/locations');
      const existing=admin.getByRole('rowheader',{name:locationName,exact:true});
      await admin.getByRole('button',{name:'Tạo vị trí',exact:true}).waitFor({state:'visible',timeout:t});
      if(!await existing.count()){
        await admin.getByRole('button',{name:'Tạo vị trí',exact:true}).click({timeout:t});
        const form=admin.getByRole('dialog',{name:'Tạo vị trí',exact:true});
        await form.getByLabel('Tên vị trí',{exact:true}).fill(locationName,{timeout:t});
        await form.getByRole('button',{name:'Lưu',exact:true}).click({timeout:t});
      }
      await expect(existing).toBeVisible({timeout:t});
      const row=admin.getByRole('row').filter({has:existing});
      await expect(row.getByRole('button',{name:'Sửa '+locationName,exact:true})).toBeVisible({timeout:t});
      await expect(row.getByRole('cell',{name:'0',exact:true})).toBeVisible({timeout:t});
      const form=await editSku(admin,'TRIAL-003','Son môi');
      await form.getByRole('checkbox',{name:locationName,exact:true}).check({timeout:t});
      await form.getByRole('button',{name:'Lưu thay đổi',exact:true}).click({timeout:t});
      await expect(form).toHaveCount(0,{timeout:t});
      try{
        await open(admin,'/settings/goods/locations');
        await expect(row.getByRole('cell',{name:'1',exact:true})).toBeVisible({timeout:t});
        await open(admin,'/products');
        const group=catalogFilter(admin,'Vị trí');
        await group.locator('summary').click({timeout:t});
        await group.getByRole('checkbox',{name:new RegExp(locationName)}).check({timeout:t});
        await group.getByRole('button',{name:'Áp dụng',exact:true}).click({timeout:t});
        await expectSkuCount(admin,1);
        await expect(catalogRow(admin,'TRIAL-003')).toBeVisible({timeout:t});
      }finally{
        const restore=await editSku(admin,'TRIAL-003','Son môi');
        await restore.getByRole('checkbox',{name:locationName,exact:true}).uncheck({timeout:t});
        await restore.getByRole('button',{name:'Lưu thay đổi',exact:true}).click({timeout:t});
        await expect(restore).toHaveCount(0,{timeout:t});
        await open(admin,'/settings/goods/locations');
        await expect(row.getByRole('cell',{name:'0',exact:true})).toBeVisible({timeout:t});
      }
      return 'Kệ mẫu hiện tên/SL/thao tác; gán TRIAL-003 đếm1 và lọc đúng, bỏ gán đếm0.';
    });
    await step(['HH42'],staff,async()=>{
      const forbidden=[];
      const read=r=>{if(/\/stock-(ledger|balance-cost)(\/|$)/u.test(r.url()))forbidden.push(r.url())};
      staff.on('request',read);
      try{
        await open(staff,'/products');
        const detail=await openSku(staff,'TRIAL-001','Sữa rửa mặt');
        await detail.getByRole('tab',{name:'Tồn kho',exact:true}).click({timeout:t});
        await expect(detail.getByRole('tab',{name:'Thẻ kho',exact:true})).toHaveCount(0,{timeout:t});
        await expect(detail.getByText('Giá vốn',{exact:true})).toHaveCount(0,{timeout:t});
        await expect(staff.getByRole('button',{name:'Xem thẻ kho TRIAL-001',exact:true})).toHaveCount(0,{timeout:t});
        await expect(staff.getByRole('button',{name:'Tạo hàng hóa',exact:true})).toHaveCount(0,{timeout:t});
        assert.deepEqual(forbidden,[]);
      }finally{staff.off('request',read);}
      await open(admin,'/products');
      const detail=await openSku(admin,'TRIAL-001','Sữa rửa mặt');
      await detail.getByRole('tab',{name:'Thẻ kho',exact:true}).click({timeout:t});
      await expect(detail.getByText(/Bán tại quầy|Nhập hàng/u).first()).toBeVisible({timeout:t});
      return 'Staff thật không có Thẻ kho/giá vốn/tạo hàng và không phát request stock ledger/cost; Admin đọc thẻ kho thật.';
    });
    await step(['TC-SGO-X10'],admin,async()=>{
      const path='/settings/goods/categories';
      await open(admin,path);
      await admin.getByRole('button',{name:'Đổi thứ tự hiển thị',exact:true}).click({timeout:t});
      const order=admin.getByRole('dialog',{name:'Đổi thứ tự hiển thị nhóm hàng',exact:true});
      const orderList=order.getByRole('list',{name:'Thứ tự nhóm hàng'});
      await expect(orderList.getByRole('listitem').first()).toBeVisible({timeout:t});
      const names=await orderList.getByRole('listitem').locator(':scope > span').allTextContents();
      assert.ok(names.length>=2,'Fixture thiếu hai nhóm cùng cấp');
      await order.getByRole('button',{name:'Bỏ qua',exact:true}).click({timeout:t});
      await admin.getByRole('button',{name:'Tạo nhóm hàng',exact:true}).click({timeout:t});
      const create=admin.getByRole('dialog',{name:'Tạo nhóm hàng',exact:true});
      await create.getByLabel('Tên nhóm hàng',{exact:true}).fill(childName,{timeout:t});
      await create.getByLabel('Nhóm cha',{exact:true}).selectOption({label:names[0]},{timeout:t});
      await create.getByRole('button',{name:'Lưu',exact:true}).click({timeout:t});
      await expect(admin.getByRole('rowheader',{name:childName,exact:true})).toBeVisible({timeout:t});
      const expected=[names[1],names[0],childName,...names.slice(2)];
      async function move(label,direction){
        await open(admin,path);
        await admin.getByRole('button',{name:'Đổi thứ tự hiển thị',exact:true}).click({timeout:t});
        await order.getByRole('button',{name:'Đưa '+label+' '+direction,exact:true}).click({timeout:t});
        await order.getByRole('button',{name:'Lưu thứ tự',exact:true}).click({timeout:t});
        await expect(order).toHaveCount(0,{timeout:t});
      }
      try{
        await move(names[0],'xuống');
        await open(admin,'/products');
        const group=catalogFilter(admin,'Nhóm hàng');
        await group.locator('summary').click({timeout:t});
        await expect(group.getByRole('checkbox',{name:new RegExp(childName)})).toBeVisible({timeout:t});
        const catalogNames=(await group.locator('.catalog-choices label').allTextContents()).map(s=>s.replace(/\s*\([\d.,]+\)\s*$/u,'').trim());
        assert.deepEqual(catalogNames,expected);
        await open(admin,'/inventory/stocktakes');
        const cc=admin.getByLabel('Nhóm hàng',{exact:true}).locator('option');
        await expect(cc).toHaveText(['Tất cả nhóm hàng',names[1],names[0],names[0]+' / '+childName,...names.slice(2)],{timeout:t});
        await open(admin,'/reports?report=GOODS_SALES');
        const filter=admin.locator('details.work-picks').filter({has:admin.getByText('Nhóm hàng (gồm nhóm con)',{exact:true})});
        await filter.locator('summary').click({timeout:t});
        await expect(filter.getByRole('group',{name:'Nhóm hàng (gồm nhóm con)'}).locator('label span'))
          .toHaveText([names[1],names[0],names[0]+' / '+childName,...names.slice(2)],{timeout:t});
      }finally{
        await open(admin,path);
        await admin.getByRole('button',{name:'Đổi thứ tự hiển thị',exact:true}).click({timeout:t});
        const now=await orderList.getByRole('listitem').locator(':scope > span').allTextContents();
        if(now[0]!==names[0]){
          await order.getByRole('button',{name:'Đưa '+names[0]+' lên',exact:true}).click({timeout:t});
          await order.getByRole('button',{name:'Lưu thứ tự',exact:true}).click({timeout:t});
          await expect(order).toHaveCount(0,{timeout:t});
        }else await order.getByRole('button',{name:'Bỏ qua',exact:true}).click({timeout:t});
        const remove=admin.getByRole('button',{name:'Xóa '+childName,exact:true});
        if(await remove.isEnabled()){
          await remove.click({timeout:t});
          await admin.getByRole('dialog',{name:'Xóa nhóm hàng',exact:true}).getByRole('button',{name:'Xóa nhóm hàng',exact:true}).click({timeout:t});
          await expect(admin.getByRole('rowheader',{name:childName,exact:true})).toHaveCount(0,{timeout:t});
        }
      }
      return 'Đổi thứ tự 2 nhóm gốc, child không đổi cha ở Hàng hóa/Kiểm kho/Báo cáo; khôi phục thứ tự và xóa child mẫu.';
    });
    return records;
  }finally{admin.setDefaultTimeout(15000);staff.setDefaultTimeout(15000);}
}
