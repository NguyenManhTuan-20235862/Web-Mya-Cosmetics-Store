import { crc32, deflateSync } from 'node:zlib';

function chunk(name: string, content: Buffer) {
  const kind = Buffer.from(name, 'ascii');
  const prefix = Buffer.alloc(4);
  const suffix = Buffer.alloc(4);
  prefix.writeUInt32BE(content.length);
  suffix.writeUInt32BE(crc32(Buffer.concat([kind, content])));
  return Buffer.concat([prefix, kind, content, suffix]);
}

export function testPng(padding = 0, malformed = false) {
  const header = Buffer.from([0,0,0,1,0,0,0,1,8,6,0,0,0]);
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', header),
    ...(padding ? [chunk('tEXt', Buffer.concat([Buffer.from('Note\0'), Buffer.alloc(padding, 97)]))] : []),
    chunk('IDAT', malformed ? Buffer.from([0,0,0,0]) : deflateSync(Buffer.from([0,34,85,75,255]))), chunk('IEND', Buffer.alloc(0))]);
}
