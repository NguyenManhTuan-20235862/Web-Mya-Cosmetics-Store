// Strict reader for the first-party Mya workbook layouts. Never evaluates formulas or writes data.
const schema = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const relationshipNs = 'http://schemas.openxmlformats.org/package/2006/relationships';
const officeRelationships = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const contentTypesNs = 'http://schemas.openxmlformats.org/package/2006/content-types';
const sheetPath = 'xl/worksheets/sheet1.xml';
const workbookPath = 'xl/workbook.xml';
const defaultLimits={archive:1024*1024,part:512*1024,inflated:2*1024*1024};
type TemplateLimits=typeof defaultLimits;
const allowed = new Set([
  '[Content_Types].xml', '_rels/.rels', 'docProps/core.xml', 'docProps/app.xml', 'docProps/custom.xml',
  workbookPath, 'xl/_rels/workbook.xml.rels', sheetPath, 'xl/styles.xml', 'xl/sharedStrings.xml', 'xl/theme/theme1.xml',
]);
const required = ['[Content_Types].xml', '_rels/.rels', workbookPath, 'xl/_rels/workbook.xml.rels', sheetPath];

export class TemplateError extends Error {}
const fail = (message: string): never => { throw new TemplateError(message); };
const invalidZip = () => fail('Tệp XLSX bị lỗi hoặc dùng định dạng nén không được hỗ trợ.');
const invalidSheet = () => fail('Bảng tính không đúng mẫu.');

type Part = { path: string; compressed: Uint8Array<ArrayBuffer>; size: number; crc: number; method: number };
function readContainer(bytes: Uint8Array<ArrayBuffer>,limits:TemplateLimits) {
  const view = new DataView(bytes.buffer);
  const u16 = (i: number) => view.getUint16(i, true);
  const u32 = (i: number) => view.getUint32(i, true);
  const text = (begin: number, length: number) => new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(begin, begin + length));
  // Strict ZIP32 without comments, split disks, archives nested inside other formats or ZIP64.
  const end = bytes.length - 22;
  if (end < 0 || u32(end) !== 0x06054b50 || u16(end + 4) || u16(end + 6) || u16(end + 20)) invalidZip();
  const entries = u16(end + 10);
  const centralStart = u32(end + 16);
  if (!entries || entries > allowed.size || entries !== u16(end + 8) || centralStart + u32(end + 12) !== end) invalidZip();
  const seen = new Set<string>();
  const members: { begin: number; end: number; part: Part }[] = [];
  let cursor = centralStart;
  let total = 0;
  for (let i = 0; i < entries; i++) {
    if (cursor + 46 > end || u32(cursor) !== 0x02014b50 || u16(cursor + 34)) invalidZip();
    const flags = u16(cursor + 8);
    const method = u16(cursor + 10);
    const crc = u32(cursor + 16);
    const compressed = u32(cursor + 20);
    const size = u32(cursor + 24);
    const pathLength = u16(cursor + 28);
    const extraLength = u16(cursor + 30);
    const commentLength = u16(cursor + 32);
    const begin = u32(cursor + 42);
    if (flags & ~0x080e || ![0, 8].includes(method) || u16(cursor + 6) > 20 || commentLength || size > limits.part ||
      !pathLength || cursor + 46 + pathLength + extraLength > end || begin + 30 > centralStart) invalidZip();
    total += size;
    if (total > limits.inflated) fail('Tệp XLSX vượt quá giới hạn giải nén.');
    const path = text(cursor + 46, pathLength);
    if (!allowed.has(path) || seen.has(path)) fail('Chỉ hỗ trợ tệp XLSX một trang theo mẫu, không có phần đính kèm hay macro.');
    seen.add(path);
    cursor += 46 + pathLength + extraLength;
    if (u32(begin) !== 0x04034b50 || u16(begin + 4) > 20 || u16(begin + 6) !== flags || u16(begin + 8) !== method ||
      u16(begin + 26) !== pathLength || begin + 30 + pathLength > centralStart ||
      text(begin + 30, pathLength) !== path) invalidZip();
    const data = begin + 30 + pathLength + u16(begin + 28);
    let next = data + compressed;
    if (next > centralStart || (method === 0 && compressed !== size)) invalidZip();
    if (flags & 8) {
      if (next + 12 > centralStart) invalidZip();
      if (u32(next) === 0x08074b50) next += 4;
      if (next + 12 > centralStart || u32(next) !== crc || u32(next + 4) !== compressed || u32(next + 8) !== size) invalidZip();
      next += 12;
    } else if (u32(begin + 14) !== crc || u32(begin + 18) !== compressed || u32(begin + 22) !== size) invalidZip();
    members.push({ begin, end: next, part: { path, compressed: bytes.subarray(data, data + compressed), size, crc, method } });
  }
  if (cursor !== end || required.some(path => !seen.has(path))) invalidZip();
  let previous = 0;
  for (const member of members.sort((a, b) => a.begin - b.begin)) {
    if (member.begin !== previous) invalidZip();
    previous = member.end;
  }
  if (previous !== centralStart) invalidZip();
  return members.map(member => member.part);
}

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
  return n >>> 0;
});
function verifyCrc(bytes: Uint8Array, expected: number) {
  let value = 0xffffffff;
  for (const byte of bytes) value = (value >>> 8) ^ crcTable[(value ^ byte) & 0xff]!;
  if (((value ^ 0xffffffff) >>> 0) !== expected) invalidZip();
}

async function decodePart(part: Part) {
  let bytes = part.compressed;
  if (part.method === 8) {
    const stream = new Blob([part.compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const reader = stream.getReader();
    let offset = 0;
    bytes = new Uint8Array(part.size);
    try {
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        if (offset + chunk.value.length > bytes.length) fail('Kích thước giải nén của tệp XLSX không hợp lệ.');
        bytes.set(chunk.value, offset);
        offset += chunk.value.length;
      }
      if (offset !== bytes.length) invalidZip();
    } finally { await reader.cancel().catch(() => undefined); reader.releaseLock(); }
  }
  verifyCrc(bytes, part.crc);
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

function parseXml(text: string) {
  if (/<!\s*(?:DOCTYPE|ENTITY)|<\?xml-stylesheet/iu.test(text)) fail('Tệp XLSX chứa khai báo XML không được phép.');
  const document = new DOMParser().parseFromString(text, 'application/xml');
  if (document.getElementsByTagNameNS('*', 'parsererror').length || document.doctype) invalidSheet();
  return document;
}

function children(el: Element, namespace: string, name: string) {
  return [...el.children].filter(child => child.localName === name && child.namespaceURI === namespace);
}

function relationship(parts: Map<string, Document>, path: string, directory: string) {
  const xml = parts.get(path)?.documentElement;
  if (!xml || xml.localName !== 'Relationships' || xml.namespaceURI !== relationshipNs) return invalidSheet();
  const links = new Map<string, { target: string; type: string }>();
  for (const item of children(xml, relationshipNs, 'Relationship')) {
    const raw = item.getAttribute('Target') ?? '';
    const target = raw.startsWith('/') ? raw.slice(1) : directory + raw;
    const mode = item.getAttribute('TargetMode');
    const id = item.getAttribute('Id') ?? '';
    if (!id || links.has(id) || (mode && mode !== 'Internal') || !parts.has(target) || !allowed.has(target)) {
      fail('Tệp XLSX chứa liên kết ngoài hoặc phần không được hỗ trợ.');
    }
    links.set(id, { target, type: item.getAttribute('Type') ?? '' });
  }
  return links;
}

function richText(el: Element) {
  function texts(parent: Element) { return children(parent, schema, 't').map(child => child.textContent ?? '').join(''); }
  return texts(el) + children(el, schema, 'r').map(texts).join('');
}

function validatePackage(parts: Map<string, Document>, sheetName: string) {
  const contentXml = parts.get('[Content_Types].xml')!.documentElement;
  if (contentXml.namespaceURI !== contentTypesNs || contentXml.localName !== 'Types' ||
    !children(contentXml, contentTypesNs, 'Override').some(el => el.getAttribute('PartName') === '/' + workbookPath &&
      el.getAttribute('ContentType') === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml')) invalidSheet();
  for (const tag of contentXml.children) if (/macro|vba|activex|oleobject|externalLink/iu.test(tag.getAttribute('ContentType') ?? '')) {
    fail('Tệp XLSX chứa macro hoặc loại nội dung không được phép.');
  }
  const rootLinks = relationship(parts, '_rels/.rels', '');
  if ([...rootLinks.values()].filter(link => link.type === officeRelationships + '/officeDocument' && link.target === workbookPath).length !== 1) invalidSheet();
  const workbook = parts.get(workbookPath)!.documentElement;
  if (workbook.namespaceURI !== schema || workbook.localName !== 'workbook') invalidSheet();
  const entries = children(workbook, schema, 'sheets').flatMap(container => children(container, schema, 'sheet'));
  const sheet = entries[0];
  if (entries.length !== 1 || !sheet || sheet.getAttribute('name')?.normalize('NFC') !== sheetName ||
    (sheet.hasAttribute('state') && sheet.getAttribute('state') !== 'visible')) invalidSheet();
  const links = relationship(parts, 'xl/_rels/workbook.xml.rels', 'xl/');
  const sheetLink = links.get(sheet!.getAttributeNS(officeRelationships, 'id') ?? '');
  if (sheetLink?.target !== sheetPath || sheetLink.type !== officeRelationships + '/worksheet') invalidSheet();
  for (const [path,xml] of parts) {
    if(path===sheetPath){
      const formula=xml.getElementsByTagNameNS('*','f')[0];
      const coordinate=/^([A-Z]{1,3})([1-9]\d{0,3})$/u.exec(formula?.parentElement?.getAttribute('r')??'');
      if(coordinate)fail('Dòng '+coordinate[2]+', cột '+coordinate[1]+': Không được dùng công thức trong mẫu XLSX.');
    }
    if (xml.getElementsByTagNameNS('*', 'f').length || xml.getElementsByTagNameNS('*', 'formula').length ||
      xml.getElementsByTagNameNS('*', 'definedName').length || xml.getElementsByTagNameNS('*', 'externalReference').length) {
      fail('Không được dùng công thức hoặc tham chiếu ngoài trong mẫu XLSX.');
    }
  }
}

function workbookRows(parts: Map<string, Document>, { columns, quantityColumn, numericColumns = [], maxRows=100 }: TemplateSpec) {
  const shared = parts.get('xl/sharedStrings.xml')?.documentElement;
  if (shared && (shared.namespaceURI !== schema || shared.localName !== 'sst')) invalidSheet();
  const strings = shared ? children(shared, schema, 'si').map(richText) : [];
  const styles = parts.get('xl/styles.xml')?.documentElement;
  const cellStyles = styles ? children(styles, schema, 'cellXfs').flatMap(el => children(el, schema, 'xf')) : [];
  const worksheet = parts.get(sheetPath)!.documentElement;
  if (worksheet.namespaceURI !== schema || worksheet.localName !== 'worksheet' ||
    worksheet.getElementsByTagNameNS('*', 'mergeCell').length) invalidSheet();
  const data = children(worksheet, schema, 'sheetData');
  if (data.length !== 1) invalidSheet();
  const rows = children(data[0]!, schema, 'row');
  if (rows.length > maxRows+1) fail('Mẫu XLSX hỗ trợ tối đa '+maxRows+' dòng hàng.');
  const result: TemplateRow[] = [];
  let previous = 0;
  for (const row of rows) {
    const raw = row.getAttribute('r') ?? '';
    const number = Number(raw);
    if (!/^[1-9]\d{0,3}$/u.test(raw) || number > maxRows+1 || number <= previous) invalidSheet();
    previous = number;
    const used = new Set<number>();
    const values: string[] = Array.from({ length: columns }, () => '');
    const types: string[] = Array.from({ length: columns }, () => 'n');
    for (const cell of children(row, schema, 'c')) {
      const position = /^([A-Z]{1,3})([1-9]\d{0,3})$/u.exec(cell.getAttribute('r') ?? '');
      if (!position || Number(position[2]) !== number) return invalidSheet();
      const index = Array.from({ length: columns }, (_, i) => String.fromCharCode(65 + i)).indexOf(position[1] ?? '');
      const type = cell.getAttribute('t') ?? 'n';
      const style = cell.getAttribute('s');
      if ((index === quantityColumn || numericColumns.includes(index)) && number > 1 && type === 'n' && style !== null) {
        const numberFormat = cellStyles[Number(style)]?.getAttribute('numFmtId');
        // Dates and other formatted numeric values must not silently become quantities.
        if (!/^\d+$/u.test(style) || !numberFormat || !['0', '1', '2', '3', '4', '49'].includes(numberFormat)) {
          if (children(cell, schema, 'v').length) fail('Dòng ' + number + ': ' + (index === quantityColumn
            ? 'Nhập số lượng dưới dạng số nguyên, không dùng ngày hoặc định dạng riêng.'
            : 'Dữ liệu số không được dùng ngày hoặc định dạng riêng.'));
        }
      }
      const inline = children(cell, schema, 'is');
      const rawValue = children(cell, schema, 'v');
      if (inline.length > 1 || rawValue.length > 1 || (inline.length > 0 && rawValue.length > 0)) invalidSheet();
      let value = rawValue[0]?.textContent ?? '';
      if (type === 'inlineStr') {
        if (rawValue.length) invalidSheet();
        value = inline[0] ? richText(inline[0]) : '';
      } else if (type === 's') {
        if (inline.length || !/^\d+$/u.test(value) || !Object.hasOwn(strings, Number(value))) invalidSheet();
        value = strings[Number(value)]!;
      } else if (!['n', 'str'].includes(type) || inline.length) invalidSheet();
      if (index < 0) {
        if (value.trim()) fail('Dòng '+number+', cột '+position[1]+': Cột không thuộc mẫu.');
        continue;
      }
      if (used.has(index)) invalidSheet();
      used.add(index);
      values[index] = value;
      types[index] = type;
    }
    result.push({ number, values, types });
  }
  return result;
}

type TemplateRow = { number: number; values: string[]; types: string[] };
type TemplateSpec = { sheetName: string; columns: number; quantityColumn?: number; numericColumns?: readonly number[]; maxRows?:number; limits?:TemplateLimits };

export async function readSingleSheetXlsx(file: File, spec: TemplateSpec): Promise<TemplateRow[]> {
  const limits=spec.limits??defaultLimits;
  if (!/\.xlsx$/iu.test(file.name) || file.size < 22 || file.size > limits.archive) {
    fail('Chọn tệp .xlsx theo mẫu có dung lượng tối đa '+limits.archive/(1024*1024)+' MB.');
  }
  const archive = readContainer(new Uint8Array(await file.arrayBuffer()),limits);
  const parts = new Map<string, Document>();
  for (const part of archive) parts.set(part.path, parseXml(await decodePart(part)));
  validatePackage(parts, spec.sheetName);
  return workbookRows(parts, spec);
}
