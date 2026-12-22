import { expect, it } from 'vitest';
import { imageIdsSchema } from '../../apps/server/src/modules/catalog/product-images.js';
import { validateImage, imageLimit } from '../../apps/server/src/platform/image-validation.js';
import { testPng } from '../product-image-fixture.js';

it('checks actual image chunks and file size, not the declared content type', () => {
  expect(validateImage(testPng())).toBe('image/png');
  expect(validateImage(testPng(300 * 1024))).toBe('image/png');
  expect(() => validateImage(testPng().subarray(0, 30))).toThrow('Chỉ nhận');
  const broken = testPng();
  broken[25] = 13;
  expect(() => validateImage(broken)).toThrow('Chỉ nhận');
  expect(() => validateImage(Buffer.from('<svg/>'))).toThrow('Chỉ nhận');
  expect(() => validateImage(Buffer.alloc(imageLimit + 1))).toThrow('2 MB');
});

it('rejects duplicated image IDs and more than five images', () => {
  const ids = Array.from({ length: 6 }, (_, i) => '2f71a95f-b6fd-4cbc-8a74-79beba0b1d2' + i);
  expect(imageIdsSchema.safeParse(ids.slice(0, 5)).success).toBe(true);
  expect(imageIdsSchema.safeParse(ids).success).toBe(false);
  expect(imageIdsSchema.safeParse([ids[0], ids[0]]).success).toBe(false);
});
