import { inflateRawSync } from 'node:zlib';

export function zipEntry(zip:Buffer,wanted:string){
  for(let pos=0;zip.readUInt32LE(pos)===0x04034b50;){
    const size=zip.readUInt32LE(pos+18),nameSize=zip.readUInt16LE(pos+26),extra=zip.readUInt16LE(pos+28);
    const name=zip.toString('ascii',pos+30,pos+30+nameSize);
    const data=pos+30+nameSize+extra;
    if(name===wanted)return inflateRawSync(zip.subarray(data,data+size)).toString('utf8');
    pos=data+size;
  }
  throw new Error('Missing ZIP entry: '+wanted);
}
