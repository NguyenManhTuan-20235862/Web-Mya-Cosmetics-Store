import { promisify } from 'node:util';
import { crc32, deflateRaw } from 'node:zlib';

const deflate=promisify(deflateRaw);
// ZIP32 for a fixed internal set of small OOXML parts. No user-provided paths.
export async function zipParts(parts:readonly (readonly [string,string])[]){
  const chunks:Buffer[]=[];
  const directory:Buffer[]=[];
  let offset=0;
  let directorySize=0;
  for(const [name,text] of parts){
    const path=Buffer.from(name,'ascii');
    const body=Buffer.from(text,'utf8');
    const bytes=await deflate(body);
    const sum=crc32(body);
    const local=Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt16LE(8,8);
    local.writeUInt16LE(0x21,12);local.writeUInt32LE(sum,14);
    local.writeUInt32LE(bytes.length,18);local.writeUInt32LE(body.length,22);local.writeUInt16LE(path.length,26);
    const central=Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);
    central.writeUInt16LE(8,10);central.writeUInt16LE(0x21,14);central.writeUInt32LE(sum,16);
    central.writeUInt32LE(bytes.length,20);central.writeUInt32LE(body.length,24);central.writeUInt16LE(path.length,28);
    central.writeUInt32LE(offset,42);
    chunks.push(local,path,bytes);directory.push(central,path);
    offset+=local.length+path.length+bytes.length;directorySize+=central.length+path.length;
  }
  const end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(parts.length,8);end.writeUInt16LE(parts.length,10);
  end.writeUInt32LE(directorySize,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...chunks,...directory,end],offset+directorySize+end.length);
}
