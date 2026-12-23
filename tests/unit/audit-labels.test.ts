import {readFileSync,readdirSync} from 'node:fs';
import {expect,it} from 'vitest';
import {actionLabel,valueText} from '../../apps/web/src/features/audit/audit-labels.js';

it('every literal audit action has a Vietnamese label and values read as text',()=>{
 const root=new URL('../../apps/server/src/modules/',import.meta.url);
 const found=new Set<string>();
 for(const file of readdirSync(root,{recursive:true})){
  if(!String(file).endsWith('.ts'))continue;
  const source=readFileSync(new URL(String(file).replaceAll('\\','/'),root),'utf8');
  if(!source.includes('audit_logs')&&!/audit(?:Cash|Customer)?\(/u.test(source)&&!/employeeAudit\(/u.test(source))continue;
  for(const [,code] of source.matchAll(/(?:action: ?|(?:auditCash|auditCustomer|audit|log)\(trx, ?actor(?:Id)?, ?(?:id, ?)?)'([a-z_]+\.[a-z_.]+)'/gu))found.add(code!);
 }
 expect(found.size).toBeGreaterThan(60);
 expect([...found].filter(code=>actionLabel(code)===code)).toEqual([]);
 expect(actionLabel('category.rename')).toBe('Đổi tên nhóm hàng');
 expect(actionLabel('unknown.event')).toBe('unknown.event');
 expect(valueText(['phone','name'],'after')).toBe('Số điện thoại, Tên');
 expect(valueText({status:'OPEN',active:true,note:null})).toBe('Trạng thái: Đang mở; Đang hoạt động: Có; Ghi chú: —');
});
