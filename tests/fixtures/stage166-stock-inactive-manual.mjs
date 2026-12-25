import assert from 'node:assert/strict';
import {expect} from '@playwright/test';

// Guarded synthetic-trial browser only. Restore the original product status
// even when an assertion fails; never save a stocktake or alter stock.
export async function runStockInactiveManual({admin,store,proof}){
  const sku='TRIAL-001',code='KK000002';
  const before=proof(),results=[];
  const list=()=>admin.goto(store.origin+'/inventory/stocktakes',{timeout:15000});
  const detail=()=>admin.getByRole('region',{name:'Chi tiết phiếu kiểm kho'});
  const product=()=>admin.getByRole('region',{name:'Chi tiết '+sku,exact:true});
  const row=()=>admin.getByRole('row').filter({has:admin.getByRole('rowheader',{name:sku,exact:true})});
  const stop='Ngừng kinh doanh',resume='Kinh doanh trở lại';
  let productUrl='',originallyActive=false,quantity='',restored=false;
  const stable=()=>{
    const after=proof();
    for(const field of ['stock','ledger','badStock','sku','cash','customerDebt','supplierDebt','customers','bookings','shipping','returns','funds','stocktakes'])
      assert.deepEqual(after[field],before[field],'Unexpected change: '+field);
  };
  async function openSource(){
    await list();await admin.getByRole('link',{name:code,exact:true}).click();
    await expect(detail()).toBeVisible();
  }
  async function openProduct(){
    await admin.goto(productUrl,{timeout:15000});
    await expect(product()).toBeVisible({timeout:10000});
  }
  async function toggle(label){
    await product().getByRole('button',{name:label,exact:true}).click();
    const dialog=admin.getByRole('dialog',{name:label+'?',exact:true});
    await expect(dialog.getByRole('list',{name:'SKU sẽ đổi trạng thái'})).toContainText(sku);
    await expect(dialog.getByRole('listitem')).toHaveCount(1);
    await dialog.getByRole('button',{name:'Xác nhận',exact:true}).click();
    await expect(dialog).toHaveCount(0,{timeout:10000});
    await openProduct();
    await expect(product().getByRole('button',{name:label===stop?resume:stop,exact:true})).toBeVisible();
  }
  const failure=e=>String(e.message??e).replace(/\s+/gu,' ').slice(0,350);
  const copyKeys=['AC-IC-071','TC-IC-024','EC-IC-024','EC-IC-041'];
  const pickerKeys=['AC-ICC-012','TC-ICC-013'];
  async function run(keys,task){
    try{results.push({keys,...await task()});}
    catch(error){results.push({keys,status:'Vướng',detail:failure(error)});}
  }
  async function readLine(){
    await expect(row()).toHaveCount(1);
    await expect(row().locator('[data-label="Tồn đối chiếu"]')).toHaveText(quantity);
    await expect(row().getByRole('spinbutton',{name:'Thực tế '+sku,exact:true})).toHaveValue('');
    return await row().getByText(/Ngừng kinh doanh/u).isVisible();
  }
  admin.setDefaultTimeout(6000);
  try{
    await openSource();
    const link=detail().getByRole('link',{name:sku,exact:true});await expect(link).toBeVisible();
    const href=await link.getAttribute('href');assert.ok(href?.startsWith('/products?'));
    const url=new URL(href,store.origin);url.searchParams.set('businessStatus','all');productUrl=url.href;
    await openProduct();
    await expect(product().getByRole('button',{name:stop,exact:true})).toBeVisible();
    originallyActive=true;
    // Read-only fixture proof supplies the actual current quantity; the product
    // profile need not have the Stock tab open. The copied row must show it.
    quantity=new Intl.NumberFormat('vi-VN').format(Number(before.sku));
    assert.ok(Number(before.sku)>0,'Synthetic SKU must have positive on-hand');
    await toggle(stop);
    stable();
    await run(copyKeys,async()=>{
      await openSource();
      await expect(detail().getByRole('link',{name:sku,exact:true})).toBeVisible();
      await detail().getByRole('link',{name:'Sao chép',exact:true}).click();
      await expect(admin.getByRole('heading',{name:'Lập phiếu kiểm kho',exact:true})).toBeVisible();
      const warning=await readLine();
      await expect(admin.getByRole('textbox',{name:'Ghi chú',exact:true})).toHaveValue('');
      await admin.getByRole('link',{name:'Về danh sách phiếu',exact:true}).click();
      await expect(admin.getByRole('heading',{name:'Kiểm kho',exact:true})).toBeVisible();
      return {status:warning?'Đạt':'Thiếu giao diện',detail:'Sao chép '+code+' giữ '+sku+' đã ngừng, tồn hiện tại '+quantity+', số thực tế và ghi chú trống; '+(warning?'có nhãn Ngừng kinh doanh.':'thiếu nhãn Ngừng kinh doanh.')+' Không lưu phiếu.'};
    });
    await run(pickerKeys,async()=>{
      await list();await admin.getByRole('link',{name:'Tạo phiếu kiểm kho',exact:true}).click();
      await expect(admin.getByRole('heading',{name:'Lập phiếu kiểm kho',exact:true})).toBeVisible();
      await admin.getByRole('searchbox',{name:'Tìm theo mã, tên hoặc mã vạch'}).fill(sku);
      await admin.getByRole('button',{name:'Tìm SKU',exact:true}).click();
      const button=admin.getByRole('button',{name:new RegExp('^'+sku+' ·')});
      await expect(button).toBeVisible();
      const pickerWarning=await button.locator('..').getByText(stop,{exact:true}).isVisible();
      await button.click();const lineWarning=await readLine();
      admin.once('dialog',d=>d.accept());
      await admin.getByRole('link',{name:'Về danh sách phiếu',exact:true}).click();
      await expect(admin.getByRole('heading',{name:'Kiểm kho',exact:true})).toBeVisible();
      return {status:pickerWarning&&lineWarning?'Đạt':'Thiếu giao diện',detail:'Tìm/chọn '+sku+' đã ngừng, tồn hiện tại '+quantity+', thực tế trống. Nhãn Ngừng kinh doanh: tìm kiếm '+pickerWarning+'; dòng '+lineWarning+'. Thoát không lưu.'};
    });
  }catch(error){
    const pending=[...copyKeys,...pickerKeys].filter(key=>!results.some(r=>r.keys.includes(key)));
    if(pending.length)results.push({keys:pending,status:'Chưa kiểm',detail:'Không hoàn tất thiết lập mẫu: '+failure(error)});
  }finally{
    try{
      if(originallyActive){
        await openProduct();
        if(await product().getByRole('button',{name:resume,exact:true}).isVisible())await toggle(resume);
        await expect(product().getByRole('button',{name:stop,exact:true})).toBeVisible();
        restored=true;
      }
      stable();
    }finally{admin.setDefaultTimeout(15000);}
    if(originallyActive&&!restored)throw new Error('Could not restore active synthetic SKU '+sku);
  }
  return results.map(result=>({...result,detail:result.detail+(restored?' Đã khôi phục SKU kinh doanh; đối soát tồn/tiền/nợ/số phiếu không đổi.':'')}));
}
