import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {expect} from '@playwright/test';

// Read-only proof comes from the guarded fresh-trial runner. Every change below
// is via the UI. Only one extra synthetic DRAFT may be saved; never balance it.
export async function runStockManual({admin,staff,store,proof}){
  const results=[];
  const path='/inventory/stocktakes';
  const nav=()=>admin.getByRole('navigation',{name:'Quản lý'});
  const detail=()=>admin.getByRole('region',{name:'Chi tiết phiếu kiểm kho'});
  const codeLink=code=>admin.getByRole('link',{name:code,exact:true});
  const listCodes=()=>admin.locator('a.stocktake-code');
  const list=async()=>{
    await admin.goto(store.origin+path,{timeout:15000});
    await expect(admin.getByRole('heading',{name:'Kiểm kho',exact:true})).toBeVisible();
    await expect(admin.getByRole('region',{name:'Danh sách phiếu kiểm kho'})).toBeVisible();
  };
  const showFilter=async()=>{
    const filter=admin.getByRole('region',{name:'Bộ lọc kiểm kho'});
    const status=admin.getByLabel('Trạng thái',{exact:true});
    if(!await status.isVisible())await admin.getByRole('button',{name:/^Bộ lọc/}).click();
    await expect(status).toBeVisible();
    return filter;
  };
  const openCode=async(code)=>{
    await list();
    await codeLink(code).click();
    await expect(detail()).toBeVisible();
  };
  const stable=before=>{
    const after=proof();
    for(const field of ['stock','ledger','badStock','sku','cash','customerDebt','supplierDebt','customers','bookings','shipping','returns']){
      assert.deepEqual(after[field],before[field],'Manual stock UI must not change '+field);
    }
    assert.deepEqual(after.funds,before.funds,'Manual stock UI must not alter cash accounts');
  };
  async function run(keys,work){
    const before=proof();
    try{
      const data=await work();
      stable(before);
      const row=typeof data==='string'?{status:'Đạt',detail:data}:data;
      results.push({keys,...row});
    }catch(error){
      stable(before);
      results.push({keys,status:'Vướng',detail:String(error.message??error).split(/\r?\n/u)[0].slice(0,250)});
    }
  }
  let codes=[],balancedCode='',draftCode='';
  const getCodes=async()=>{
    await list();
    await expect(listCodes().first()).toBeVisible();
    codes=await listCodes().allTextContents();
    balancedCode=codes[0].trim();
    return codes;
  };
  admin.setDefaultTimeout(4000);
  try{
    await run(['AC-IC-001','AC-IC-002'],async()=>{
      await list();await expect(nav().getByRole('link',{name:'Hàng hóa',exact:true})).toBeVisible();
      await nav().getByRole('link',{name:'Hàng hóa',exact:true}).click();
      await expect(admin).toHaveURL(/\/products(?:\?|$)/u);
      await expect(nav().getByRole('link',{name:'Xuất dùng nội bộ'})).toHaveCount(0);
      await expect(nav().getByRole('link',{name:'Xuất hủy'})).toHaveCount(0);
      await nav().getByRole('link',{name:'Kiểm kho',exact:true}).click();
      await expect(admin.getByRole('heading',{name:'Kiểm kho',exact:true})).toBeVisible();
      return 'Link Hàng hóa đi thẳng /products; Kiểm kho mở trực tiếp; không có hai menu xuất dùng nội bộ/xuất hủy.';
    });
    await run(['AC-IC-011','AC-IC-039','TC-IC-014'],async()=>{
      await getCodes();
      if(codes.length<2)return {status:'Chưa kiểm',detail:'Fixture không có hai phiếu để thử chuyển inline.'};
      await codeLink(balancedCode).click();
      await expect(detail()).toBeVisible();
      await expect(detail().getByText('Người tạo',{exact:true})).toBeVisible();
      await expect(detail().getByText('Ngày tạo',{exact:true})).toBeVisible();
      await expect(detail().getByText('Người cân bằng',{exact:true})).toBeVisible();
      await expect(detail().getByText('Ngày cân bằng',{exact:true})).toBeVisible();
      for(const label of ['Người tạo','Ngày tạo','Người cân bằng','Ngày cân bằng']){
        const val=await detail().locator('dl div').filter({has:admin.getByText(label,{exact:true})}).locator('dd').textContent();
        assert.ok(val?.trim(),label+' rỗng');
      }
      const oldHeading=await detail().getByRole('heading').textContent();
      await codeLink(codes[1].trim()).click();
      await expect(detail()).toHaveCount(1);
      await expect(detail().getByRole('heading')).not.toHaveText(oldHeading);
      return 'Hai phiếu có chi tiết lần lượt; phiếu trước đóng. Có người/ngày tạo và người/ngày cân bằng không rỗng.';
    });
    await run(['AC-IC-038','TC-IC-007'],async()=>{
      await list();const pager=admin.getByRole('navigation',{name:'Phân trang phiếu kiểm kho'});
      const size=pager.getByLabel('Hiển thị số dòng mỗi trang');
      await expect(size).toBeVisible();
      const total=(await pager.locator('.list-page-count').innerText()).split(' trong ').at(-1);
      for(const n of [10,20,50,100]){
        await size.selectOption(String(n));await expect(size).toHaveValue(String(n));await expect(listCodes().first()).toBeVisible();
        assert.ok(await listCodes().count()<=n);
        assert.equal((await pager.locator('.list-page-count').innerText()).split(' trong ').at(-1),total);
      }
      await size.selectOption('20');
      return 'Chọn lần lượt 10/20/50/100, mỗi lần số phiếu không vượt cỡ trang và tổng không đổi. Đã về 20.';
    });
    await run(['AC-IC-030'],async()=>{
      await list();const old=admin.viewportSize();
      try{
        for(const width of [1440,820,390]){
          await admin.setViewportSize({width,height:900});
          await expect(admin.getByRole('heading',{name:'Kiểm kho',exact:true})).toBeVisible();
          await expect(listCodes().first()).toBeVisible();
          const widths=await admin.locator('html').evaluate(node=>[node.scrollWidth,node.clientWidth]);
          assert.ok(widths[0]<=widths[1],width+' tràn ngang '+widths.join('/'));
        }
      }finally{if(old)await admin.setViewportSize(old);}
      return 'Mở danh sách trên 1440/820/390 px; phần tử html không tràn ngang, bảng còn dùng được.';
    });
    await run(['AC-IC-019'],async()=>{
      await list();
      const control=admin.getByRole('button',{name:'Thiết lập cột'});
      const col=admin.getByRole('checkbox',{name:'SL thực tế',exact:true});
      await control.click();const initial=await col.isChecked();
      if(!initial){await col.check();await admin.getByRole('button',{name:'Lưu cột'}).click();await expect(admin.getByRole('columnheader',{name:'SL thực tế'})).toBeVisible();await control.click();}
      await col.uncheck();await admin.getByRole('button',{name:'Lưu cột'}).click();
      await expect(admin.getByRole('columnheader',{name:'SL thực tế'})).toHaveCount(0);
      await admin.reload({timeout:15000});await expect(listCodes().first()).toBeVisible();
      await expect(admin.getByRole('columnheader',{name:'SL thực tế'})).toHaveCount(0);
      if(initial){await control.click();await col.check();await admin.getByRole('button',{name:'Lưu cột'}).click();}
      return 'Bỏ tick SL thực tế, Lưu cột, reload vẫn ẩn; khôi phục tùy chọn ban đầu.';
    });
    await run(['AC-IC-033','AC-IC-080'],async()=>{
      await getCodes();
      await admin.getByRole('checkbox',{name:'Chọn các phiếu trên trang'}).check();
      await expect(admin.getByText(/Đã chọn \d+ phiếu/u)).toBeVisible();
      await admin.getByRole('button',{name:'Bỏ chọn tất cả',exact:true}).click();
      await admin.getByRole('checkbox',{name:'Chọn '+balancedCode,exact:true}).check();
      await expect(admin.getByText('Đã chọn 1 phiếu',{exact:true})).toBeVisible();
      await admin.getByRole('button',{name:'Xuất file',exact:true}).click();
      const scope=admin.getByLabel('Phạm vi xuất');await expect(scope).toHaveValue('selected');
      await scope.selectOption('selected');await admin.getByLabel('Định dạng').selectOption('csv');
      const [download]=await Promise.all([admin.waitForEvent('download',{timeout:10000}),admin.getByRole('button',{name:'Tải file',exact:true}).click()]);
      const txt=await readFile(await download.path(),'utf8');
      assert.ok(txt.includes(balancedCode),'CSV thiếu phiếu chọn');
      for(const code of codes.slice(1))assert.ok(!txt.includes(code),'CSV chứa phiếu không chọn');
      return 'Checkbox cả trang, bỏ chọn, chọn 1 phiếu; chọn phạm vi rồi CSV qua UI. Tệp tải thật chỉ có mã '+balancedCode+'.';
    });
    await run(['AC-IC-063','TC-IC-011','EC-IC-023','EC-IC-037','EC-IC-002','EC-IC-014'],async()=>{
      await getCodes();await admin.getByRole('checkbox',{name:'Chọn '+balancedCode,exact:true}).check();
      await expect(admin.getByText('Đã chọn 1 phiếu',{exact:true})).toBeVisible();
      await admin.getByRole('searchbox',{name:'Mã phiếu',exact:true}).fill('KK-KHONG-CO-166');
      await expect(admin.getByText('Không có phiếu phù hợp bộ lọc.',{exact:true})).toBeVisible();
      await expect(admin.getByText(/Đã chọn \d+ phiếu/u)).toHaveCount(0);
      await admin.getByRole('button',{name:'Xuất file',exact:true}).click();
      await expect(admin.getByLabel('Phạm vi xuất')).toHaveValue('filtered');
      await admin.getByRole('button',{name:'Tải file',exact:true}).click();
      await expect(admin.getByRole('alert').filter({hasText:'Không có phiếu kiểm phù hợp để xuất'})).toBeVisible();
      return 'Từ khóa không có phiếu trả empty, xóa lựa chọn, xuất lọc trống hiện lỗi, không có dữ liệu cũ.';
    });
    await run(['EC-IC-001','AC-IC-065','TC-IC-012','EC-IC-016'],async()=>{
      await getCodes();await codeLink(balancedCode).click();await expect(detail()).toBeVisible();
      await showFilter();await admin.getByLabel('Ngày tạo từ',{exact:true}).fill('2099-01-01');
      await expect(admin.getByText('Không có phiếu phù hợp bộ lọc.',{exact:true})).toBeVisible();
      await expect(detail()).toHaveCount(0);
      await admin.getByRole('button',{name:'Xóa bộ lọc',exact:true}).click();
      await expect(admin.getByLabel('Ngày tạo từ',{exact:true})).toHaveValue('');
      await expect(listCodes().first()).toBeVisible();
      await expect(admin.getByLabel('Số trang')).toHaveValue('1');
      return 'Lọc ngày tương lai không phiếu, chi tiết cũ đóng; Xóa bộ lọc khôi phục ngày trống, trang 1 và danh sách.';
    });
    const newForm=async()=>{
      await list();await admin.getByRole('link',{name:'Tạo phiếu kiểm kho',exact:true}).click();
      await expect(admin.getByRole('heading',{name:'Lập phiếu kiểm kho',exact:true})).toBeVisible();
    };
    const choose=async sku=>{
      await admin.getByRole('searchbox',{name:'Tìm theo mã, tên hoặc mã vạch'}).fill(sku);
      await admin.getByRole('button',{name:'Tìm SKU',exact:true}).click();
      await admin.getByRole('button',{name:new RegExp('^'+sku+' ·')}).click();
    };
    const actual=sku=>admin.getByRole('spinbutton',{name:'Thực tế '+sku,exact:true});
    await run(['AC-ICC-001','TC-ICC-001'],async()=>{
      await newForm();await choose('TRIAL-001');
      await expect(actual('TRIAL-001')).toHaveValue('');
      await choose('TRIAL-001');
      await expect(actual('TRIAL-001')).toHaveCount(1);
      await expect(actual('TRIAL-001')).toBeFocused();
      return 'Chọn TRIAL-001 hai lần: số thực tế null, đúng một dòng và ô Thực tế được focus.';
    });
    await run(['AC-ICC-011','TC-ICC-012'],async()=>{
      if(!await actual('TRIAL-001').isVisible()){await newForm();await choose('TRIAL-001');}
      await actual('TRIAL-001').fill('1');await admin.getByRole('textbox',{name:'Ghi chú',exact:true}).fill('Kiểm tay mẫu 166');
      let asked=false;
      admin.once('dialog',async d=>{asked=d.type()==='confirm'&&d.message().includes('thay đổi chưa lưu');await d.dismiss();});
      await admin.getByRole('link',{name:'Về danh sách phiếu',exact:true}).click();
      assert.ok(asked,'Không thấy hộp xác nhận thay đổi chưa lưu');
      await expect(actual('TRIAL-001')).toHaveValue('1');await expect(admin.getByRole('textbox',{name:'Ghi chú',exact:true})).toHaveValue('Kiểm tay mẫu 166');
      return 'Bấm Về danh sách, hộp xác nhận xuất hiện, chọn ở lại giữ số đếm và ghi chú.';
    });
    async function workbook(headers,count){
      const {renderTableExport}=await import('../../apps/server/dist/src/modules/common-export/table-export.js');
      const work=await renderTableExport('xlsx',headers,[['TRIAL-001',count]],'Kiểm kho',{textColumns:[0]});
      return {name:'mau-kiem-tay-166.xlsx',mimeType:work.type,buffer:work.body};
    }
    const upload=()=>admin.getByRole('region',{name:'Nhập số đếm Excel',exact:true}).locator('input[type=file]');
    const excelDialog=()=>admin.getByRole('dialog',{name:'Xem trước số đếm Excel',exact:true});
    await run(['TC-ICC-020'],async()=>{
      if(!await actual('TRIAL-001').isVisible())return {status:'Chưa kiểm',detail:'Form chưa có SKU từ KN-KK03.'};
      await actual('TRIAL-001').fill('1');
      await upload().setInputFiles(await workbook(['SKU','Thiếu cột thực tế'],2));
      await expect(admin.getByRole('alert').filter({hasText:/không đúng mẫu|Không đọc được/u})).toBeVisible();
      await expect(actual('TRIAL-001')).toHaveValue('1');
      return 'Tải workbook sai tiêu đề cột thực tế; UI báo sai mẫu và giữ số cũ 1.';
    });
    await run(['AC-ICC-020','TC-ICC-023'],async()=>{
      if(!await actual('TRIAL-001').isVisible())return {status:'Chưa kiểm',detail:'Form chưa có SKU từ KN-KK03.'};
      await actual('TRIAL-001').fill('1');
      await upload().setInputFiles(await workbook(['SKU','Số thực tế'],2));
      await expect(excelDialog()).toContainText('1 dòng đã có sẽ được ghi đè khi áp dụng');
      await excelDialog().getByRole('button',{name:'Không áp dụng',exact:true}).click();
      await expect(actual('TRIAL-001')).toHaveValue('1');
      await upload().setInputFiles(await workbook(['SKU','Số thực tế'],2));
      await expect(excelDialog()).toBeVisible();
      await excelDialog().getByRole('button',{name:'Áp dụng số đếm',exact:true}).click();
      await expect(actual('TRIAL-001')).toHaveCount(1);await expect(actual('TRIAL-001')).toHaveValue('2');
      return 'Hộp ghi đè báo 1 dòng, từ chối giữ số 1, đồng ý cập nhật số 2 trên duy nhất một dòng; chưa lưu.';
    });
    // Use the same unsaved synthetic form to build a two-SKU draft, preserving
    // financial and stock state. This is needed to exercise detail filtering.
    await run(['AC-IC-013','AC-IC-014'],async()=>{
      if(!await actual('TRIAL-001').isVisible())return {status:'Chưa kiểm',detail:'Không có bản nháp mẫu từ KN-KK03; không tạo thêm nếu chưa xác minh.'};
      await choose('TRIAL-003');await actual('TRIAL-003').fill('1');
      await admin.getByRole('textbox',{name:'Ghi chú',exact:true}).fill('Bản nháp kiểm tay 166');
      const countBefore=proof().stocktakes;
      await admin.getByRole('button',{name:'Lưu tạm',exact:true}).click();
      const h=admin.getByRole('heading',{name:/KK\d+ · Phiếu tạm/u});await expect(h).toBeVisible();
      draftCode=(await h.textContent()).match(/KK\d+/u)?.[0]??'';assert.ok(draftCode);
      assert.equal(Number(proof().stocktakes)-Number(countBefore),1);
      const table=detail().getByRole('region',{name:'Các dòng kiểm kho có thể cuộn'});
      const search=detail().getByRole('searchbox',{name:'Tìm hàng trong phiếu'});
      await expect(table.getByRole('rowheader')).toHaveCount(2);
      const totals=await detail().locator('dl.work-totals').innerText();
      await search.fill('TRIAL-003');await expect(table.getByRole('rowheader')).toHaveCount(1);
      await expect(table.getByRole('rowheader')).toHaveText('TRIAL-003');
      assert.equal(await detail().locator('dl.work-totals').innerText(),totals);
      await search.fill('son moi');await expect(table.getByRole('rowheader')).toHaveCount(1);
      await expect(table.getByRole('rowheader')).toHaveText('TRIAL-003');
      assert.equal(await detail().locator('dl.work-totals').innerText(),totals);
      await search.fill('');await expect(table.getByRole('rowheader')).toHaveCount(2);
      return 'Lưu duy nhất 1 nháp mẫu '+draftCode+' (không cân bằng). Tìm mã TRIAL-003 và tên không dấu son moi chỉ hiện đúng dòng, tổng không đổi, xóa tìm hiện đủ 2.';
    });
    await run(['AC-IC-035','TC-IC-003','EC-IC-004','EC-IC-019'],async()=>{
      await list();await expect(listCodes().first()).toBeVisible();
      const initial=await listCodes().allTextContents();await showFilter();
      const status=admin.getByLabel('Trạng thái',{exact:true});
      await status.selectOption('DRAFT');
      if(draftCode)await expect(codeLink(draftCode)).toBeVisible();
      await status.selectOption('');
      await expect(codeLink(balancedCode)).toBeVisible();
      assert.deepEqual(await listCodes().allTextContents(),initial);
      const states=await admin.locator('.stocktake-status').allTextContents();
      if(!states.includes('Đã hủy'))return {status:'Chưa kiểm',detail:'Tất cả trạng thái đã khôi phục danh sách ban đầu gồm '+states.join(', ')+'. Fixture không có phiếu hủy, chưa kiểm đủ ba trạng thái.'};
      return 'Chọn DRAFT rồi Tất cả trạng thái: đầy đủ mã ban đầu (có phiếu hủy).';
    });
    await run(['AC-IC-023','AC-IC-069','TC-IC-022'],async()=>{
      assert.ok(balancedCode,'Không có phiếu cân bằng nguồn');await openCode(balancedCode);
      const oldNote=await detail().locator('.stocktake-note').first().innerText();
      const docs=proof().stocktakes;await detail().getByRole('link',{name:'Sao chép',exact:true}).click();
      await expect(admin.getByRole('heading',{name:'Lập phiếu kiểm kho',exact:true})).toBeVisible();
      const inputs=admin.getByRole('spinbutton',{name:/^Thực tế /u});await expect(inputs.first()).toBeVisible();
      for(const field of await inputs.all())await expect(field).toHaveValue('');
      await expect(admin.getByRole('textbox',{name:'Ghi chú',exact:true})).toHaveValue('');
      assert.ok(oldNote.replace('Ghi chú:','').trim()!=='—','Phiếu nguồn chưa có ghi chú để kiểm copy');
      await admin.getByRole('link',{name:'Về danh sách phiếu',exact:true}).click();
      await expect(admin.getByRole('heading',{name:'Kiểm kho',exact:true})).toBeVisible();
      assert.equal(proof().stocktakes,docs);
      return 'Sao chép '+balancedCode+': có dòng, số đếm/ghi chú trống, thoát không tạo bản ghi.';
    });
    results.push({keys:['AC-ICC-012','TC-ICC-013','AC-IC-071','TC-IC-024','EC-IC-024','EC-IC-041'],status:'Chưa kiểm',detail:'Fixture seed chỉ SKU ngừng TRIAL-040 tồn 0; không chủ động đổi tồn hoặc trạng thái hàng để tạo trường hợp còn tồn dương. API đã có test, thao tác cảnh báo UI còn mở.'});
    await run(['AC-IC-024','AC-IC-057'],async()=>{
      assert.ok(balancedCode);await openCode(balancedCode);
      const link=detail().getByRole('link',{name:'Mở PDF A4',exact:true});
      await expect(link).toBeVisible({timeout:15000});
      const wait=admin.context().waitForEvent('response',{predicate:r=>/\/api\/v1\/print-documents\/[^/]+\/pdf$/u.test(r.url()),timeout:12000});
      await link.click();const r=await wait;assert.equal(r.status(),200);
      assert.match(r.headers()['content-type']??'',/application\/pdf/u);
      const data=await r.body();assert.equal(data.subarray(0,5).toString(),'%PDF-');assert.ok(data.length>100);
      return 'Bấm Mở PDF A4 từ chi tiết '+balancedCode+', HTTP 200, PDF '+data.length+' bytes. Chưa đối chiếu bố cục/chữ ký bằng máy in thật.';
    });
    await run(['AC-IC-040','TC-IC-015'],async()=>{
      assert.ok(balancedCode);await openCode(balancedCode);
      const link=detail().getByRole('link',{name:/^TRIAL-/u}).first();
      const sku=await link.innerText();await link.click();
      await expect(admin).toHaveURL(new RegExp('/products\\?q='+sku+'.*inspect='));
      await staff.goto(store.origin+'/',{timeout:15000});
      const staffNav=staff.getByRole('navigation',{name:'Quản lý'});
      if(!await staffNav.getByRole('link',{name:'Kiểm kho',exact:true}).isVisible())
        return {status:'Chưa kiểm',detail:'Admin mở từ phiếu sang đúng Hàng hóa '+sku+'; Staff thử không có quyền vào Kiểm kho, chưa kiểm trực tiếp trường hợp có stocktake.view nhưng thiếu product.view.'};
      return {status:'Chưa kiểm',detail:'Admin mở đúng Hàng hóa '+sku+'; chưa có fixture Staff chỉ stocktake.view để kiểm link bị ẩn.'};
    });
  }finally{admin.setDefaultTimeout(15000);}
  return results;
}
