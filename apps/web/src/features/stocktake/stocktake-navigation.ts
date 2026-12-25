const path='/inventory/stocktakes';
const listKeys=new Set(['q','product','status','from','to','creatorId','categoryId','starred','period','page','pageSize']);
export function stocktakeListParams(params: URLSearchParams, draft?: string) {
  const next=new URLSearchParams();
  for(const [key,value] of params)if(listKeys.has(key))next.append(key,value);
  if(draft)next.set('draft',draft);
  return next;
}
export function stocktakeHref(params:URLSearchParams, extra:Record<string,string>={}) {
  const next=stocktakeListParams(params);
  for(const [key,value] of Object.entries(extra))next.set(key,value);
  return path+(next.size?'?'+next.toString():'');
}
