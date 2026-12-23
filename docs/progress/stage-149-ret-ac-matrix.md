# Chặng 149.5 — Đối chiếu Trả hàng nhập và bút toán kho

Ngày 23/12/2026. Nền kiểm local: chặng 148 `d9f697e`, ca tích hợp mới 149.5. Chưa ghép tất cả nhánh 149, chưa CI và nghiệm thu chủ shop. Không đánh dấu đủ toàn bộ TEST-03/API-03.

Nguồn: [RET-AC/TC](../../docs-spec/06-testing/mua-hang/tra-hang-nhap/purchase-return-ac-tc.md). ADR 0018 (DEC-PND-001, 002, 007) ưu tiên bất cứ mô tả cũ mâu thuẫn. “Đạt phần local” không đồng nghĩa đã phát hành; “Chưa đủ” là tiêu chí chưa có bằng chứng đủ hoặc phụ thuộc phần đang làm.

| AC/TC | Kết luận | Bằng chứng và phần còn mở |
|---|---|---|
| RET-01 | Chưa đủ | `purchase-return-directory.test.ts` truy vấn danh sách, chưa khẳng định đủ tất cả cỡ trang và thời điểm trùng. |
| RET-02 | Đạt phần API | `purchase-return-export.test.ts` sao cá nhân và xuất chọn; cần kiểm selection đổi trang/lọc trực tiếp. |
| RET-03 | Đạt phần API | `purchase-return-export.test.ts` cột riêng, reset; kiểm inline và keyboard trên bản thử riêng. |
| RET-04 | Đạt phần API | Cấu hình cột và quyền tiền trong `purchase-return-export.test.ts`; chưa đối chiếu số cột giao diện từng cột. |
| RET-05 | Đạt phần API | `purchase-return-directory.test.ts` lọc status, ngày VN; chưa đủ toàn bộ ca hai người/inactive. |
| RET-06 | Đạt phần API | `purchase-return-directory.test.ts` tìm theo snapshot, dấu, ghi chú và nhiều điều kiện; gập/mở UI còn kiểm riêng. |
| RET-07 | Đạt | `purchase-return-export.test.ts` tập chọn/tập lọc, giá trị hoàn thành, quyền, dữ liệu an toàn. |
| RET-08 | Chưa đủ | Không có chứng minh riêng empty/error/help; nút chưa rõ không bật theo ADR. |
| RET-09 | Đạt phần API | `purchase-return-directory.test.ts`, `purchase-return-draft.test.ts` chặn nguồn tạm/legacy chưa đủ bằng chứng. |
| RET-10 | Đạt phần UI/API | Nguồn khóa NCC; ca trực tiếp UI `purchase-returns.spec.ts` và draft. |
| RET-11 | Chưa đủ | Draft tự sinh mã, cần ca riêng từ chối actor/ngày/mã; DEC-PND-001 cấm lùi ngày. |
| RET-12 | Đạt phần API | `purchase-return-draft.test.ts` ràng buộc dòng nguồn, ghi chú/draft. |
| RET-13 | Đạt phần API | `purchase-return-post.test.ts` đơn vị hỗn hợp/snapshot, cần kiểm trường hợp inactive và dưới 1 đơn vị ở UI. |
| RET-14 | Đạt | `purchase-return-post.test.ts` giới hạn nguồn và tồn tổng hợp, cạnh tranh. |
| RET-15 | Đạt phần API | Nguồn net được tái dựng; `purchase-return-directory.test.ts`, phần giá readonly. Không thêm giảm giá mới theo ADR 0018. |
| RET-16 | Đạt | `purchase-return-post.test.ts` tổng 33.333 + 33.334 + 33.333. |
| RET-17 | Đạt | `purchase-return-post.test.ts` giá 0 không tạo bút toán; nguồn thiếu bị chặn. |
| RET-18 | Đạt | Cùng suite kiểm chi phí xuất theo giá vốn hiện tại, giá trả là giá ròng nguồn. |
| RET-19 | Đạt phần API | Kiểm giá nhập cuối không đổi trong `purchase-return-post.test.ts`; chưa kiểm lại giá bán toàn bộ. |
| RET-20 | Đạt | Ca 149.5: nợ 60 → 30, không tự sinh thu khi trả. |
| RET-21 | Chưa đủ | DEC-PND-002 thay cách thu ngay bằng công nợ âm và phiếu thu tay tham chiếu; chờ 149.3 và ca thu một phần/đủ. |
| RET-22 | Chưa đủ | Đã kiểm trả sau trả đủ cho nợ âm, không tự tạo phiếu thu; chờ thu tham chiếu, hạn mức và retry của 149.3. |
| RET-23 | Chưa đủ | Đã kiểm tổng giá trị phiếu trả hoàn thành; cần đối chiếu tổng mua theo kỳ (149.2) và Dashboard không sinh doanh thu. |
| RET-24 | Đạt | `purchase-return-draft.test.ts` nháp và cancel không ghi tồn/nợ; chưa xác nhận mọi nội dung thông báo. |
| RET-25 | Đạt | `purchase-return-post.test.ts` cạnh tranh, rollback lỗi ledger, retry. |
| RET-26 | Đạt phần API | `purchase-return-draft.test.ts`, directory nhận đúng trạng thái/canEdit; cần kiểm đủ luồng sửa note có audit/hủy. |
| RET-27 | Chưa đủ | Chưa có ca sao chép riêng đáp ứng DEC-PND-007 (nháp mới, không chép tiền). |
| RET-28 | Đạt phần parser/UI | `purchase-return-xlsx.spec.ts` kiểm dòng lỗi, công thức, duplicate; `purchase-return-directory.test.ts` mẫu nguồn không ghi phiếu. Cần rerun UI trên stack 149. |
| RET-29 | Chưa đủ | `purchase-returns.spec.ts` PDF sau hoàn thành; máy in thật chưa nghiệm thu. Không suy test bản in là test máy in. |
| RET-30 | Hoãn một phần | Không thêm dòng/giảm giá khi trả theo DEC-PND-007; thao tác hiển thị ảnh/thứ tự cần kiểm riêng. |
| RET-31 | Chưa đủ | `purchase-returns.spec.ts` giữ note/retry; cảnh báo dirty exit và icon chưa xác minh cần kiểm riêng. |
| RET-32 | Đạt phần API | `purchase-return-directory.test.ts` 403, quyền giá trị nguồn; quyền thu tiền mới kiểm ở 149.3. |

## Kiểm xuyên suốt mới

`tests/integration/purchase-return-post.test.ts`, ca “stage 149 reconciles receipt, partial supplier return and balanced stocktake with one cash posting”:

| Bước | Tồn | Giá vốn/đơn vị | Nợ NCC của phiếu | Thay đổi quỹ so với đầu ca |
|---|---:|---:|---:|---:|
| Nhập 10, giá 10, trả 40 | 10 | 10 | 60 | +960 (gồm 1.000 thu fixture, -40 chi nhập) |
| Trả 3 | 7 | 10 | 30 | +960 |
| Kiểm kho đếm 6 | 6 | 10 | 30 | +960 |

Kiểm replay của phiếu trả/cân bằng; ba biến động kho và một bút toán chi, mỗi hành động có audit đúng một lần. Ca 9/9 trong suite, lint tệp sửa đạt. Hồi quy 13 suite mua/kho: 47 ca qua lần đầu, 7 ca chưa chạy do hook migration timeout 10 giây; chạy lại đúng hai suite với hookTimeout 60 giây, 7/7 đạt. Tổng 54/54 (không tính lặp), chưa ghép các thay đổi 149.1–149.4.

**Còn mở:** kiểm lại toàn bộ suite trên stack ghép, kết quả UI thiếu cần bổ sung, đối soát phiếu nhập cũ/số dư đầu kỳ từ DATA-01. Chặng 150.5 và 151 mới đóng các phụ thuộc ngoài phạm vi 149. Không sửa lịch thành nghiệm thu.
