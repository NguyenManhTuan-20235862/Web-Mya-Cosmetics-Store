const abs=(n:bigint)=>n<0n?-n:n;
const short=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1});

/** Tiền viết gọn cho mốc trục và nhãn cột; số đầy đủ nằm ở chú thích và bảng số liệu. */
export function shortVnd(value:bigint) {
  const n=Number(abs(value)),sign=value<0n?'−':'';
  const [size,unit]=n>=1e9?[1e9,' tỷ']:n>=1e6?[1e6,' tr']:n>=1e3?[1e3,' nghìn']:[1,''];
  return sign+short.format(n/size)+unit;
}

/** Bước chia trục tròn số, để cả khoảng `span` nằm trong khoảng `count` vạch. */
export function niceStep(span:number,count:number) {
  const raw=span/count;
  if(raw<=1)return 1;
  const power=10**Math.floor(Math.log10(raw));
  return [1,2,2.5,3,5,10].map(m=>m*power).find(step=>step>=raw&&Number.isInteger(step))??10*power;
}
