import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {expect} from '@playwright/test';

// Focused retest of three groups that were blocked during original UI pass.
// Browser interactions only; proof is the parent runner's read-only DB snapshot.
export async function runStockRetry({admin,store,proof}){
  const results=[],path='/inventory/stocktakes';
  const main=()=>admin.locator('main');
  const detail=()=>admin.getByRole('region',{name:'Chi tiết phiếu kiểm kho'});
  const links=()=>admin.locator('a.stocktake-code');
  const codeLink=code=>admin.getByRole('link',{name:code,exact:true});
  const statuses=()=>admin.locator('.stocktake-status');
  const list=async()=>{
    await admin.goto(store.origin+path,{timeout:15000});
    await expect(main().getByRole('heading',{name:'Kiểm kho',exact:true})).toBeVisible();
    await expect(links().first()).toBeVisible({timeout:10000});
  };
  // The select's wrapping label also contains its option text. Locate by
  // rendered filter structure and assert the exact options, not accessible
  // label equality that varies when options are already populated.
  const openFilter=async()=>{
    const aside=admin.locator('aside[aria-label="Bộ lọc kiểm kho"]');
    if(!await aside.isVisible())await admin.getByRole('button',{name:/^Bộ lọc/u}).click();
    await expect(aside).toBeVisible({timeout:5000});
    const status=aside.locator('select').first();
    const dates=aside.locator('input[type=date]');
    await expect(status).toBeVisible();
    await expect(dates).toHaveCount(2);
    const opts=await status.locator('option').evaluateAll(nodes=>nodes.map(node=>node.value));
    assert.deepEqual(opts,['','DRAFT','BALANCED','CANCELLED']);
    return {aside,status,from:dates.first(),to:dates.nth(1)};
  };
  const stable=before=>{
    const after=proof();
    for(const field of ['stock','ledger','badStock','sku','cash','customerDebt','supplierDebt','customers','bookings','shipping','returns','funds']){
      assert.deepEqual(after[field],before[field],'Retry changed '+field);
    }
    return after;
  };
  async function run(keys,task){
    const before=proof();
    try{const result=await task();stable(before);results.push({keys,status:'Đạt',detail:result});}
    catch(error){
      stable(before);
      const description=String(error.message??error).replace(/\s+/gu,' ').slice(0,360);
      let visible='';
      try{visible=(await main().innerText({timeout:1000})).replace(/\s+/gu,' ').slice(0,170);}catch{/* diagnostics optional */}
      results.push({keys,status:'Vướng',detail:description+' | Màn: '+visible});
    }
  }
  admin.setDefaultTimeout(5000);
  try{
    await run(['EC-IC-001','AC-IC-065','TC-IC-012','EC-IC-016'],async()=>{
      await list();const code=(await links().first().innerText()).trim();
      await codeLink(code).click();await expect(detail()).toBeVisible();
      const {aside,status,from,to}=await openFilter();
      // A future period must exclude the selected saved document. Wait for
      // committed URL and actual empty state rather than relying on delay.
      await from.fill('2099-01-01');await from.press('Tab');
      await expect(admin).toHaveURL(/(?:\?|&)from=2099-01-01(?:&|$)/u);
      await expect(main().getByText('Không có phiếu phù hợp bộ lọc.',{exact:true})).toBeVisible({timeout:8000});
      await expect(detail()).toHaveCount(0);
      await expect(links()).toHaveCount(0);
      const reset=aside.getByRole('button',{name:'Xóa bộ lọc',exact:true});
      await reset.click();
      await expect(from).toHaveValue('');await expect(to).toHaveValue('');await expect(status).toHaveValue('');
      await expect(main().getByRole('searchbox',{name:'Mã phiếu',exact:true})).toHaveValue('');
      await expect(main().getByLabel('Số trang',{exact:true})).toHaveValue('1');
      await expect(codeLink(code)).toBeVisible({timeout:8000});
      return 'Phiếu '+code+' đang mở; lọc từ 01/01/2099 → empty và chi tiết đóng. Xóa bộ lọc khôi phục ngày trống, tất cả trạng thái, tìm kiếm trống, trang 1 và phiếu ban đầu.';
    });
    await run(['AC-IC-035','TC-IC-003','EC-IC-004','EC-IC-019'],async()=>{
      await list();
      let states=await statuses().allTextContents(),added='';
      // The prior pass left one DRAFT, and seed plus scenario 10 have BALANCED.
      // If CANCELLED is absent, create a separate zero-posted synthetic draft
      // and cancel by UI. Do not touch the prior draft nor balance any stock.
      if(!states.includes('Đã hủy')){
        const before=proof();
        await main().getByRole('link',{name:'Tạo phiếu kiểm kho',exact:true}).click();
        await expect(main().getByRole('heading',{name:'Lập phiếu kiểm kho',exact:true})).toBeVisible();
        await main().getByRole('searchbox',{name:'Tìm theo mã, tên hoặc mã vạch'}).fill('TRIAL-001');
        await main().getByRole('button',{name:'Tìm SKU',exact:true}).click();
        await main().getByRole('button',{name:/^TRIAL-001 ·/u}).click();
        await expect(main().getByRole('spinbutton',{name:'Thực tế TRIAL-001',exact:true})).toHaveValue('');
        await main().getByRole('textbox',{name:'Ghi chú',exact:true}).fill('Nháp mẫu hủy để kiểm bộ lọc 166');
        await main().getByRole('button',{name:'Lưu tạm',exact:true}).click();
        const heading=detail().getByRole('heading',{name:/KK\d+ · Phiếu tạm/u});
        await expect(heading).toBeVisible({timeout:12000});
        added=(await heading.innerText()).match(/KK\d+/u)?.[0]??'';assert.ok(added);
        await detail().getByRole('button',{name:'Hủy phiếu tạm',exact:true}).click();
        const dialog=admin.getByRole('dialog',{name:'Xác nhận hủy phiếu tạm',exact:true});
        await expect(dialog).toBeVisible();
        await dialog.getByLabel('Lý do hủy',{exact:true}).fill('Chỉ tạo nháp mẫu để kiểm bộ lọc 166');
        await dialog.getByRole('button',{name:'Xác nhận hủy',exact:true}).click();
        await expect(detail().getByRole('heading',{name:added+' · Đã hủy',exact:true})).toBeVisible({timeout:10000});
        assert.equal(Number(stable(before).stocktakes)-Number(before.stocktakes),1);
        await list();states=await statuses().allTextContents();
      }
      assert.ok(states.includes('Phiếu tạm')&&states.includes('Đã cân bằng')&&states.includes('Đã hủy'),'Fixture không có đủ ba trạng thái: '+states.join(', '));
      const initial=await links().allTextContents(),total=initial.length;
      const {status}=await openFilter();
      await status.selectOption('DRAFT');
      await expect(admin).toHaveURL(/(?:\?|&)status=DRAFT(?:&|$)/u);
      await expect(statuses().first()).toHaveText('Phiếu tạm',{timeout:8000});
      for(const item of await statuses().all())await expect(item).toHaveText('Phiếu tạm');
      await status.selectOption('');
      await expect(admin).not.toHaveURL(/(?:\?|&)status=/u);
      await expect(links()).toHaveCount(total,{timeout:8000});
      assert.deepEqual(await links().allTextContents(),initial);
      const allStates=await statuses().allTextContents();
      assert.ok(allStates.includes('Phiếu tạm')&&allStates.includes('Đã cân bằng')&&allStates.includes('Đã hủy'));
      return (added?'Tạo/hủy duy nhất nháp mẫu '+added+' không đổi tồn/quỹ/nợ. ':'Fixture đã đủ ba trạng thái. ')+'Lọc Phiếu tạm chỉ hiện DRAFT; chọn Tất cả trạng thái khôi phục đúng '+total+' mã gồm DRAFT, BALANCED, CANCELLED.';
    });
    await run(['AC-IC-024','AC-IC-057'],async()=>{
      await list();
      const row=admin.locator('tr').filter({has:admin.locator('.stocktake-status').filter({hasText:/^Đã cân bằng$/u})}).first();
      const code=(await row.locator('a.stocktake-code').innerText()).trim();
      assert.match(code,/^KK\d+$/u);
      await row.locator('a.stocktake-code').click();
      await expect(detail().getByRole('heading',{name:code+' · Đã cân bằng',exact:true})).toBeVisible();
      const link=detail().getByRole('link',{name:'Mở PDF A4',exact:true});
      const ctx=admin.context(),existing=new Set(ctx.pages());
      let resolveDownload;
      const downloaded=new Promise(resolve=>{resolveDownload=resolve;});
      const onDownload=d=>resolveDownload({download:d});
      const opened=p=>p.on('download',onDownload);
      admin.on('download',onDownload);ctx.on('page',opened);
      try{
        await expect(link).toBeVisible({timeout:20000});
        const response=ctx.waitForEvent('response',{predicate:r=>/\/api\/v1\/print-documents\/[^/]+\/pdf$/u.test(r.url()),timeout:20000}).then(r=>({response:r}));
        // A native PDF download may race with network response. A failed
        // response.body() on Chromium does not prove missing PDF: read actual
        // download bytes instead, exactly as in the already validated Staff run.
        await link.click();
        const event=await Promise.race([downloaded,response]);
        let body;
        if(event.download)body=await readFile(await event.download.path());
        else{
          const r=event.response;assert.equal(r.status(),200);assert.match(r.headers()['content-type']??'',/application\/pdf/u);
          try{body=await r.body();}catch{
            const received=await Promise.race([downloaded,new Promise((_,reject)=>setTimeout(()=>reject(Error('No readable browser PDF response or download')),10000))]);
            body=await readFile(await received.download.path());
          }
        }
        assert.equal(body.subarray(0,5).toString(),'%PDF-');assert.ok(body.length>100);
        return 'Mở PDF A4 bằng link thật của phiếu '+code+'; đọc '+body.length+' bytes PDF hợp lệ từ phản hồi hoặc tải browser. Chưa dùng máy in vật lý.';
      }finally{
        admin.off('download',onDownload);ctx.off('page',opened);
        for(const page of ctx.pages())if(!existing.has(page)){page.off('download',onDownload);await page.close().catch(()=>{});}
      }
    });
  }finally{admin.setDefaultTimeout(15000);}
  return results;
}
