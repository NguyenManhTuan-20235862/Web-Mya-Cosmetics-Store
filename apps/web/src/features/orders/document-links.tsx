import { Link } from 'react-router';

export function CustomerSourceLink({id,label,allowed}:{id?:string|null|undefined;label:string;allowed:boolean}) {
  return allowed&&id?<Link className="text-link" to={'/customers?id='+encodeURIComponent(id)}>{label}</Link>:label;
}

/** Keep the historical SKU as the label; resolve the exact live product ID + permitted current SKU. */
export function ProductSourceLink({id,currentSku,sku,allowed,includeInactive=false}:{id?:string|null|undefined;currentSku?:string|null|undefined;sku:string;allowed:boolean;includeInactive?:boolean}) {
  return allowed&&id&&currentSku?<Link className="text-link" to={'/products?'+new URLSearchParams({q:currentSku,inspect:id,...(includeInactive&&{businessStatus:'all'})})}>{sku}</Link>:sku;
}
