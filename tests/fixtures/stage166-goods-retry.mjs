// Focused 166.4 rerun only, after original synthetic trial and previous scenarios.
// All mutations use the real browser UI, restoring temporary permissions/order.
import assert from 'node:assert/strict';
import {expect} from '@playwright/test';
const t=10000;
const conversionKey='PRD-AC-18 / PRD-TC-18', childName='G166 nhóm con thử';
const catalogFilter=(p,label)=>p.locator('details.catalog-filter').filter({has:p.locator('summary').getByText(label,{exact:true})});
async function choose(scope,label,option){
  const select=scope.locator('label.field').filter({hasText:new RegExp('^'+label,'u')}).locator('select');
  await expect(select).toHaveCount(1,{timeout:t});
  const entry=select.locator('option').filter({hasText:new RegExp('^'+option+'$','u')});
  await expect(entry).toHaveCount(1,{timeout:t});
  const value=await entry.getAttribute('value');
  assert.ok(value,'Không có ID lựa chọn: '+option);
  await select.selectOption({value},{timeout:t});
  await expect(select).toHaveValue(value,{timeout:t});
}
export async function runGoodsRetry({admin,staff,store,proof,only}){
  const records=[],origin=store.origin??String(store).replace(/\/$/u,'');
  const open=(p,path)=>p.goto(origin+path,{timeout:20000});
  async function step(keys,p,fn){
    if(only&&!keys.some(key=>only.includes(key)))return;
    const before=proof();let status='Đạt',detail='';
    try{detail=await fn();}
    catch(e){status='Vướng';detail=String(e.message??e).slice(0,750);}
    try{const after=proof();for(const k of ['stock','ledger','badStock','cash','funds','customerDebt','supplierDebt','customers','bookings','shipping','returns','stocktakes'])assert.deepEqual(after[k],before[k],k+' changed');}
    catch(e){status='Vướng';detail+=' | '+String(e.message??e);}
    records.push({keys,status,detail});
    console.log('GOODS_RETRY '+JSON.stringify(records.at(-1)));
  }
  const cancelDraft=async(p,dialog)=>{
    await dialog.getByRole('button',{name:'Hủy',exact:true}).click({timeout:t});
    const discard=p.getByRole('alertdialog',{name:'Bỏ thay đổi chưa lưu?'});
    await expect(discard).toBeVisible({timeout:t});
    await discard.getByRole('button',{name:'Bỏ nháp',exact:true}).click({timeout:t});
    await expect(dialog).toHaveCount(0,{timeout:t});
  };
  admin.setDefaultTimeout(t);staff.setDefaultTimeout(t);
  try{
    await step([conversionKey],admin,async()=>{
      await open(admin,'/products');
      await admin.getByRole('button',{name:'Tạo hàng hóa',exact:true}).click({timeout:t});
      const form=admin.getByRole('dialog',{name:'Tạo hàng hóa',exact:true});
      await expect(form.getByText('Chọn đơn vị cơ bản trước khi thêm đơn vị quy đổi.',{exact:true})).toBeVisible({timeout:t});
      await choose(form,'Đơn vị cơ bản','Hộp');
      await form.getByLabel('Giá bán cơ bản (₫)',{exact:true}).fill('250000',{timeout:t});
      await form.getByRole('button',{name:'Thêm đơn vị quy đổi',exact:true}).click({timeout:t});
      await choose(form,'Chọn đơn vị quy đổi 1','Lốc mẫu');
      await form.getByLabel('Hệ số 1',{exact:true}).fill('4',{timeout:t});
      await form.getByRole('button',{name:'Dùng giá gợi ý',exact:true}).click({timeout:t});
      await expect(form.getByLabel('Giá bán quy đổi 1 (₫)',{exact:true})).toHaveValue('1.000.000',{timeout:t});
      await form.getByLabel('Giá bán quy đổi 1 (₫)',{exact:true}).fill('950000',{timeout:t});
      await expect(form.getByLabel('Giá bán quy đổi 1 (₫)',{exact:true})).toHaveValue('950.000',{timeout:t});
      await cancelDraft(admin,form);
      return 'Cảnh báo thiếu ĐVT; Hộp ×4, gợi ý 1.000.000, sửa 950.000; hủy nháp không ghi.';
    });
    await step(['TC-SGO-X10'],admin,async()=>{
      const path='/settings/goods/categories';
      await open(admin,path);
      await admin.getByRole('button',{name:'Đổi thứ tự hiển thị',exact:true}).click({timeout:t});
      const order=admin.getByRole('dialog',{name:'Đổi thứ tự hiển thị nhóm hàng',exact:true});
      const orderList=order.getByRole('list',{name:'Thứ tự nhóm hàng'});
      await expect(orderList.getByRole('listitem').first()).toBeVisible({timeout:t});
      const names=(await orderList.locator('li > span').allTextContents()).map(s=>s.trim());
      assert.ok(names.length>=2,'Fixture thiếu hai nhóm cùng cấp');
      await order.getByRole('button',{name:'Bỏ qua',exact:true}).click({timeout:t});
      await admin.getByRole('button',{name:'Tạo nhóm hàng',exact:true}).click({timeout:t});
      const create=admin.getByRole('dialog',{name:'Tạo nhóm hàng',exact:true});
      await create.getByLabel('Tên nhóm hàng',{exact:true}).fill(childName,{timeout:t});
      await choose(create,'Nhóm cha',names[0]);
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
        const cc=admin.locator('label.field').filter({hasText:/^Nhóm hàng/u}).locator('select option');
        await expect(cc).toHaveText(['Tất cả nhóm hàng',names[1],names[0],names[0]+' / '+childName,...names.slice(2)],{timeout:t});
        await open(admin,'/reports?report=GOODS_SALES');
        const filter=admin.locator('details.work-picks').filter({has:admin.getByText('Nhóm hàng (gồm nhóm con)',{exact:true})});
        await filter.locator('summary').click({timeout:t});
        await expect(filter.getByRole('group',{name:'Nhóm hàng (gồm nhóm con)'}).locator('label span'))
          .toHaveText([names[1],names[0],names[0]+' / '+childName,...names.slice(2)],{timeout:t});
      }finally{
        await open(admin,path);
        await admin.getByRole('button',{name:'Đổi thứ tự hiển thị',exact:true}).click({timeout:t});
        const now=(await orderList.locator('li > span').allTextContents()).map(s=>s.trim());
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
    await step(['HH42'],staff,async()=>{
      const viewport=staff.viewportSize();
      const permissionDialog=admin.getByRole('dialog',{name:'Phân quyền Staff'});
      const right=permissionDialog.getByRole('checkbox',{name:'Xem thẻ kho',exact:true});
      async function openRights(){
        await open(admin,'/settings/users');
        await admin.getByRole('link',{name:'Nhân viên mẫu',exact:true}).click({timeout:t});
        await admin.getByRole('button',{name:'Phân quyền',exact:true}).click({timeout:t});
        await expect(right).toBeVisible({timeout:t});
      }
      const save=async()=>{
        await permissionDialog.getByRole('button',{name:'Lưu quyền',exact:true}).click({timeout:t});
        await expect(permissionDialog).toHaveCount(0,{timeout:t});
        await expect(admin.getByText('Đã cập nhật quyền.',{exact:true})).toBeVisible({timeout:t});
      };
      let granted=false;
      let downloads=0;
      const countDownload=()=>downloads++;
      staff.on('download',countDownload);
      const trigger=sku=>staff.getByRole('button',{name:'Xem thẻ kho '+sku,exact:true});
      async function find(sku){
        await open(staff,'/products');
        await staff.getByRole('searchbox',{name:'Tìm theo mã, tên hoặc mã vạch'}).fill(sku,{timeout:t});
        await expect(staff.getByRole('row').filter({hasText:sku}).first()).toBeVisible({timeout:t});
      }
      const ledger=staff.getByRole('dialog',{name:'Thẻ kho',exact:true});
      try{
        await openRights();
        await expect(right).not.toBeChecked({timeout:t});
        await right.check({timeout:t});
        granted=true;
        await save();
        await staff.setViewportSize({width:390,height:840});
        await find('TRIAL-039');
        const emptyTrigger=trigger('TRIAL-039');
        await emptyTrigger.focus();await staff.keyboard.press('Enter');
        await expect(ledger.getByText('Chưa có biến động.',{exact:true})).toBeVisible({timeout:t});
        await expect(ledger.getByRole('button',{name:'Xuất file'})).toHaveCount(0,{timeout:t});
        await staff.keyboard.press('Escape');
        await expect(ledger).toHaveCount(0,{timeout:t});
        await expect(emptyTrigger).toBeFocused({timeout:t});
        await find('TRIAL-001');
        const usedTrigger=trigger('TRIAL-001');
        await usedTrigger.focus();await staff.keyboard.press('Enter');
        const receiptRows=ledger.getByRole('row').filter({hasText:'Nhập hàng'});
        await expect(receiptRows.first()).toBeVisible({timeout:t});
        await expect(receiptRows.getByRole('button')).toHaveCount(0,{timeout:t});
        await expect(receiptRows.getByRole('link')).toHaveCount(0,{timeout:t});
        await expect(ledger.getByRole('columnheader',{name:'Đơn giá vốn',exact:true})).toHaveCount(0,{timeout:t});
        await expect(ledger.getByRole('columnheader',{name:'Giá vốn sau',exact:true})).toHaveCount(0,{timeout:t});
        const exporter=ledger.getByRole('button',{name:'Xuất file',exact:true});
        await exporter.focus();await staff.keyboard.press('Enter');
        const chooser=staff.getByRole('dialog',{name:'Xuất Thẻ kho',exact:true});
        await expect(chooser.getByRole('combobox',{name:'Định dạng'})).toBeFocused({timeout:t});
        await expect(staff.locator('[role="dialog"]').filter({has:staff.getByText('Thẻ kho',{exact:true})})).toHaveCSS('pointer-events','none',{timeout:t});
        await staff.keyboard.press('Escape');
        await expect(chooser).toHaveCount(0,{timeout:t});
        await expect(exporter).toBeFocused({timeout:t});
        await expect(ledger).toHaveCSS('pointer-events','auto',{timeout:t});
        await staff.keyboard.press('Escape');
        await expect(usedTrigger).toBeFocused({timeout:t});
        assert.equal(downloads,0);
        assert.equal(await staff.locator('html').evaluate(el=>el.scrollWidth),390);
      }finally{
        staff.off('download',countDownload);
        if(viewport)await staff.setViewportSize(viewport);
        if(granted){
          await openRights();
          if(await right.isChecked()){await right.uncheck({timeout:t});await save();}
          else await permissionDialog.getByRole('button',{name:'Hủy',exact:true}).click({timeout:t});
          await find('TRIAL-001');
          await expect(trigger('TRIAL-001')).toHaveCount(0,{timeout:t});
        }
      }
      return 'Staff thật: cấp riêng Xem thẻ kho, SKU 039 rỗng, SKU 001 nhập hàng không link chứng từ/giá vốn; Enter/Escape ở 390px, focus trở lại, hủy xuất 0 download; thu hồi quyền và xác nhận không mở Thẻ kho.';
    });
    return records;
  }finally{admin.setDefaultTimeout(15000);staff.setDefaultTimeout(15000);}
}