import {formatVndDecimal} from '../../shared/vnd-format.js';

export const reportAmount=(v:string|null)=>v===null?'N/A':formatVndDecimal(v);
export const dayLabel=(date:string)=>date.split('-').reverse().join('/');
const wholeNumber=new Intl.NumberFormat('vi-VN',{useGrouping:'always'});
/** Số lượng và tỷ lệ theo kiểu Việt Nam, giữ nguyên số chữ số lẻ máy chủ trả. */
export const plainNumber=(value:string)=>{
  const match=/^(-?)(\d+)(?:\.(\d+))?$/u.exec(value);
  return match?match[1]+wholeNumber.format(BigInt(match[2]!))+(match[3]?','+match[3]:''):value;
};
// Giá vốn, lợi nhuận và số tổng hợp mang đơn vị trong nhãn.
const inVnd=(label:string)=>label.endsWith('(VND)');
export const reportValue=(label:string,value:string|null)=>value===null||value==='N/A'?'N/A':inVnd(label)?reportAmount(value):plainNumber(value);
/** Ô tiền đã có ký hiệu ₫ nên tiêu đề cột không cần nhắc lại đơn vị. */
export const shortLabel=(label:string)=>label.replace(/ \(VND\)$/u,'');
