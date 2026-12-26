import { AsyncLocalStorage } from 'node:async_hooks';
import { isIP } from 'node:net';
import { ColumnNode, InsertQueryNode, PrimitiveValueListNode, ValueListNode, ValueNode, ValuesNode,
  type KyselyPlugin, type PluginTransformQueryArgs, type PluginTransformResultArgs } from 'kysely';

const clientIp = new AsyncLocalStorage<string|null>();

/** Fastify computes request.ip from the socket and configured trustProxy allowlist.
 *  Never read caller-provided forwarding headers ourselves. Malformed addresses
 *  fall back to the actual socket peer; unknown addresses stay null.
 */
export function withAuditClientIp(ip:string|undefined, peer:string|undefined, next:()=>void) {
  clientIp.run(ip&&isIP(ip)?ip:peer&&isIP(peer)?peer:null,next);
}

/** One request-scoped point for every typed audit INSERT, including transaction
 *  and batch inserts. Existing append-only snapshots remain in the original
 *  business transaction; background/system writes outside HTTP have no IP.
 */
export class AuditClientIpPlugin implements KyselyPlugin {
  transformQuery({node}:PluginTransformQueryArgs) {
    const ip = clientIp.getStore();
    if(!ip||!InsertQueryNode.is(node)||node.into?.table.identifier.name!=='audit_logs')return node;
    // All HTTP audit writes use typed INSERT ... VALUES. Reject unsupported
    // future shapes instead of silently discarding the known request address.
    if(!node.columns||!node.values||!ValuesNode.is(node.values))throw Error('Unsupported HTTP audit INSERT');
    if(node.columns.some(column=>column.column.name==='ip_address'))throw Error('HTTP audit IP must come from its request context');
    return InsertQueryNode.cloneWith(node,{
      columns:[...node.columns,ColumnNode.create('ip_address')],
      values:ValuesNode.create(node.values.values.map(row=>PrimitiveValueListNode.is(row)
        ? PrimitiveValueListNode.create([...row.values,ip])
        : ValueListNode.create([...row.values,ValueNode.create(ip)]))),
    });
  }

  transformResult({result}:PluginTransformResultArgs) {return Promise.resolve(result);}
}
