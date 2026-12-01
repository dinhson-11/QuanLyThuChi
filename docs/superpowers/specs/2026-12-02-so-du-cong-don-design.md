# Thiết kế: Số dư cộng dồn và tách danh sách Thu / Chi

Ngày: 2026-12-02 · Trạng thái: người dùng đồng ý làm (2026-12-02) · Sửa đổi thiết kế gốc `2026-11-30-thu-chi-ca-nhan-design.md` (mục 6.2, 6.3, 6.4, 6.5)

## 1. Ý định

Người dùng muốn tiền **thu** là số tiền được tiêu, thay cho ngân sách tháng cố định, và muốn biết mỗi ngày mình **còn lại bao nhiêu**. Tiền chưa tiêu hết được chuyển sang ngày sau và tháng sau.

Ví dụ của người dùng: hết tháng 11 còn dư 2tr, sang tháng 12 thu 10tr thì số dư thành 12tr. Trong tháng 12 tiêu đến đâu thì trừ dần vào số đó.

Danh sách các khoản trong ngày đang trộn Thu và Chi, khó đọc. Người dùng muốn tách thành hai phần riêng.

## 2. Quy tắc tính

- **Dư đầu kỳ** (ngày, tháng hoặc năm) = tổng thu − tổng chi của mọi khoản **trước** ngày đầu kỳ.
- **Còn dư cuối kỳ** = dư đầu kỳ + thu trong kỳ − chi trong kỳ. Vì vậy còn dư cuối ngày = còn dư cuối ngày hôm trước + thu trong ngày − chi trong ngày.
- **Ngân sách tháng** = dư đầu tháng + thu trong tháng. Chi của tháng được so với con số này theo đúng ngưỡng cũ: dưới 80% là bình thường, từ 80% đến 100% là vàng, trên 100% là đỏ. Tiêu vượt nghĩa là còn dư cuối tháng bị âm.
- Ngân sách ngày và hạn mức tháng của từng chủ đề vẫn giữ như cũ.
- Các con số trên **được tính lại từ các khoản đã ghi mỗi lần xem**, không lưu riêng. Sửa hay xóa một khoản cũ thì mọi số dư sau đó tự đúng.

## 3. Thay đổi

**Cài đặt:** bỏ ô "Ngân sách mỗi tháng". Thay vào đó là một dòng giải thích rằng ngân sách tháng = dư đầu tháng + tiền thu trong tháng, tự tính. Cột `monthly_limit` của bảng `budget_setting` được xóa bằng migration mới.

**Trang nhập:**

- Thanh "Ngân sách tháng" so chi tháng với (dư đầu tháng + thu tháng).
- Dưới các thanh có dòng **"Còn dư"**, là số dư cuối ngày đang chọn. Số âm hiện màu đỏ.
- Danh sách các khoản trong ngày tách thành hai phần **Thu** và **Chi**. Mỗi phần có tiêu đề kèm tổng riêng. Phần nào trống thì ghi "Chưa có khoản thu." hoặc "Chưa có khoản chi.".

**Màn Xem:**

- **Ô tổng hợp** gồm 4 ô: Dư đầu kỳ (ghi là "Dư đầu ngày", "Dư đầu tháng" hoặc "Dư đầu năm"), Thu, Chi (kèm "/ NS …" nếu có), Còn dư (cuối kỳ).
- **Ngày:** danh sách tách Thu và Chi như trang nhập. Khi đang lọc theo chủ đề thì giữ một danh sách như cũ, vì chỉ có một loại.
- **Tháng:** mỗi dòng ngày ghi thêm "Còn …", là số dư cuối ngày đó. Dòng vẫn tô đỏ khi vượt ngân sách ngày.
- **Năm:** "Dư" ở mỗi dòng tháng là số dư cuối tháng (cộng dồn), không còn là thu − chi của riêng tháng đó. Dòng tháng tô đỏ khi số dư cuối tháng âm.

**Cảnh báo khi lưu, sửa hoặc xóa:**

- Cảnh báo tháng nói "Đã tiêu vượt số dư tháng 12 thêm 300.000đ".
- Cảnh báo tháng xét cả khi khoản đổi là khoản **thu**, vì xóa hoặc giảm một khoản thu cũng có thể làm tháng bị vượt. Khoản thu không gây cảnh báo ngày hay cảnh báo chủ đề.

**Excel:** sheet "Tổng hợp" thêm dòng "Dư đầu kỳ" trước "Tổng thu". "Còn dư" là số dư cuối kỳ. "Ngân sách" của tháng là dư đầu tháng + thu tháng.

**API:**

- `SummaryDto` thêm `openingBalance`. `balance` đổi nghĩa thành còn dư cuối kỳ.
- `PeriodRowDto` thêm `balance`, là số dư cuối ngày hoặc cuối tháng của dòng đó.
- `BudgetDto` bỏ `monthlyLimit`.

## 4. Các cách đã cân nhắc

| Cách | Được | Mất |
|---|---|---|
| **Tính trực tiếp từ các khoản đã ghi** ✅ | Luôn đúng khi sửa hoặc xóa khoản cũ; không thêm bảng | Mỗi lần xem có thêm một câu truy vấn tổng (không đáng kể với dữ liệu một người) |
| Chốt sổ cuối tháng (lưu số dư từng tháng) | Nhanh khi dữ liệu rất lớn | Sửa khoản cũ phải tính lại các tháng sau, dễ lệch số |
| Giao diện tự cộng | Không đổi backend | Excel phải tính lại ở chỗ khác, dễ lệch với màn hình |

Người dùng đồng ý cách 1.

## 5. Claude quyết định (người dùng chưa nói tới)

- **Thứ tự hai phần:** Thu ở trên, Chi ở dưới, theo đúng thứ tự người dùng nói "thu và chi".
  - Hai phần **xếp chồng** ở mọi bề rộng màn hình.
  - Lúc trước có phác cảnh đặt hai cột cạnh nhau trên máy tính. Bỏ ý đó vì ứng dụng chỉ là một cột rộng 640px: chia đôi thì mỗi bên còn khoảng 290px, phần mô tả bị ép còn vài chữ một dòng.
- **Tháng không có gì để so** (dư đầu tháng + thu = 0 và chưa chi gì): không hiện thanh ngân sách tháng, `budget` = null.
  - Nếu dư đầu tháng + thu ≤ 0 mà đã có chi thì trạng thái là đỏ.
  - Nếu dư đầu tháng âm thì thanh vẫn hiện để báo đang thiếu tiền.
- **Tiền có sẵn trước khi bắt đầu dùng ứng dụng:** người dùng nhập một khoản Thu "Số dư ban đầu" (chủ đề Khác) vào ngày đầu tiên. Không làm chức năng riêng cho việc này.
- **Cảnh báo tháng chỉ xét tháng của khoản vừa đổi.** Một khoản cũ thay đổi cũng làm đổi số dư các tháng sau, nhưng không báo cho những tháng đó.

## 6. Không làm

Chốt sổ, nhập số dư ban đầu riêng, nhiều ví hoặc tài khoản, đổi cách tính hạn mức chủ đề hay ngân sách ngày.
