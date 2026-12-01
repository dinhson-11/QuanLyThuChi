-- The monthly budget is now the opening balance plus the month's income, computed from transactions.
alter table budget_setting drop column monthly_limit;
