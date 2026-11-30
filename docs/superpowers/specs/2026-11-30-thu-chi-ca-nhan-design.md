# Thiết kế: Trang web Thu Chi cá nhân

Ngày: 2026-11-30 · Trạng thái: đã duyệt (2026-11-30)

## 1. Mục đích và lý do

Một trang web **cho riêng một người** để ghi lại chi tiêu (và thu nhập) hằng ngày, xem lại theo ngày / tháng / năm, biết tiền đi vào chủ đề nào, và được cảnh báo khi tiêu vượt ngân sách.

Hai điều người dùng nhấn mạnh:

- **Nhập nhanh từng khoản**: mở trang là nhập được ngay. Mỗi khoản có chủ đề và mô tả chi tiết.
- **Có thể phát triển thêm về sau**: đây là lý do chọn kiến trúc backend API tách riêng frontend (mục 4), thay vì cách đơn giản hơn.

## 2. Mục tiêu, không làm, và những điều coi là thất bại

**Mục tiêu (bản đầu):**

1. Nhập khoản **Chi** hoặc **Thu**: số tiền, chủ đề, ngày, mô tả chi tiết. Sửa và xóa được.
2. Xem theo **Ngày / Tháng / Năm**: tổng Thu / Chi / Còn dư, chia theo chủ đề, danh sách theo ngày hoặc tháng.
3. Quản lý **chủ đề**: có sẵn danh sách mặc định, thêm, sửa, ẩn được.
4. **Ngân sách**: tổng chi theo ngày, tổng chi theo tháng, và hạn mức tháng riêng cho từng chủ đề chi. Cảnh báo vàng khi đã dùng từ 80%, đỏ khi vượt mức.
5. **Xuất Excel** (.xlsx) cho khoảng thời gian đang xem.

**Không làm ở bản đầu:** đăng nhập, nhiều người dùng, nhiều loại tiền (chỉ VND), khoản lặp lại tự động, đưa lên mạng hoặc cloud, app điện thoại native, nhập dữ liệu từ ngân hàng, ngân sách theo năm, hạn mức theo ngày cho từng chủ đề.

**Coi là thất bại dù chạy được:**

- Nhập một khoản chi thông thường mất hơn khoảng 10 giây hoặc phải qua nhiều màn hình.
- Mất dữ liệu: ẩn hoặc xóa chủ đề làm mất các khoản cũ, hoặc dữ liệu nằm ở chỗ bị dọn khi build lại.
- Cảnh báo ngân sách **chặn** việc lưu. Cảnh báo chỉ để báo, khoản chi vẫn phải được lưu.
- Số liệu tổng hợp trên màn hình khác với file Excel xuất ra.

## 3. Ràng buộc

- Chạy **trên máy tính cá nhân** (Windows 11), mở bằng trình duyệt tại `http://localhost:8080`. Điện thoại cùng wifi mở được qua `http://<IP-máy>:8080` khi máy tính đang bật. Không có đăng nhập, nên ai dùng chung wifi cũng mở được. Người dùng đã chấp nhận điều này với mạng nhà.
- Máy đã có: Java 21, Node.js 24, npm 11, git. **Không có Maven**, nên dùng Maven Wrapper (`mvnw`).
- Toàn bộ giao diện bằng **tiếng Việt**. Tiền hiển thị kiểu `1.234.567đ`. Ngày hiển thị `dd/MM/yyyy`. Tuần bắt đầu từ Thứ 2.
- Múi giờ `Asia/Ho_Chi_Minh`.
- Giao diện phải dùng tốt trên **màn hình điện thoại** (khoảng 360px) lẫn máy tính.
- Dùng hằng ngày chỉ cần **một lệnh / một file** để chạy (xem mục 6.6).

## 4. Các cách xây dựng đã cân nhắc

| Cách | Mô tả | Được | Mất |
|---|---|---|---|
| 1. Spring Boot + Thymeleaf | Server tạo sẵn HTML, thêm chút JS | Ít code nhất, một dự án | Khó mở rộng thành app hoặc client khác; mỗi lần lưu tải lại trang |
| **2. Spring Boot REST API + React SPA** ✅ | Backend chỉ cung cấp API JSON, giao diện React riêng | API dùng lại được cho app điện thoại hoặc client khác sau này; giao diện mượt, không tải lại trang | Hai phần cần duy trì, cần Node.js để build, nhiều code hơn |
| 3. Thymeleaf + htmx | Như cách 1 nhưng cập nhật từng phần trang | Mượt gần bằng cách 2, vẫn một dự án | Vẫn khó tách ra cho client khác |

**Người dùng chọn cách 2** để sau này có thể phát triển thêm.

Frontend dùng **React + TypeScript** (Claude quyết định): hệ sinh thái lớn nhất, và có đường sang React Native nếu sau này làm app điện thoại.

## 5. Kiến trúc

```
TinhtoanThuChi/
├── backend/     Spring Boot (Java 21, Maven Wrapper)
├── frontend/    React + TypeScript + Vite
├── data/        file cơ sở dữ liệu H2 (KHÔNG commit, KHÔNG nằm trong target/)
├── docs/
└── start.bat    chạy ứng dụng hằng ngày (double-click)
```

**Backend:** Spring Boot (bản ổn định mới nhất trên start.spring.io, Java 21), Spring Web, Spring Data JPA, Bean Validation, **H2 chế độ file**, **Flyway** để quản lý cấu trúc bảng (sau này chuyển PostgreSQL thì chỉ đổi cấu hình), **Apache POI** để xuất Excel, springdoc-openapi để có tài liệu API tại `/swagger-ui`.

- Phân lớp: controller, service, repository. DTO tách riêng khỏi entity, để API ổn định khi bảng thay đổi.
- Tất cả API nằm dưới `/api/v1`. Mọi đường dẫn khác trả về `index.html` của SPA (để reload trang con không bị 404).

**Frontend:** React + TypeScript + Vite, React Router (điều hướng), TanStack Query (gọi API và cache).

- Khi phát triển, Vite chạy cổng 5173 và proxy `/api` sang 8080.
- Khi build, kết quả của frontend được đóng gói vào jar của backend, để chỉ một tiến trình phục vụ cả giao diện lẫn API.

**Dữ liệu:** file H2 nằm trong `data/` ở thư mục dự án (đường dẫn cấu hình được trong `application.properties`). Sao lưu bằng cách copy thư mục `data/` khi ứng dụng đang tắt.

Khi phát triển, ứng dụng dùng **một file dữ liệu riêng** (Spring profile `dev`, ví dụ `data-dev/`); test dùng H2 bộ nhớ. Nhờ vậy việc phát triển và chạy test không bao giờ đụng vào số liệu thật (Claude quyết định).

## 6. Chi tiết chức năng

### 6.1 Mô hình dữ liệu

- **Chủ đề (category):** `id`, `name`, `type` (`EXPENSE` | `INCOME`), `icon` (emoji), `sortOrder`, `hidden` (bool), `monthlyLimit` (số nguyên VND, có thể trống, chỉ dùng cho chủ đề chi).
  - `type` không đổi được sau khi chủ đề đã có khoản ghi.
  - Tên chủ đề không trùng trong cùng một loại.
- **Khoản ghi (transaction):** `id`, `amount` (BIGINT, VND, từ 1 đến 1.000.000.000.000), `categoryId` (bắt buộc), `date` (LocalDate), `description` (tùy chọn, tối đa 500 ký tự), `createdAt`, `updatedAt`.
  - Loại thu hay chi **lấy theo chủ đề**, không lưu riêng.
- **Cài đặt ngân sách (một dòng duy nhất):** `dailyLimit`, `monthlyLimit` (đều có thể trống, trống nghĩa là không đặt).
  - Cùng một con số áp dụng cho mọi ngày và mọi tháng.

**Chủ đề mặc định** (tạo qua Flyway khi chạy lần đầu):

- **Chi:** 🍜 Ăn uống, 🛵 Đi lại, 🏠 Nhà cửa, 🛒 Mua sắm, 🎬 Giải trí, 💊 Sức khỏe, 📚 Học tập, 🎁 Hiếu hỉ/Quà tặng, 📦 Khác
- **Thu:** 💰 Lương, 🎉 Thưởng, 📦 Khác

**Ẩn chủ đề:** chủ đề bị ẩn không hiện trong form nhập, nhưng các khoản cũ vẫn giữ nguyên và vẫn hiện trong thống kê. Chủ đề **chưa có khoản nào** thì được xóa hẳn. Chủ đề đã có khoản thì chỉ được ẩn.

### 6.2 Trang nhập (trang chủ `/`)

```
Hôm nay 30/11/2026
Ngân sách ngày   ████████░░  185.000 / 200.000        (vàng)
Ngân sách tháng  ██████████  6.420.000 / 6.000.000 ⚠  (đỏ, vượt 420.000)
[ Chi | Thu ]
[ Số tiền: 45k          ]  = 45.000đ        [ 30/11/2026 ]
(🍜 Ăn uống) (🛵 Đi lại) (🛒 Mua sắm) (🏠 Nhà cửa) ...
[ Mô tả chi tiết (không bắt buộc)                    ]
[            Lưu            ]
--- Các khoản ngày 30/11 ---  Chi: 185.000 · Thu: 0
🍜 Phở sáng — Phở Thìn, với đồng nghiệp      -45.000   ✎ 🗑
🛵 Xăng xe                                    -80.000   ✎ 🗑
```

- Nút chuyển Chi/Thu, mặc định là Chi. Danh sách chủ đề chỉ hiện chủ đề đúng loại và chưa bị ẩn, theo `sortOrder`.
- **Ô số tiền** hiểu cách gõ tắt và hiện kết quả ngay bên cạnh (`= 45.000đ`). Các ví dụ sau phải đúng:
  - `45k` → 45.000
  - `45K` → 45.000
  - `45000` → 45.000
  - `45.000` → 45.000
  - `1,200,000` → 1.200.000
  - `1tr` → 1.000.000
  - `1tr2` → 1.200.000
  - `1tr25` → 1.250.000
  - `2tr5` → 2.500.000
  - `1,5tr` → 1.500.000
  - `45` → 45, giữ đúng số đã gõ; phần hiển thị kết quả giúp người dùng nhận ra.
  - Chuỗi không hiểu được thì báo lỗi ngay dưới ô và không cho lưu.
  - **Quy tắc chung (Claude quyết định):**
    - Sau đơn vị `k` hoặc `tr`, một dấu `,` hay `.` duy nhất là dấu thập phân: `1.5tr`, `1,5tr` → 1.500.000; `5k5` → 5.500.
    - Khi không có đơn vị, `,` và `.` là dấu phân cách hàng nghìn, theo từng nhóm 3 chữ số: `1.200.000` hợp lệ, còn `1,5` là lỗi.
    - Kết quả phải là số nguyên VND ≥ 1. Trường hợp khác báo lỗi.
  - Việc phân tích chuỗi làm ở frontend. API chỉ nhận số nguyên.
- Chủ đề **bắt buộc** chọn. Ngày mặc định là hôm nay và đổi được.
- Enter ở ô số tiền thì lưu (nếu đã chọn chủ đề).
- **Sau khi lưu:** xóa số tiền và mô tả; giữ nguyên loại, ngày và chủ đề vừa chọn (cho tiện nhập nhiều khoản liền nhau); đưa con trỏ về ô số tiền; danh sách và thanh ngân sách cập nhật ngay, không tải lại trang.
- **Danh sách** là các khoản của ngày đang chọn trong form. Bấm ✎ thì form chuyển sang chế độ sửa (nút "Lưu thay đổi" / "Hủy"). Bấm 🗑 thì hỏi xác nhận rồi xóa.
- **Thanh ngân sách** tính theo ngày và tháng của ngày đang chọn trong form. Ngân sách nào chưa đặt thì ẩn thanh tương ứng.

### 6.3 Màn xem `/xem` (Ngày | Tháng | Năm)

```
[ Ngày | Tháng | Năm ]      ◀  Tháng 11/2026  ▶        [Xuất Excel]
┌ Thu 15.000.000 ┬ Chi 6.420.000 / NS 6.000.000 ⚠ ┬ Còn dư 8.580.000 ┐
🍜 Ăn uống   ███████░░░  2.310.000 · 36%   (hạn mức 2.000.000 ⚠)
🏠 Nhà cửa   █████░░░░░  1.800.000 · 28%
...
Thứ 2, 30/11 · 3 khoản            -185.000
Thứ 7, 28/11 · 5 khoản          -1.150.000   (đỏ: vượt NS ngày)
```

- Trạng thái (kiểu xem, ngày đang xem, chủ đề đang lọc) nằm trên URL, ví dụ `/xem?kieu=thang&ngay=2026-11-30`. Nhờ vậy F5 hoặc gửi link vẫn giữ đúng màn.
- **Ô tổng:** Thu, Chi, Còn dư (= Thu − Chi, có thể âm thì hiện đỏ). Nếu có ngân sách tương ứng thì phần Chi ghi kèm "/ NS ...":
  - màn Ngày dùng ngân sách ngày;
  - màn Tháng dùng ngân sách tháng;
  - màn Năm không so ngân sách ở ô tổng.
- **Phần chia theo chủ đề:** chỉ tính khoản **chi**, sắp xếp từ nhiều đến ít. Mỗi chủ đề có thanh độ dài theo số tiền và phần trăm trên tổng chi.
  - Ở màn Tháng, chủ đề có hạn mức thì hiện kèm hạn mức và màu vàng hoặc đỏ.
  - Thu nhập hiện thành một nhóm nhỏ riêng bên dưới, chỉ ghi số tiền theo từng chủ đề thu.
- **Phần danh sách:**
  - **Ngày:** từng khoản (chủ đề, mô tả, số tiền), sửa và xóa được như trang nhập.
  - **Tháng:** mỗi dòng một ngày có phát sinh (thứ, ngày, số khoản, tổng chi, tổng thu nếu có). Ngày vượt ngân sách ngày tô đỏ. Bấm vào dòng thì sang màn Ngày của ngày đó.
  - **Năm:** mỗi dòng một tháng (tổng thu, tổng chi, còn dư). Tháng vượt ngân sách tháng tô đỏ. Bấm vào dòng thì sang màn Tháng.
- **Bấm vào một chủ đề** thì lọc phần danh sách, chỉ còn các khoản thuộc chủ đề đó trong khoảng đang xem (hiện thẳng từng khoản, không gộp theo ngày). Có nút bỏ lọc.
- **◀ ▶** lùi hoặc tới một ngày, tháng hoặc năm tùy kiểu xem. Thêm nút "Hôm nay" để quay về hiện tại.

### 6.4 Ngân sách và cảnh báo

- Ba loại ngân sách, chỉ tính khoản **chi**:
  - tổng chi theo ngày (`dailyLimit`);
  - tổng chi theo tháng (`monthlyLimit`);
  - tổng chi của từng chủ đề trong tháng (`category.monthlyLimit`).
- Trạng thái theo tỷ lệ đã dùng:
  - **bình thường** khi dưới 80%;
  - **vàng** (sắp hết) khi từ 80% đến 100%, kể cả đúng bằng 100%;
  - **đỏ** (vượt) khi lớn hơn 100%.
- **Khi lưu, sửa hoặc xóa một khoản chi**, API trả về kèm danh sách cảnh báo. Danh sách gồm các ngân sách liên quan đến khoản đó (ngày của nó, tháng của nó, chủ đề của nó trong tháng) đang ở trạng thái **đỏ**, mỗi cảnh báo ghi số tiền vượt.
  - Frontend hiện mỗi cảnh báo thành một thông báo đỏ, ví dụ: "Đã vượt ngân sách ngày 30/11 thêm 35.000đ", "Chủ đề Ăn uống đã vượt hạn mức tháng 11 thêm 310.000đ".
  - Thông báo tự tắt sau vài giây hoặc khi bấm ✕.
- Việc lưu **không bao giờ** bị chặn vì vượt ngân sách.
- **Trang Cài đặt** (`/cai-dat`) có hai phần:
  - **Ngân sách:** ô ngân sách ngày, ô ngân sách tháng (cũng hiểu cách gõ tắt `200k`, `6tr`), để trống nghĩa là không đặt.
  - **Chủ đề:** danh sách chi và thu; thêm hoặc sửa tên, biểu tượng emoji, hạn mức tháng (chỉ chủ đề chi); ẩn, hiện lại, hoặc xóa (chỉ khi chưa có khoản nào).

### 6.5 Xuất Excel

- Nút "Xuất Excel" trên màn xem tải file cho **toàn bộ khoảng đang xem**. Lọc chủ đề không áp dụng khi xuất.
- Tên file: `thu-chi-2026-11-30.xlsx`, `thu-chi-2026-11.xlsx` hoặc `thu-chi-2026.xlsx`.
- Sheet **"Chi tiết"** có các cột Ngày, Loại (Chi/Thu), Chủ đề, Số tiền, Mô tả. Sắp xếp theo ngày, rồi theo thời điểm tạo. Số tiền có định dạng `#,##0`, ngày có định dạng `dd/mm/yyyy`.
- Sheet **"Tổng hợp"** gồm:
  - kỳ xem, Tổng thu, Tổng chi, Còn dư, Ngân sách (nếu áp dụng cho kiểu xem đó);
  - bảng theo chủ đề với các cột Loại, Chủ đề, Số tiền, % trên tổng của loại đó, Hạn mức tháng (chỉ có ở màn Tháng).
- Số liệu phải khớp với màn hình. Hai nơi nên dùng chung một service tổng hợp ở backend.

### 6.6 Cách chạy

- **Hằng ngày:** double-click `start.bat`. File này chạy jar đã build sẵn và mở trình duyệt tới `http://localhost:8080`.
  - Nếu ứng dụng đang chạy rồi thì `start.bat` chỉ mở trình duyệt, không chạy thêm bản thứ hai.
  - Đóng cửa sổ console là tắt ứng dụng. Đó cũng là lúc sao lưu an toàn.
  - Muốn ứng dụng tự chạy khi bật máy (để điện thoại luôn vào được), có thể thêm shortcut vào thư mục Startup của Windows. README hướng dẫn cách làm, nhưng mặc định không bật (Claude quyết định).
- **Build:** một lệnh duy nhất (`backend\mvnw package` hoặc script tương đương) build cả frontend lẫn backend thành một jar.
- **Phát triển:** chạy backend (`mvnw spring-boot:run`) và frontend (`npm run dev`) song song.
- README ngắn bằng tiếng Việt gồm: cách chạy, cách build, cách sao lưu dữ liệu, cách mở trên điện thoại cùng wifi (kể cả việc cho phép cổng 8080 qua Windows Firewall).

### 6.7 API (gợi ý, người xây dựng được chỉnh tên)

| Phương thức | Đường dẫn | Việc |
|---|---|---|
| GET | `/api/v1/transactions?from=&to=&categoryId=` | Danh sách khoản ghi |
| POST / PUT / DELETE | `/api/v1/transactions[/{id}]` | Tạo / sửa / xóa; kết quả kèm `warnings[]` |
| GET / POST / PUT / DELETE | `/api/v1/categories[/{id}]` | Quản lý chủ đề (xóa chỉ khi chưa có khoản) |
| GET / PUT | `/api/v1/budget` | Đọc / đặt ngân sách ngày và tháng |
| GET | `/api/v1/summary?period=DAY\|MONTH\|YEAR&date=` | Tổng Thu/Chi/Còn dư, chia theo chủ đề (kèm hạn mức và trạng thái), các dòng theo ngày hoặc tháng (kèm cờ vượt ngân sách), trạng thái ngân sách |
| GET | `/api/v1/export?period=&date=` | File .xlsx |

- Lỗi kiểm tra dữ liệu trả về HTTP 400 kèm thông báo **tiếng Việt** cho từng trường, để frontend hiện cạnh ô tương ứng.

## 7. Kiểm thử

- **Backend:**
  - JUnit 5 cho service tổng hợp, tính ngân sách và cảnh báo (các ngưỡng 79%, 80%, 100%, 101%), chủ đề ẩn hoặc xóa.
  - Test tích hợp API bằng MockMvc trên H2 bộ nhớ.
  - Test xuất Excel: mở file vừa tạo và so số liệu với kết quả `summary`.
- **Frontend:**
  - Vitest cho bộ phân tích số tiền, phủ toàn bộ ví dụ ở mục 6.2.
  - React Testing Library cho form nhập (lưu, giữ lại chủ đề, chế độ sửa).
- Viết test trước khi viết code (TDD).

## 8. Để người xây dựng tự quyết

- Phiên bản cụ thể của các thư viện; cách đóng gói frontend vào jar (frontend-maven-plugin hay script).
- Cách làm giao diện (CSS thuần, CSS Modules hay Tailwind), màu sắc, bố cục chi tiết, miễn là bám theo các bản phác ở trên và dùng tốt ở màn 360px.
- Tên class, package, bảng và cột; tên đường dẫn API chi tiết.
- Có thêm test end-to-end (Playwright) hay không.
