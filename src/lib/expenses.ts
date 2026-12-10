import "server-only";
import { mutate, readDbShared } from "./db";
import { newId } from "./db-core";
import { EXPENSE_CATEGORIES, type Expense, type PaymentMethod } from "./types";

export class ExpenseError extends Error {}

export async function listExpenses(): Promise<readonly Expense[]> {
  return (await readDbShared()).expenses;
}

export interface ExpenseInput {
  date: string;
  category: string;
  description: string;
  vendor?: string;
  amountPaise: number;
  method: PaymentMethod;
}

export async function addExpense(input: ExpenseInput, by?: string): Promise<Expense> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new ExpenseError("Choose a valid date.");
  if (!(EXPENSE_CATEGORIES as readonly string[]).includes(input.category)) throw new ExpenseError("Choose a category.");
  if (!Number.isInteger(input.amountPaise) || input.amountPaise <= 0 || input.amountPaise > 10_00_00_000_00) throw new ExpenseError("Enter an amount greater than zero.");
  return mutate((db) => {
    const e: Expense = {
      id: newId("exp"),
      date: input.date,
      category: input.category,
      description: input.description.trim().slice(0, 160),
      vendor: input.vendor?.trim().slice(0, 80) || undefined,
      amountPaise: input.amountPaise,
      method: input.method,
      by,
      createdAt: new Date().toISOString(),
    };
    db.expenses.unshift(e);
    db.expenses.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
    return e;
  });
}

export async function deleteExpense(id: string): Promise<void> {
  await mutate((db) => {
    const i = db.expenses.findIndex((e) => e.id === id);
    if (i < 0) throw new ExpenseError("This expense no longer exists.");
    db.expenses.splice(i, 1);
  });
}
