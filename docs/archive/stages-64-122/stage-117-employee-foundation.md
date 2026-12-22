# Chặng 117 · Nhân viên (EMP-001): nền dữ liệu, API và nghiệm thu

**Trạng thái:** Hoàn thành rà soát và thiết kế; chưa triển khai hay chạy nghiệm thu EMP-001. Mốc rà soát: main `84985c3` (đã có PR #29 và #30). Nhánh chặng 117–119: `feature/store-employee-foundation`; chặng 120–122: `feature/store-employee-workflow` trên nền đã ghép. Chặng 117 chỉ thay đổi tài liệu.

## 1. Nguồn và hiện trạng

- Đối chiếu [SCR-EMP-001](../../../docs-spec/02-screen-specs/nhan-vien/SCR-EMP-001.md) (60 quyết định), [BR-EMP](../../../docs-spec/04-business-rules/employee-rules.md), [38 AC/TC](../../../docs-spec/06-testing/nhan-vien/employee-ac-tc.md) và [FT-COMMON-004](../../../docs-spec/03-feature-specs/common/FT-COMMON-004-employee-selector.md). [ADR 0004](../../adr/0004-rbac-admin-staff.md), [0006](../../adr/0006-go-live-scope.md), [0009](../../adr/0009-auto-codes.md), [0015](../../adr/0015-settings-pending-disposition.md) và [Functional Baseline](../../../docs-spec/08-system-review/System_Functional_Baseline_v1.0.md) thắng các chi tiết mâu thuẫn.
- Schedule Store.xlsx, tab Chi tiết: dòng 47 DB-05 **Đã nghiệm thu**; 105 API-04 và 120 TEST-04 **Đang làm**; 108 BE-19 và 117 FE-17 **Chưa bắt đầu**. Không đổi trạng thái workbook do chưa có API/FE EMP hoặc nghiệm thu.
- [Migration 014](../../../apps/server/migrations/014-account-permissions.ts) đã có `employees(id,display_name,user_id,active)`; FK `user_id` nullable và unique. Phần DB khóa/hạ quyền chủ shop và một Admin duy nhất đã có. [Migration 037](../../../apps/server/migrations/037-staff-accounts.ts) thêm phone/email vào hồ sơ, username duy nhất không phân biệt hoa thường và trigger ngừng hồ sơ → khóa Staff + xóa phiên Store. Trigger **không** tự đồng bộ Keycloak hoặc tự mở lại tài khoản.
- [Chặng 60–63](../stages-35-63/user-management-implementation-plan.md) có [danh sách tài khoản](../../../apps/server/src/modules/identity/user-directory.ts) bắt đầu từ `users`, cấp/reset/khóa ở [staff-accounts.ts](../../../apps/server/src/modules/identity/staff-accounts.ts), [Keycloak adapter](../../../apps/server/src/modules/identity/staff-provider.ts) và [ma trận Staff](../stages-35-63/stage-62-implementation.md). Bằng chứng có sẵn: [schema](../../../tests/integration/account-permissions.test.ts), [tài khoản](../../../tests/integration/staff-accounts.test.ts), [HTTP danh sách](../../../tests/integration/user-directory.test.ts), [thu hồi quyền](../../../tests/integration/staff-permissions-http.test.ts). Không coi đây là nghiệm thu hồ sơ/luồng đăng nhập Keycloak thật.
- **Khoảng trống:** endpoint người dùng không liệt kê hồ sơ chưa có tài khoản, lọc trạng thái account, không có mã NV, metadata tạo, version, DOB/giới tính/địa chỉ/ghi chú/avatar. API và form tạo/reset Staff hiện cho mật khẩu 8 ký tự; cần đồng bộ ngưỡng **15** ở chặng 120 cho đăng nhập chỉ bằng mật khẩu. Adapter đặt mật khẩu tạm và yêu cầu logout; phải kiểm thử realm cô lập xem đổi mật khẩu bắt buộc và phiên cũ thực sự bị chặn, kể cả lỗi đồng bộ.
- [EmployeesPreview](../../../apps/web/src/features/employees/EmployeesPreview.tsx) chỉ chạy trong DEV `products-preview`, có thao tác mẫu và form lương; [test preview](../../../tests/ui/employees-preview.spec.ts) không chứng minh ghi hồ sơ thật. Trang nghiệp vụ mới không tái dùng chức năng lương, chọn hàng loạt hoặc kết quả lưu giả.

## 2. Hợp đồng dữ liệu

1. **Một nguồn hồ sơ:** dùng bảng `employees`, khóa chính UUID bất biến. `users` chỉ là danh tính đăng nhập; tối đa một tài khoản/hồ sơ và một hồ sơ/tài khoản qua FK hiện hữu. Không suy diễn liên kết từ tên, số điện thoại hay email; không chuyển tài khoản cho người khác. Accountless active có thể được chọn làm người thực hiện khi module cho phép, không thể đăng nhập hoặc làm actor.
2. **Hồ sơ:** giữ `displayName` (trim 1–100; trùng tên hợp lệ), phone dạng chuỗi, email tùy chọn; thêm `code`, `createdAt`, `createdBy` (UUID principal), snapshot tên người tạo, `updatedAt`, `version`, ngày sinh dạng ngày không múi giờ, giới tính, địa chỉ text, ghi chú và tham chiếu avatar. Metadata không chứng minh được ở bản cũ là null, không điền ngày migration/người tạo giả. Giá trị tùy chọn rỗng chuẩn hóa thành null, không dùng DOB tương lai. Audit và log không chứa credential; metadata hồ sơ/PII không đi vào log thông thường. Avatar ≤2 MiB, ảnh JPG/PNG/WebP có nội dung phù hợp MIME; lưu object private bằng adapter, không lộ khóa object hoặc URL công khai.
3. **Mã NV:** mã duy nhất trên giá trị trim chuẩn hóa không phân biệt hoa thường, giữ UUID khi đổi mã. Mã tự sinh `NV000001` qua `document_counters`, tăng trong cùng transaction, đệm tối thiểu sáu số, không reset/không dùng lại số đã cấp; xử lý đụng mã nhập tay dưới cùng khóa counter, giữ lịch sử mã đã cấp để không cấp lại sau khi sửa. Không tự gán mã cũ chưa đối soát hoặc reset số cuối KiotViet. Hồ sơ có sẵn được giữ `code:null` cho đến khi đối soát; hồ sơ mới do cả hai đường tạo (EMP hoặc thiết lập tài khoản) phải dùng chung cấp mã, khóa và validation. Rà cả đường seed DEV trước khi siết constraint.
4. **Hai trạng thái riêng:** `employee.status` là ACTIVE/INACTIVE; tài khoản là null hoặc có `account.active`. Khóa đăng nhập trong Thiết lập không chuyển hồ sơ đang làm thành nghỉ. Khi ngừng hồ sơ có Staff: transaction khóa hồ sơ rồi tài khoản, vô hiệu hóa local, thu hồi phiên, ghi audit; đồng bộ disable/logout Keycloak có kết quả riêng, lỗi trả trạng thái cần thử lại và không mở local. Kích hoạt lại hồ sơ giữ ID/quyền/lịch sử, vẫn khóa tài khoản cho tới khi Admin rà quyền và mở tài khoản có chủ đích. Không hồi sinh phiên cũ; tài khoản chủ shop/hồ sơ gắn chủ shop không được ngừng, reset từ màn này hoặc hạ vai trò.
5. **Lịch sử liên module:** creator từ principal, không từ request; assignee là trường tách riêng. Chỉ chuyển từng module khi có migration/kiểm thử riêng: các trường cũ như `purchase_receipts.assigned_to` hiện tham chiếu `users.id`, không đổi nghĩa sang Employee ID hay viết lại snapshot. Mới lưu Employee ID + snapshot tên khi module cho phép; lọc bằng ID và phân biệt mã, cho phép inactive trong bộ lọc lịch sử. Employee status không hủy/reassign chứng từ, không ghi kho, công nợ hoặc Sổ quỹ. Không tạo picker PII mở cho Staff hay báo cáo mới.
6. **Migration và rollback:** bổ sung có kiểm soát, không xóa/chuyển hồ sơ cũ, preflight trên bản test với owner, Staff và accountless. Guard không rollback schema khi cột/tệp/quan hệ mới đã có dữ liệu. Không thực hiện cutover thật trong 117–122.

## 3. Hợp đồng API thiết kế (không phải endpoint đang hoạt động)

**Quy ước:** endpoint EMP bên dưới chỉ Admin; chặn ngay ở server trước query/validation nhạy cảm. Session local và quyền kiểm ở mỗi request; kiểm Origin cho lệnh ghi. `Cache-Control: no-store`; UI giữ từ khóa chứa phone/username trong state, không đưa vào URL điều hướng hoặc analytics; scrubbing query/body liên quan khỏi access log. Dùng `application/problem+json`, 401 không phiên, 403 không quyền/Origin hoặc chủ shop được bảo vệ, 404 không có ID, 409 trạng thái/phiên bản/trùng/replay không phù hợp, 422 sai payload (413 ảnh vượt giới hạn), 503 chưa đồng bộ Keycloak/lưu trữ. Không trả credential, subject, hash, token, issuer nội bộ hoặc toàn bộ bản ghi.

| Chặng | Endpoint / nguồn | Hợp đồng |
| --- | --- | --- |
| 118 | `GET /api/v1/employees` | Bắt đầu từ employees, LEFT JOIN users; `q` tối đa 100 ký tự, tìm literal mã/tên/phone/username, không phân biệt hoa thường và dấu tiếng Việt; OR trong tìm kiếm, AND với lọc. `status=active/inactive/all` mặc định active theo hồ sơ; `role=ADMIN/STAFF/none` tùy chọn, none là accountless. `page=1` (1–10000), `pageSize=10/20/50/100` (20); `createdAt DESC NULLS LAST, id DESC`, ổn định; item và tổng cùng snapshot. Trả `{items,total,page,pageSize,hasMore}`; item gồm `id,code,displayName,phone,status,account,createdAt`; account null hoặc `{id,username,role,active}`. Cột tùy chọn chỉ trả khi UI gửi `columns` (key lặp, allowlist FT-COMMON-002); chỉ bổ sung đúng trường đã chọn từ cấu hình, không gửi mặc định DOB/địa chỉ/ghi chú hoặc tải hàng loạt chi tiết. |
| 118 | `GET /api/v1/employees/{id}` | Trả item + email, DOB, giới tính, địa chỉ, ghi chú, thông tin avatar, createdBy/createdByName, updatedAt và version; dữ liệu chưa có là null. Chi tiết inline theo UUID; hủy/loại phản hồi tải cũ khi đổi dòng. Khi 118 chưa có các trường schema mới, chỉ gửi dữ liệu thật hoặc null; không dựng metadata giả. |
| 118 | `GET/PUT /api/v1/employee-list-columns` | Cấu hình riêng account + màn hình, dùng pattern FT-COMMON-002. `{columns: ColumnKey[]}`; `[]` khôi phục mặc định (mã, họ tên, điện thoại, username, vai trò, trạng thái), key ngoài allowlist/duplicate trả 422; giữ ít nhất một cột hợp lệ. Cột không phải luồng cấp quyền hoặc xuất dữ liệu. |
| 119 | `POST /api/v1/employees`, `PATCH /api/v1/employees/{id}` | POST 201: `requestId,displayName,code?` và trường hồ sơ tùy chọn; server gán active, metadata, mã khi trống, no credentials. Replay cùng key và nội dung không tạo bản ghi thứ hai; key khác dữ liệu trả 409. PATCH 200: `expectedVersion` + chỉ trường hồ sơ cho phép; bỏ trường = giữ, null = xóa trường tùy chọn, không đổi sang mã rỗng; `EMPLOYEE_CODE_TAKEN` hoặc `EMPLOYEE_VERSION_CONFLICT` trả 409. Update hồ sơ có account giữ tên hiển thị hai màn nhất quán và cùng version/audit kể cả khi sửa từ Thiết lập. |
| 119 | `GET/PUT/DELETE /api/v1/employees/{id}/avatar` | Chỉ endpoint avatar có DELETE, tuyệt đối không xóa hồ sơ. Đọc ảnh private có session; PUT một ảnh dạng binary như logo cửa hàng, kèm expectedVersion, DELETE có expectedVersion; cập nhật reference và audit, lỗi upload giữ ảnh hiện hành, dọn object tạm có giới hạn. Bản không ảnh dùng placeholder; không mở upload trước khi storage/test sẵn sàng. |
| 120 | `POST /api/v1/users`, `POST /api/v1/users/{id}/reset-password` | Tái sử dụng lệnh Staff; cấp tài khoản riêng theo `employeeId` active chưa liên kết, không gắn user có sẵn theo username. Nếu luồng Thiết lập tạo đồng thời cả hai thì dùng chung service và kiểm tra rollback/reconcile khi Keycloak/DB thất bại; không báo thành công nửa chừng. Hai API và cả hai UI áp dụng 15–128 ký tự, không trim/cắt ngầm; UI xác nhận khớp, show/hide, xóa nhập nhạy cảm sau thành công, không persist. Username chuẩn hóa như chặng 61; Staff mới rỗng quyền; reset thu hồi phiên Store và Keycloak, lần sau buộc đổi. Không tự retry lệnh có password sau kết quả không rõ; đọc lại trạng thái và đối soát trước khi gửi mới. Self-service dùng luồng tài khoản/đổi mật khẩu Keycloak, không tự thêm endpoint xử lý password Store hoặc menu Bảo mật. |
| 121 | `POST /api/v1/employees/{id}/status` | `{status,expectedVersion,requestId}`, xác nhận ở UI; giữ ID. 200 trả hồ sơ, không tái bật login ngầm; 503 khi Store đã khóa nhưng Keycloak cần đồng bộ lại, trả trạng thái rõ và hỗ trợ retry đúng thao tác. Giữ khóa khi sync lỗi, tái đọc bản ghi; không để retry khóa muộn ghi đè lần kích hoạt mới. `POST /api/v1/users/{id}/status` vẫn là trạng thái đăng nhập, không phải trạng thái làm việc; mở account chỉ khi hồ sơ active, đã rà quyền. Nếu reset bị gián đoạn, trước khi báo thành công phải chứng minh khóa/thu hồi phiên và trạng thái bắt đổi; không để tài khoản đăng nhập lại bằng credential cũ trong lúc đối soát. |
| 120–122 | Quyền và kiểm thử liên module | Điều hướng tới ma trận `/api/v1/users/{id}/permissions` hiện hữu, không tạo nguồn quyền thứ hai; chỉ mã assignable. Chứng từ/selector không có endpoint dùng chung công khai ở cụm này; chạy ca 29–34/37 trên luồng đã có đủ bằng chứng, phần chưa tích hợp giữ mở và ghi rõ module. |

Audit thành công profile ghi actor, target, thời điểm, version và before/after theo allowlist; thay đổi PII chỉ ghi trường/loại thay đổi và dữ liệu tối thiểu phù hợp với quyền đọc audit, không đẩy PII thô vào log hoặc response. Audit account/permission ghi kết quả/nguồn đồng bộ và thông tin an toàn, không bao giờ mật khẩu/token. Giữ màn Bảo mật/MFA/cookie policy tùy chỉnh/khôi phục chủ shop ngoài phạm vi. **Không sửa OpenAPI/client ở 117.** Endpoint sinh client vào [OpenAPI](../../openapi.yaml) cùng backend ở từng chặng, rồi generate và kiểm typecheck caller.

## 4. Checklist truy vết (38 cặp)

`Nền` = có code/test liên quan, không phải kết quả chạy ca EMP. Tất cả còn mở cho nghiệm thu ở 122; ca thiết kế xung đột được thay bằng kỳ vọng ADR, không đánh dấu đạt giả.

| AC / TC EMP | Chặng | Kỳ vọng chính, bằng chứng hoặc việc còn mở |
| --- | --- | --- |
| 01 | 118 | API thật: active mặc định, mới trước, 20 dòng, query + lọc role/status/không account. |
| 02 | 118 | Cỡ 10/20/50/100, cột riêng account, khóa cột cuối, tải lại, reset. |
| 03 | 118 | Chi tiết inline đúng UUID, chống phản hồi muộn khi mở hàng khác. |
| 04 | 119 | Hồ sơ chỉ có tên vẫn tạo active, sinh NV, trường tùy chọn null. |
| 05 | 119 | Cho trùng tên, không cho trùng mã kể cả hoa thường/đồng thời. |
| 06 | 119 | Tên trắng trả 422; không thay DB hay counter. |
| 07 | 119 | Ảnh >2 MiB hoặc sai nội dung bị chặn; giữ ảnh cũ. |
| 08 | 119/122 | Nền nullable FK; không thể đăng nhập; chọn làm assignee chỉ ở luồng đủ tích hợp. |
| 09 | 120 | Nền cấp bằng employeeId; giữ cùng hồ sơ, ID và lịch sử. |
| 10 | 120 | Nền FK unique + khóa; cạnh tranh cấp lần hai không tạo liên kết phụ. |
| 11 | 120 | Nền unique username; kiểm cả Store/Keycloak, không tái dùng account. |
| 12 | 120 | Khoảng trống 8 → 15; kiểm 14 bị từ chối, 15 hợp lệ theo realm, show/hide không sửa giá trị. |
| 13 | 120/122 | Temporary credential; xác minh Keycloak buộc đổi và API chưa có phiên nghiệp vụ. |
| 14 | 120/122 | Payload/audit/log không chứa password/hash/token; không tự giữ bí mật trong Store. |
| 15 | 120/122 | Tự đổi bằng luồng Keycloak; chỉ nhận dữ liệu tài khoản của mình, không mở directory hoặc tự đổi quyền. |
| 16 | 120/122 | Reset thu hồi phiên cũ Store/Keycloak và buộc đổi; kiểm cả lỗi và login đang diễn ra. |
| 17 | 122 | Realm local có brute-force protection; kiểm giới hạn và thông báo chung, không mở UI chính sách. |
| 18 | 120/122 | Nền staff-permissions; tạo Staff rỗng quyền, chỉ quyền được cấp. |
| 19 | 120/122 | Nền HTTP guard; Staff bị chặn cấp tài khoản gọi thẳng, Admin được phép. |
| 20 | 121 | ADR 0004: một chủ shop duy nhất không sửa vai trò/khóa/ngừng/hạ quyền. |
| 21 | 121/122 | Thay ca hai Admin không hợp lệ bằng chặn Admin thứ hai và cạnh tranh thao tác, giữ chủ shop active. |
| 22 | 118/122 | Staff không menu; URL/API trực tiếp không trả danh sách, hồ sơ, avatar hoặc PII. |
| 23 | 122 | Nền thu hồi quyền ngay request tiếp theo trong cùng phiên. |
| 24 | 122 | Quyền giá bán không lộ giá vốn/lợi nhuận/doanh thu/nợ ở các bề mặt đã bật. |
| 25 | 122 | View không cho sửa/hủy/xuất; kiểm action độc lập ở API có sẵn. |
| 26 | 120/122 | Nền guard; Staff không tự cập nhật role/status/permissions. |
| 27 | 122 | Quyền module mới không tự cấp cho Staff cũ. |
| 28 | 122 | Nền audit quyền trước/sau; kiểm actor/target/thời gian và không bí mật. |
| 29 | 122 | A xác thực là creator, B là seller nếu luồng hỗ trợ; nếu không, giữ mở tích hợp POS. |
| 30 | 122 | Picker nghiệp vụ chỉ active, kể cả accountless; inactive bị chặn khi ghi mới. Theo module đã cấp quyền. |
| 31 | 122 | Bộ lọc lịch sử gồm inactive; tên+mã phân biệt, query theo ID; không đổi FK lịch sử bằng suy diễn. |
| 32 | 121/122 | Ngừng chặn login và phiên cũ; chặn chọn giao dịch mới; lỗi Keycloak không mở lại Store. |
| 33 | 121 | Cùng ID/lịch sử; không tăng quyền, không tự mở login trước rà quyền. |
| 34 | 119/122 | Đổi mã/tên giữ ID, không sửa snapshot cũ; phần lọc/báo cáo chỉ tính ở luồng có nguồn. |
| 35 | 121/122 | Không có thao tác/UI/API xóa hồ sơ; DELETE avatar không ảnh hưởng hồ sơ. |
| 36 | 118/122 | Không lương, chấm công, ca, HR, báo cáo nhân viên, nhập/xuất hồ sơ, chọn hàng loạt. |
| 37 | 122 | Ngừng Staff có vận đơn/chứng từ cũ không đổi người thực hiện, trạng thái, tồn, nợ hay Sổ quỹ. |
| 38 | 120/122 | Không cấp hàng loạt; ma trận chỉ cho mã Staff assignable, từ chối Admin-only/Pending/EXCLUDED ở API. |

## 5. Cổng bàn giao

- 118–119: PostgreSQL/API và Chromium qua trang Admin thật, phân trang/lỗi/mất quyền, mã sinh cạnh tranh, stale/retry, sửa hồ sơ qua hai màn, không tài khoản và bảo toàn dữ liệu cũ. 120–121: realm Keycloak local riêng với tài khoản thử, kiểm create/reset/first login, mất phản hồi và đồng bộ lại, thu hồi phiên, owner protection và kích hoạt tách tài khoản. 122: hồi quy đủ checklist, ghi rõ ca pass/chưa chạy/chưa tích hợp, không đếm preview hay mock provider là nghiệm thu Keycloak.
- Không bật live account/realm, không migration sản xuất, không deploy/merge. Bộ kiểm viết dữ liệu chỉ chạy PostgreSQL cô lập hậu tố `_test`; test audit xác minh không có secrets. Báo cáo Nhân viên, lương, chấm công, ca, import/export, HR, tùy chỉnh quyền/khung giờ hàng loạt không làm trong cụm này.
