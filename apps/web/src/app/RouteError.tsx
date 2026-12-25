import { useRouteError } from 'react-router';

/** Thay trang lỗi tiếng Anh mặc định khi một màn không vẽ được. */
export function RouteError() {
  const error = useRouteError();
  // Lỗi do tải thiếu tệp thường gặp sau khi có bản mới; tải lại trang là đủ.
  console.error(error);
  return <main className="gate">
    <div className="card gate-card route-error" role="alert">
      <h1>Màn này gặp lỗi</h1>
      <p>Dữ liệu đã lưu không bị ảnh hưởng. Nội dung đang nhập mà chưa lưu có thể mất. Nếu tải lại vẫn lỗi, báo quản trị viên tên màn và thao tác vừa làm.</p>
      <div className="actions">
        <button type="button" className="button" onClick={() => window.location.reload()}>Tải lại trang</button>
        <a className="button secondary" href="/">Về trang đầu</a>
      </div>
    </div>
  </main>;
}
