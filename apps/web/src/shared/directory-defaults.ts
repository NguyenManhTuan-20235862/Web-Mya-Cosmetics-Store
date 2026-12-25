/** Calendar month in Vietnam, UTC+07:00 (no DST). Matches InvoiceDirectory.initial. */
export function vietnamMonth(now=Date.now()) {
  const d=new Date(now+7*3600000).toISOString().slice(0,10);
  const end=new Date(Date.UTC(Number(d.slice(0,4)),Number(d.slice(5,7)),0)).toISOString().slice(0,10);
  return {from:d.slice(0,7)+'-01',to:end};
}

/** A source link must not be narrowed by defaults, including when a filter is explicitly empty. */
export function isDirectoryLink(params:URLSearchParams) {
  return ['id','q','state','from','to','status','accountId'].some(key=>params.has(key));
}
