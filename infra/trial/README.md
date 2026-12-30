# Bản dùng thử HTTPS với dữ liệu mẫu (160.2 / 171.4)

This is a **disposable local demo**, not staging, production, DATA-02 or actual shop records. Use a separate checkout with 160.1 enabledModules + TRIAL_MODE session/banner available. Requirements: Docker Engine/Compose, available loopback port 53160, pinned build dependencies/images, unique independent generated secrets. No default .env, existing volumes, real customer or staff identities. Do not publish API, DB or Keycloak ports. Before starting, read [Trước khi đưa cho khách](before-customer.md). Keep the protected env file outside **the repository and Docker build context**. Start with a clean checkout of the approved version, not an existing dev project.

1. Copy trial.env.example outside Git. Fill every value using independent random secrets; Admin and both Staff passwords each ≥15 chars, distinct from bootstrap password. Generate three distinct UUID subjects (PowerShell `[guid]::NewGuid()`, POSIX `uuidgen` or another local UUIDv4 generator); no real names/passwords. Default DNS names mya-trial.localhost and mya-identity.localhost resolve to loopback in modern browsers; for real domains see "Đổi sang tên miền thật" below. Keep secrets outside output/chat. Use one explicit compose prefix for every command:
   ```powershell
   $f='<protected trial env file>'
   $dc=@('compose','--project-name','mya-store-trial','--env-file',$f,'-f','infra/trial/compose.yaml')
   # Preflight: both lists must be empty on a clean installation.
   docker ps -a --filter 'label=com.docker.compose.project=mya-store-trial' --format '{{.Names}}'
   docker volume ls --filter 'label=com.docker.compose.project=mya-store-trial' --format '{{.Name}}'
   docker @dc config --quiet
   docker @dc build api worker web
   docker @dc up -d postgres keycloak storage proxy
   # Wait for the proxy's root.crt to exist. Only copy the public certificate.
   docker @dc exec -T proxy sh -c 'cp /data/caddy/pki/authorities/local/root.crt /ca/root.crt && chmod 644 /ca/root.crt'
   docker @dc --profile setup run --rm migrate
   docker @dc --profile setup run --rm storage-provision
   # Keycloak running != master realm ready. Wait for HTTP 200 before provision.
   # Repeat this read-only check until exit code 0; if it never succeeds, stop and diagnose.
   docker @dc exec -T keycloak bash -ec 'exec 3<>/dev/tcp/127.0.0.1/8080; printf "GET /realms/master/.well-known/openid-configuration HTTP/1.0\r\n\r\n" >&3; IFS= read -r -t 3 response <&3; [[ "$response" == *" 200 "* ]]'
   docker @dc --profile setup run --rm provision
   docker @dc --profile setup run --rm seed
   docker @dc up -d api worker web
   ```
   Linux/macOS or other POSIX shell, from the Store repository root (same isolated Compose project):

   ```sh
   set -e
   f='<protected trial env file>'
   dc() { docker compose --project-name mya-store-trial --env-file "$f" -f infra/trial/compose.yaml "$@"; }
   # Both lists must be empty first; do not overlay an existing deployment.
   docker ps -a --filter 'label=com.docker.compose.project=mya-store-trial' --format '{{.Names}}'
   docker volume ls --filter 'label=com.docker.compose.project=mya-store-trial' --format '{{.Name}}'
   dc config --quiet
   dc build api worker web
   dc up -d postgres keycloak storage proxy
   # Wait for the proxy's root.crt to exist. Only copy the public certificate.
   dc exec -T proxy sh -c 'cp /data/caddy/pki/authorities/local/root.crt /ca/root.crt && chmod 644 /ca/root.crt'
   dc --profile setup run --rm migrate
   dc --profile setup run --rm storage-provision
   # Wait for the local master realm (up to 180 checks) (not exposed by proxy).
   ready=0
   for i in $(seq 1 180); do
     if dc exec -T keycloak bash -ec 'exec 3<>/dev/tcp/127.0.0.1/8080; printf "GET /realms/master/.well-known/openid-configuration HTTP/1.0\r\n\r\n" >&3; IFS= read -r -t 3 response <&3; [[ "$response" == *" 200 "* ]]'; then ready=1; break; fi
     sleep 1
   done
   test "$ready" = 1
   dc --profile setup run --rm provision
   dc --profile setup run --rm seed
   dc up -d api worker web
   ```

   Storage-provision refuses existing bucket, IAM user or policy, creates a private bucket and scoped object-only principal, and checks app put/get/delete. Supply distinct storage administrator and app credentials; never use an administrator credential for the app. Realm provision refuses an existing realm; seed refuses any existing business data and creates an irreversible SEEDING marker before writes, then READY only after the sample workflow succeeds. If partial failure, inspect synthetic project only; never rerun seed over it. No demo passwords in Git.
2. Caddy issues a private local CA (not public PKI). Inspect/export *only* root certificate from proxy volume, trust it in a dedicated trial browser profile/OS test trust store with user approval; remove trust after trial. Never export private key or disable verification globally. API/worker mount only the exported public CA volume; the proxy private CA key remains in its own TLS volume. Visit https://mya-trial.localhost:53160, log in as trial-admin, trial-staff and trial-delivery using generated sample secrets. Check banner, role access, direct deep links, health, stock/POS/delivery/COD/return/cashbook/reports. Sample data includes 40 SKU, ten synthetic customers, three suppliers, receipts/returns, inventory, bookings/POS and shipment states. Origin remains off; no real notifications, web orders or payments.
   Follow [27 việc dùng thử](../../docs/huong-dan/kich-ban-dung-thu.md) and the printed feedback sheet. Do not sign off on production or a real printer from this synthetic run.

3. Stop without losing sample data: `docker @dc stop` (PowerShell) or `dc stop` (POSIX shell). To reset **only this named disposable trial**, use PowerShell:
   ```powershell
   $env:TRIAL_MODE='1'
   ./infra/trial/reset.ps1 -EnvFile $f -ConfirmProject mya-store-trial
   ```
   Or on a POSIX shell:

   ```sh
   TRIAL_MODE=1 sh ./infra/trial/reset.sh "$f" mya-store-trial
   ```

   Both reset commands verify the exact five named Compose volume labels, then the database named by TRIAL_DB_NAME: it must carry the sample marker, or hold no business rows at all (setup stopped before seeding). Data without the marker is always refused. Postgres must be running; no reset for staging/dev/production. It removes trial local identity, storage and sample DB only, then rerun step 1. If reset refuses, do not force-delete an unknown volume. Remove dedicated browser trust when done.

## Nâng cấp bản thử đang có, giữ nguyên dữ liệu

Dùng khi đã có dữ liệu mẫu và chỉ muốn lên phiên bản mới. Không chạy lại `storage-provision` hoặc `seed`.

1. Sao lưu CSDL và danh tính trước (`pg_dump -Fc`; volume `mya-store-trial_identity` khi Keycloak đã dừng).
2. Env dựng trước chặng 178 thiếu ba khóa: thêm `TRIAL_STAFF_CLIENT_SECRET`, `TRIAL_EXPORT_CLIENT_SECRET`, `TRIAL_EVENTS_CLIENT_SECRET`, mỗi khóa một giá trị ngẫu nhiên khác nhau, ít nhất 24 ký tự. Thiếu khóa thì mọi lệnh Compose, kể cả reset, đều từ chối chạy.
3. Dựng image mới, chạy `migrate`, rồi bổ sung cấu hình đăng nhập và khởi động lại (proxy phải tạo lại để nhận Caddyfile mới):
   ```powershell
   docker @dc build api worker web
   docker @dc up -d postgres keycloak storage
   docker @dc --profile setup run --rm migrate
   docker @dc --profile setup run --rm provision node apps/server/dist/src/bootstrap/provision-trial.js upgrade
   docker @dc up -d --force-recreate proxy api worker web
   ```

`provision` với tham số `upgrade` chạy lại được nhiều lần. Lệnh này chỉ thêm luồng đăng nhập có mã, mã khôi phục, nhật ký đăng nhập, ba client dịch vụ và quyền tự quản lý hồ sơ Keycloak cho ba tài khoản mẫu; không đổi mật khẩu hay quyền trong Store. Hai lớp, xác thực khi xuất file và khóa sổ vẫn **tắt** cho tới khi Admin bật trong **Thiết lập → Khóa sổ và bảo mật**.

## Cho khách vào từ xa, miễn phí, bằng Tailscale Funnel

Bản thử vẫn chạy trên máy này; Tailscale cho nó một địa chỉ HTTPS cố định `https://<tên-máy>.<mạng>.ts.net`. Khách chỉ mở link, không cài gì. Không cần VPS, tên miền hay mở cổng modem. Máy phải bật và không ngủ trong lúc khách thử. Mở ra ngoài cần chủ shop duyệt; chỉ dùng dữ liệu mẫu.

Web ở cổng 443, trang đăng nhập ở cổng 8443 của cùng một địa chỉ. Hai cổng Docker tương ứng (53161, 53162) chỉ mở trên `127.0.0.1`.

1. Chủ shop tạo tài khoản Tailscale, cài lên máy và đăng nhập. Trong trang quản trị bật MagicDNS và HTTPS. Tên máy sẽ nằm trong nhật ký chứng chỉ công khai, nên đặt tên trung tính, không dùng tên shop hay tên người.
2. Xem địa chỉ của máy: `tailscale status --json`, mục `Self.DNSName`, bỏ dấu chấm cuối.
3. Đặt trong tệp env (thay bằng địa chỉ thật):
   ```
   TRIAL_STORE_ORIGIN=https://may-thu.vi-du.ts.net
   TRIAL_IDENTITY_ORIGIN=https://may-thu.vi-du.ts.net:8443
   TRIAL_STORE_DOMAIN=may-thu.vi-du.ts.net
   TRIAL_IDENTITY_DOMAIN=may-thu.vi-du.ts.net
   TRIAL_HTTPS_PORT=443
   TRIAL_TLS=internal
   ```
   Tạo mới toàn bộ mật khẩu và khóa theo [Trước khi đưa cho khách](before-customer.md).
4. Địa chỉ được lưu lúc dựng lần đầu, nên bản thử đang chạy ở địa chỉ khác phải **đặt lại (mất dữ liệu đang thử)** rồi dựng lại theo bước 1 ở đầu trang. Mọi lệnh Compose dùng thêm tệp thứ hai:
   ```powershell
   $dc=@('compose','--project-name','mya-store-trial','--env-file',$f,'-f','infra/trial/compose.yaml','-f','infra/trial/compose.funnel.yaml')
   ```
5. Mở ra ngoài. Lần đầu Tailscale có thể đưa link để chủ shop bật Funnel:
   ```powershell
   tailscale funnel --bg --https=443 http://127.0.0.1:53161
   tailscale funnel --bg --https=8443 http://127.0.0.1:53162
   tailscale funnel status
   ```
6. Trước khi gửi link: dùng điện thoại **tắt Wi-Fi, dùng 4G**, đăng nhập đủ ba tài khoản và thấy băng "Bản dùng thử, dữ liệu mẫu". Mở `<địa chỉ>:8443/admin` phải ra 404.

Đóng lại khi thử xong; dữ liệu còn nguyên:
```powershell
tailscale funnel --https=443 off
tailscale funnel --https=8443 off
```

Đã kiểm ngày 30/12/2026 trên bộ Docker tạm, dùng một chương trình đóng vai Tailscale: ba tài khoản đăng nhập được, có cả khung màn hình điện thoại; ghi khách, lập báo cáo, xuất PDF; trang quản trị Keycloak bị chặn; nhật ký ghi đúng địa chỉ người dùng. Chạy qua Tailscale thật và từ mạng ngoài: **Chưa kiểm chứng**.

## Đổi sang tên miền thật

Chỉ sửa tệp env, không sửa Compose hay Caddyfile. Mở ra ngoài cần chủ shop duyệt; vẫn chỉ dùng dữ liệu mẫu.

1. Trỏ DNS của hai tên miền (web và đăng nhập) về máy chủ, mở cổng 443.
2. Đặt trong tệp env, ví dụ:
   ```
   TRIAL_STORE_ORIGIN=https://thu.example.com
   TRIAL_IDENTITY_ORIGIN=https://dangnhap.example.com
   TRIAL_STORE_DOMAIN=thu.example.com
   TRIAL_IDENTITY_DOMAIN=dangnhap.example.com
   TRIAL_HTTPS_PORT=443
   TRIAL_HTTPS_BIND=0.0.0.0
   TRIAL_TLS=<email nhận thông báo chứng chỉ>
   ```
3. Đặt các giá trị này **trước** lần dựng đầu. Realm lưu sẵn địa chỉ web, nên đổi tên miền sau đó phải reset rồi dựng lại.
4. Với chứng chỉ công khai, bỏ qua bước chép `root.crt` và bước tin cậy CA. Node chỉ cảnh báo thiếu tệp CA, vẫn dùng CA hệ thống. Đã kiểm cấu hình Compose với tên miền giả, chỉ một cổng 443 và issuer/host khớp env; DNS thật, cấp/gia hạn chứng chỉ công khai và kết nối từ Internet: **Chưa kiểm chứng**, không xem là staging.

Proxy trả 404 cho trang quản trị Keycloak ở mọi cấu hình. Ngoại lệ duy nhất: container API của Store (đúng địa chỉ nội bộ 172.31.60.3) gọi được API quản trị của realm `mya-trial` bằng client dịch vụ giới hạn quyền, để tạo tài khoản nhân viên, quản lý hai lớp và đọc nhật ký nhập sai mật khẩu.

This trial uses Keycloak start-dev, local internal TLS and a sample DB owner and a scoped storage principal, not a production deployment. For actual staging use protected credentials, separate runtime roles, authorized DNS and public/approved TLS certificate policy; see infra/staging/README.md.
