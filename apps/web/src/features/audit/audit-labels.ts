const features:Record<string,string>={
  security:'Bảo mật',settings:'Thiết lập',sales:'Bán hàng',pos_invoice:'Hóa đơn tại quầy',delivery_invoice:'Hóa đơn giao',pos_return:'Trả hàng tại quầy',delivery_return:'Trả hàng giao',shipment:'Vận đơn',
  auth:'Xác thực',booking:'Phiếu đặt',brand:'Thương hiệu',cashbook:'Sổ quỹ',category:'Nhóm hàng',customer:'Khách hàng',delivery:'Giao hàng',
  document:'Bản in',employee:'Nhân viên',invoice:'Hóa đơn',location:'Vị trí',origin:'Tích hợp website',pos:'Bán tại quầy',price_list:'Bảng giá',product:'Hàng hóa',
  product_attribute:'Thuộc tính',purchase_return:'Trả hàng nhập',receipt:'Nhập hàng',report:'Báo cáo',sales_return:'Trả hàng bán',
  staff:'Tài khoản',stocktake:'Kiểm kho',store_profile:'Cửa hàng',supplier:'Nhà cung cấp',supplier_group:'Nhóm nhà cung cấp',unit:'Đơn vị tính',
};
const actions:Record<string,string>={
  'booking.export':'Xuất danh sách phiếu đặt','delivery.overview_export':'Xuất tổng quan giao hàng','sales.invoice_export':'Xuất danh sách hóa đơn','sales.return_export':'Xuất danh sách trả hàng',
  'pos_invoice.metadata_updated':'Sửa thông tin hóa đơn tại quầy','delivery_invoice.metadata_updated':'Sửa thông tin hóa đơn giao','pos_return.metadata_updated':'Sửa ghi chú trả hàng tại quầy','delivery_return.metadata_updated':'Sửa ghi chú trả hàng giao','shipment.metadata_updated':'Sửa thông tin vận đơn','cashbook.metadata_updated':'Sửa ghi chú phiếu thu chi',
  'security.period_lock_changed':'Thay đổi khóa sổ',
  'settings.export_security':'Thay đổi xác thực xuất file','security.export_locked':'Tạm khóa xuất file',
  'security.staff_mfa_policy_started':'Đổi yêu cầu hai lớp của nhân viên','security.staff_mfa_policy_sync_failed':'Lưu yêu cầu hai lớp thất bại','security.staff_mfa_policy_synced':'Lưu yêu cầu hai lớp thành công',
  'security.staff_operation_started':'Yêu cầu đặt lại hai lớp hoặc đăng xuất','security.staff_operation_sync_failed':'Đặt lại hoặc đăng xuất chưa thành công','security.staff_operation_synced':'Đặt lại hoặc đăng xuất thành công',
  'auth.login_succeeded':'Đăng nhập','auth.login_failed':'Đăng nhập thất bại','auth.logout':'Đăng xuất',
  'booking.draft':'Lưu phiếu đặt nháp','booking.edit':'Sửa phiếu đặt','booking.open':'Mở phiếu đặt','booking.cancel':'Hủy phiếu đặt',
  'booking.seller_changed':'Đổi người bán trên phiếu đặt','booking.deposit.cancel':'Hủy phiếu đặt có cọc','booking.local_pos_completed':'Chuyển phiếu đặt thành hóa đơn tại quầy',
  'booking.origin_created':'Nhận đơn từ website','booking.origin_cancelled':'Khách hủy đơn trên website','origin.settings_updated':'Sửa thiết lập tích hợp website',
  'booking.delivery_completed':'Chuyển phiếu đặt thành hóa đơn giao hàng','booking.delivery_reopened':'Mở lại phiếu đặt sau khi hủy giao hàng',
  'invoice.seller_changed':'Đổi người bán trên hóa đơn','pos.checkout_completed':'Bán tại quầy','pos.local_completed':'Bán tại quầy','pos.local_return_completed':'Trả hàng tại quầy',
  'booking.merged':'Gộp phiếu đặt','booking.finished':'Kết thúc phiếu đặt','booking.date_changed':'Sửa ngày đặt',
  'pos.price_override':'Sửa đơn giá tại quầy','delivery.price_override':'Sửa đơn giá giao hàng',
  'sales_exchange.refunded':'Hoàn tiền chênh lệch đổi hàng','sales_exchange.completed':'Hoàn tất đổi hàng','sales_return.quick_completed':'Hoàn tất trả nhanh',
  'sales_return.received':'Nhận hàng khách trả','sales_return.refund_confirmed':'Hoàn tiền khách trả hàng',
  'delivery.invoice_created':'Tạo hóa đơn giao hàng','delivery.state_changed':'Đổi trạng thái vận đơn','delivery.assignee_changed':'Đổi người phụ trách vận đơn',
  'delivery.seller_changed':'Đổi người bán trên hóa đơn giao hàng','delivery.cod_settled':'Đối soát COD','delivery.carrier_shortfall.recorded':'Ghi hãng nợ COD',
  'delivery.prepayment_refunded':'Hoàn tiền trả trước','delivery.sales_return.received':'Nhận hàng giao bị trả','delivery.sales_return.refund_confirmed':'Hoàn tiền hàng giao bị trả',
  'delivery.settings_updated':'Sửa thiết lập giao hàng','delivery.shipment_export':'Xuất danh sách vận đơn',
  'cashbook.account.create':'Thêm quỹ','cashbook.account.update':'Sửa quỹ','cashbook.account.remove':'Xóa quỹ','cashbook.account.default':'Đổi quỹ mặc định',
  'cashbook.other_party.create':'Thêm người nộp/nhận khác','cashbook.other_party.rename':'Đổi tên người nộp/nhận','cashbook.voucher.accounting':'Đổi hạch toán phiếu tay',
  'cashbook.category.create':'Thêm loại thu chi','cashbook.category.disable':'Ngừng loại thu chi','cashbook.voucher.create':'Lập phiếu thu chi','cashbook.voucher.void':'Hủy phiếu thu chi',
  'cashbook.transfer.create':'Chuyển quỹ','cashbook.transfer.void':'Hủy chuyển quỹ','cashbook.booking.deposit':'Thu cọc phiếu đặt','cashbook.booking.refund':'Hoàn cọc phiếu đặt','cashbook.export':'Xuất sổ quỹ',
  'customer.create':'Thêm khách hàng','customer.update':'Sửa khách hàng','customer.photo':'Đổi ảnh khách hàng','customer.address_saved':'Lưu địa chỉ khách hàng','customer.status_changed':'Đổi trạng thái khách hàng',
  'customer.policy_changed':'Sửa trường bắt buộc của khách hàng','customer.directory_export':'Xuất danh sách khách hàng','customer.debt.collect':'Thu nợ khách hàng',
  'customer.debt.allocate':'Phân bổ tiền thu nợ','customer.debt.adjust':'Điều chỉnh nợ khách hàng','customer.debt.void':'Hủy phiếu thu nợ khách hàng',
  'supplier.create':'Thêm nhà cung cấp','supplier.update':'Sửa nhà cung cấp','supplier.directory_export':'Xuất danh sách nhà cung cấp','supplier.debt.post':'Ghi công nợ nhà cung cấp','supplier.debt.void':'Hủy ghi công nợ nhà cung cấp',
  'supplier_group.create':'Thêm nhóm nhà cung cấp',
  'product.create':'Thêm hàng hóa','product.update':'Sửa hàng hóa','product.copy':'Sao chép hàng hóa','product.delete':'Xóa hàng hóa','product.images':'Sửa ảnh hàng hóa','product.units':'Sửa đơn vị hàng hóa',
  'product.notes_update':'Sửa ghi chú hàng hóa','product.business_status':'Đổi trạng thái kinh doanh','product.special_prices':'Sửa giá theo bảng giá','product.variant_values_update':'Sửa thuộc tính biến thể',
  'product.group_create':'Thêm hàng nhiều biến thể','product.group_shared_update':'Sửa thông tin chung của biến thể','product.convert_to_group':'Chuyển thành hàng nhiều biến thể',
  'product.related_sku_create':'Thêm SKU cùng loại','product.base_unit_assigned':'Gán đơn vị cơ bản','product.catalog_export':'Xuất danh sách hàng hóa','product.stock_ledger_export':'Xuất thẻ kho',
  'price_list.create':'Thêm bảng giá','store_profile.updated':'Sửa thông tin cửa hàng','store_profile.logo_uploaded':'Thêm logo','store_profile.logo_replaced':'Đổi logo','store_profile.logo_removed':'Xóa logo',
  'receipt.draft':'Lưu phiếu nhập nháp','receipt.workspace.create':'Tạo phiếu nhập nháp','receipt.workspace.update':'Sửa phiếu nhập nháp','receipt.complete':'Hoàn thành phiếu nhập',
  'receipt.cancel':'Hủy phiếu nhập','receipt.note':'Sửa ghi chú phiếu nhập','receipt.directory_export':'Xuất danh sách phiếu nhập',
  'purchase_return.draft.create':'Tạo phiếu trả hàng nhập nháp','purchase_return.draft.update':'Sửa phiếu trả hàng nhập nháp','purchase_return.post':'Hoàn thành phiếu trả hàng nhập',
  'purchase_return.cancel':'Hủy phiếu trả hàng nhập','purchase_return.note':'Sửa ghi chú phiếu trả hàng nhập','purchase_return.directory_export':'Xuất danh sách trả hàng nhập',
  'stocktake.draft':'Lưu phiếu kiểm nháp','stocktake.draft.edit':'Sửa phiếu kiểm nháp','stocktake.balance':'Cân bằng kho','stocktake.cancel':'Hủy phiếu kiểm','stocktake.note':'Sửa ghi chú phiếu kiểm','stocktake.export':'Xuất phiếu kiểm',
  'staff.create':'Tạo tài khoản','staff.edit':'Sửa tài khoản','staff.activate':'Mở lại tài khoản','staff.disable':'Ngừng tài khoản','staff.permissions_updated':'Đổi quyền tài khoản',
  'staff.password_reset_started':'Bắt đầu đặt lại mật khẩu','staff.password_reset':'Đặt lại mật khẩu','staff.password_reset_failed':'Đặt lại mật khẩu thất bại',
  'staff.enable_sync_failed':'Mở lại tài khoản: đồng bộ thất bại','staff.disable_sync_failed':'Ngừng tài khoản: đồng bộ thất bại',
  'employee.create':'Thêm nhân viên','employee.edit':'Sửa nhân viên','employee.edit_contact':'Sửa liên hệ nhân viên','employee.activate':'Cho nhân viên làm lại','employee.deactivate':'Cho nhân viên nghỉ',
  'employee.avatar':'Đổi ảnh nhân viên','employee.link_account':'Gắn tài khoản cho nhân viên','employee.disable_sync_pending':'Ngừng tài khoản nhân viên: chờ đồng bộ','employee.disable_synced':'Ngừng tài khoản nhân viên: đã đồng bộ',
  'report.daily.export':'Xuất báo cáo cuối ngày','report.export':'Xuất báo cáo','report.sample.export':'Xuất báo cáo mẫu',
  'document.pdf_ready':'Tạo xong bản in PDF','document.pdf_failed':'Tạo bản in PDF thất bại',
};
const verbs:Record<string,string>={create:'Thêm',update:'Sửa',rename:'Đổi tên',delete:'Xóa',reorder:'Sắp xếp'};
const fields:Record<string,string>={
  accounted:'Tính vào kết quả kinh doanh',accountId:'Mã quỹ',active:'Đang hoạt động',added:'Quyền được cấp',address:'Địa chỉ',afterVersion:'Phiên bản sau',amountVnd:'Số tiền (VND)',
  assigneeId:'Mã người phụ trách',assigneeName:'Người phụ trách',barcode:'Mã vạch',beforeVersion:'Phiên bản trước',brandId:'Mã thương hiệu',cash:'Tiền mặt',categoryId:'Mã nhóm',categoryName:'Loại thu chi',code:'Mã',
  columns:'Cột',count:'Số dòng',debt:'Trừ công nợ (VND)',defaultDelivery:'Giao hàng mặc định',disposition:'Cách xử lý cọc',due:'Còn phải hoàn (VND)',email:'Email',endsAt:'Kết thúc',factor:'Hệ số quy đổi',
  fields:'Trường đã sửa',filters:'Bộ lọc',format:'Định dạng',from:'Từ',invoiceId:'Mã hóa đơn',kind:'Loại',lineCount:'Số dòng hàng',lines:'Số dòng hàng',locationIds:'Vị trí',maxStock:'Tồn tối đa',minStock:'Tồn tối thiểu',
  name:'Tên',note:'Ghi chú',noteChanged:'Đã sửa ghi chú',offset:'Trừ công nợ (VND)',phone:'Số điện thoại',prepaidVnd:'Trả trước (VND)',previousVersion:'Phiên bản trước',priceListId:'Mã bảng giá',priceVnd:'Giá (VND)',
  profileAddress:'Địa chỉ',reason:'Lý do',receiptId:'Mã phiếu nguồn',removed:'Quyền bị gỡ',rowCount:'Số dòng',salePriceVnd:'Giá bán (VND)',sale_price_vnd:'Giá bán (VND)',scope:'Phạm vi',sellerId:'Mã người bán',sellerName:'Người bán',
  shipmentId:'Mã vận đơn',sku:'Mã SKU',skuCount:'Số SKU',startsAt:'Bắt đầu',state:'Trạng thái',status:'Trạng thái',supplierIds:'Nhà cung cấp',to:'Đến',totalVnd:'Tổng tiền (VND)',unitId:'Mã đơn vị',value:'Giá trị',version:'Phiên bản',
  voucherId:'Mã phiếu thu chi',weightGrams:'Khối lượng (g)',
};
const codes:Record<string,string>={
  DRAFT:'Nháp',OPEN:'Đang mở',COMPLETED:'Hoàn thành',CANCELLED:'Đã hủy',PROCESSING:'Đang xử lý',PENDING:'Chờ xử lý',READY:'Sẵn sàng',FAILED:'Thất bại',
  PICKING:'Đang lấy hàng',PICKUP_RETRY:'Chờ lấy lại',PICKED_UP:'Đã lấy hàng',IN_TRANSIT:'Đang giao',DELIVERED:'Giao thành công',
};
export const featureLabel=(feature:string)=>features[feature]??feature;
export function actionLabel(action:string){
  const [feature='',verb='']=action.split('.');
  return actions[action]??(features[feature]&&verbs[verb]?verbs[verb]+' '+features[feature].toLocaleLowerCase('vi'):action);
}
export const fieldLabel=(key:string)=>fields[key]??key;
export function valueText(value:unknown,key=''):string{
  if(value===null||value===undefined||value==='')return '—';
  if(typeof value==='boolean')return value?'Có':'Không';
  if(Array.isArray(value))return value.length?value.map(item=>valueText(item,key==='before'||key==='after'?'fields':key)).join(', '):'—';
  if(typeof value==='object')return Object.entries(value).map(([name,item])=>fieldLabel(name)+': '+valueText(item,name)).join('; ')||'—';
  const text=String(value);
  if(key==='fields'||key==='columns')return fields[text]??text;
  return codes[text]??text;
}
