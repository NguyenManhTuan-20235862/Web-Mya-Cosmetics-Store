export type SearchableOption={id:string;label:string;searchText?:string|null};
export const normalizeOption=(value:string)=>value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Mark}/gu,'').replace(/đ/gu,'d').trim();
export function matchesReportOption(option:SearchableOption,query:string){
 const term=normalizeOption(query);return !term||normalizeOption(option.label+' '+(option.searchText??'')).includes(term);
}
