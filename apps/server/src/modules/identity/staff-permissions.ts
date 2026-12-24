import { createHash } from 'node:crypto';
import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { requireAdmin, type Access } from './permissions.js';

type Db = Kysely<Schema>;
type Actor = Access & { id: string };
type Permission = { code: string; label: string; requires: string[] };

const rule = (code: string, label: string, ...requires: string[]): Permission => ({ code, label, requires });

// Only permissions backed by current Store code. Preview and owner-only modules are not grantable.
const groups = [
  { key: 'products', label: 'Hàng hóa', permissions: [
    rule('product.view', 'Xem danh mục'),
    rule('product.inactive.view', 'Xem cả hàng ngừng bán', 'product.view'),
    rule('product.saleprice.view', 'Xem giá bán', 'product.view'),
    rule('product.ledger.view', 'Xem thẻ kho', 'product.view'),
    rule('product.create', 'Tạo hàng hóa', 'product.view'),
    rule('product.edit', 'Sửa hàng hóa', 'product.view'),
    rule('price.edit', 'Sửa giá bán', 'product.view', 'product.saleprice.view'),
  ] },
  { key: 'customers', label: 'Khách hàng', permissions: [
    rule('customer.view', 'Xem hồ sơ khách hàng'),
    rule('customer.sensitive.view', 'Xem và tìm theo thông tin liên hệ', 'customer.view'),
    rule('customer.create', 'Tạo hồ sơ khách hàng', 'customer.view', 'customer.sensitive.view'),
    rule('customer.edit', 'Sửa hồ sơ khách hàng', 'customer.view', 'customer.sensitive.view'),
    rule('customer.address.edit', 'Quản lý địa chỉ khách hàng', 'customer.view', 'customer.sensitive.view'),
    rule('customer.deactivate', 'Ngừng hoạt động khách hàng', 'customer.view'),
    rule('customer.reactivate', 'Kích hoạt lại khách hàng', 'customer.view'),
    rule('customer.export', 'Xuất danh sách khách hàng', 'customer.view'),
  ] },
  { key: 'suppliers', label: 'Nhà cung cấp', permissions: [
    rule('supplier.view', 'Xem danh mục nhà cung cấp'),
  ] },
  { key: 'receipts', label: 'Nhập hàng', permissions: [
    rule('purchase.view', 'Xem phiếu của mình'),
    rule('purchase.view.others', 'Xem phiếu của người khác', 'purchase.view'),
    rule('purchase.create', 'Tạo và sửa phiếu nháp', 'purchase.view'),
    rule('purchase.complete', 'Hoàn thành phiếu', 'purchase.view'),
    rule('purchase.edit.others', 'Cho phép thao tác trên phiếu của người khác (vẫn cần quyền tương ứng)', 'purchase.view', 'purchase.view.others'),
    rule('purchase.print', 'In phiếu được phép xem', 'purchase.view'),
  ] },
  { key: 'purchaseReturns', label: 'Trả hàng nhập', permissions: [
    rule('purchase.return.view', 'Xem phiếu trả hàng nhập', 'purchase.view'),
    rule('purchase.return.create', 'Tạo và sửa phiếu trả nháp', 'purchase.view', 'purchase.return.view'),
    rule('purchase.return.complete', 'Hoàn thành phiếu trả', 'purchase.view', 'purchase.return.view'),
  ] },
  { key: 'stocktakes', label: 'Kiểm kho', permissions: [
    rule('stocktake.view', 'Xem phiếu của mình'),
    rule('stocktake.view.others', 'Xem phiếu của người khác', 'stocktake.view'),
    rule('stocktake.create', 'Tạo và sửa phiếu kiểm nháp của mình', 'stocktake.view'),
  ] },
];
const bookingGroup = { key: 'bookings', label: 'Phiếu đặt', permissions: [
  rule('booking.view', 'Xem phiếu của mình', 'product.view', 'product.saleprice.view'),
  rule('booking.view.others', 'Xem phiếu của người khác', 'booking.view'),
  rule('booking.create', 'Lập và mở phiếu của mình', 'booking.view'),
  rule('booking.export', 'Xuất phiếu đặt được phép xem', 'booking.view'),
  rule('booking.edit', 'Sửa phiếu của mình', 'booking.view'),
  rule('booking.cancel', 'Hủy phiếu của mình chưa phát sinh giao dịch', 'booking.view'),
] };
const reportGroup = {key:'dailyReports',label:'Báo cáo cuối ngày',permissions:[
  rule('report.daily.view','Xem chứng từ do mình tạo'),
  rule('report.daily.view.others','Xem chứng từ của người khác','report.daily.view'),
  rule('report.daily.money','Xem số tiền và khoản phải thu','report.daily.view'),
  rule('report.daily.cash','Xem phiếu thu chi','report.daily.view','report.daily.money'),
  rule('report.daily.export','Xuất báo cáo được phép xem','report.daily.view'),
  rule('report.daily.print','In báo cáo được phép xem','report.daily.view'),
]};
const counterGroup = { key: 'counter', label: 'Bán hàng tại quầy', permissions: [
  rule('finance.revenue.view', 'Xem doanh thu'),
  rule('invoice.view', 'Xem hóa đơn của mình', 'product.view', 'product.saleprice.view', 'customer.view', 'finance.revenue.view'),
  rule('invoice.view.others', 'Xem hóa đơn của người khác', 'invoice.view'),
  rule('invoice.create', 'Bán tại quầy', 'invoice.view'),
  rule('invoice.payment.collect', 'Thu tiền tại quầy', 'invoice.create'),
  rule('invoice.export', 'Xuất hóa đơn được phép xem', 'invoice.view'),
  rule('invoice.print', 'In hóa đơn được phép xem', 'invoice.view'),
]};
const deliveryGroup = { key:'delivery', label:'Giao hàng và trả hàng', permissions:[
  rule('shipment.view','Xem vận đơn của mình hoặc phụ trách','invoice.view'),
  rule('shipment.view.others','Xem vận đơn người khác','shipment.view'),
  rule('shipment.create','Lập hóa đơn giao hàng','shipment.view','invoice.create','customer.sensitive.view'),
  rule('shipment.process','Xử lý vận đơn và nhận chuyển hoàn','shipment.view'),
  rule('sales_return.view','Xem phiếu trả của hóa đơn được xem','invoice.view'),
  rule('sales_return.create','Nhận hàng khách trả','sales_return.view'),
]};
const enabledGroups = (withBookings: boolean, withReports = withBookings) => [...groups, ...(withBookings ? [bookingGroup] : []), ...(withReports ? [reportGroup] : []), ...(withBookings ? [counterGroup,deliveryGroup] : [])];
const allowedCodes = (withBookings: boolean, withReports = withBookings) => new Map(enabledGroups(withBookings, withReports)
  .flatMap(group => group.permissions.map(item => [item.code, item] as const)));

const permissionLabels = new Map(enabledGroups(true).flatMap(group => group.permissions.map(item =>
  [item.code, `${group.label}: ${item.label}`] as const)));
/** Group is included because labels such as "Xem phiếu của mình" repeat across groups. */
export const permissionLabel = (code: string) => permissionLabels.get(code) ?? code;

export const staffPermissionsInput = z.strictObject({
  permissions: z.array(z.string().min(1).max(80)).max(allowedCodes(true).size),
  version: z.string().regex(/^[a-f0-9]{64}$/),
});

async function staffTarget(db: Db, id: string, lock = false) {
  let query = db.selectFrom('users').select('role').where('id', '=', id);
  if (lock) query = query.forUpdate();
  const user = await query.executeTakeFirst();
  if (!user) throw new Problem(404, 'USER_ACCOUNT_NOT_FOUND', 'Không tìm thấy tài khoản.');
  if (user.role !== 'STAFF') throw new Problem(403, 'OWNER_PROTECTED', 'Không được thay đổi quyền của chủ shop.');
}

async function readCodes(db: Db, id: string) {
  return (await db.selectFrom('user_permissions').select('permission_code')
    .where('user_id', '=', id).orderBy('permission_code').execute()).map(row => row.permission_code);
}

function matrix(id: string, codes: string[], withBookings: boolean, withReports = withBookings) {
  const allowed = allowedCodes(withBookings, withReports);
  return {
    userId: id,
    groups: enabledGroups(withBookings, withReports),
    permissions: codes.filter(code => allowed.has(code)),
    unmanagedPermissions: codes.filter(code => !allowed.has(code)).length,
    version: createHash('sha256').update(JSON.stringify([id, [...codes].sort()])).digest('hex'),
  };
}

export async function readStaffPermissions(db: Db, actor: Actor, id: string, withBookings = false, withReports = withBookings) {
  requireAdmin(actor);
  await staffTarget(db, id);
  return matrix(id, await readCodes(db, id), withBookings, withReports);
}

export async function updateStaffPermissions(db: Db, actor: Actor, id: string, input: z.infer<typeof staffPermissionsInput>, withBookings = false, withReports = withBookings) {
  requireAdmin(actor);
  const allowed = allowedCodes(withBookings, withReports);
  const selected = new Set(input.permissions);
  if (selected.size !== input.permissions.length || [...selected].some(code => !allowed.has(code))) {
    throw new Problem(422, 'INVALID_PERMISSION', 'Danh sách quyền chứa quyền không được cấp hoặc bị trùng.');
  }
  for (const code of selected) {
    if (allowed.get(code)!.requires.some(dependency => !selected.has(dependency))) {
      throw new Problem(422, 'PERMISSION_DEPENDENCY', 'Hãy chọn đủ quyền xem hoặc phạm vi dữ liệu cần thiết.');
    }
  }
  return db.transaction().execute(async trx => {
    await staffTarget(trx, id, true);
    const before = await readCodes(trx, id);
    if (matrix(id, before, withBookings, withReports).version !== input.version) {
      throw new Problem(409, 'PERMISSIONS_CHANGED', 'Quyền đã thay đổi. Hãy tải lại trước khi lưu.');
    }
    const previous = new Set(before);
    const added = [...selected].filter(code => !previous.has(code)).sort();
    const removed = before.filter(code => allowed.has(code) && !selected.has(code)).sort();
    if (removed.length) {
      await trx.deleteFrom('user_permissions').where('user_id', '=', id).where('permission_code', 'in', removed).execute();
    }
    if (added.length) {
      await trx.insertInto('user_permissions').values(added.map(permission_code => ({ user_id: id, permission_code }))).execute();
    }
    if (added.length || removed.length) {
      await trx.insertInto('audit_logs').values({
        actor_id: actor.id, action: 'staff.permissions_updated', entity_id: id,
        details: JSON.stringify({ added, removed }),
      }).execute();
    }
    return matrix(id, await readCodes(trx, id), withBookings, withReports);
  });
}
