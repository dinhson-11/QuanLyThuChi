# Số dư cộng dồn và tách danh sách Thu / Chi — Kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Còn dư là số tiền đang có, cộng dồn qua ngày và tháng; ngân sách tháng = dư đầu tháng + thu trong tháng; danh sách các khoản tách hai phần Thu và Chi.

**Architecture:** Mọi số dư được tính lại từ bảng `transactions` mỗi lần gọi `/summary` (một truy vấn tổng cho dư đầu kỳ, phần còn lại cộng trong bộ nhớ như hiện nay). Cảnh báo tháng dùng cùng quy tắc. Ô ngân sách tháng cố định bị bỏ khỏi API, bảng và trang Cài đặt. Frontend chỉ hiển thị các con số backend trả về.

**Tech Stack:** Java 21, Spring Boot 4.2, Spring Data JPA, Flyway, H2, Apache POI · React 19, TypeScript, TanStack Query 5, Vitest + React Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-02-so-du-cong-don-design.md` (sửa đổi `docs/superpowers/specs/2026-11-30-thu-chi-ca-nhan-design.md`; đọc cả hai).

## Global Constraints

- Toàn bộ chữ trên giao diện và thông báo API bằng **tiếng Việt**. Tiền hiển thị `1.234.567đ`, số âm `-50.000đ`.
- Ngưỡng trạng thái ngân sách giữ nguyên (`BudgetMath.status`): `NORMAL` dưới 80%, `WARNING` từ 80% đến 100%, `OVER` trên 100%. Việc lưu **không bao giờ** bị chặn.
- Dư đầu kỳ = tổng thu − tổng chi của mọi khoản có ngày **trước** ngày đầu kỳ. Còn dư = dư đầu kỳ + thu trong kỳ − chi trong kỳ.
- Ngân sách tháng = dư đầu tháng + thu trong tháng; `budget` = null chỉ khi con số đó bằng 0 **và** chi trong tháng bằng 0.
- Ngân sách ngày và hạn mức tháng của từng chủ đề không đổi.
- Giao diện dùng tốt ở bề rộng 360px; cột ứng dụng tối đa 640px.
- Backend chạy test bằng `backend/mvnw` (Git Bash) hoặc `mvnw.cmd`; không có Maven cài sẵn.
- Mỗi task kết thúc bằng một commit. Commit message **không** có dòng `Co-Authored-By` hay "Generated with Claude Code".

## Review Focus

1. **Dư đầu tháng âm** (tháng trước tiêu lố): thanh ngân sách tháng có `limit` ≤ 0 phải hiện "vượt …" và không vỡ bề rộng (không `NaN`/`Infinity`). Test ở Task 4 (`BudgetBar`) và Task 1 (`negativeOpeningMakesTheMonthOver`).
2. **Khoản ghi ngày sau ngày đang xem** (nhập trước cho ngày mai, hoặc xem lại một ngày cũ): không được tính vào còn dư của ngày đó, nhưng vẫn tính vào còn dư cuối tháng. Test ở Task 1 (`laterTransactionsAreNotInTheDayBalance`).
3. **Xóa hoặc giảm một khoản thu** làm tháng bị vượt: phải có cảnh báo tháng dù khoản đổi là khoản thu. Test ở Task 2 (`deletingIncomeCanPutTheMonthOver`).
4. **Trình duyệt còn giữ bản giao diện cũ** gửi `{"dailyLimit":…,"monthlyLimit":…}`: backend vẫn nhận, bỏ qua `monthlyLimit`. Test ở Task 2 (`staleMonthlyLimitFieldIsIgnored`).
5. **Lọc theo chủ đề ở màn Xem**: chỉ có một loại nên giữ một danh sách, không hiện phần Thu hoặc Chi trống. Test ở Task 4 (`categoryFilterKeepsASingleList`).

---

## Cấu trúc file

```
backend/src/main/java/com/thuchi/
  transaction/TransactionRepository.java   + balanceBefore, sumIncome
  summary/SummaryDto.java                  + openingBalance
  summary/PeriodRowDto.java                + balance
  summary/SummaryService.java              số dư, ngân sách tháng mới, cờ đỏ dòng năm
  export/ExcelExportService.java           + dòng "Dư đầu kỳ"
  budget/BudgetDto.java, BudgetSetting.java, BudgetService.java   bỏ monthlyLimit
  budget/BudgetWarningService.java         cảnh báo tháng theo số dư
backend/src/main/resources/db/migration/V3__drop_monthly_budget.sql
frontend/src/
  api/types.ts                             Summary.openingBalance, PeriodRow.balance, Budget bỏ monthlyLimit
  components/SplitTransactionList.tsx      (mới) hai phần Khoản thu / Khoản chi
  components/TransactionList.tsx           + emptyText
  features/entry/EntryPage.tsx             dòng "Còn dư", danh sách tách
  features/view/SummaryCards.tsx           4 ô
  features/view/PeriodRows.tsx             "Còn …" ở dòng ngày, "Dư" cộng dồn ở dòng tháng, danh sách ngày tách
  features/settings/BudgetForm.tsx         chỉ còn ngân sách ngày
  styles.css
```

---

### Task 1: Backend — số dư cộng dồn trong summary và Excel

**Files:**
- Modify: `backend/src/main/java/com/thuchi/transaction/TransactionRepository.java`
- Modify: `backend/src/main/java/com/thuchi/summary/SummaryDto.java`, `PeriodRowDto.java`, `SummaryService.java`
- Modify: `backend/src/main/java/com/thuchi/export/ExcelExportService.java`
- Test: `backend/src/test/java/com/thuchi/summary/SummaryControllerTest.java`, `backend/src/test/java/com/thuchi/export/ExportControllerTest.java`

**Interfaces:**
- Produces:
  - `long TransactionRepository.balanceBefore(LocalDate date)`: tổng thu − tổng chi của mọi khoản có `entryDate < date`; 0 khi không có.
  - `record SummaryDto(Period period, LocalDate from, LocalDate to, long openingBalance, long totalIncome, long totalExpense, long balance, BudgetStatusDto budget, List<CategoryAmountDto> expenseByCategory, List<CategoryAmountDto> incomeByCategory, List<PeriodRowDto> rows)`; `balance` = còn dư cuối kỳ.
  - `record PeriodRowDto(LocalDate date, int count, long expense, long income, long balance, boolean overBudget)`; `balance` = số dư cuối ngày (màn Tháng) hoặc cuối tháng (màn Năm).
  - JSON: `/api/v1/summary` thêm `openingBalance`, `rows[].balance`.

Fixture `seedNovember()` có sẵn trong test: thu Lương 15.000.000 ngày 01/11; chi 03/11 1.000.000, 05/11 900.000, 10/11 800.000, 12/11 640.000, 15/11 510.000, 20/11 900.000, 22/11 520.000, 28/11 1.150.000 (tổng 6.420.000). Số dư cuối ngày: 01/11 15.000.000 · 22/11 9.730.000 · 28/11 8.580.000.

- [ ] **Step 1: Viết test thất bại trong `SummaryControllerTest`**

Thêm (dùng helper `insert`, `month`, `summary`, `income`, `expense` có sẵn):

```java
@Test void monthOpeningAndClosingBalance()      // insert(2_000_000, income("Khác"), "2026-10-20"); insert(500_000, expense("Ăn uống"), "2026-10-25"); seedNovember();
    // month("2026-11-15"): $.openingBalance 1_500_000, $.totalIncome 15_000_000, $.totalExpense 6_420_000, $.balance 10_080_000
@Test void monthBudgetIsOpeningPlusIncome()     // cùng dữ liệu: $.budget.limit 16_500_000, $.budget.spent 6_420_000, $.budget.status "NORMAL"
@Test void novemberLeftoverCarriesIntoDecember() // insert(2_000_000, income("Lương"), "2026-11-10"); insert(10_000_000, income("Lương"), "2026-12-05");
    // month("2026-12-15"): openingBalance 2_000_000, totalIncome 10_000_000, budget.limit 12_000_000, budget.spent 0, budget.status "NORMAL", balance 12_000_000
@Test void monthBudgetOverWhenSpendingExceedsOpeningPlusIncome() // insert(1_000_000, income("Lương"), "2026-11-01"); insert(1_200_000, expense("Ăn uống"), "2026-11-10");
    // budget {limit 1_000_000, spent 1_200_000, status "OVER"}, balance -200_000
@Test void negativeOpeningMakesTheMonthOver()   // insert(300_000, expense("Ăn uống"), "2026-10-10"); month("2026-11-15"):
    // openingBalance -300_000, budget {limit -300_000, spent 0, status "OVER"}, balance -300_000, rows hasSize(0)
@Test void emptyMonthStillShowsTheCarriedBudget() // insert(3_000_000, income("Lương"), "2019-12-01"); month("2020-01-15"):
    // openingBalance 3_000_000, budget {limit 3_000_000, spent 0, status "NORMAL"}, balance 3_000_000
@Test void monthRowsCarryTheRunningBalance()    // seedNovember(): rows[0] (2026-11-28) balance 8_580_000; rows[1] (2026-11-22) balance 9_730_000; rows[8] (2026-11-01) balance 15_000_000
@Test void laterTransactionsAreNotInTheDayBalance() // seedNovember(); summary("DAY", "2026-11-22"):
    // openingBalance 10_250_000, totalExpense 520_000, balance 9_730_000
@Test void yearOpeningIsTheBalanceBeforeJanuary() // insert(5_000_000, income("Lương"), "2025-12-20"); insert(1_000_000, expense("Ăn uống"), "2026-03-10");
    // summary("YEAR", "2026-06-15"): openingBalance 5_000_000, balance 4_000_000, rows[0].date "2026-03-01", rows[0].balance 4_000_000, rows[0].overBudget false
@Test void yearRowFlagsAMonthEndingNegative()   // insert(9_000_000, expense("Nhà cửa"), "2026-03-10"); YEAR 2026-06-15: rows[0].balance -9_000_000, rows[0].overBudget true
```

Sửa test cũ cho khớp quy tắc mới:
- Xóa `monthBudget`, `monthBudgetIgnoresIncome`, `monthBudgetIsNullWhenOnlyDailyBudgetIsSet`, `emptyMonthWithBudgetStillReportsBudget`, `yearRowsDoNotFlagWithoutMonthlyBudget` (đều kiểm ngân sách tháng cố định, không còn áp dụng).
- `yearRowsPerMonth`: `rows[0]` (11/2026) `balance` 8_330_000, `overBudget` false; `rows[1]` (10/2026) `balance` -250_000, `overBudget` true.
- `dayHasNoRowsAndUsesDailyBudget`: `openingBalance` 9_730_000, `balance` 8_580_000 (thay cho -1_150_000).
- `emptyMonthHasZerosAndNoBudget`: thêm `openingBalance` 0 (`budget` vẫn null).

- [ ] **Step 2: Viết test thất bại trong `ExportControllerTest`**

Thứ tự các dòng đầu sheet "Tổng hợp": `Kỳ`, `Dư đầu kỳ`, `Tổng thu`, `Tổng chi`, `Còn dư`, `Ngân sách` (nếu có).
- `summarySheetMatchesSummaryApi`: `number(labelled(sheet, "Dư đầu kỳ"), 1)` bằng `summary.openingBalance()` và bằng 0; `Còn dư` vẫn 8_580_000; `Ngân sách` bây giờ **có** và bằng `summary.budget().limit()` = 15_000_000 (bỏ assert `findLabelled(sheet, "Ngân sách")).isNull()`); dòng `Dư đầu kỳ` nằm ngay trên dòng `Tổng thu` (`getRowNum()` nhỏ hơn 1).
- `summarySheetShowsBudgetRowOnlyWhenOneApplies`: bỏ dòng `budgetService.update(new BudgetDto(null, 6_000_000L))`; tháng có `Ngân sách` 15_000_000; ngày 28/11 không có ngân sách ngày nên không có dòng `Ngân sách`.
- `dayExportCoversOnlyThatDay`: `Dư đầu kỳ` 9_730_000, `Còn dư` 8_580_000.
- `emptyRangeStillProducesBothSheets`: `Dư đầu kỳ` 0, không có dòng `Ngân sách`.

- [ ] **Step 3: Chạy test để thấy thất bại**

Run: `cd backend && ./mvnw -q test -Dtest='SummaryControllerTest,ExportControllerTest'`
Expected: FAIL (biên dịch lỗi hoặc thiếu `$.openingBalance`, `rows[*].balance`, dòng "Dư đầu kỳ").

- [ ] **Step 4: Cài đặt**

- `TransactionRepository.balanceBefore(LocalDate date)`: một truy vấn JPQL với `sum(case when t.category.type = INCOME then t.amount else -t.amount end)` và `coalesce(..., 0L)`; nếu Hibernate không chịu biểu thức đó thì dùng hai câu tổng (thu, chi) với `entryDate < :date` rồi trừ trong một `default` method.
- `SummaryService.summarize`:
  - `openingBalance = transactions.balanceBefore(range.from())`; `balance = openingBalance + totalIncome - totalExpense`.
  - Dòng: cộng dồn theo ngày **tăng dần** bắt đầu từ `openingBalance` (mỗi dòng: `+ income - expense`), rồi trả danh sách theo thứ tự giảm dần như hiện nay.
  - `budget`: DAY dùng `dailyLimit` như cũ; MONTH dùng `limit = openingBalance + totalIncome`, là null khi `limit == 0 && totalExpense == 0`; YEAR null. Không đọc `budget.monthlyLimit()` nữa.
  - `overBudget` của dòng: MONTH giữ `row.expense > dailyLimit`; YEAR là `row.balance < 0`.
- `ExcelExportService.writeSummary`: thêm `moneyRow(sheet, rowIndex, "Dư đầu kỳ", summary.openingBalance(), styles)` ngay sau dòng `Kỳ`.

- [ ] **Step 5: Chạy toàn bộ test backend**

Run: `cd backend && ./mvnw -q test`
Expected: PASS, 0 failures.

- [ ] **Step 6: Commit**

```bash
git add backend
git commit -m "feat(backend): running balance in summary and export, monthly budget from opening balance plus income"
```

---

### Task 2: Backend — cảnh báo tháng theo số dư, bỏ ngân sách tháng cố định

**Files:**
- Create: `backend/src/main/resources/db/migration/V3__drop_monthly_budget.sql`
- Modify: `backend/src/main/java/com/thuchi/budget/BudgetDto.java`, `BudgetSetting.java`, `BudgetService.java`, `BudgetWarningService.java`
- Modify: `backend/src/main/java/com/thuchi/transaction/TransactionRepository.java`
- Test: `backend/src/test/java/com/thuchi/budget/BudgetWarningServiceTest.java`, `budget/BudgetControllerTest.java`, `transaction/TransactionControllerTest.java`, `SchemaSeedTest.java`; sửa lời gọi `new BudgetDto(a, b)` trong `summary/SummaryControllerTest.java` và `export/ExportControllerTest.java`

**Interfaces:**
- Consumes: `TransactionRepository.balanceBefore(LocalDate)` (Task 1).
- Produces:
  - `record BudgetDto(Long dailyLimit)` (giữ nguyên các annotation `@Min`/`@Max` và thông báo); JSON `/api/v1/budget` chỉ còn `{"dailyLimit": …}`.
  - `long TransactionRepository.sumIncome(LocalDate from, LocalDate to)`: tổng thu với `from <= entryDate <= to`.
  - `BudgetWarningService.warningsFor(LocalDate date, Category category)` giữ chữ ký; kind `MONTHLY` có `limit` = dư đầu tháng + thu tháng, `spent` = chi tháng, `overBy` = spent − limit, message `"Đã tiêu vượt số dư tháng " + tháng + " thêm " + Money.format(overBy)`.

- [ ] **Step 1: Viết test thất bại**

`BudgetWarningServiceTest` (viết lại; helper `spend(category, amount, date)` có sẵn; `DAY` = 30/11/2026; `new BudgetDto(x)` một tham số):

```java
@Test void moneyLeftMeansNoWarnings()           // spend(income("Lương"), 10_000_000, 2026-11-01); spend(food, 9_999_999, DAY) -> isEmpty()
@Test void incomeChangeOnlyReportsTheMonth()    // budgetService.update(new BudgetDto(1L)); food.setMonthlyLimit(1L); spend(food, 500_000, DAY)
    // warningsFor(DAY, income("Lương")) kinds containsExactly("MONTHLY")
@Test void warningLevelIsNotReported()          // như cũ với BudgetDto(200_000L), thêm spend(income("Lương"), 10_000_000, 2026-11-01)
@Test void allThreeKindsInDailyMonthlyCategoryOrder() // BudgetDto(100_000L); food limit 300_000; spend(income("Lương"), 500_000, 2026-11-01);
    // spend(food, 400_000, DAY); spend(expense("Đi lại"), 300_000, 2026-11-02) -> containsExactly(
    //   new BudgetWarning("DAILY", 100_000, 400_000, 300_000, "Đã vượt ngân sách ngày 30/11 thêm 300.000đ"),
    //   new BudgetWarning("MONTHLY", 500_000, 700_000, 200_000, "Đã tiêu vượt số dư tháng 11 thêm 200.000đ"),
    //   new BudgetWarning("CATEGORY", 300_000, 400_000, 100_000, "Chủ đề Ăn uống đã vượt hạn mức tháng 11 thêm 100.000đ"))
@Test void monthlyCountsTheOpeningBalance()     // spend(income("Lương"), 1_000_000, 2026-10-15); spend(food, 400_000, 2026-10-20);
    // spend(income("Thưởng"), 200_000, 2026-11-05); spend(food, 800_000, DAY) -> isEmpty()  (800.000 / 800.000 là WARNING)
    // spend(food, 1, DAY) -> containsExactly(new BudgetWarning("MONTHLY", 800_000, 800_001, 1, "Đã tiêu vượt số dư tháng 11 thêm 1đ"))
@Test void laterMonthsDoNotCount()              // spend(income("Lương"), 1_000_000, 2026-11-01); spend(food, 5_000_000, 2026-12-01); spend(food, 900_000, DAY) -> isEmpty()
@Test void messagePadsDayButNotMonth()          // BudgetDto(10_000L); spend(food, 11_000, 2026-02-05), không có thu ->
    // messages containsExactly("Đã vượt ngân sách ngày 05/02 thêm 1.000đ", "Đã tiêu vượt số dư tháng 2 thêm 11.000đ")
```
Giữ `categoryLimitCountsOnlyThatCategory` và `categoryWithoutLimitDoesNotWarn`, thêm `spend(income("Lương"), 100_000_000, 2026-11-01)` để tháng có tiền. Xóa `noBudgetsMeansNoWarnings`, `incomeCategoryNeverWarns`, `onlyMonthContainingDateCounts`, `incomeDoesNotCountTowardSpending` (thay bằng các test trên).

`BudgetControllerTest`: mọi body chỉ còn `dailyLimit`; `initiallyEmpty` so strict `{"dailyLimit":null}`; xóa `negativeMonthlyRejected`; thêm:
```java
@Test void staleMonthlyLimitFieldIsIgnored()   // PUT {"dailyLimit":200000,"monthlyLimit":6000000} -> 200, body strict {"dailyLimit":200000}
```

`TransactionControllerTest`:
- Thêm helper `seedIncome()` = `insert(100_000_000, income("Lương"), "2026-11-01")`, gọi ở đầu mọi test có assert trên `warnings` mà không nói về cảnh báo tháng (`createReturns201WithDto`, các test cảnh báo ngày ở dòng ~262–421), để chúng giữ nguyên kỳ vọng.
- `monthlyAndCategoryWarnings` viết lại: hạn mức Ăn uống 2_000_000; `insert(6_000_000, income("Lương"), "2026-11-05")`, `insert(2_000_000, food, "2026-11-10")`, `insert(100_000, food, "2026-11-11")`, `insert(3_000_000, expense("Nhà cửa"), "2026-11-01")`, `insert(1_110_000, expense("Mua sắm"), "2026-11-20")`, `insert(5_000_000, food, "2026-12-01")`; tạo 210_000 Ăn uống ngày 2026-11-12 → `warnings[0]` MONTHLY limit 6_000_000, spent 6_420_000, overBy 420_000, message "Đã tiêu vượt số dư tháng 11 thêm 420.000đ"; `warnings[1]` CATEGORY như cũ (2_000_000 / 2_310_000 / 310_000).
- `incomeNeverWarns` đổi thành `incomeDoesNotTriggerDailyWarnings`: `new BudgetDto(200000L)`, `insert(250000, expense("Ăn uống"), "2026-11-30")`, tạo thu 5_000_000 ngày 2026-11-30 → `warnings` rỗng.
- Thêm:
```java
@Test void deletingIncomeCanPutTheMonthOver()  // tạo qua API thu 1_000_000 Lương ngày 2026-11-01 (lấy id từ $.transaction.id); insert(800_000, food, "2026-11-10");
    // DELETE /api/v1/transactions/{id} -> warnings.length() 1, warnings[0].kind "MONTHLY", limit 0, spent 800_000, overBy 800_000,
    //   message "Đã tiêu vượt số dư tháng 11 thêm 800.000đ"
```

`SchemaSeedTest.budgetRowExistsEmpty`: điều kiện chỉ còn `daily_limit is null`; thêm assert `select count(*) from information_schema.columns where table_name = 'BUDGET_SETTING' and column_name = 'MONTHLY_LIMIT'` bằng 0.

`SummaryControllerTest`, `ExportControllerTest`: `new BudgetDto(a, b)` → `new BudgetDto(a)`.

- [ ] **Step 2: Chạy test để thấy thất bại**

Run: `cd backend && ./mvnw -q test -Dtest='BudgetWarningServiceTest,BudgetControllerTest,TransactionControllerTest,SchemaSeedTest'`
Expected: FAIL (biên dịch lỗi ở `new BudgetDto(x)` một tham số).

- [ ] **Step 3: Cài đặt**

- `V3__drop_monthly_budget.sql`: `alter table budget_setting drop column monthly_limit;`
- Bỏ `monthlyLimit` khỏi `BudgetSetting`, `BudgetDto`, `BudgetService.update`.
- `BudgetWarningService.warningsFor`: DAILY và CATEGORY chỉ xét khi `category` là chi (như cũ); MONTHLY xét cho **mọi** loại, với `available = transactions.balanceBefore(firstDay) + transactions.sumIncome(firstDay, lastDay)`, `spent = transactions.sumExpense(firstDay, lastDay)`, báo khi `BudgetMath.status(spent, available) == OVER`. Thứ tự DAILY, MONTHLY, CATEGORY. Sửa Javadoc của class cho khớp.

- [ ] **Step 4: Chạy toàn bộ test backend**

Run: `cd backend && ./mvnw -q test`
Expected: PASS, 0 failures.

- [ ] **Step 5: Commit**

```bash
git add backend
git commit -m "feat(backend): monthly warning follows the running balance, drop the fixed monthly budget"
```

---

### Task 3: Frontend — ô tổng hợp 4 ô và số dư ở các dòng màn Xem

**Files:**
- Modify: `frontend/src/api/types.ts`
- Modify: `frontend/src/features/view/SummaryCards.tsx`, `frontend/src/features/view/PeriodRows.tsx`, `frontend/src/styles.css`
- Test: `frontend/src/features/view/ViewPage.test.tsx`; cập nhật fixture `Summary`/`PeriodRow` ở `frontend/src/features/entry/EntryPage.test.tsx` và mọi file test khác mà `npm run build` báo lỗi kiểu

**Interfaces:**
- Consumes: JSON của Task 1.
- Produces: `Summary.openingBalance: number` (sau `to`), `PeriodRow.balance: number` (sau `income`); Javadoc `balance` của `Summary` ghi "còn dư cuối kỳ".

- [ ] **Step 1: Viết test thất bại trong `ViewPage.test.tsx`**

Fixture: `summary()` thêm `openingBalance: 0`; `monthRows` thêm `balance` (30/11 → 8_580_000, 28/11 → 8_765_000); `yearSummary().rows`: 11/2026 `{ expense: 6420000, income: 15000000, balance: 8330000, overBudget: false }`, 10/2026 `{ expense: 2580000, income: 0, balance: -250000, overBudget: true }`.

```tsx
it('showsTheOpeningBalanceWithALabelForEachView')
  // MONTH_ROUTE, monthSummary({ openingBalance: 1500000 }): cell('Dư đầu tháng') toHaveTextContent('1.500.000đ')
  // '/xem?kieu=ngay&ngay=2026-11-28': cell('Dư đầu ngày'); '/xem?kieu=nam&ngay=2026-11-30': cell('Dư đầu năm')
it('negativeOpeningBalanceIsRed')  // monthSummary({ openingBalance: -300000 }): cell('Dư đầu tháng') toHaveClass('neg'), toHaveTextContent('-300.000đ')
it('dayRowsShowTheBalanceAtTheEndOfTheDay')
  // MONTH_ROUTE: button /30\/11/ toHaveTextContent('Còn 8.580.000đ');
  // rows [{ date: '2026-11-29', count: 1, expense: 100000, income: 0, balance: -50000, overBudget: false }]:
  //   button /29\/11/ toHaveTextContent('Còn -50.000đ') và within(button).getByText('Còn -50.000đ') toHaveClass('neg')
```
Sửa `listsMonthsWithTotalsAndFlagsOverBudgetMonths`: tháng 11 `toHaveTextContent('Dư 8.330.000đ')`, không có class `over`; tháng 10 có class `over` và `toHaveTextContent('Dư -250.000đ')`.

- [ ] **Step 2: Chạy test để thấy thất bại**

Run: `cd frontend && npx vitest run src/features/view`
Expected: FAIL (không tìm thấy "Dư đầu tháng", "Còn 8.580.000đ").

- [ ] **Step 3: Cài đặt**

- `SummaryCards`: thứ tự ô Dư đầu kỳ, Thu, Chi, Còn dư. Nhãn ô đầu theo `summary.period`: `DAY` "Dư đầu ngày", `MONTH` "Dư đầu tháng", `YEAR` "Dư đầu năm"; class `neg` khi âm (như ô Còn dư).
- `PeriodRows`: `DayRow` thêm `<span>` "Còn {formatVnd(row.balance)}" (class `neg` khi âm) vào `period-row__amounts`; `MonthRow` lấy "Dư" từ `row.balance` thay cho `income - expense`.
- `styles.css`: `.summary-cards` 2 cột, từ 480px 4 cột; xóa hai luật `.summary-card:last-child`.

- [ ] **Step 4: Chạy test và kiểm tra kiểu**

Run: `cd frontend && npx vitest run && npx tsc -b`
Expected: PASS, tsc không báo lỗi.

- [ ] **Step 5: Commit**

```bash
git add frontend/src
git commit -m "feat(frontend): opening balance card and running balance on month and year rows"
```

---

### Task 4: Frontend — tách danh sách Khoản thu / Khoản chi và dòng "Còn dư" ở trang nhập

**Files:**
- Create: `frontend/src/components/SplitTransactionList.tsx`, `frontend/src/components/SplitTransactionList.test.tsx`
- Modify: `frontend/src/components/TransactionList.tsx`, `frontend/src/features/entry/EntryPage.tsx`, `frontend/src/features/view/PeriodRows.tsx`, `frontend/src/styles.css`
- Test: `frontend/src/features/entry/EntryPage.test.tsx`, `frontend/src/features/view/ViewPage.test.tsx`, `frontend/src/components/BudgetBar.test.tsx`

**Interfaces:**
- Consumes: `Summary.balance` (còn dư cuối kỳ), `Transaction.type`.
- Produces:
  - `TransactionList` thêm prop tùy chọn `emptyText?: string` (mặc định "Chưa có khoản nào.").
  - `SplitTransactionList({ items, onEdit, onDelete }: { items: Transaction[]; onEdit: (t: Transaction) => void; onDelete: (t: Transaction) => void })`: hai `<section>` theo thứ tự **Khoản thu** rồi **Khoản chi**, `aria-label` đúng bằng tên đó, tiêu đề `<h3>` cùng tên và tổng "Tổng {formatVnd(sum)}"; phần trống ghi "Chưa có khoản thu." hoặc "Chưa có khoản chi."; giữ thứ tự `items` trong mỗi phần.

- [ ] **Step 1: Viết test thất bại**

`SplitTransactionList.test.tsx`:
```tsx
it('putsIncomeAndExpenseInTheirOwnSectionsWithTotals')
  // items: chi 45000 Ăn uống, thu 6000000 Lương (id 7, type 'INCOME'), chi 80000 Đi lại
  // within(region 'Khoản thu'): 1 listitem, getByText('Tổng 6.000.000đ'); within(region 'Khoản chi'): 2 listitem, 'Tổng 125.000đ'
  // region 'Khoản thu'.compareDocumentPosition(region 'Khoản chi') & Node.DOCUMENT_POSITION_FOLLOWING là truthy
it('emptySectionsSayWhatIsMissing')   // items []: 'Chưa có khoản thu.', 'Chưa có khoản chi.', cả hai 'Tổng 0đ'
it('editAndDeleteReachTheRightItem')  // click 'Sửa Lương' -> onEdit gọi với item thu; click 'Xóa Đi lại' -> onDelete gọi với item Đi lại
```
`EntryPage.test.tsx`:
- Test đang chờ `'Chi: 125.000đ · Thu: 1.000.000đ'` (dòng ~289): thay bằng `within(region 'Khoản chi')` có 'Tổng 125.000đ' và `within(region 'Khoản thu')` có 'Tổng 1.000.000đ'; tổng số listitem giữ 3.
- Thêm:
```tsx
it('showsTheBalanceAtTheEndOfTheChosenDay')
  // summary DAY có balance 8580000, không ngân sách nào: screen.getByText('Còn dư').parentElement toHaveTextContent('8.580.000đ')
it('negativeBalanceIsRed')  // balance -200000: phần tử chứa '-200.000đ' toHaveClass('neg')
it('anEmptyDayShowsBothEmptySections')  // items []: 'Chưa có khoản thu.' và 'Chưa có khoản chi.'
```
`ViewPage.test.tsx` (`describe('day')`):
- `listsTheTransactionsOfTheDayAndShowsTheDayBudget`: 2 listitem nằm trong region 'Khoản chi'; region 'Khoản thu' có 'Chưa có khoản thu.'.
- `emptyDayShowsEmptyState`: chờ 'Chưa có khoản thu.' và 'Chưa có khoản chi.'.
- Thêm `categoryFilterKeepsASingleList`: route `/xem?kieu=thang&ngay=2026-11-30&chude=1`, transactions `[tx()]` → 1 listitem, `queryByRole('region', { name: 'Khoản thu' })` và `'Khoản chi'` đều null.
`BudgetBar.test.tsx`:
```tsx
it('negativeLimitShowsOverWithAFullBar')  // spent 300000, limit -500000, status 'OVER': text 'vượt 800.000', fill style width '100%'
```

- [ ] **Step 2: Chạy test để thấy thất bại**

Run: `cd frontend && npx vitest run src/components src/features`
Expected: FAIL (thiếu `SplitTransactionList`, region 'Khoản thu', 'Còn dư').

- [ ] **Step 3: Cài đặt**

- `SplitTransactionList.tsx` theo Interfaces; tổng Thu dùng class `pos`.
- `EntryPage`: dùng `SplitTransactionList` thay cho `TransactionList`; bỏ dòng "Chi: … · Thu: …" ở tiêu đề danh sách (giữ `<h2>` "Các khoản ngày dd/MM"). Thẻ "Ngân sách" hiện khi có ngân sách ngày, ngân sách tháng **hoặc** đã tải xong summary ngày; cuối thẻ là dòng `<p className="balance-line"><span>Còn dư</span><strong className={âm ? 'neg' : undefined}>{formatVnd(daySummary.data.balance)}</strong></p>`.
- `PeriodRows` (`Transactions`): khi `categoryId === null` dùng `SplitTransactionList`, khi đang lọc giữ `TransactionList`. Danh sách rỗng khi không lọc do `SplitTransactionList` lo; khi lọc giữ thông báo "Chưa có khoản nào" như cũ.
- `styles.css`: khoảng cách giữa hai phần (`.tx-group + .tx-group`), đầu phần (`.tx-group__head` giống `.day-list__head`), `.balance-line` (flex, hai đầu, đậm).

- [ ] **Step 4: Chạy test và kiểm tra kiểu**

Run: `cd frontend && npx vitest run && npx tsc -b`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src
git commit -m "feat(frontend): split income and expense lists, show the day's closing balance on the entry page"
```

---

### Task 5: Frontend — Cài đặt chỉ còn ngân sách ngày; kiểm tra toàn bộ

**Files:**
- Modify: `frontend/src/api/types.ts`, `frontend/src/features/settings/BudgetForm.tsx`
- Test: `frontend/src/features/settings/SettingsPage.test.tsx`; fixture `Budget` trong `frontend/src/api/hooks.test.tsx`, `frontend/src/api/client.test.ts`, `frontend/src/App.test.tsx` (nếu có)

**Interfaces:**
- Consumes: `/api/v1/budget` của Task 2.
- Produces: `interface Budget { dailyLimit: number | null }`.

- [ ] **Step 1: Viết test thất bại trong `SettingsPage.test.tsx`**

- `NO_BUDGET` = `{ dailyLimit: null }`; các handler PUT trả `{ dailyLimit: … }`.
- `budgetFormSavesParsedValues`: body PUT `toEqual({ dailyLimit: 200000 })`.
- `budgetFormShowsExisting`: chỉ kiểm 'Ngân sách mỗi ngày' = '200.000'.
- `budgetFormClearsALimitWhenTheFieldIsEmptied`: body `{ dailyLimit: null }`.
- `budgetFormBlocksAnUnreadableValue`: gõ 'abc' vào 'Ngân sách mỗi ngày'.
- Thêm:
```tsx
it('budgetFormHasNoMonthlyField')
  // queryByLabelText('Ngân sách mỗi tháng') null;
  // getByText('Ngân sách tháng được tính tự động: số dư đầu tháng + tiền thu trong tháng.') có mặt
```

- [ ] **Step 2: Chạy test để thấy thất bại**

Run: `cd frontend && npx vitest run src/features/settings`
Expected: FAIL.

- [ ] **Step 3: Cài đặt**

`BudgetForm`: chỉ còn trường `dailyLimit`; gửi `{ dailyLimit }`; dòng ghi chú thành hai câu: "Để trống nếu không đặt ngân sách ngày." và "Ngân sách tháng được tính tự động: số dư đầu tháng + tiền thu trong tháng." (mỗi câu một `<p className="muted">`).

- [ ] **Step 4: Kiểm tra toàn bộ**

Run: `cd frontend && npm test && npm run lint && npm run build`
Expected: tất cả test PASS, oxlint không lỗi, build xong (ghi vào `backend/src/main/resources/static`).

Run: `cd backend && ./mvnw -q test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src
git commit -m "feat(frontend): settings keep only the daily budget, monthly budget is computed"
```
