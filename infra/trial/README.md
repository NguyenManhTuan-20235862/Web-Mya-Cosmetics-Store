# Local sample-only HTTPS trial (160.2)

This is a **disposable local demo**, not staging, production, DATA-02 or actual shop records. Use a separate checkout with 160.1 enabledModules + TRIAL_MODE session/banner available. Requirements: Docker Engine/Compose, available loopback port 53160, pinned build dependencies/images, unique independent generated secrets. No default .env, existing volumes, real customer or staff identities. Do not publish API, DB or Keycloak ports.

1. Copy trial.env.example outside Git. Fill every value using independent random secrets; Admin and both Staff passwords each ≥15 chars, distinct from bootstrap password. Generate three distinct UUID subjects (PowerShell `[guid]::NewGuid()`, POSIX `uuidgen` or another local UUIDv4 generator); no real names/passwords. Default DNS names mya-trial.localhost and mya-identity.localhost resolve to loopback in modern browsers; for real domains see "Đổi sang tên miền thật" below. Keep secrets outside output/chat. Use one explicit compose prefix for every command:
   ```powershell
   $f='<protected trial env file>'
   $dc=@('compose','--project-name','mya-store-trial','--env-file',$f,'-f','infra/trial/compose.yaml')
   docker @dc config --quiet
   docker @dc build api worker web
   docker @dc up -d postgres keycloak storage proxy
   # Wait for the proxy's root.crt to exist. Only copy the public certificate.
   docker @dc exec -T proxy sh -c 'cp /data/caddy/pki/authorities/local/root.crt /ca/root.crt && chmod 644 /ca/root.crt'
   docker @dc --profile setup run --rm migrate
   docker @dc --profile setup run --rm storage-provision
   docker @dc --profile setup run --rm provision
   docker @dc --profile setup run --rm seed
   docker @dc up -d api worker web
   ```
   Linux/macOS or other POSIX shell, from the Store repository root (same isolated Compose project):

   ```sh
   set -e
   f='<protected trial env file>'
   dc() { docker compose --project-name mya-store-trial --env-file "$f" -f infra/trial/compose.yaml "$@"; }
   dc config --quiet
   dc build api worker web
   dc up -d postgres keycloak storage proxy
   # Wait for the proxy's root.crt to exist. Only copy the public certificate.
   dc exec -T proxy sh -c 'cp /data/caddy/pki/authorities/local/root.crt /ca/root.crt && chmod 644 /ca/root.crt'
   dc --profile setup run --rm migrate
   dc --profile setup run --rm storage-provision
   dc --profile setup run --rm provision
   dc --profile setup run --rm seed
   dc up -d api worker web
   ```

   Storage-provision refuses existing bucket, IAM user or policy, creates a private bucket and scoped object-only principal, and checks app put/get/delete. Supply distinct storage administrator and app credentials; never use an administrator credential for the app. Realm provision refuses an existing realm; seed refuses any existing business data and creates an irreversible SEEDING marker before writes, then READY only after the sample workflow succeeds. If partial failure, inspect synthetic project only; never rerun seed over it. No demo passwords in Git.
2. Caddy issues a private local CA (not public PKI). Inspect/export *only* root certificate from proxy volume, trust it in a dedicated trial browser profile/OS test trust store with user approval; remove trust after trial. Never export private key or disable verification globally. API/worker mount only the exported public CA volume; the proxy private CA key remains in its own TLS volume. Visit https://mya-trial.localhost:53160, log in as trial-admin, trial-staff and trial-delivery using generated sample secrets. Check banner, role access, direct deep links, health, stock/POS/delivery/COD/return/cashbook/reports. Sample data includes 40 SKU, ten synthetic customers, three suppliers, receipts/returns, inventory, bookings/POS and shipment states. Origin remains off; no real notifications, web orders or payments.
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
4. Với chứng chỉ công khai, bỏ qua bước chép `root.crt` và bước tin cậy CA. Node chỉ cảnh báo thiếu tệp CA, vẫn dùng CA hệ thống.

Proxy trả 404 cho trang quản trị Keycloak ở mọi cấu hình.

This trial uses Keycloak start-dev, local internal TLS and a sample DB owner and a scoped storage principal, not a production deployment. For actual staging use protected credentials, separate runtime roles, authorized DNS and public/approved TLS certificate policy; see infra/staging/README.md.
