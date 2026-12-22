# Mai Vàng Lộc Xuân 3D

Ứng dụng web quà tặng Tết tương tác 3D với cây mai vàng dáng tàn thông và hệ thống bao lì xì mở trực tuyến, hỗ trợ chia sẻ đường dẫn và mã QR cho bạn bè, người thân.

![Mai Vàng Lộc Xuân 3D](./public/og-preview.png)

**Trải nghiệm trực tiếp:** [https://dev-lehuuluan36.github.io/lunar-apricot-3d/](https://dev-lehuuluan36.github.io/lunar-apricot-3d/)

## Tính năng nổi bật

- **Cây mai vàng 3D dáng tàn thông:** Dựng bằng Three.js kết hợp `InstancedMesh` để tối ưu hiệu năng hiển thị trên cả máy tính và điện thoại, gồm chậu gốm viền vàng, sỏi trắng, thân cành 4 cấp, hoa mai 5 cánh kèm nhị và nụ, lá non, đèn dây ấm và tua rua đỏ vàng.
- **Tùy chỉnh 1–20 bao lì xì:** Đặt tên cây, tên người gửi, mệnh giá và lời chúc riêng cho từng bao; hỗ trợ chia lộc ngẫu nhiên và trộn vị trí treo quanh tán cây.
- **Hiệu ứng mở bao 3D & đồng bộ tổng lộc:** Số tiền luôn được giữ bí mật trước khi mở. Khi bấm vào bao, bao lì xì xoay mượt về phía người xem, mở nắp để hiển thị số tiền và lời chúc, đồng thời tự động cập nhật phần tổng lộc xuân còn lại trên cây.
- **Chia sẻ nhanh qua đường dẫn & mã QR:** Tạo liên kết quà tặng trực tuyến, sao chép nhanh, chia sẻ qua Web Share API hoặc tải xuống ảnh mã QR.
- **Đồng bộ thời gian thực & chống mở trùng:** Kết nối Firebase Realtime Database qua REST API thuần (không dùng SDK nặng) kết hợp quy tắc ghi một lần (`write-once`) ở cấp database, đảm bảo mỗi bao lì xì chỉ có thể được mở duy nhất một lần.
- **Nhạc nền Tết & trải nghiệm mượt mà:** Tích hợp nhạc nền Tết với nút bật/tắt nhanh, chế độ toàn màn hình, tương thích `prefers-reduced-motion` và tối ưu bố cục cho màn hình di động.

## Công nghệ sử dụng

| Thành phần | Công nghệ |
| --- | --- |
| Giao diện & Build | Vite 7, TypeScript 5.9, CSS thuần |
| Đồ họa 3D | Three.js 0.180 (`OrbitControls`, `InstancedMesh`, procedural geometry) |
| Biểu tượng & QR | `lucide`, `qrcode` |
| Dữ liệu thời gian thực | Firebase Realtime Database REST API + Security Rules (`write-once`) |
| Kiểm thử | Vitest (unit test), Playwright (E2E desktop & mobile), ESLint |
| Triển khai | GitHub Actions & GitHub Pages |

## Cấu trúc dự án

```text
lunar-apricot-3d/
├── .github/workflows/ci-deploy.yml   # CI kiểm thử và tự động deploy GitHub Pages
├── firebase/database.rules.json      # Quy tắc bảo mật ghi một lần cho nhánh /lunarApricot
├── public/
│   ├── audio/tet-song.mp3            # Nhạc nền Tết
│   └── og-preview.png                # Ảnh xem trước Open Graph (1200x630)
├── src/
│   ├── audio/                        # Quản lý phát và mở khóa âm thanh
│   ├── scene/                        # Dựng cây mai 3D, bao lì xì 3D và hiệu ứng chuyển động
│   ├── services/                     # Giao tiếp Firebase RTDB REST API
│   ├── state/                        # Quản lý trạng thái tạo cây và chế độ chia sẻ
│   ├── styles/                       # Hệ thống giao diện và responsive mobile
│   └── ui/                           # Ngăn thiết lập, hộp thoại mở bao, chia sẻ QR và lịch sử nhận lộc
├── tests/                            # Unit tests (Vitest) và E2E tests (Playwright)
├── index.html
├── package.json
└── vite.config.ts
```

## Cài đặt và chạy cục bộ

Yêu cầu **Node.js 20+** (khuyến nghị Node.js 24 LTS).

1. **Cài đặt phụ thuộc:**
   ```bash
   npm install
   ```

2. **Cấu hình biến môi trường:**
   Sao chép `.env.example` thành `.env` và điền URL Firebase Realtime Database của bạn vào biến `VITE_FIREBASE_RTDB_URL`.

3. **Khởi chạy máy chủ phát triển:**
   ```bash
   npm run dev
   ```

## Cấu hình Firebase Realtime Database

Ứng dụng lưu dữ liệu dưới nhánh riêng `/lunarApricot/trees/{treeId}` để không ảnh hưởng tới các dữ liệu khác trong cùng Realtime Database.

1. Mở **Firebase Console** → **Realtime Database** → tab **Rules**.
2. Dán nội dung từ tệp [`firebase/database.rules.json`](./firebase/database.rules.json) và bấm **Publish**.
3. Quy tắc đảm bảo:
   - Chặn đọc/ghi toàn cục ở gốc database.
   - Chỉ cho phép tạo mới cây khi `treeId` chưa tồn tại (tối đa 20 bao lì xì `env_0` đến `env_19`).
   - Mỗi bao lì xì chỉ được ghi trạng thái `claimed` đúng một lần duy nhất.

## Kiểm thử và build

```bash
npm run lint          # Kiểm tra chuẩn mã nguồn (ESLint, 0 warning)
npm run typecheck     # Kiểm tra kiểu dữ liệu TypeScript
npm run test:unit     # Chạy unit tests bằng Vitest
npm run build         # Kiểm tra kiểu và đóng gói sản phẩm vào dist/
npm run test:e2e      # Chạy kiểm thử E2E bằng Playwright (Desktop & Mobile)
```

Trên Windows PowerShell 5.1, có thể chạy tuần tự:
```powershell
npm run lint; if ($LASTEXITCODE -eq 0) { npm run typecheck }; if ($LASTEXITCODE -eq 0) { npm run test:unit }; if ($LASTEXITCODE -eq 0) { npm run build }
```

## Triển khai tự động

Khi đẩy mã lên nhánh `main`, workflow [`.github/workflows/ci-deploy.yml`](./.github/workflows/ci-deploy.yml) tự động chạy đầy đủ các bước `lint`, `typecheck`, `test:unit`, `build`, `test:e2e`, `npm audit --audit-level=high` và xuất bản thư mục `dist/` lên **GitHub Pages**.

## Tác giả

Phát triển bởi [**DEV-LeHuuLuan36**](https://github.com/DEV-LeHuuLuan36).
