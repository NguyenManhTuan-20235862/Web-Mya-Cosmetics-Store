import {expect,it} from 'vitest';
import {printTemplates,templateHtml} from '../../apps/server/src/modules/documents/print-templates.js';
it('uses fixed safe template data, watermark, and only ADR layouts',()=>{
 expect(printTemplates).toHaveLength(9);
 for(const t of printTemplates){for(const f of t.formats){const html=templateHtml(t.kind,f);expect(html).toContain('Bản in thử');expect(html).toContain('Không phải chứng từ');expect(html).not.toContain('<script');expect(html).not.toContain('data:image/gif');}}
 expect(()=>templateHtml('RECEIPT','K80')).toThrow('Unsupported template format');
});