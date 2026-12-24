/* Database rows (snake_case) to the shape the app works with, and back. Used by the app (db.js) and
   by the server (api/_state.js), so both see the same thing. Nested jsonb (payments, contributions,
   postedDates) is stored camelCase as it is. */

export const mapAccount = (r) => ({ id: r.id, name: r.name, type: r.type, initialBalance: Number(r.initial_balance), status: r.status, currency: r.currency || null, createdAt: r.created_at?.slice(0, 10) });
export const mapCategory = (r) => ({ id: r.id, name: r.name, type: r.type, icon: r.icon, core: r.core, parentId: r.parent_id || null, excludeFromSpending: !!r.exclude_from_spending });
export const mapReceiptItem = (r) => ({ id: r.id, transactionId: r.transaction_id, name: r.name, quantity: r.quantity != null ? Number(r.quantity) : null, unitPrice: r.unit_price != null ? Number(r.unit_price) : null, amount: Number(r.amount), group: r.item_group || "Other", categoryId: r.category_id || null, owedBy: r.owed_by || null });
export const mapTransaction = (r) => ({ id: r.id, type: r.type, amount: Number(r.amount), categoryId: r.category_id, accountId: r.account_id, toAccountId: r.to_account_id, date: r.date, notes: r.notes || "", originalAmount: r.original_amount != null ? Number(r.original_amount) : null, originalCurrency: r.original_currency || null, exchangeRate: r.exchange_rate != null ? Number(r.exchange_rate) : null, toAmount: r.to_amount != null ? Number(r.to_amount) : null, receiptPath: r.receipt_path || null, feeFor: r.fee_for || null, createdAt: r.created_at });
export const mapRecurring = (r) => ({ id: r.id, name: r.name, commitmentType: r.commitment_type, amount: Number(r.amount), frequency: r.frequency, startDate: r.start_date, endDate: r.end_date, categoryId: r.category_id, accountId: r.account_id, active: r.active, postedDates: r.posted_dates || [] });
export const mapInstallment = (r) => ({ id: r.id, name: r.name, totalAmount: Number(r.total_amount), monthlyPayment: Number(r.monthly_payment), numberOfPayments: r.number_of_payments, startDate: r.start_date, categoryId: r.category_id, accountId: r.account_id, payments: (r.payments || []).map((p) => ({ ...p, amount: Number(p.amount) })) });
export const mapDebt = (r) => ({ id: r.id, direction: r.direction, person: r.person, amount: Number(r.amount), currency: r.currency || null, date: r.date, dueDate: r.due_date, notes: r.notes || "", status: r.status, transactionId: r.transaction_id || null, payments: (r.payments || []).map((p) => ({ ...p, amount: Number(p.amount) })) });
export const mapBudget = (r) => ({ id: r.id, categoryId: r.category_id, amount: Number(r.amount) });
export const mapGoal = (r) => ({ id: r.id, name: r.name, target: Number(r.target), targetDate: r.target_date, accountId: r.account_id, contributions: (r.contributions || []).map((c) => ({ ...c, amount: Number(c.amount) })) });
export const mapAsset = (r) => ({ id: r.id, name: r.name, type: r.type, currentValue: Number(r.current_value), costBasis: Number(r.cost_basis), purchaseDate: r.purchase_date, weightGrams: r.weight_grams != null ? Number(r.weight_grams) : null, karat: r.karat || null, notes: r.notes || "", createdAt: r.created_at?.slice(0, 10) });

export const newTransaction = (userId, tx) => ({
  user_id: userId, type: tx.type, amount: tx.amount, category_id: tx.categoryId, account_id: tx.accountId,
  to_account_id: tx.toAccountId, date: tx.date, notes: tx.notes || "",
  original_amount: tx.originalAmount ?? null, original_currency: tx.originalCurrency ?? null, exchange_rate: tx.exchangeRate ?? null,
  to_amount: tx.toAmount ?? null,
  ...(tx.receiptPath ? { receipt_path: tx.receiptPath } : {}),
  ...(tx.feeFor ? { fee_for: tx.feeFor } : {}),
});
