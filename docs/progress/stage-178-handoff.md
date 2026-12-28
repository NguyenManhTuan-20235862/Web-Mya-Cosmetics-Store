# Chặng 178 — Khóa sổ và bảo mật

Nền main 0b3901f: PR #113 và #111 đã chủ dự án review/merge, CI Store và Origin two-system đều xanh. Nhánh feature/stage-178-lock-security; ADR 0027 (12188ec). Chỉ dữ liệu mẫu, không deploy.

## Bằng chứng
- 178.1: OAuth2/OIDC code + state/nonce/PKCE, prompt=login/max_age=0, đối chiếu sub, phiên Store, auth_time; grant ngắn hạn đúng purpose, dùng một lần, thu hồi cùng phiên. Store không nhận mật khẩu reauth. Keycloak 26.8.2 + Chromium native stage-178-native-reauth.test.ts 1/1 local.
- 178.2: Admin ngày khóa giờ VN, CAS, lý do khi tắt/lùi và grant; lỗi giữ cấu hình cũ, audit trước/sau. stage-178-reauth-lock-settings.test.ts 2/2 PG, stage-178-lock-settings.spec.ts 2/2 ở 390/1440.
- 178.3: migration 135 guard 43 bảng, registry 165 API ghi (tests/fixtures/period-lock-routes.json). PG 6/6 + registry unit 1/1; tích hợp 134–135 tổng 9/9. Khóa cả Admin trước ngày khóa; xem/in/xuất vẫn được, thu nợ/trả hàng chứng từ cũ ghi ngày mới. Giữ ngoại lệ phiếu đặt/tiến trình vận đơn không thay lịch sử theo SCR-SETTINGS-LOCK-001; COD giảm do chứng từ trả hàng mới cùng transaction. Không tuyên bố chạy riêng từng API.
- 178.4: 16 API xuất dữ liệu, mẫu trắng/in không khóa. Client dedicated + reader view-events; Keycloak native 5 LOGIN_ERROR riêng user/client, khóa xuất 15 phút từ event thứ 5. PG 2/2, unit 3/3, native 1/1; chi tiết [evidence](stage-178-export-security.md).
- 178.5–6: mặc định Staff MFA tắt; native required actions, Admin phải có OTP/recovery trước, provider readiness, reset OTP/recovery và logout mọi nơi. Thu hồi local trước remote; lỗi đồng bộ fail closed. Native fixture tests/fixtures/stage178-native-mfa.mts chạy thành công: OTP registration/login, recovery một lần; replay LOGIN_ERROR và 0 SSO, cap 30 ngày, native logout/re-enroll. [Runbook](../runbooks/keycloak-native-mfa.md).

## Giới hạn đã xác minh
- Remember Me chỉ giữ SSO hợp lệ, không bỏ qua OTP trên thiết bị sau logout. OIDC_NATIVE_SSO=1 opt-in, kiểm cap trước login; reauth luôn fresh prompt; logout Store buộc lần login tiếp theo fresh, kể cả hủy xác nhận logout Keycloak.
- Tự đổi mật khẩu native tại Keycloak: thực tế 2 phiên SSO, bỏ chọn logout other sessions giữ 2, chọn còn 1 phiên hiện tại; 2 UPDATE_PASSWORD events xác minh. Store có phiên độc lập, nên luồng tự đổi ngoài Store chưa thu hồi hết phiên Store. Admin reset/đặt lại MFA/ngừng/đăng xuất mọi nơi do Store điều khiển thu hồi cả local và IdP. Muốn thu hồi thêm luồng tự đổi cần tích hợp native UPDATE_PASSWORD event đã xác minh, kiểm fail-closed; backchannel đơn thuần không đủ để xóa phiên hiện tại. Không tự xây đăng nhập.
- BE-38, FE-35, BE-41, FE-38 đề nghị review, không tự nghiệm thu toàn bộ; 178.6 tự đổi mật khẩu còn chưa đạt đầy đủ. Không sửa realm thật, không deploy, không UAT thật, không máy in/máy quét vật lý. Sau chủ dự án merge và main exact CI xanh mới chạy chốt thử mẫu toàn hệ thống, Schedule/kịch bản/phiếu góp ý.

## Kiểm tra tích hợp cuối
Local: lint toàn dự án đạt (sửa cuối chạy lint tập trung đạt), typecheck 3 workspace đạt (server/web rerun), api:generate đạt, build đạt (Vite cảnh báo chunk >500 kB đã tồn tại). Unit 182/182 (42 files), integration tập trung 22/22 (6 suite, gồm native Keycloak reauth), sau thay đổi giữ mặc định tắt chạy lại Staff + security 11/11 (2 suite), UI 5/5 (390/1440, retry xuất/in, MFA setup/reset/logout). Native export 1/1 và fixture MFA native riêng đều đạt. Full CI Store và Origin two-system chờ exact PR head; chưa tự nghiệm thu hoặc merge.
