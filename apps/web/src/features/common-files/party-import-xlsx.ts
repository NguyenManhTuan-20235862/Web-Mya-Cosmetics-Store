import {readSingleSheetXlsx,TemplateError} from './first-party-xlsx.js';
export type PartyKind='customers'|'suppliers';
const headers={
 customers:['Mã khách hàng','Tên khách hàng','Điện thoại chính','Điện thoại phụ','Email','Giới tính','Ngày sinh','Địa chỉ','Mã tỉnh/thành','Mã phường/xã','Facebook','Ghi chú'],
 suppliers:['Mã nhà cung cấp','Tên nhà cung cấp','Điện thoại','Email','Địa chỉ','Mã tỉnh/thành','Mã phường/xã','Nhóm nhà cung cấp','Tên công ty','Mã số thuế','Số giấy tờ','Ghi chú'],
} as const;
const ignored=['Công nợ','Nợ hiện tại','Công nợ hiện tại'];
const labels={customers:'Khách hàng',suppliers:'Nhà cung cấp'};
type Input={headers:string[];rows:{row:number;cells:string[]}[]};
export type ImportIssue={row:number;column:string;message:string};
type Parsed={body:Input;errors:ImportIssue[]};
export async function readPartyXlsx(file:File,kind:PartyKind):Promise<Parsed>{
 const errors:ImportIssue[]=[],empty:Input={headers:[],rows:[]};
 try{
  const expected=headers[kind],columns=expected.length+(kind==='suppliers'?3:0);
  const [first,...rows]=await readSingleSheetXlsx(file,{sheetName:labels[kind],columns,maxRows:1000,
   limits:{archive:4*1024*1024,part:8*1024*1024,inflated:16*1024*1024}});
  const issue=(row:number,index:number,message:string)=>errors.push({row,column:expected[index]??String.fromCharCode(65+index),message});
  if(first?.number!==1)return {body:empty,errors:[{row:1,column:'A',message:'Không tìm thấy tiêu đề mẫu.'}]};
  const head=first.values.map(v=>v.normalize('NFC').trim());
  for(const [i,name] of expected.entries())if(head[i]!==name)issue(1,i,'Tiêu đề không đúng mẫu.');
  while(head.length>expected.length&&!head[head.length-1])head.pop();
  const seen=new Set<string>();
  for(let i=expected.length;i<head.length;i++){
   if(kind!=='suppliers'||!ignored.includes(head[i]!)||seen.has(head[i]!))issue(1,i,'Cột không thuộc mẫu hoặc bị trùng.');
   seen.add(head[i]!);
  }
  const result:Input={headers:head,rows:[]};
  for(const row of rows){
   const cells=row.values.map(v=>v.trim());
   if(cells.every(v=>!v))continue;
   for(let i=0;i<cells.length;i++){
    if(!cells[i])continue;
    if(i>=head.length){issue(row.number,i,'Cột không có tiêu đề hợp lệ.');continue;}
    if(i<expected.length&&row.types[i]==='n')issue(row.number,i,'Nhập dưới dạng văn bản để giữ nguyên dữ liệu và số 0 đầu.');
    if(cells[i]!.length>4000)issue(row.number,i,'Dữ liệu quá dài.');
   }
   result.rows.push({row:row.number,cells:cells.slice(0,head.length)});
  }
  if(!result.rows.length&&!errors.length)issue(2,1,'Tệp không có dòng dữ liệu.');
  return {body:errors.length?empty:result,errors};
 }catch(error){
  return {body:empty,errors:[{row:1,column:'Tệp',message:error instanceof TemplateError?error.message:'Không đọc được tệp XLSX theo mẫu.'}]};
 }
}
