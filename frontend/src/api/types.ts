/**
 * JSON shapes of the backend (`/api/v1`). Each type mirrors a Java record; dates are ISO `yyyy-MM-dd` strings
 * (`createdAt` is an ISO instant), `long` is a number and a nullable `Long` is `number | null`.
 */

import type { Period } from '../lib/dates'

export type CategoryType = 'EXPENSE' | 'INCOME'

export type BudgetStatus = 'NORMAL' | 'WARNING' | 'OVER'

/** `kind` of a {@link BudgetWarning}. */
export type BudgetWarningKind = 'DAILY' | 'MONTHLY' | 'CATEGORY'

/** CategoryDto */
export interface Category {
  id: number
  name: string
  icon: string
  type: CategoryType
  sortOrder: number
  hidden: boolean
  monthlyLimit: number | null
  transactionCount: number
}

/** CategoryRequest */
export interface CategoryRequest {
  name: string
  icon?: string | null
  type: CategoryType
  monthlyLimit?: number | null
  hidden: boolean
}

/** TransactionDto */
export interface Transaction {
  id: number
  amount: number
  categoryId: number
  categoryName: string
  categoryIcon: string
  type: CategoryType
  date: string
  description: string | null
  createdAt: string
}

/** TransactionRequest */
export interface TransactionRequest {
  amount: number
  categoryId: number
  date: string
  description?: string | null
}

/** BudgetWarning: a budget that is over its limit. */
export interface BudgetWarning {
  kind: BudgetWarningKind
  limit: number
  spent: number
  overBy: number
  message: string
}

/** SaveResult: `transaction` is `null` after a delete. */
export interface SaveResult {
  transaction: Transaction | null
  warnings: BudgetWarning[]
}

/**
 * BudgetDto: the daily spending limit, `null` means no limit. The monthly budget is not a setting: it is the opening
 * balance plus the month's income, reported by the month Summary.
 */
export interface Budget {
  dailyLimit: number | null
}

/** BudgetStatusDto, the `budget` of a Summary (`null` for a year summary). */
export interface BudgetUsage {
  limit: number
  spent: number
  status: BudgetStatus
}

/** CategoryAmountDto: `monthlyLimit` and `status` are set only for a month summary of a category with a limit. */
export interface CategoryAmount {
  categoryId: number
  name: string
  icon: string
  amount: number
  percent: number
  monthlyLimit: number | null
  status: BudgetStatus | null
}

/**
 * PeriodRowDto: one day (month summary) or one month (year summary, dated the first of the month). `balance` is the
 * money left at the end of that day or month, carried over from everything before it.
 */
export interface PeriodRow {
  date: string
  count: number
  expense: number
  income: number
  balance: number
  overBudget: boolean
}

/**
 * SummaryDto: `openingBalance` is the money left before the period starts, `balance` the money left at its end
 * (opening balance + income - expense).
 */
export interface Summary {
  period: Period
  from: string
  to: string
  openingBalance: number
  totalIncome: number
  totalExpense: number
  balance: number
  budget: BudgetUsage | null
  expenseByCategory: CategoryAmount[]
  incomeByCategory: CategoryAmount[]
  rows: PeriodRow[]
}

/** ApiError body of every 400 / 404 / 409 response. */
export interface ApiErrorBody {
  message: string
  fieldErrors: Record<string, string>
}
