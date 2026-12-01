# Thu Chi cá nhân

Ứng dụng web ghi thu chi hằng ngày, chạy trên máy cá nhân (Windows). Backend Spring Boot, frontend React, dữ liệu lưu bằng H2 trong thư mục `data/`. Toàn bộ đóng gói thành một file `backend/target/thuchi.jar`.

## Yêu cầu

- Java 21
- Node 24 (chỉ cần khi build hoặc phát triển)
- Không cần cài Maven riêng, đã có `mvnw` / `mvnw.cmd` đi kèm.

## Build

Chạy `build.bat` ở thư mục gốc dự án (double-click hoặc gõ trong cmd). Script này:

1. build frontend vào `backend/src/main/resources/static`;
2. chạy `mvnw.cmd package` (kèm toàn bộ test backend) để ra `backend/target/thuchi.jar`.

Nếu ứng dụng đang chạy, hãy đóng cửa sổ "ThuChi" trước khi chạy `build.bat`: java đang giữ file `thuchi.jar` mở nên build không ghi đè được.

Script dừng ngay nếu một bước bị lỗi và báo `BUILD LOI` (thành công thì báo `Xong`). Khi double-click, cửa sổ chờ bạn bấm một phím sau khi xong để kịp đọc kết quả; khi gõ trong cmd thì không chờ. Nếu build lỗi, `backend/target/thuchi.jar` cũ (nếu có) vẫn là bản cũ, nên đừng coi là đã cập nhật. Chỉ cần build lại khi mã nguồn thay đổi.

## Chạy hằng ngày

Double-click `start.bat`. File này chạy jar đã build sẵn rồi mở trình duyệt tới <http://localhost:8080>.

- Nếu ứng dụng đang chạy rồi (cổng 8080 đã mở), `start.bat` chỉ mở trình duyệt, không chạy thêm bản thứ hai.
- Nếu chưa có jar, script nhắc chạy `build.bat` trước.
- Nếu ứng dụng không lên được (chưa cài Java 21, sai phiên bản Java, dữ liệu đang bị một bản khác giữ...), cửa sổ "ThuChi" vẫn mở và hiện thông báo lỗi. Sau 60 giây `start.bat` cũng báo lỗi.
- Dữ liệu thật nằm ở `data/thuchi` (tính từ thư mục gốc dự án, nơi `start.bat` chạy).
- Luôn mở ứng dụng bằng `start.bat`, đừng double-click trực tiếp `thuchi.jar`: khi đó ứng dụng chạy trong `backend\target` và tạo một cơ sở dữ liệu rỗng riêng ở đó (`backend\target\data`), không thấy dữ liệu thật.

### Tắt ứng dụng

Đóng cửa sổ console có tiêu đề "ThuChi - dong cua so nay de tat ung dung". Đóng cửa sổ là ứng dụng tắt.

## Sao lưu dữ liệu

1. Tắt ứng dụng (đóng cửa sổ console như trên).
2. Copy cả thư mục `data/` sang nơi an toàn (ổ khác, USB, OneDrive...).

Khôi phục: tắt ứng dụng, chép thư mục `data/` đã sao lưu về lại vị trí cũ rồi chạy `start.bat`. Không copy khi ứng dụng đang chạy, vì file dữ liệu có thể chưa ghi xong.

## Mở trên điện thoại (cùng wifi)

1. Trên máy tính đang chạy ứng dụng, mở cmd và gõ `ipconfig`. Lấy địa chỉ "IPv4 Address" của card wifi, ví dụ `192.168.1.20`.
2. Mở cổng 8080 trong Windows Firewall. Mở cmd bằng quyền Admin (Run as administrator) rồi chạy:

   ```
   netsh advfirewall firewall add rule name="ThuChi 8080" dir=in action=allow protocol=TCP localport=8080
   ```

   Chỉ cần làm một lần.
3. Trên điện thoại (cùng mạng wifi), mở trình duyệt tới `http://192.168.1.20:8080` (thay bằng IP của bạn).

Điện thoại chỉ vào được khi ứng dụng đang chạy trên máy tính.

## Tự chạy khi bật máy (tùy chọn, mặc định không bật)

Để ứng dụng tự chạy khi đăng nhập Windows (điện thoại luôn vào được):

1. Bấm `Win + R`, gõ `shell:startup`, Enter. Thư mục Startup của Windows sẽ mở ra.
2. Trong thư mục gốc dự án, chuột phải `start.bat`, chọn "Create shortcut" (hoặc "Show more options" rồi "Create shortcut"), rồi kéo shortcut vừa tạo vào thư mục Startup.

Muốn tắt tính năng này, xóa shortcut khỏi thư mục Startup.

## Phát triển

Chạy backend và frontend song song, mỗi bên một cửa sổ terminal:

```
cd backend
mvnw spring-boot:run -Dspring-boot.run.profiles=dev
```

```
cd frontend
npm install
npm run dev
```

Mở <http://localhost:5173>. Vite chuyển các yêu cầu `/api` sang backend ở cổng 8080. Profile `dev` dùng dữ liệu riêng trong `data-dev/` nên không đụng vào dữ liệu thật.

Chạy test:

```
cd backend
mvnw test
```

```
cd frontend
npx vitest run
```

## Tài liệu API

Khi ứng dụng đang chạy, mở <http://localhost:8080/swagger-ui/index.html> (đường dẫn `/swagger-ui.html` cũng tự chuyển sang đây; JSON gốc ở `/v3/api-docs`).

## Số dư và ngân sách tháng

- "Còn dư" là số tiền đang có, cộng dồn qua từng ngày và từng tháng: còn dư hôm trước + thu − chi. Tiền chưa tiêu hết tháng này chuyển sang tháng sau.
- Ngân sách tháng = dư đầu tháng + tiền thu trong tháng. Không còn ô ngân sách tháng cố định trong Cài đặt.
- Nếu đã có sẵn tiền trước khi dùng ứng dụng, hãy nhập một khoản Thu "Số dư ban đầu" (chủ đề Khác) vào ngày đầu tiên. Nếu không, số dư sẽ bị âm và các khoản chi đều bị báo vượt.

## Ghi chú

- `data/` và `data-dev/` không được đưa vào git (đã có trong `.gitignore`).
- Thiết kế chi tiết: `docs/superpowers/specs/2026-11-30-thu-chi-ca-nhan-design.md`.
- Thiết kế số dư cộng dồn và tách danh sách Thu / Chi (sửa đổi bản trên): `docs/superpowers/specs/2026-12-02-so-du-cong-don-design.md`.
