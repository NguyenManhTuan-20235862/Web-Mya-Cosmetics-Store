import { zipParts } from './zip-parts.js';

export const exportLimit=50_000;
export type ExportCell=string|number|Date|null;
export type ExportFormat='xlsx'|'csv';
const excelType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const prefix='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const spreadsheet='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageRel='http://schemas.openxmlformats.org/package/2006/relationships';
const esc:Record<string,string>={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\r':'&#13;'};
// eslint-disable-next-line no-control-regex -- XML permits exactly tab, LF and CR among ASCII controls.
const xml=(value:string)=>value.replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu,'\ufffd')
  .replace(/[&<>"\r]/gu,c=>esc[c]!);
const normalizedText=(value:string)=>/^(?:[\t\r\n]|[\p{White_Space}\uFEFF]*[=+\-@])/u.test(value)?"'"+value:value;
const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit',
  hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
// Vietnam has been UTC+7 without daylight saving since 13/06/1975; older dates keep the full time zone rules.
const fixedOffsetFrom=Date.UTC(1976,0,1),fixedOffsetTo=Date.UTC(9999,0,1),vietnamOffset=7*3_600_000;
function dateParts(value:Date) {
  const at=value.getTime();
  if(at>=fixedOffsetFrom&&at<fixedOffsetTo){
    const iso=new Date(at+vietnamOffset).toISOString();
    return {day:iso.slice(8,10),month:iso.slice(5,7),year:iso.slice(0,4),hour:iso.slice(11,13),minute:iso.slice(14,16)};
  }
  const p=Object.fromEntries(fmt.formatToParts(value).map(({type,value})=>[type,value]));
  return {day:p.day!,month:p.month!,year:p.year!,hour:p.hour!,minute:p.minute!};
}
function displayDate(value:Date){
  const p=dateParts(value);
  return p.year+'-'+p.month+'-'+p.day+' '+p.hour+':'+p.minute;
}
function excelDate(value:Date){
  const p=dateParts(value);
  const days=(Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute)-Date.UTC(1899,11,30))/86_400_000;
  return String(days>=2&&days<61 ? days-1 : days);
}
function csvCell(cell:ExportCell,decimalAmount:boolean){
  // Serialize trusted decimal columns without a floating-point conversion.
  if(decimalAmount && typeof cell==='string' && /^-?\d+(?:\.\d+)?$/u.test(cell)){
    const [whole,fraction]=cell.split('.');
    const digits=fraction?.replace(/0+$/u,'');
    return digits?whole+'.'+digits:whole!;
  }
  if(cell===null)return '';
  if(typeof cell==='number')return Number.isFinite(cell)?String(cell):'';
  const text=cell instanceof Date ? displayDate(cell) : normalizedText(cell);
  return '"'+text.replaceAll('"','""')+'"';
}
// Large exports share the API process with POS: give waiting requests a turn between batches.
const rowsPerTurn=500;
async function renderRows(rows:readonly (readonly ExportCell[])[],render:(row:readonly ExportCell[],index:number)=>string){
  const lines:string[]=[];
  for(const [index,row] of rows.entries()){
    if(index>0&&index%rowsPerTurn===0)await new Promise<void>(done=>{setImmediate(done);});
    lines.push(render(row,index));
  }
  return lines;
}
function columnName(index:number){
  let num=index+1,name='';
  while(num>0){num--;name=String.fromCharCode(65+num%26)+name;num=Math.floor(num/26);}
  return name;
}
function workbookCell(cell:ExportCell,ref:string,header:boolean,decimalAmount:boolean){
  const start='<c r="'+ref+'"';
  if(cell===null)return start+'/>';
  if(cell instanceof Date)return start+' s="1"><v>'+excelDate(cell)+'</v></c>';
  if(typeof cell==='number')return Number.isFinite(cell)?start+'><v>'+cell+'</v></c>':start+'/>';
  // Excel retains at most 15 significant digits; preserve larger amounts as literal text.
  // Only opt-in financial columns use this rule; numeric-looking codes are never converted.
  if (!header && decimalAmount && /^-?\d+(?:\.\d+)?$/u.exec(cell)?.[0] === cell) {
    // Only fractional padding can be discarded. Integer zeros count toward Excel's limit.
    const [whole,fraction='']=cell.split('.');
    const digits=(whole!.replace(/^-/u,'')+fraction.replace(/0+$/u,'')).replace(/^0+/u,'');
    if (digits.length<=15) return start+'><v>'+cell+'</v></c>';
    return start+' t="inlineStr"><is><t>'+cell+'</t></is></c>';
  }
  return start+(header?' s="2"':'')+' t="inlineStr"><is><t xml:space="preserve">'+xml(normalizedText(cell))+'</t></is></c>';
}
async function xlsxBytes(headers:readonly string[],items:readonly (readonly ExportCell[])[],sheetName:string,textColumns:readonly number[],decimalAmountColumns:readonly number[]){
  const col=headers.map((_,i)=>columnName(i));
  const formatted=[...new Set(textColumns)].filter(index=>Number.isInteger(index)&&index>=0&&index<col.length).sort((a,b)=>a-b);
  const textStyles=formatted.length>0;
  const columnStyles=textStyles
    ? '<cols>'+formatted.map(index=>'<col min="'+(index+1)+'" max="'+(index+1)+'" style="3"/>').join('')+'</cols>'
    : '';
  const decimalAmounts=new Set(decimalAmountColumns.filter(index=>!formatted.includes(index)));
  const rows=(await renderRows([headers,...items],(cells,index)=>{
    const row=index+1;
    return '<row r="'+row+'">'+cells.map((value,i)=>workbookCell(value,col[i]!+row,index===0,decimalAmounts.has(i))).join('')+'</row>';
  })).join('');
  return zipParts([
    ['[Content_Types].xml',prefix+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
      '<Default Extension="xml" ContentType="application/xml"/>'+
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'+
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels',prefix+'<Relationships xmlns="'+packageRel+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml',prefix+'<workbook xmlns="'+spreadsheet+'" xmlns:r="'+rel+'"><bookViews><workbookView/></bookViews><sheets><sheet name="'+xml(sheetName)+'" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels',prefix+'<Relationships xmlns="'+packageRel+'"><Relationship Id="rId1" Type="'+rel+
      '/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml',prefix+'<styleSheet xmlns="'+spreadsheet+'"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy hh:mm"/></numFmts>'+
      '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'+
      '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'+
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'+
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
      '<cellXfs count="'+(textStyles?4:3)+'"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'+
      '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'+
      '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>'+
      (textStyles?'<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>':'')+'</cellXfs>'+
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'],
    ['xl/worksheets/sheet1.xml',prefix+'<worksheet xmlns="'+spreadsheet+'"><sheetViews><sheetView workbookViewId="0">'+
      '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'+columnStyles+'<sheetData>'+rows+'</sheetData></worksheet>'],
  ]);
}
export function renderExportName(prefixName:'HangHoa_TongQuan'|'TheKho_ChiTiet'|'NhaCungCap'|'PhieuNhap_DanhSach'|'TraHangNhap_DanhSach'|'KiemKho_DanhSach'|'KiemKho_ChiTiet'|'KhachHang',format:ExportFormat,value=new Date()){
  const p=dateParts(value);
  return prefixName+'_'+p.year+p.month+p.day+'-'+p.hour+p.minute+'.'+format;
}
export async function renderTableExport(format:ExportFormat,headers:readonly string[],rows:readonly (readonly ExportCell[])[],sheetName='Hàng hóa',options:{textColumns?:readonly number[];decimalAmountColumns?:readonly number[];numericCsv?:boolean}={}){
  return format==='csv'
    ? {type:'text/csv; charset=utf-8',body:Buffer.from('\ufeff'+(await renderRows([headers,...rows],(row,index)=>row.map((cell,i)=>
      csvCell(cell,index>0 && options.numericCsv===true && !!options.decimalAmountColumns?.includes(i) && !options.textColumns?.includes(i))).join(','))).join('\r\n')+'\r\n','utf8')}
    : {type:excelType,body:await xlsxBytes(headers,rows,sheetName,options.textColumns??[],options.decimalAmountColumns??[])};
}
