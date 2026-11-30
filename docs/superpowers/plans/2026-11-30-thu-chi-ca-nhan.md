# Thu Chi cá nhân — Kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trang web cá nhân ghi thu chi hằng ngày, xem theo ngày/tháng/năm, ngân sách có cảnh báo, xuất Excel.

**Architecture:** Backend Spring Boot cung cấp REST API JSON dưới `/api/v1`, lưu H2 dạng file, cấu trúc bảng do Flyway quản lý. Frontend React + TypeScript (Vite) là SPA gọi API qua TanStack Query. Khi build, frontend được xuất thẳng vào `backend/src/main/resources/static`, nên một file jar phục vụ cả giao diện lẫn API.

**Tech Stack:** Java 21, Spring Boot 4.2.0 (webmvc, data-jpa, validation, flyway, h2), springdoc-openapi 3.2.1, Apache POI 6.0.0 · React 19, TypeScript, Vite 8, React Router 8, TanStack Query 5, Vitest + React Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-30-thu-chi-ca-nhan-design.md` (đọc kèm; kế hoạch này không lặp lại các bản phác giao diện).

## Global Constraints

- Máy Windows 11. Không có Maven cài sẵn, nên luôn dùng `backend/mvnw` (Git Bash) hoặc `mvnw.cmd`. Node 24 / npm 11 đã có.
- Toàn bộ chữ trên giao diện, thông báo lỗi API và nội dung README bằng **tiếng Việt**.
- Tiền hiển thị `1.234.567đ` (dấu chấm phân cách nghìn, chữ `đ` liền sau). Ngày hiển thị `dd/MM/yyyy`. Tuần bắt đầu Thứ 2. Tên thứ: `Thứ 2` … `Thứ 7`, `Chủ nhật`.
- Múi giờ `Asia/Ho_Chi_Minh`.
- Số tiền là số nguyên VND, từ 1 đến 1.000.000.000.000. Java dùng `long`. Mô tả tùy chọn, tối đa 500 ký tự.
- Ngân sách chỉ tính khoản **chi**. Trạng thái: `NORMAL` khi dưới 80%; `WARNING` khi từ 80% đến 100%, kể cả đúng 100%; `OVER` khi lớn hơn 100%. Việc lưu **không bao giờ** bị chặn vì ngân sách.
- Mọi API nằm dưới `/api/v1`. Lỗi trả JSON `{ "message": string, "fieldErrors": { [field]: string } }`, mã 400, 404 hoặc 409.
- Dữ liệu thật: `./data/thuchi` (tính từ thư mục làm việc; `start.bat` chạy ở gốc dự án). Profile `dev`: `./data-dev/thuchi`. Test: H2 bộ nhớ. Không commit `data/` hay `data-dev/`.
- Giao diện dùng tốt ở bề rộng 360px.
- Mỗi task kết thúc bằng một commit; message kết thúc bằng dòng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Ngày "hôm nay" tính theo UTC:** dùng `toISOString()` khiến khoản nhập trước 7 giờ sáng bị ghi sang hôm qua. Phải dùng ngày giờ địa phương. Test ở Task 7.
2. **Bấm Lưu hoặc Enter hai lần thật nhanh** tạo ra 2 khoản trùng nhau. Nút Lưu và Enter phải bị vô hiệu trong lúc đang lưu. Test ở Task 9.
3. **Khoảng thời gian không có khoản nào, hoặc chưa đặt ngân sách:** tổng phải bằng 0, danh sách rỗng, `budget` là null, phần trăm không chia cho 0. Test ở Task 5.
4. **Sửa một khoản cũ có chủ đề đã bị ẩn:** form phải vẫn hiện và giữ chủ đề đó, backend phải cho lưu. Test ở Task 4 và Task 9.
5. **Mô tả có dấu tiếng Việt hoặc emoji** phải giữ nguyên qua H2, JSON và Excel. Test ở Task 4 và Task 6.

---

## Cấu trúc file

```
backend/                                   (tạo bằng Spring Initializr)
  pom.xml
  src/main/java/com/thuchi/
    ThuchiApplication.java                 (Initializr sinh ra)
    common/  ApiError.java  GlobalExceptionHandler.java  NotFoundException.java
             BadRequestException.java  ConflictException.java  Money.java  SpaForwardController.java
    category/  Category.java  CategoryType.java  CategoryRepository.java  CategoryService.java
               CategoryController.java  CategoryDto.java  CategoryRequest.java
    budget/    BudgetSetting.java  BudgetSettingRepository.java  BudgetService.java  BudgetController.java
               BudgetDto.java  BudgetStatus.java  BudgetMath.java  BudgetWarning.java  BudgetWarningService.java
    transaction/ Transaction.java  TransactionRepository.java  TransactionService.java  TransactionController.java
                 TransactionDto.java  TransactionRequest.java  SaveResult.java
    summary/   Period.java  PeriodRange.java  SummaryService.java  SummaryController.java  SummaryDto.java
               BudgetStatusDto.java  CategoryAmountDto.java  PeriodRowDto.java
    export/    ExcelExportService.java  ExportController.java
  src/main/resources/ application.properties  application-dev.properties
                      db/migration/V1__schema.sql  V2__seed_categories.sql
  src/test/resources/application.properties
  src/test/java/com/thuchi/...             (test cùng package với code)
frontend/                                  (tạo bằng create-vite, template react-ts)
  vite.config.ts
  src/main.tsx  App.tsx  styles.css
  src/api/  client.ts  types.ts  hooks.ts
  src/lib/  parseAmount.ts  format.ts  dates.ts
  src/components/  AmountInput.tsx  CategoryChips.tsx  BudgetBar.tsx  TransactionList.tsx  Toasts.tsx
  src/features/entry/     EntryPage.tsx  TransactionForm.tsx
  src/features/view/      ViewPage.tsx  SummaryCards.tsx  CategoryBars.tsx  PeriodRows.tsx
  src/features/settings/  SettingsPage.tsx  BudgetForm.tsx  CategoryManager.tsx
  src/test/  setup.ts  utils.tsx  mockApi.ts
build.bat  start.bat  README.md
```

---

### Task 1: Khung backend, cấu trúc bảng, dữ liệu mặc định

**Files:**
- Create: `backend/` (Initializr), `backend/src/main/resources/application.properties`, `application-dev.properties`, `db/migration/V1__schema.sql`, `db/migration/V2__seed_categories.sql`, `backend/src/test/resources/application.properties`
- Modify: `backend/pom.xml`
- Test: `backend/src/test/java/com/thuchi/SchemaSeedTest.java`

**Interfaces:**
- Produces: các bảng `categories(id, name, category_type, icon, sort_order, hidden, monthly_limit)`, `transactions(id, amount, category_id, entry_date, description, created_at, updated_at)`, `budget_setting(id, daily_limit, monthly_limit)` có sẵn một dòng `id=1`. Lệnh test: `cd backend && ./mvnw test`.

- [ ] **Step 1: Tạo dự án.** Ở gốc dự án chạy:
  ```bash
  curl -s https://start.spring.io/starter.zip -d type=maven-project -d language=java -d bootVersion=4.2.0 \
    -d groupId=com.thuchi -d artifactId=thuchi -d name=thuchi -d packageName=com.thuchi -d javaVersion=21 \
    -d dependencies=web,data-jpa,validation,h2,flyway -d baseDir=backend -o backend.zip && tar -xf backend.zip && rm backend.zip
  ```
- [ ] **Step 2: Sửa `pom.xml`:**
  - thêm `org.springdoc:springdoc-openapi-starter-webmvc-ui:3.2.1`;
  - đặt `<build><finalName>thuchi</finalName>`;
  - trong `spring-boot-maven-plugin` thêm `<configuration><profiles><profile>dev</profile></profiles></configuration>`, để `spring-boot:run` dùng profile `dev`.
- [ ] **Step 3: Cấu hình.**
  - `application.properties`: `spring.datasource.url=jdbc:h2:file:./data/thuchi`, `spring.jpa.hibernate.ddl-auto=validate`, `spring.jpa.open-in-view=false`.
  - `application-dev.properties`: `spring.datasource.url=jdbc:h2:file:./data-dev/thuchi`, `spring.h2.console.enabled=true`.
  - Test: `spring.datasource.url=jdbc:h2:mem:thuchi;DB_CLOSE_DELAY=-1`.
- [ ] **Step 4: Viết test lỗi `SchemaSeedTest`** (`@SpringBootTest`, dùng `JdbcTemplate`):
  - `expenseCategoriesSeededInOrder`: `select name from categories where category_type='EXPENSE' order by sort_order` trả `["Ăn uống","Đi lại","Nhà cửa","Mua sắm","Giải trí","Sức khỏe","Học tập","Hiếu hỉ/Quà tặng","Khác"]`.
  - `incomeCategoriesSeededInOrder`: tương tự, trả `["Lương","Thưởng","Khác"]`.
  - `budgetRowExistsEmpty`: `select count(*) from budget_setting where id=1 and daily_limit is null and monthly_limit is null` = 1.
- [ ] **Step 5: Chạy `./mvnw test`.** Kết quả mong đợi: FAIL (thiếu bảng).
- [ ] **Step 6: Viết migration.**
  - `V1__schema.sql`:
    - `categories`: `id bigint generated by default as identity primary key`, `name varchar(50) not null`, `category_type varchar(10) not null`, `icon varchar(16) not null`, `sort_order int not null`, `hidden boolean default false not null`, `monthly_limit bigint`, ràng buộc `unique(category_type, name)`.
    - `transactions`: `amount bigint not null check (amount > 0)`, `category_id bigint not null references categories(id)`, `entry_date date not null`, `description varchar(500)`, `created_at` và `updated_at` kiểu `timestamp with time zone not null`; index trên `entry_date`.
    - `budget_setting`: `id bigint primary key`, `daily_limit bigint`, `monthly_limit bigint`; `insert into budget_setting(id) values (1)`.
  - `V2__seed_categories.sql`: 12 chủ đề với icon theo spec mục 6.1 (🍜 🛵 🏠 🛒 🎬 💊 📚 🎁 📦 / 💰 🎉 📦), `sort_order` từ 1 trong mỗi loại.
- [ ] **Step 7: Chạy `./mvnw test`.** Kết quả mong đợi: PASS.
- [ ] **Step 8: Commit** `feat(backend): scaffold Spring Boot app with schema and default categories`.

---

### Task 2: API chủ đề và xử lý lỗi chung

**Files:**
- Create: `common/{ApiError,GlobalExceptionHandler,NotFoundException,BadRequestException,ConflictException}.java`, `category/*.java`
- Test: `backend/src/test/java/com/thuchi/category/CategoryControllerTest.java`

**Interfaces:**
- Produces:
  - `enum CategoryType { EXPENSE, INCOME }`
  - Entity `Category`: `id`, `name`, `type` (cột `category_type`), `icon`, `sortOrder`, `hidden`, `monthlyLimit` (Long)
  - `CategoryRepository extends JpaRepository<Category, Long>`, có `@Query(nativeQuery=true) long countTransactions(long categoryId)`
  - `record CategoryDto(long id, String name, String icon, CategoryType type, int sortOrder, boolean hidden, Long monthlyLimit, long transactionCount)`
  - `record CategoryRequest(@NotBlank @Size(max=50) String name, String icon, @NotNull CategoryType type, @Min(1) @Max(1_000_000_000_000L) Long monthlyLimit, boolean hidden)`
  - `CategoryService.get(long id): Category` (ném `NotFoundException` nếu không có)
  - `record ApiError(String message, Map<String,String> fieldErrors)`
  - `BadRequestException(String field, String message)`, `ConflictException(String message)`, `NotFoundException(String message)`
  - Endpoint:
    - `GET /api/v1/categories`: tất cả chủ đề, kể cả ẩn, sắp theo `type` rồi `sortOrder`
    - `POST` (201), `PUT /{id}` (200, thay toàn bộ), `DELETE /{id}` (204)

- [ ] **Step 1: Viết test lỗi** (`@SpringBootTest @AutoConfigureMockMvc @Transactional`; trong Boot 4 annotation nằm ở `org.springframework.boot.webmvc.test.autoconfigure`). Gửi body bằng chuỗi JSON, kiểm tra bằng `jsonPath`.
  - `listReturnsSeededCategories`: có 12 phần tử; `$[0].name`="Ăn uống"; `$[0].transactionCount`=0.
  - `createAppendsToEndOfType`: POST `{"name":"Cà phê","icon":"☕","type":"EXPENSE","monthlyLimit":500000,"hidden":false}` trả 201, `sortOrder`=10.
  - `createWithBlankIconUsesDefault`: icon `""` thì nhận `"📦"`.
  - `duplicateNameSameTypeIsRejectedCaseInsensitive`: POST tên `"ăn uống"` loại EXPENSE trả 400, `fieldErrors.name`="Tên chủ đề đã tồn tại".
  - `sameNameDifferentTypeAllowed`: POST tên `"Lãi"` loại INCOME rồi POST tên `"Lãi"` loại EXPENSE, cả hai trả 201.
  - `incomeCategoryCannotHaveLimit`: POST INCOME kèm `monthlyLimit` trả 400, `fieldErrors.monthlyLimit`="Chỉ chủ đề chi mới có hạn mức".
  - `validationMessagesAreVietnamese`: tên rỗng trả 400, `fieldErrors.name`="Nhập tên chủ đề".
  - `hideAndUnhideViaPut`: PUT với `hidden:true` thì GET thấy `hidden`=true.
  - `deleteUnusedCategory`: trả 204, và GET không còn chủ đề đó.
  - `deleteUsedCategoryIsConflict`: chèn một dòng `transactions` bằng `JdbcTemplate`, DELETE trả 409, `message`="Chủ đề đã có khoản ghi, chỉ có thể ẩn".
  - `changingTypeOfUsedCategoryRejected`: có khoản ghi, PUT đổi type trả 400, `fieldErrors.type`="Không thể đổi loại của chủ đề đã có khoản ghi".
  - `unknownIdIs404`: PUT `/999999` trả 404.
- [ ] **Step 2: Chạy `./mvnw test -Dtest=CategoryControllerTest`.** Kết quả mong đợi: FAIL.
- [ ] **Step 3: Cài đặt** entity, repository, service, controller, DTO và `GlobalExceptionHandler`.
  - Handler xử lý `MethodArgumentNotValidException` thành 400 với `message`="Dữ liệu không hợp lệ" và `fieldErrors` lấy từ message của annotation; xử lý `BadRequestException` (400), `NotFoundException` (404), `ConflictException` (409).
  - So trùng tên: không phân biệt hoa thường, sau khi `trim()`.
- [ ] **Step 4: Chạy lại test.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `feat(backend): categories API with Vietnamese validation errors`.

---

### Task 3: API cài đặt ngân sách, tính trạng thái ngân sách, định dạng tiền

**Files:**
- Create: `budget/{BudgetSetting,BudgetSettingRepository,BudgetService,BudgetController,BudgetDto,BudgetStatus,BudgetMath}.java`, `common/Money.java`
- Test: `budget/BudgetMathTest.java`, `budget/BudgetControllerTest.java`, `common/MoneyTest.java`

**Interfaces:**
- Produces:
  - `enum BudgetStatus { NORMAL, WARNING, OVER }`
  - `BudgetMath.status(long spent, Long limit): BudgetStatus`: trả `null` khi `limit == null`; dùng số học nguyên (`spent*5 < limit*4` là NORMAL, `spent <= limit` là WARNING, còn lại OVER)
  - `Money.format(long amount): String` (ví dụ `"35.000đ"`, `"-420.000đ"`)
  - `record BudgetDto(@Min(1) @Max(1_000_000_000_000L) Long dailyLimit, @Min(1) @Max(1_000_000_000_000L) Long monthlyLimit)`
  - `BudgetService.get(): BudgetDto`, `BudgetService.update(BudgetDto): BudgetDto`
  - `GET` và `PUT /api/v1/budget`

- [ ] **Step 1: Viết test lỗi.**
  - `BudgetMathTest` (tham số hóa, giới hạn 100):
    - 79 → NORMAL; 80 → WARNING; 100 → WARNING; 101 → OVER
    - `status(5, null)` → null
    - `status(1_000_000_000_000L, 1_000_000_000_000L)` → WARNING (không tràn số)
  - `MoneyTest`: `format(35000)`="35.000đ"; `format(0)`="0đ"; `format(1250000)`="1.250.000đ"; `format(-420000)`="-420.000đ".
  - `BudgetControllerTest`:
    - `initiallyEmpty`: GET trả `{"dailyLimit":null,"monthlyLimit":null}`.
    - `updateAndRead`: PUT `{"dailyLimit":200000,"monthlyLimit":6000000}`, rồi GET trả đúng các giá trị đó.
    - `clearLimitWithNull`: PUT có `"dailyLimit":null` thì xóa ngân sách ngày.
    - `zeroRejected`: `"dailyLimit":0` trả 400, `fieldErrors.dailyLimit`="Ngân sách phải lớn hơn 0".
- [ ] **Step 2: Chạy `./mvnw test`.** Kết quả mong đợi: FAIL.
- [ ] **Step 3: Cài đặt.** `BudgetSetting` là entity của dòng `id=1`.
- [ ] **Step 4: Chạy lại test.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `feat(backend): budget settings API and budget status math`.

---

### Task 4: API khoản ghi kèm cảnh báo ngân sách

**Files:**
- Create: `transaction/*.java`, `budget/{BudgetWarning,BudgetWarningService}.java`
- Test: `transaction/TransactionControllerTest.java`, `budget/BudgetWarningServiceTest.java`

**Interfaces:**
- Consumes: `CategoryService.get`, `BudgetService.get`, `BudgetMath.status`, `Money.format` (Task 2, Task 3).
- Produces:
  - Entity `Transaction`: `id`, `amount`, `category` (ManyToOne LAZY), `entryDate`, `description`, `createdAt`, `updatedAt` (kiểu `Instant`)
  - `TransactionRepository`:
    - `List<Transaction> findInRange(LocalDate from, LocalDate to, Long categoryId)`: JPQL kèm `join fetch t.category`; `categoryId` null nghĩa là không lọc; sắp `entryDate desc, createdAt desc`
    - `long sumExpense(LocalDate from, LocalDate to)`
    - `long sumExpenseForCategory(long categoryId, LocalDate from, LocalDate to)`
  - `record TransactionRequest(@NotNull @Min(1) @Max(1_000_000_000_000L) Long amount, @NotNull Long categoryId, @NotNull LocalDate date, @Size(max=500) String description)`
  - `record TransactionDto(long id, long amount, long categoryId, String categoryName, String categoryIcon, CategoryType type, LocalDate date, String description, Instant createdAt)`
  - `record BudgetWarning(String kind /* DAILY|MONTHLY|CATEGORY */, long limit, long spent, long overBy, String message)`
  - `record SaveResult(TransactionDto transaction, List<BudgetWarning> warnings)`
  - `BudgetWarningService.warningsFor(LocalDate date, Category category): List<BudgetWarning>`: chỉ trả các mục đang OVER, theo thứ tự DAILY, MONTHLY, CATEGORY; trả rỗng nếu `category` là INCOME
  - `TransactionService.list(LocalDate from, LocalDate to, Long categoryId): List<TransactionDto>`
  - Endpoint:
    - `GET /api/v1/transactions?from=&to=&categoryId=`: thiếu `from` hoặc `to` thì 400
    - `POST` (201, trả `SaveResult`)
    - `PUT /{id}` (200, trả `SaveResult`)
    - `DELETE /{id}` (200, trả `SaveResult` với `transaction` = null)
- Nội dung cảnh báo (`d/M` là ngày và tháng của khoản ghi, `dd/MM` có số 0 đứng đầu):
  - DAILY: `"Đã vượt ngân sách ngày {dd/MM} thêm {Money}"`
  - MONTHLY: `"Đã vượt ngân sách tháng {M} thêm {Money}"`
  - CATEGORY: `"Chủ đề {name} đã vượt hạn mức tháng {M} thêm {Money}"`

- [ ] **Step 1: Viết test lỗi** (`@SpringBootTest @AutoConfigureMockMvc @Transactional`; đặt ngân sách bằng `BudgetService.update`).
  - `createReturns201WithDto`: trả `amount`, `categoryName`="Ăn uống", `type`="EXPENSE", `date`="2026-11-30".
  - `descriptionUnicodeRoundTrip`: mô tả `"Phở bò 🍜 – quán Thìn, với đồng nghiệp"` đọc lại qua GET vẫn y nguyên.
  - `blankDescriptionStoredAsNull`: mô tả `"   "` lưu thành `description`=null.
  - `validation`:
    - `amount` 0 trả 400, `fieldErrors.amount`="Số tiền phải từ 1đ đến 1.000.000.000.000đ"
    - thiếu `categoryId` trả `fieldErrors.categoryId`="Chọn chủ đề"
    - mô tả 501 ký tự trả `fieldErrors.description`="Mô tả tối đa 500 ký tự"
    - `categoryId` không tồn tại trả 404
  - `listFiltersByRangeAndCategoryNewestFirst`: tạo 3 khoản ở 3 ngày khác nhau; GET khoảng 2 ngày trả 2 khoản, ngày mới nhất đứng trước; thêm `categoryId` thì chỉ còn khoản của chủ đề đó.
  - `overDailyBudgetWarnsButSaves`: ngân sách ngày 200000; đã có 185000 ngày 2026-11-30; POST thêm 50000 trả 201; `warnings[0].kind`="DAILY", `overBy`=35000, `message`="Đã vượt ngân sách ngày 30/11 thêm 35.000đ".
  - `reachingExactlyLimitDoesNotWarn`: tổng đúng 200000 thì `warnings` rỗng.
  - `monthlyAndCategoryWarnings`:
    - ngân sách tháng 6000000; Ăn uống `monthlyLimit` 2000000; tổng chi tháng 11 = 6420000, trong đó Ăn uống = 2310000
    - `warnings` gồm `"Đã vượt ngân sách tháng 11 thêm 420.000đ"` và `"Chủ đề Ăn uống đã vượt hạn mức tháng 11 thêm 310.000đ"`
  - `incomeNeverWarns`: thêm khoản thu (Lương) vào ngày đã vượt ngân sách thì `warnings` rỗng.
  - `updateEvaluatesNewDate`: chuyển khoản chi sang một ngày đang vượt ngân sách thì cảnh báo ghi ngày mới.
  - `deleteReturnsRemainingWarnings`: xóa một khoản ở ngày vẫn còn vượt sau khi xóa trả 200, `transaction`=null, có 1 cảnh báo DAILY.
  - `canSaveToHiddenCategory`: ẩn Ăn uống, PUT khoản cũ (vẫn chủ đề đó, đổi số tiền) trả 200.
- [ ] **Step 2: Chạy `./mvnw test`.** Kết quả mong đợi: FAIL.
- [ ] **Step 3: Cài đặt.**
  - `createdAt` và `updatedAt` gán trong service.
  - Mô tả được `trim()`; chuỗi rỗng sau khi trim thành null.
  - `BudgetWarningService` dùng `sumExpense` và `sumExpenseForCategory` trên khoảng ngày hoặc tháng chứa `date`, so với `BudgetMath.status`.
  - Định dạng ngày bằng `DateTimeFormatter.ofPattern("dd/MM")`; tháng dùng `date.getMonthValue()`.
- [ ] **Step 4: Chạy lại test.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `feat(backend): transactions API with budget warnings`.

---

### Task 5: API tổng hợp

**Files:**
- Create: `summary/*.java`
- Test: `summary/PeriodRangeTest.java`, `summary/SummaryControllerTest.java`

**Interfaces:**
- Consumes: `TransactionRepository.findInRange`, `BudgetService.get`, `CategoryRepository`, `BudgetMath.status`.
- Produces:
  - `enum Period { DAY, MONTH, YEAR }`
  - `record PeriodRange(LocalDate from, LocalDate to)` với `static PeriodRange of(Period p, LocalDate date)`
  - `record BudgetStatusDto(long limit, long spent, BudgetStatus status)`
  - `record CategoryAmountDto(long categoryId, String name, String icon, long amount, int percent, Long monthlyLimit, BudgetStatus status)`: `monthlyLimit` và `status` chỉ có giá trị khi `period==MONTH` và chủ đề có hạn mức, ngược lại là null
  - `record PeriodRowDto(LocalDate date, int count, long expense, long income, boolean overBudget)`: `date` là ngày (khi MONTH) hoặc ngày đầu tháng (khi YEAR)
  - `record SummaryDto(Period period, LocalDate from, LocalDate to, long totalIncome, long totalExpense, long balance, BudgetStatusDto budget, List<CategoryAmountDto> expenseByCategory, List<CategoryAmountDto> incomeByCategory, List<PeriodRowDto> rows)`
  - `SummaryService.summarize(Period, LocalDate): SummaryDto` (Task 6 dùng lại)
  - `GET /api/v1/summary?period=&date=`
- Quy tắc:
  - `budget`: DAY dùng `dailyLimit`, MONTH dùng `monthlyLimit`, YEAR luôn null; null nếu chưa đặt ngân sách.
  - Danh sách theo chủ đề chỉ gồm chủ đề có số tiền > 0 (kể cả chủ đề đã ẩn), sắp theo số tiền giảm dần, bằng nhau thì theo `sortOrder`. `percent` = `Math.round(amount*100.0/total)` của loại tương ứng.
  - `rows`:
    - DAY: luôn rỗng.
    - MONTH: mỗi ngày có ít nhất một khoản ghi là một dòng; `overBudget` = `dailyLimit != null && expense > dailyLimit`.
    - YEAR: mỗi tháng có ít nhất một khoản ghi là một dòng; `overBudget` so với `monthlyLimit`.
    - Sắp ngày hoặc tháng mới nhất lên trước.
  - Cộng dồn trong bộ nhớ từ `findInRange(from, to, null)`.

- [ ] **Step 1: Viết test lỗi.**
  - `PeriodRangeTest`:
    - `of(MONTH, 2026-02-15)` = 2026-02-01 → 2026-02-28
    - `of(YEAR, 2026-11-30)` = 2026-01-01 → 2026-12-31
    - `of(DAY, d)` = d → d
    - `of(MONTH, 2028-02-10)` kết thúc 2028-02-29
  - `SummaryControllerTest`, với dữ liệu tháng 11/2026 theo bản phác (thu Lương 15000000; Ăn uống 2310000; Nhà cửa 1800000; Mua sắm 1150000; Đi lại 640000; Giải trí 520000; ngày 28/11 chi 1150000):
    - `monthTotals`: `totalIncome`=15000000, `totalExpense`=6420000, `balance`=8580000.
    - `monthCategoryBreakdown`: `expenseByCategory[0]` là Ăn uống với `percent`=36; Ăn uống có hạn mức 2000000 thì `status`="OVER".
    - `monthBudget`: ngân sách tháng 6000000 thì `budget.status`="OVER", `budget.spent`=6420000.
    - `monthRowsFlagOverDailyBudget`: ngân sách ngày 1000000 thì dòng 2026-11-28 có `overBudget`=true; dòng đầu tiên là ngày mới nhất.
    - `yearRowsPerMonth`: thêm một khoản ở tháng 10; `period=YEAR` trả 2 dòng (`2026-11-01`, `2026-10-01`) và `budget`=null.
    - `dayHasNoRowsAndUsesDailyBudget`.
    - `emptyMonthHasZerosAndNoBudget`: tháng 01/2020 không có dữ liệu, không đặt ngân sách: tổng bằng 0, danh sách rỗng, `budget`=null, HTTP 200.
    - `hugeAmountsDoNotOverflow`: 2 khoản 1.000.000.000.000 thì `totalExpense`=2000000000000.
- [ ] **Step 2: Chạy `./mvnw test`.** Kết quả mong đợi: FAIL.
- [ ] **Step 3: Cài đặt.**
- [ ] **Step 4: Chạy lại test.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `feat(backend): summary API for day/month/year`.

---

### Task 6: Xuất Excel

**Files:**
- Modify: `backend/pom.xml` (thêm `org.apache.poi:poi-ooxml:6.0.0`)
- Create: `export/ExcelExportService.java`, `export/ExportController.java`
- Test: `export/ExportControllerTest.java`

**Interfaces:**
- Consumes: `SummaryService.summarize`, `TransactionRepository.findInRange`, `PeriodRange.of`.
- Produces:
  - `ExcelExportService.export(Period, LocalDate): byte[]`
  - `ExcelExportService.fileName(Period, LocalDate): String`, trả `thu-chi-2026-11-30.xlsx`, `thu-chi-2026-11.xlsx` hoặc `thu-chi-2026.xlsx`
  - `GET /api/v1/export?period=&date=`: content type `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, header `Content-Disposition: attachment; filename="…"`
- Nội dung file:
  - Sheet `"Chi tiết"`:
    - tiêu đề cột `Ngày | Loại | Chủ đề | Số tiền | Mô tả`
    - sắp theo ngày tăng dần, rồi theo `createdAt` tăng dần
    - Loại ghi `Chi` hoặc `Thu`
    - ô ngày có định dạng `dd/mm/yyyy`, ô tiền có định dạng `#,##0`
  - Sheet `"Tổng hợp"`:
    - các dòng `Kỳ` (`Ngày 30/11/2026`, `Tháng 11/2026` hoặc `Năm 2026`), `Tổng thu`, `Tổng chi`, `Còn dư`; dòng `Ngân sách` chỉ có khi `budget != null`
    - một dòng trống, rồi bảng `Loại | Chủ đề | Số tiền | % | Hạn mức tháng`; cột cuối chỉ có khi MONTH
    - phần chi đứng trước phần thu

- [ ] **Step 1: Viết test lỗi** (mở kết quả bằng `new XSSFWorkbook(new ByteArrayInputStream(bytes))`, dùng dữ liệu như Task 5):
  - `headersAndFilename`: HTTP 200, có content type, filename `thu-chi-2026-11.xlsx`.
  - `detailSheetRowsSortedAscending`: sheet "Chi tiết", dòng 1 là ngày sớm nhất; ô số tiền là kiểu số.
  - `summarySheetMatchesSummaryApi`: Tổng thu, Tổng chi, Còn dư và từng dòng chủ đề trong sheet "Tổng hợp" khớp `SummaryService.summarize(MONTH, 2026-11-30)`.
  - `vietnameseAndEmojiPreserved`: mô tả `"Phở bò 🍜 – quán Thìn"` đọc lại y nguyên; tên sheet đúng là `"Chi tiết"`.
  - `yearExportHasNoLimitColumn`.
- [ ] **Step 2: Chạy `./mvnw test`.** Kết quả mong đợi: FAIL.
- [ ] **Step 3: Cài đặt.**
- [ ] **Step 4: Chạy lại test.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `feat(backend): Excel export`.

---

### Task 7: Khung frontend và các hàm tiện ích

**Files:**
- Create: `frontend/` (create-vite), `src/lib/{parseAmount,format,dates}.ts`, `src/test/setup.ts`
- Modify: `frontend/vite.config.ts`, `frontend/package.json`
- Test: `src/lib/parseAmount.test.ts`, `src/lib/format.test.ts`, `src/lib/dates.test.ts`

**Interfaces:**
- Produces:
  - `parseAmount(input: string): { ok: true; value: number } | { ok: false; error: string }`
  - `formatVnd(n: number): string` (ví dụ `"185.000đ"`, `"-420.000đ"`)
  - `formatDate(iso: string): string` (ví dụ `"30/11/2026"`)
  - `weekdayLabel(iso: string): string` (`"Thứ 2"` … `"Chủ nhật"`)
  - `type Period = 'DAY' | 'MONTH' | 'YEAR'` (khai báo trong `dates.ts`; `format.ts` import từ đó)
  - `periodTitle(p: Period, iso: string): string` (`"Thứ 2, 30/11/2026"`, `"Tháng 11/2026"`, `"Năm 2026"`)
  - `todayIso(): string`
  - `shiftDate(p: Period, iso: string, delta: number): string`: MONTH và YEAR trả về ngày đầu kỳ
  - `rangeOf(p: Period, iso: string): { from: string; to: string }`
  - Lệnh test: `cd frontend && npx vitest run`

- [ ] **Step 1: Tạo dự án** bằng `npm create vite@latest frontend -- --template react-ts`. Nếu được hỏi có chạy ngay không, trả lời No. Sau đó:
  ```bash
  npm i react-router @tanstack/react-query
  npm i -D vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom
  ```
- [ ] **Step 2: Cấu hình `vite.config.ts`:**
  - `server.proxy['/api']` trỏ tới `http://localhost:8080`;
  - `test: { environment: 'jsdom', setupFiles: './src/test/setup.ts', globals: true }`;
  - `setup.ts` import `@testing-library/jest-dom/vitest` và đặt `process.env.TZ = 'Asia/Ho_Chi_Minh'`.
  - Thêm script `"test": "vitest run"`.
- [ ] **Step 3: Viết test lỗi.**
  - `parseAmount.test.ts`, test tham số hóa với các cặp:
    - `45k`→45000, `45K`→45000, `45000`→45000, `45.000`→45000, `1,200,000`→1200000
    - `1tr`→1000000, `1TR`→1000000, `1tr2`→1200000, `1tr25`→1250000, `1tr250`→1250000, `2tr5`→2500000
    - `1,5tr`→1500000, `1.5tr`→1500000, `5k5`→5500, `1.200.000`→1200000, `45`→45, `" 45k "`→45000
  - Các trường hợp lỗi (`ok:false`):
    - `""` → error `"Nhập số tiền"`
    - `"abc"`, `"1,5"`, `"1.2345k"` (không ra số nguyên), `"1.200,000"`, `"1tr2.5"` → `"Không hiểu số tiền"`
    - `"0"` → `"Số tiền phải lớn hơn 0"`
    - `"1000000000001"` → `"Số tiền tối đa 1.000.000.000.000đ"`
  - `format.test.ts`:
    - `formatVnd`: 185000→`"185.000đ"`, 0→`"0đ"`, -420000→`"-420.000đ"`
    - `periodTitle('DAY','2026-11-30')`=`"Thứ 2, 30/11/2026"`
    - `weekdayLabel('2026-11-29')`=`"Chủ nhật"`
  - `dates.test.ts`:
    - `todayUsesLocalDateNotUtc`: `vi.setSystemTime(new Date('2026-11-29T17:30:00Z'))` (tức 00:30 ngày 30/11 giờ Việt Nam) thì `todayIso()` = `'2026-11-30'`
    - `shiftDate('DAY','2026-11-30',1)`=`'2026-12-01'`
    - `shiftDate('MONTH','2026-01-31',1)`=`'2026-02-01'`
    - `shiftDate('YEAR','2026-11-30',-1)`=`'2025-01-01'`
    - `rangeOf('MONTH','2026-02-10')`=`{from:'2026-02-01',to:'2026-02-28'}`
- [ ] **Step 4: Chạy `npx vitest run`.** Kết quả mong đợi: FAIL.
- [ ] **Step 5: Cài đặt** theo quy tắc ở spec mục 6.2.
  - Chuẩn hóa: `trim`, chữ thường, bỏ khoảng trắng.
  - Có đơn vị thì khớp mẫu `^(\d+)(?:[.,](\d+))?(k|tr)(\d*)$`. Phần thập phân lấy từ nhóm 2 hoặc nhóm 4; có cả hai thì báo lỗi.
  - Không có đơn vị thì khớp `^\d+$` hoặc `^\d{1,3}(\.\d{3})+$` hoặc `^\d{1,3}(,\d{3})+$`.
  - Tính bằng số nguyên: giá trị = phần nguyên × đơn vị + phần thập phân × đơn vị / 10^độ dài. Nếu không chia hết thì báo lỗi.
  - Không dùng `toISOString` để lấy ngày. Định dạng tiền tự viết, không dùng `Intl` (vì `Intl` cho ra `₫` có khoảng trắng).
- [ ] **Step 6: Chạy lại test.** Kết quả mong đợi: PASS.
- [ ] **Step 7: Commit** `feat(frontend): scaffold Vite React app with amount parser and date/format utils`.

---

### Task 8: Lớp gọi API, khung ứng dụng, điều hướng

**Files:**
- Create: `src/api/{client,types,hooks}.ts`, `src/components/Toasts.tsx`, `src/test/{utils.tsx,mockApi.ts}`, `src/App.tsx`, `src/styles.css`
- Modify: `src/main.tsx`
- Test: `src/api/client.test.ts`, `src/App.test.tsx`

**Interfaces:**
- Consumes: định dạng JSON của Task 2 đến Task 6.
- Produces:
  - `types.ts`: các type TS khớp record Java: `Category`, `CategoryType = 'EXPENSE'|'INCOME'`, `CategoryRequest`, `Transaction`, `TransactionRequest`, `BudgetWarning`, `SaveResult`, `Budget`, `BudgetStatus`, `Summary`, `CategoryAmount`, `PeriodRow`. Ngày là chuỗi ISO.
  - `client.ts`: `apiFetch<T>(path: string, init?: RequestInit): Promise<T>` (tự thêm tiền tố `/api/v1`, JSON vào và ra; 204 trả `undefined`); `class ApiError extends Error { status: number; fieldErrors: Record<string,string> }`.
  - `hooks.ts`:
    - query: `useCategories()`, `useTransactions({from,to,categoryId?})`, `useSummary(period, date)`, `useBudget()`
    - mutation: `useSaveTransaction()` (biến `{id?: number; body: TransactionRequest}`, trả `SaveResult`), `useDeleteTransaction()` (biến `id`, trả `SaveResult`), `useSaveCategory()` (biến `{id?; body}`), `useDeleteCategory()`, `useUpdateBudget()`
    - query key: `['categories']`, `['transactions', params]`, `['summary', period, date]`, `['budget']`
    - mutation khoản ghi làm mới `['transactions']` và `['summary']`; mutation chủ đề và ngân sách làm mới key của nó và `['summary']`
  - `Toasts.tsx`: `ToastProvider`, `useToasts(): { showWarnings(w: BudgetWarning[]): void; showError(msg: string): void }`; thông báo màu đỏ, có nút ✕, tự tắt sau 6000ms.
  - `test/utils.tsx`: `renderWithProviders(ui, { route?: string })` bọc QueryClient (`retry: false`), `MemoryRouter initialEntries=[route]` và `ToastProvider`.
  - `test/mockApi.ts`: `mockApi(handlers: Record<string, (url: URL, init?: RequestInit) => unknown | Response>)`, gắn bằng `vi.stubGlobal('fetch', …)`; key dạng `"GET /api/v1/summary"`; trả về danh sách các request đã gọi để test kiểm tra.
  - `App.tsx`: thanh điều hướng `Nhập` (`/`), `Xem` (`/xem`), `Cài đặt` (`/cai-dat`); các route trỏ tới `EntryPage`, `ViewPage`, `SettingsPage` (tạm thời là trang rỗng, Task 9 đến Task 11 làm tiếp).
  - `styles.css`: biến CSS (màu chính, `--neg` đỏ, `--pos` xanh lá, `--warn` vàng); bố cục mobile-first, `max-width: 640px`, căn giữa; CSS thuần, không thêm thư viện.

- [ ] **Step 1: Viết test lỗi.**
  - `client.test.ts`:
    - `throwsApiErrorWithFieldErrors`: fetch trả 400 với body `{"message":"Dữ liệu không hợp lệ","fieldErrors":{"amount":"x"}}` thì ném `ApiError`, `status` 400, `fieldErrors.amount`="x"
    - `prefixesApiPath`: `apiFetch('/budget')` gọi `/api/v1/budget`
  - `App.test.tsx`: `rendersNavLinks`: có 3 link "Nhập", "Xem", "Cài đặt".
- [ ] **Step 2: Chạy `npx vitest run`.** Kết quả mong đợi: FAIL.
- [ ] **Step 3: Cài đặt.** Xóa phần demo mà create-vite sinh ra (`App.css`, logo, bộ đếm).
- [ ] **Step 4: Chạy lại test.** Kết quả mong đợi: PASS. Chạy thêm `npm run build`, phải không có lỗi TypeScript.
- [ ] **Step 5: Commit** `feat(frontend): API client, query hooks, app shell and navigation`.

---

### Task 9: Trang nhập (`/`)

**Files:**
- Create: `src/components/{AmountInput,CategoryChips,BudgetBar,TransactionList}.tsx`, `src/features/entry/{TransactionForm,EntryPage}.tsx`
- Test: `src/features/entry/TransactionForm.test.tsx`, `src/components/BudgetBar.test.tsx`, `src/features/entry/EntryPage.test.tsx`

**Interfaces:**
- Consumes: `parseAmount`, `formatVnd`, `todayIso` (Task 7); các hook và `useToasts` (Task 8).
- Produces (Task 10 dùng lại):
  - `BudgetBar({ label: string; spent: number; limit: number; status: BudgetStatus })`
  - `TransactionList({ items: Transaction[]; onEdit(t: Transaction): void; onDelete(t: Transaction): void })`
  - `CategoryChips({ categories: Category[]; value: number | null; onChange(id: number): void })`
  - `AmountInput({ value: string; onChange(v: string): void; onEnter?(): void; error?: string; label: string })`: hiện `= 45.000đ` hoặc lỗi từ `parseAmount`
  - `TransactionForm({ categories: Category[]; date: string; onDateChange(d: string): void; editing: Transaction | null; onSubmit(req: TransactionRequest): Promise<void>; onCancelEdit(): void })`
  - EntryPage đọc tham số URL `ngay` (mặc định `todayIso()`) và `sua` (id khoản cần sửa)
- Hành vi theo spec mục 6.2:
  - Sau khi lưu thành công: xóa số tiền và mô tả; giữ loại, ngày và chủ đề; focus về ô số tiền.
  - Mô tả trống gửi `null`.
  - Khi lưu thành công, EntryPage gọi `showWarnings(result.warnings)`. Khi API trả lỗi, hiện `fieldErrors` cạnh ô tương ứng.
  - Xóa phải hỏi xác nhận bằng `window.confirm("Xóa khoản này?")`.
  - Thanh ngân sách lấy từ `useSummary('DAY', ngay).budget` và `useSummary('MONTH', ngay).budget`; null thì ẩn.
  - Phía trên danh sách ghi `Chi: … · Thu: …` của ngày đó.

- [ ] **Step 1: Viết test lỗi.**
  - `TransactionForm.test.tsx`:
    - `submitsParsedValues`: gõ `45k`, chọn chip "Ăn uống", gõ mô tả `"  Phở sáng "` rồi bấm Lưu; `onSubmit` nhận `{amount:45000, categoryId:<id>, date:'2026-11-30', description:'Phở sáng'}`.
    - `blankDescriptionSendsNull`.
    - `afterSaveKeepsCategoryClearsAmountAndFocuses`: ô số tiền rỗng và có focus; chip "Ăn uống" vẫn ở trạng thái `aria-pressed="true"`.
    - `requiresCategory`: chưa chọn chủ đề thì hiện "Chọn chủ đề" và không gọi `onSubmit`.
    - `enterInAmountSubmits`.
    - `noDoubleSubmitWhileSaving`: `onSubmit` trả promise chưa xong; bấm Lưu 2 lần rồi nhấn Enter; `onSubmit` chỉ được gọi 1 lần và nút có `disabled`.
    - `typeToggleFiltersChipsAndHidesHidden`: chuyển sang "Thu" chỉ thấy Lương, Thưởng, Khác; chủ đề chi đã ẩn không có chip.
    - `editModePrefillsAndKeepsHiddenCategory`: `editing` có chủ đề đã ẩn thì chip đó vẫn hiện và đang được chọn; nút ghi "Lưu thay đổi"; bấm "Hủy" gọi `onCancelEdit`.
    - `amountPreviewAndError`: `45k` hiện "= 45.000đ"; `abc` hiện "Không hiểu số tiền" và nút Lưu không gửi.
  - `BudgetBar.test.tsx`:
    - `rendersSpentOverLimit`: spent 185000, limit 200000, WARNING: có chữ "185.000 / 200.000" và class `warning`.
    - `overShowsExcess`: spent 6420000, limit 6000000, OVER: có class `over` và chữ "vượt 420.000".
  - `EntryPage.test.tsx` (dùng `mockApi` và `renderWithProviders`, route `/?ngay=2026-11-30`):
    - `showsWarningToastAfterSave`: POST trả `warnings[0].message` = "Đã vượt ngân sách ngày 30/11 thêm 35.000đ"; sau khi lưu, chữ đó hiện trên màn hình.
    - `hidesBudgetBarsWhenNoBudget`: summary có `budget` null thì không có thanh ngân sách nào.
    - `editParamOpensEditMode`: route `/?ngay=2026-11-28&sua=42`, danh sách ngày đó có id 42, thì nút "Lưu thay đổi" hiện ra.
- [ ] **Step 2: Chạy `npx vitest run`.** Kết quả mong đợi: FAIL.
- [ ] **Step 3: Cài đặt** các component và EntryPage. Ô số tiền dùng `inputMode="text"` để gõ được chữ `k` hoặc `tr` trên điện thoại.
- [ ] **Step 4: Chạy lại test.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `feat(frontend): quick entry page with budget bars and warnings`.

---

### Task 10: Màn xem (`/xem`)

**Files:**
- Create: `src/features/view/{ViewPage,SummaryCards,CategoryBars,PeriodRows}.tsx`
- Test: `src/features/view/ViewPage.test.tsx`

**Interfaces:**
- Consumes: `useSummary`, `useTransactions`, `useDeleteTransaction`, `TransactionList`, `periodTitle`, `shiftDate`, `rangeOf`, `formatVnd`, `weekdayLabel`.
- Produces: tham số URL `kieu` (`ngay` | `thang` | `nam`, mặc định `thang`), `ngay` (mặc định hôm nay), `chude` (id chủ đề, tùy chọn).
- Hành vi theo spec mục 6.3:
  - Ô tổng: Thu, Chi (kèm "/ NS …" khi `budget` khác null), Còn dư (âm thì có class `neg`).
  - `CategoryBars`: phần chi; phần thu là nhóm nhỏ bên dưới; hạn mức và màu chỉ có ở màn tháng.
  - `PeriodRows`:
    - MONTH: mỗi dòng `"{weekdayLabel}, dd/MM · n khoản"` và tổng chi; bấm vào thì sang `kieu=ngay&ngay=<date>`.
    - YEAR: mỗi dòng `"Tháng M/yyyy"`; bấm vào thì sang `kieu=thang`.
    - DAY: hiện `TransactionList` của ngày đó. Nút ✎ chuyển sang `/?ngay=<date>&sua=<id>`; nút 🗑 hỏi xác nhận rồi xóa và hiện cảnh báo nếu có.
  - Khi có `chude`: danh sách là `useTransactions({...rangeOf, categoryId})` hiện từng khoản, kèm nút "Bỏ lọc".
  - Nút "Xuất Excel" là thẻ `<a href="/api/v1/export?period=MONTH&date=2026-11-30" download>`.
  - Có nút "Hôm nay" để về hiện tại.

- [ ] **Step 1: Viết test lỗi** (`mockApi` trả summary tháng 11 như Task 5):
  - `rendersTitleAndTotals`: route `/xem?kieu=thang&ngay=2026-11-30` có "Tháng 11/2026", "15.000.000đ", "6.420.000đ", "8.580.000đ".
  - `prevNavigatesToPreviousMonth`: bấm ◀ thì summary được gọi với `date=2026-10-01`.
  - `overBudgetDayRowIsRed`: dòng 28/11 có class `over`; bấm vào thì tiêu đề thành "Thứ 7, 28/11/2026".
  - `categoryClickFiltersList`: bấm "Ăn uống" thì gọi `/api/v1/transactions?from=2026-11-01&to=2026-11-30&categoryId=1`, hiện nút "Bỏ lọc".
  - `exportLinkMatchesView`: `href` chứa `period=MONTH&date=2026-11-30`.
  - `negativeBalanceRed`: `balance` -50000 thì ô Còn dư có class `neg`.
  - `emptyPeriodShowsEmptyState`: summary rỗng thì hiện "Chưa có khoản nào".
- [ ] **Step 2: Chạy `npx vitest run`.** Kết quả mong đợi: FAIL.
- [ ] **Step 3: Cài đặt.**
- [ ] **Step 4: Chạy lại test.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `feat(frontend): day/month/year view with category breakdown and export`.

---

### Task 11: Trang cài đặt (`/cai-dat`)

**Files:**
- Create: `src/features/settings/{SettingsPage,BudgetForm,CategoryManager}.tsx`
- Test: `src/features/settings/SettingsPage.test.tsx`

**Interfaces:**
- Consumes: `useBudget`, `useUpdateBudget`, `useCategories`, `useSaveCategory`, `useDeleteCategory`, `AmountInput`, `parseAmount`.
- Hành vi theo spec mục 6.4:
  - `BudgetForm`: hai `AmountInput` ("Ngân sách mỗi ngày", "Ngân sách mỗi tháng"); ô trống nghĩa là null; nút "Lưu ngân sách".
  - `CategoryManager`:
    - hai nhóm "Chi" và "Thu"; mỗi dòng gồm icon, tên, hạn mức (chỉ nhóm chi), nút "Sửa", nút "Ẩn" hoặc "Hiện"; nút "Xóa" chỉ có khi `transactionCount === 0`
    - chủ đề ẩn hiện mờ
    - form thêm hoặc sửa gồm tên, icon (ô text, gõ emoji), hạn mức tháng (chỉ khi loại Chi)
    - lỗi từ server hiện cạnh ô tương ứng

- [ ] **Step 1: Viết test lỗi.**
  - `budgetFormSavesParsedValues`: gõ "200k", để trống ô tháng, bấm lưu; body PUT là `{"dailyLimit":200000,"monthlyLimit":null}`.
  - `budgetFormShowsExisting`: GET trả `dailyLimit` 200000 thì ô ngày hiện "200.000".
  - `deleteOnlyForUnusedCategories`: chủ đề có `transactionCount` 3 không có nút Xóa mà có nút Ẩn.
  - `hideTogglesViaPut`: bấm Ẩn thì gửi PUT với `hidden:true`, giữ nguyên các trường khác.
  - `addExpenseCategoryWithLimit`: POST `{"name":"Cà phê","icon":"☕","type":"EXPENSE","monthlyLimit":500000,"hidden":false}`.
  - `incomeFormHasNoLimitField`.
  - `showsServerFieldError`: server trả 400 `fieldErrors.name`="Tên chủ đề đã tồn tại" thì chữ đó hiện ra.
- [ ] **Step 2: Chạy `npx vitest run`.** Kết quả mong đợi: FAIL.
- [ ] **Step 3: Cài đặt.**
- [ ] **Step 4: Chạy lại test.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `feat(frontend): settings page for budgets and categories`.

---

### Task 12: Đóng gói, chạy hằng ngày, README

**Files:**
- Create: `backend/src/main/java/com/thuchi/common/SpaForwardController.java`, `build.bat`, `start.bat`, `README.md`
- Modify: `frontend/vite.config.ts` (`build.outDir: '../backend/src/main/resources/static'`, `emptyOutDir: true`)
- Test: `backend/src/test/java/com/thuchi/common/SpaForwardControllerTest.java`

**Interfaces:**
- Produces:
  - `SpaForwardController`: `@GetMapping({"/xem","/cai-dat"})` forward tới `/index.html`
  - `build.bat`: build frontend vào thư mục static rồi chạy `mvnw.cmd package`, cho ra `backend/target/thuchi.jar`
  - `start.bat`

- [ ] **Step 1: Viết test lỗi** `SpaForwardControllerTest`: `GET /xem` và `GET /cai-dat` có `forwardedUrl("/index.html")`; `GET /api/v1/budget` vẫn trả JSON.
- [ ] **Step 2: Chạy `./mvnw test -Dtest=SpaForwardControllerTest`.** Kết quả mong đợi: FAIL. Sau đó cài đặt và chạy lại. Kết quả mong đợi: PASS.
- [ ] **Step 3: Viết `build.bat`:**
  - `cd /d "%~dp0frontend"`, `call npm ci`, `call npm run build`
  - `cd /d "%~dp0backend"`, `call mvnw.cmd package`
  - dừng với `exit /b 1` ngay khi một bước lỗi
- [ ] **Step 4: Viết `start.bat`**, theo spec mục 6.6. Chữ trong file không dấu để tránh lỗi bảng mã của cmd.
  - `cd /d "%~dp0"`. Nếu chưa có `backend\target\thuchi.jar` thì báo "Hay chay build.bat truoc", `pause`, thoát.
  - Nếu `netstat -ano | findstr /R /C:":8080 .*LISTENING"` thấy cổng 8080 đã mở thì chỉ mở trình duyệt.
  - Nếu chưa: `start "ThuChi - dong cua so nay de tat ung dung" java -jar backend\target\thuchi.jar`, rồi mỗi giây thử `curl -s -o nul http://localhost:8080/api/v1/budget`; quá 60 giây thì báo lỗi.
  - Cuối cùng `start "" http://localhost:8080`.
  - Dùng `goto` và label, **không** đặt label bên trong khối `( … )`.
- [ ] **Step 5: Viết `README.md`** (tiếng Việt):
  - yêu cầu (Java 21, Node 24)
  - build (`build.bat`), chạy hằng ngày (`start.bat`), tắt ứng dụng (đóng cửa sổ)
  - sao lưu (tắt ứng dụng rồi copy thư mục `data/`)
  - mở trên điện thoại cùng wifi: `ipconfig` để lấy IP; mở cổng tường lửa bằng `netsh advfirewall firewall add rule name="ThuChi 8080" dir=in action=allow protocol=TCP localport=8080` (chạy quyền Admin)
  - tự chạy khi bật máy: shortcut `start.bat` trong `shell:startup`
  - phát triển: `mvnw spring-boot:run` và `npm run dev`, mở `http://localhost:5173`
  - tài liệu API tại `/swagger-ui`
- [ ] **Step 6: Kiểm tra toàn bộ.**
  - Chạy `build.bat`. Kết quả mong đợi: mọi test backend PASS và có `backend/target/thuchi.jar`.
  - Chạy `cd frontend && npx vitest run`. Kết quả mong đợi: PASS.
  - Chạy thử jar trong thư mục tạm (để không tạo dữ liệu thật): `java -jar …/thuchi.jar --server.port=8099 --spring.datasource.url=jdbc:h2:mem:smoke` ở chế độ nền.
  - Kiểm tra bằng `curl`:
    - `/` trả HTML có `<div id="root">`;
    - `/xem` trả HTML;
    - `/api/v1/categories` trả 12 chủ đề;
    - POST một khoản rồi `/api/v1/export?period=MONTH&date=<hôm nay>` trả 200, content type là xlsx.
  - Tắt tiến trình.
- [ ] **Step 7: Commit** `feat: single-jar packaging, start/build scripts and README`.
