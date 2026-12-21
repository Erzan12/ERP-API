import { LeaveTransactionType } from '@prisma/client';

export type EmployeeForLeaveCredit = {
  id: string;
  date_permanent: Date | null;
  is_manager: boolean;
  is_office_based: boolean;
};

export type LeaveCreditRule = {
  id: string;
  leave_category_id: string;
  is_manager: boolean;
  is_office_based: boolean | null;
  base_credit: number | null;
  increment: number | null;
  max_credit: number | null;
};

export type CreditRow = {
  employee_id: string;
  leave_category_id: string;
  leave_credit_id: string;
  year: number;
  total: number;
  used: number;
  transaction_type: LeaveTransactionType;
};

export type BuildResult = {
  rows: CreditRow[];
  rulesMatched: number;
};
