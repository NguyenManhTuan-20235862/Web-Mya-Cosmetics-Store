import { crc32 } from 'node:zlib';
import { Problem } from './problem.js';

export const imageLimit = 2 * 1024 * 1024;
const badImage = () => new Problem(422, 'IMAGE_TYPE', 'Chỉ nhận ảnh JPEG, PNG hoặc WebP hợp lệ');

export function validateImage(data: unknown) {
  if (!Buffer.isBuffer(data) || data.length === 0) throw badImage();
  if (data.length > imageLimit) throw new Problem(413, 'IMAGE_TOO_LARGE', 'Ảnh không được vượt quá 2 MB');
  const bounded = (w: number, h: number) => w > 0 && h > 0 && w <= 8192 && h <= 8192 && w * h <= 32_000_000;
  if (data.length >= 45 && data.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
    && data.readUInt32BE(8) === 13 && data.toString('ascii', 12, 16) === 'IHDR'
    && bounded(data.readUInt32BE(16), data.readUInt32BE(20))) {
    let hasImage = false;
    for (let pos = 8; pos + 12 <= data.length;) {
      const length = data.readUInt32BE(pos);
      const chunk = data.toString('ascii', pos + 4, pos + 8);
      const dataStart = pos + 4;
      pos += length + 12;
      if (pos > data.length || crc32(data.subarray(dataStart, pos - 4)) !== data.readUInt32BE(pos - 4)) break;
      if (chunk === 'IDAT' && length > 0) hasImage = true;
      if (chunk === 'IEND' && length === 0 && hasImage && pos === data.length) return 'image/png';
    }
  }
  if (data.length >= 16 && data[0] === 0xff && data[1] === 0xd8
      && data[data.length - 2] === 0xff && data[data.length - 1] === 0xd9) {
    let hasFrame = false;
    for (let pos = 2; pos + 4 <= data.length && data[pos] === 0xff;) {
      while (pos < data.length && data[pos] === 0xff) pos++;
      const marker = data[pos++];
      if (marker === 0xd9 || pos + 2 > data.length) break;
      const length = data.readUInt16BE(pos);
      if (length < 2 || pos + length > data.length - 2) break;
      if ((marker === 0xc0 || marker === 0xc1 || marker === 0xc2) && length >= 8) {
        hasFrame = bounded(data.readUInt16BE(pos + 5), data.readUInt16BE(pos + 3));
      }
      if (marker === 0xda && hasFrame && pos + length < data.length - 2) return 'image/jpeg';
      pos += length;
    }
  }
  if (data.length >= 30 && data.toString('ascii', 0, 4) === 'RIFF' &&
      data.toString('ascii', 8, 12) === 'WEBP' && data.readUInt32LE(4) === data.length - 8) {
    let imageDimensions = false;
    let validCanvas = true;
    let pos = 12;
    for (; pos + 8 <= data.length;) {
      const chunk = data.toString('ascii', pos, pos + 4);
      const size = data.readUInt32LE(pos + 4);
      const payload = pos + 8;
      pos = payload + size + size % 2;
      if (pos > data.length) break;
      if (chunk === 'VP8X') {
        if (size !== 10 || (data[payload]! & 2) !== 0) throw badImage();
        validCanvas = bounded(1 + data.readUIntLE(payload + 4, 3), 1 + data.readUIntLE(payload + 7, 3));
      } else if (chunk === 'VP8 ' && size > 10 && data.subarray(payload + 3, payload + 6).equals(Buffer.from([157,1,42]))) {
        imageDimensions = bounded(data.readUInt16LE(payload + 6) & 0x3fff, data.readUInt16LE(payload + 8) & 0x3fff);
      } else if (chunk === 'VP8L' && size > 5 && data[payload] === 0x2f) {
        const bits = data.readUInt32LE(payload + 1);
        imageDimensions = bounded(1 + (bits & 0x3fff), 1 + ((bits >>> 14) & 0x3fff));
      } else if (chunk === 'ANIM' || chunk === 'ANMF') throw badImage();
    }
    if (pos === data.length && validCanvas && imageDimensions) return 'image/webp';
  }
  throw badImage();
}
