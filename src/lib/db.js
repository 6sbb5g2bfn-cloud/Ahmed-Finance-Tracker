import { supabase } from "./supabaseClient";
import { DEFAULT_CATEGORIES } from "./constants";
import { uid, todayISO, addDaysISO, addMonthsISO } from "./utils";

/* =========================================================================
   Row <-> app-state mappers (Postgres snake_case <-> the camelCase shape
   every screen/form in this app already expects). Nested jsonb payloads
   (payments, contributions, postedDates) are stored camelCase as-is, so
   only the top-level table columns need translating.
   ========================================================================= */
const mapAccount = (r) => ({ id: r.id, name: r.name, type: r.type, initialBalance: Number(r.initial_balance), status: r.status, currency: r.currency || null, createdAt: r.created_at?.slice(0, 10) });
const mapCategory = (r) => ({ id: r.id, name: r.name, type: r.type, icon: r.icon, core: r.core, parentId: r.parent_id || null, excludeFromSpending: !!r.exclude_from_spending });
const mapReceiptItem = (r) => ({ id: r.id, transactionId: r.transaction_id, name: r.name, quantity: r.quantity != null ? Number(r.quantity) : null, unitPrice: r.unit_price != null ? Number(r.unit_price) : null, amount: Number(r.amount), group: r.item_group || "Other", categoryId: r.category_id || null, owedBy: r.owed_by || null });
const mapTransaction = (r) => ({ id: r.id, type: r.type, amount: Number(r.amount), categoryId: r.category_id, accountId: r.account_id, toAccountId: r.to_account_id, date: r.date, notes: r.notes || "", originalAmount: r.original_amount != null ? Number(r.original_amount) : null, originalCurrency: r.original_currency || null, exchangeRate: r.exchange_rate != null ? Number(r.exchange_rate) : null, toAmount: r.to_amount != null ? Number(r.to_amount) : null, receiptPath: r.receipt_path || null, feeFor: r.fee_for || null, createdAt: r.created_at });
const mapRecurring = (r) => ({ id: r.id, name: r.name, commitmentType: r.commitment_type, amount: Number(r.amount), frequency: r.frequency, startDate: r.start_date, endDate: r.end_date, categoryId: r.category_id, accountId: r.account_id, active: r.active, postedDates: r.posted_dates || [] });
const mapInstallment = (r) => ({ id: r.id, name: r.name, totalAmount: Number(r.total_amount), monthlyPayment: Number(r.monthly_payment), numberOfPayments: r.number_of_payments, startDate: r.start_date, categoryId: r.category_id, accountId: r.account_id, payments: (r.payments || []).map((p) => ({ ...p, amount: Number(p.amount) })) });
const mapDebt = (r) => ({ id: r.id, direction: r.direction, person: r.person, amount: Number(r.amount), currency: r.currency || null, date: r.date, dueDate: r.due_date, notes: r.notes || "", status: r.status, transactionId: r.transaction_id || null, payments: (r.payments || []).map((p) => ({ ...p, amount: Number(p.amount) })) });
const mapBudget = (r) => ({ id: r.id, categoryId: r.category_id, amount: Number(r.amount) });
const mapGoal = (r) => ({ id: r.id, name: r.name, target: Number(r.target), targetDate: r.target_date, accountId: r.account_id, contributions: (r.contributions || []).map((c) => ({ ...c, amount: Number(c.amount) })) });
const mapAsset = (r) => ({ id: r.id, name: r.name, type: r.type, currentValue: Number(r.current_value), costBasis: Number(r.cost_basis), purchaseDate: r.purchase_date, weightGrams: r.weight_grams != null ? Number(r.weight_grams) : null, karat: r.karat || null, notes: r.notes || "", createdAt: r.created_at?.slice(0, 10) });

function must(res, action) {
  if (res.error) throw new Error(`${action} failed: ${res.error.message}`);
  return res.data;
}

/* The database hands out 1,000 rows at most each time it's asked. This keeps asking until it
   has them all: a balance adds up every transaction, so none may be missing.
   `ask(opt)` builds the query, sorted by something unique. */
const PAGE = 1000;
async function every(ask) {
  const first = await ask({ count: "exact" }).range(0, PAGE - 1);
  if (first.error) return first;
  const out = first.data;
  while (first.count > out.length) {
    const next = await ask({}).range(out.length, out.length + PAGE - 1);
    if (next.error) return next;
    if (!next.data.length) break;
    out.push(...next.data);
  }
  return { data: out, error: null };
}

/* =========================================================================
   LOAD — fetch everything for the signed-in user in parallel, seeding
   default categories + a settings row the very first time.
   ========================================================================= */
export async function ensureUserSettings(userId) {
  const existing = await supabase.from("user_settings").select("*").eq("user_id", userId).maybeSingle();
  if (existing.error) throw new Error("Loading settings failed: " + existing.error.message);
  if (existing.data) return existing.data;
  const inserted = await supabase.from("user_settings").insert({ user_id: userId, currency: "EGP", theme: "light" }).select().single();
  return must(inserted, "Creating settings");
}

async function ensureDefaultCategories(userId) {
  const existing = await supabase.from("categories").select("id").eq("user_id", userId).limit(1);
  if (existing.error) throw new Error("Checking categories failed: " + existing.error.message);
  if (existing.data && existing.data.length > 0) return;
  const rows = DEFAULT_CATEGORIES.map((c) => ({ ...c, user_id: userId }));
  const res = await supabase.from("categories").insert(rows);
  if (res.error) throw new Error("Seeding categories failed: " + res.error.message);
}

export async function fetchAllData(userId) {
  await ensureDefaultCategories(userId);
  const settings = await ensureUserSettings(userId);

  const [accounts, categories, transactions, recurring, installments, debts, budgets, goals, assets] = await Promise.all([
    supabase.from("accounts").select("*").eq("user_id", userId).order("created_at"),
    supabase.from("categories").select("*").eq("user_id", userId).order("created_at"),
    every((o) => supabase.from("transactions").select("*", o).eq("user_id", userId).order("date", { ascending: false }).order("id")),
    supabase.from("recurring_payments").select("*").eq("user_id", userId).order("created_at"),
    supabase.from("installments").select("*").eq("user_id", userId).order("created_at"),
    supabase.from("debts").select("*").eq("user_id", userId).order("created_at"),
    supabase.from("budgets").select("*").eq("user_id", userId).order("created_at"),
    supabase.from("savings_goals").select("*").eq("user_id", userId).order("created_at"),
    supabase.from("assets").select("*").eq("user_id", userId).order("created_at"),
  ]);
  // Every query is filtered to your own rows: once someone shares an account
  // with you, the database also lets you read theirs — those load separately.
  // receipt_items only exists after the Dec 2026 migration — never let it block loading.
  const receiptItems = await every((o) => supabase.from("receipt_items").select("*", o).eq("user_id", userId).order("created_at").order("id"));

  return {
    meta: { currency: settings.currency, theme: settings.theme, remindersEnabled: !!settings.reminders_enabled, pushEnabled: !!settings.push_enabled, faceIdEnabled: !!settings.face_id_enabled, faceIdCredentialId: settings.face_id_credential_id || null, fxOverrides: settings.fx_overrides || {}, emergencyFund: settings.emergency_fund || null, zakat: settings.zakat || null, extras: settings.extras || {} },
    accounts: must(accounts, "Loading accounts").map(mapAccount),
    categories: must(categories, "Loading categories").map(mapCategory),
    transactions: must(transactions, "Loading transactions").map(mapTransaction),
    recurringPayments: must(recurring, "Loading recurring payments").map(mapRecurring),
    installments: must(installments, "Loading installments").map(mapInstallment),
    debts: must(debts, "Loading debts").map(mapDebt),
    budgets: must(budgets, "Loading budgets").map(mapBudget),
    savingsGoals: must(goals, "Loading savings goals").map(mapGoal),
    assets: must(assets, "Loading assets").map(mapAsset),
    receiptItems: receiptItems.error ? [] : (receiptItems.data || []).map(mapReceiptItem),
  };
}

/* =========================================================================
   ACCOUNTS — never hard-deleted, only archived, to preserve ledger history.
   ========================================================================= */
export async function createAccount(userId, acc) {
  const res = await supabase.from("accounts").insert({
    user_id: userId, name: acc.name, type: acc.type, initial_balance: acc.initialBalance, status: acc.status || "active", currency: acc.currency || null,
  }).select().single();
  return mapAccount(must(res, "Creating account"));
}
export async function updateAccount(userId, acc) {
  const res = await supabase.from("accounts").update({
    name: acc.name, type: acc.type, initial_balance: acc.initialBalance, status: acc.status, currency: acc.currency || null,
  }).eq("id", acc.id).eq("user_id", userId).select().single();
  return mapAccount(must(res, "Updating account"));
}

/* =========================================================================
   CATEGORIES
   ========================================================================= */
export async function createCategory(userId, name, type, parentId = null) {
  const row = { user_id: userId, name, type, icon: "MoreHorizontal", core: false };
  if (parentId) row.parent_id = parentId;
  const res = await supabase.from("categories").insert(row).select().single();
  return mapCategory(must(res, "Creating category"));
}
export async function setCategoryParent(userId, id, parentId) {
  const res = await supabase.from("categories").update({ parent_id: parentId || null }).eq("id", id).eq("user_id", userId).select().single();
  if (res.error && /parent_id/.test(res.error.message || "")) {
    throw new Error("Sub-categories aren't set up in the database yet. Run the Dec 2026 SQL from the README in Supabase first.");
  }
  return mapCategory(must(res, "Moving category"));
}
export async function renameCategory(userId, id, name) {
  const res = await supabase.from("categories").update({ name }).eq("id", id).eq("user_id", userId).select().single();
  return mapCategory(must(res, "Renaming category"));
}
export async function setCategoryExcluded(userId, id, excluded) {
  const res = await supabase.from("categories").update({ exclude_from_spending: !!excluded }).eq("id", id).eq("user_id", userId).select().single();
  if (res.error && /exclude_from_spending/.test(res.error.message || "")) {
    throw new Error("Run the Dec 2026 regroup SQL in Supabase first (it adds the 'not spending' switch).");
  }
  return mapCategory(must(res, "Updating category"));
}
export async function deleteCategory(userId, id) {
  const res = await supabase.from("categories").delete().eq("id", id).eq("user_id", userId);
  must(res, "Deleting category");
}

/* =========================================================================
   TRANSACTIONS
   ========================================================================= */
const newTransaction = (userId, tx) => ({
  user_id: userId, type: tx.type, amount: tx.amount, category_id: tx.categoryId, account_id: tx.accountId,
  to_account_id: tx.toAccountId, date: tx.date, notes: tx.notes || "",
  original_amount: tx.originalAmount ?? null, original_currency: tx.originalCurrency ?? null, exchange_rate: tx.exchangeRate ?? null,
  to_amount: tx.toAmount ?? null,
  ...(tx.receiptPath ? { receipt_path: tx.receiptPath } : {}),
  ...(tx.feeFor ? { fee_for: tx.feeFor } : {}),
});
export async function createTransaction(userId, tx) {
  const res = await supabase.from("transactions").insert(newTransaction(userId, tx)).select().single();
  return mapTransaction(must(res, "Creating transaction"));
}
// Several in one go: all of them are saved, or none. They keep their order.
export async function createTransactions(userId, list) {
  const now = Date.now(), photos = list.some((tx) => tx.receiptPath), fees = list.some((tx) => tx.feeFor); // every row in one insert needs the same columns
  const res = await supabase.from("transactions").insert(list.map((tx, i) => ({ ...newTransaction(userId, tx), ...(photos ? { receipt_path: tx.receiptPath || null } : {}), ...(fees ? { id: tx.newId || crypto.randomUUID(), fee_for: tx.feeFor || null } : {}), created_at: new Date(now + i).toISOString() }))).select();
  return must(res, "Saving").map(mapTransaction);
}
export async function updateTransaction(userId, tx) {
  const res = await supabase.from("transactions").update({
    type: tx.type, amount: tx.amount, category_id: tx.categoryId, account_id: tx.accountId,
    to_account_id: tx.toAccountId, date: tx.date, notes: tx.notes || "",
    original_amount: tx.originalAmount ?? null, original_currency: tx.originalCurrency ?? null, exchange_rate: tx.exchangeRate ?? null,
    to_amount: tx.toAmount ?? null,
    ...(tx.receiptPath ? { receipt_path: tx.receiptPath } : {}),
  }).eq("id", tx.id).eq("user_id", userId).select().single();
  return mapTransaction(must(res, "Updating transaction"));
}
/* ---- receipts ---- */
export async function uploadReceipt(userId, blob, contentType = "image/jpeg") {
  const ext = contentType === "application/pdf" ? "pdf" : "jpg";
  const path = `${userId}/${uid()}.${ext}`;
  const res = await supabase.storage.from("receipts").upload(path, blob, { contentType, upsert: false });
  if (res.error) throw new Error("Uploading receipt failed: " + res.error.message + (/bucket/i.test(res.error.message) ? " (run the Dec 2026 SQL from the README)" : ""));
  return path;
}
export async function receiptUrl(path) {
  const res = await supabase.storage.from("receipts").createSignedUrl(path, 60 * 10);
  if (res.error) throw new Error("Opening receipt failed: " + res.error.message);
  return res.data.signedUrl;
}
export async function replaceReceiptItems(userId, transactionId, items) {
  const del = await supabase.from("receipt_items").delete().eq("transaction_id", transactionId).eq("user_id", userId);
  must(del, "Saving receipt items");
  if (!items.length) return [];
  const owed = items.some((it) => it.owedBy); // every row in one insert needs the same columns
  const rows = items.map((it) => ({
    user_id: userId, transaction_id: transactionId, name: it.name, quantity: it.quantity ?? null,
    unit_price: it.unitPrice ?? null, amount: it.amount, item_group: it.group || "Other", category_id: it.categoryId || null, ...(owed ? { owed_by: it.owedBy || null } : {}),
  }));
  let res = await supabase.from("receipt_items").insert(rows).select();
  if (res.error && /category_id/.test(res.error.message || "")) {
    // database not migrated yet: keep the items, without their categories
    res = await supabase.from("receipt_items").insert(rows.map(({ category_id, ...r }) => r)).select();
  }
  return must(res, "Saving receipt items").map(mapReceiptItem);
}
export async function accessToken() {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token || null;
}

export async function deleteTransaction(userId, id) {
  const res = await supabase.from("transactions").delete().eq("id", id).eq("user_id", userId);
  must(res, "Deleting transaction");
}

/* =========================================================================
   RECURRING PAYMENTS
   ========================================================================= */
export async function createRecurring(userId, r) {
  const res = await supabase.from("recurring_payments").insert({
    user_id: userId, name: r.name, commitment_type: r.commitmentType, amount: r.amount, frequency: r.frequency,
    start_date: r.startDate, end_date: r.endDate, category_id: r.categoryId, account_id: r.accountId,
    active: r.active, posted_dates: r.postedDates || [],
  }).select().single();
  return mapRecurring(must(res, "Creating recurring payment"));
}
export async function updateRecurring(userId, r) {
  const res = await supabase.from("recurring_payments").update({
    name: r.name, commitment_type: r.commitmentType, amount: r.amount, frequency: r.frequency,
    start_date: r.startDate, end_date: r.endDate, category_id: r.categoryId, account_id: r.accountId,
    active: r.active, posted_dates: r.postedDates || [],
  }).eq("id", r.id).eq("user_id", userId).select().single();
  return mapRecurring(must(res, "Updating recurring payment"));
}
export async function deleteRecurring(userId, id) {
  const res = await supabase.from("recurring_payments").delete().eq("id", id).eq("user_id", userId);
  must(res, "Deleting recurring payment");
}
// Marks one occurrence as posted AND records the real transaction it produced.
// `takenOff`: part of the occurrence settled by money someone owed you (e.g. an
// allowance minus what she owes) — it counts as paid but no money moves for it.
export async function markRecurringPaid(userId, recurring, occurrenceDate, amount, date, accountId, takenOff = 0) {
  const nextPosted = [...(recurring.postedDates || []), { date: occurrenceDate, amount: Math.round((amount + takenOff) * 100) / 100 }];
  const [updated, tx] = await Promise.all([
    supabase.from("recurring_payments").update({ posted_dates: nextPosted }).eq("id", recurring.id).eq("user_id", userId).select().single(),
    supabase.from("transactions").insert({
      user_id: userId, type: "expense", amount, category_id: recurring.categoryId, account_id: accountId,
      to_account_id: null, date, notes: `${recurring.name} (recurring)${takenOff ? `, ${Math.round(takenOff * 100) / 100} taken off (owed)` : ""}`,
    }).select().single(),
  ]);
  return { recurring: mapRecurring(must(updated, "Marking recurring as paid")), transaction: mapTransaction(must(tx, "Recording payment transaction")) };
}

/* =========================================================================
   INSTALLMENTS
   ========================================================================= */
export async function createInstallment(userId, i) {
  const res = await supabase.from("installments").insert({
    user_id: userId, name: i.name, total_amount: i.totalAmount, monthly_payment: i.monthlyPayment,
    number_of_payments: i.numberOfPayments, start_date: i.startDate, category_id: i.categoryId, account_id: i.accountId,
    payments: i.payments || [],
  }).select().single();
  return mapInstallment(must(res, "Creating installment"));
}
export async function updateInstallment(userId, i) {
  const res = await supabase.from("installments").update({
    name: i.name, total_amount: i.totalAmount, monthly_payment: i.monthlyPayment,
    number_of_payments: i.numberOfPayments, start_date: i.startDate, category_id: i.categoryId, account_id: i.accountId,
    payments: i.payments || [],
  }).eq("id", i.id).eq("user_id", userId).select().single();
  return mapInstallment(must(res, "Updating installment"));
}
export async function deleteInstallment(userId, id) {
  const res = await supabase.from("installments").delete().eq("id", id).eq("user_id", userId);
  must(res, "Deleting installment");
}
export async function payInstallment(userId, installment, amount, date, accountId) {
  const nextPayments = [...installment.payments, { id: uid(), date, amount }];
  const [updated, tx] = await Promise.all([
    supabase.from("installments").update({ payments: nextPayments }).eq("id", installment.id).eq("user_id", userId).select().single(),
    supabase.from("transactions").insert({
      user_id: userId, type: "expense", amount, category_id: installment.categoryId, account_id: accountId,
      to_account_id: null, date, notes: `${installment.name} (installment payment)`,
    }).select().single(),
  ]);
  return { installment: mapInstallment(must(updated, "Recording installment payment")), transaction: mapTransaction(must(tx, "Recording payment transaction")) };
}

/* =========================================================================
   DEBTS
   ========================================================================= */
export async function createDebt(userId, d) {
  const res = await supabase.from("debts").insert({
    user_id: userId, direction: d.direction, person: d.person, amount: d.amount, currency: d.currency || null, date: d.date,
    due_date: d.dueDate || null, notes: d.notes || "", status: d.status || "open", payments: d.payments || [], ...(d.transactionId ? { transaction_id: d.transactionId } : {}),
  }).select().single();
  return mapDebt(must(res, "Creating debt"));
}
export async function updateDebt(userId, d) {
  const res = await supabase.from("debts").update({
    direction: d.direction, person: d.person, amount: d.amount, currency: d.currency || null, date: d.date,
    due_date: d.dueDate, notes: d.notes || "", status: d.status || "open", payments: d.payments || [],
  }).eq("id", d.id).eq("user_id", userId).select().single();
  return mapDebt(must(res, "Updating debt"));
}
export async function deleteDebt(userId, id) {
  const res = await supabase.from("debts").delete().eq("id", id).eq("user_id", userId);
  must(res, "Deleting debt");
}
// Settle (part of) a debt with no money moving — e.g. taken off an allowance.
export async function offsetDebt(userId, debt, amount, date) {
  const nextPayments = [...debt.payments, { id: uid(), date, amount, accountId: null, offset: true }];
  const res = await supabase.from("debts").update({ payments: nextPayments }).eq("id", debt.id).eq("user_id", userId).select().single();
  return mapDebt(must(res, "Recording debt settlement"));
}

export async function payDebt(userId, debt, amount, date, accountId, fallbackCategoryId) {
  const isOwe = debt.direction === "owe";
  const nextPayments = [...debt.payments, { id: uid(), date, amount, accountId }];
  const [updated, tx] = await Promise.all([
    supabase.from("debts").update({ payments: nextPayments }).eq("id", debt.id).eq("user_id", userId).select().single(),
    supabase.from("transactions").insert({
      user_id: userId, type: isOwe ? "expense" : "income", amount, category_id: fallbackCategoryId || null,
      account_id: accountId, to_account_id: null, date, notes: `${isOwe ? "Payment to" : "Received from"} ${debt.person}`,
    }).select().single(),
  ]);
  return { debt: mapDebt(must(updated, "Recording debt payment")), transaction: mapTransaction(must(tx, "Recording payment transaction")) };
}

/* =========================================================================
   BUDGETS
   ========================================================================= */
export async function createBudget(userId, b) {
  const res = await supabase.from("budgets").insert({ user_id: userId, category_id: b.categoryId, amount: b.amount }).select().single();
  return mapBudget(must(res, "Creating budget"));
}
export async function updateBudget(userId, b) {
  const res = await supabase.from("budgets").update({ category_id: b.categoryId, amount: b.amount }).eq("id", b.id).eq("user_id", userId).select().single();
  return mapBudget(must(res, "Updating budget"));
}
export async function deleteBudget(userId, id) {
  const res = await supabase.from("budgets").delete().eq("id", id).eq("user_id", userId);
  must(res, "Deleting budget");
}

/* =========================================================================
   SAVINGS GOALS
   ========================================================================= */
export async function createGoal(userId, g) {
  const res = await supabase.from("savings_goals").insert({
    user_id: userId, name: g.name, target: g.target, target_date: g.targetDate, account_id: g.accountId, contributions: g.contributions || [],
  }).select().single();
  return mapGoal(must(res, "Creating savings goal"));
}
export async function updateGoal(userId, g) {
  const res = await supabase.from("savings_goals").update({
    name: g.name, target: g.target, target_date: g.targetDate, account_id: g.accountId, contributions: g.contributions || [],
  }).eq("id", g.id).eq("user_id", userId).select().single();
  return mapGoal(must(res, "Updating savings goal"));
}
export async function deleteGoal(userId, id) {
  const res = await supabase.from("savings_goals").delete().eq("id", id).eq("user_id", userId);
  must(res, "Deleting savings goal");
}
export async function contributeToGoal(userId, goal, amount, date, sourceAccountId) {
  const nextContributions = [...goal.contributions, { id: uid(), date, amount, accountId: sourceAccountId }];
  const ops = [
    supabase.from("savings_goals").update({ contributions: nextContributions }).eq("id", goal.id).eq("user_id", userId).select().single(),
  ];
  const needsTransfer = goal.accountId && sourceAccountId && sourceAccountId !== goal.accountId;
  if (needsTransfer) {
    ops.push(supabase.from("transactions").insert({
      user_id: userId, type: "transfer", amount, category_id: null, account_id: sourceAccountId,
      to_account_id: goal.accountId, date, notes: `Contribution to ${goal.name}`,
    }).select().single());
  }
  const results = await Promise.all(ops);
  const updated = mapGoal(must(results[0], "Recording contribution"));
  const transaction = results[1] ? mapTransaction(must(results[1], "Recording transfer transaction")) : null;
  return { goal: updated, transaction };
}

/* =========================================================================
   ASSETS
   ========================================================================= */
export async function createAsset(userId, a) {
  const res = await supabase.from("assets").insert({
    user_id: userId, name: a.name, type: a.type, current_value: a.currentValue, cost_basis: a.costBasis,
    purchase_date: a.purchaseDate, weight_grams: a.weightGrams ?? null, karat: a.karat ?? null, notes: a.notes || "",
  }).select().single();
  return mapAsset(must(res, "Creating asset"));
}
export async function updateAsset(userId, a) {
  const res = await supabase.from("assets").update({
    name: a.name, type: a.type, current_value: a.currentValue, cost_basis: a.costBasis,
    purchase_date: a.purchaseDate, weight_grams: a.weightGrams ?? null, karat: a.karat ?? null, notes: a.notes || "",
  }).eq("id", a.id).eq("user_id", userId).select().single();
  return mapAsset(must(res, "Updating asset"));
}
export async function deleteAsset(userId, id) {
  const res = await supabase.from("assets").delete().eq("id", id).eq("user_id", userId);
  must(res, "Deleting asset");
}

// Records the sale proceeds as a real income transaction, then either removes
// the asset entirely (a full sale) or shrinks its value/cost basis/weight
// proportionally to what's left (a partial sale) - so the remaining holding's
// own future gain/loss still compares against its own true remaining cost.
export async function sellAsset(userId, asset, { proceeds, fraction, date, accountId, categoryId, isFullSale }) {
  const txPromise = supabase.from("transactions").insert({
    user_id: userId, type: "income", amount: proceeds, category_id: categoryId || null, account_id: accountId,
    to_account_id: null, date, notes: `Sold ${isFullSale ? "" : "part of "}${asset.name}`,
  }).select().single();

  if (isFullSale) {
    const [assetRes, txRes] = await Promise.all([
      supabase.from("assets").delete().eq("id", asset.id).eq("user_id", userId),
      txPromise,
    ]);
    must(assetRes, "Removing sold asset");
    return { asset: null, transaction: mapTransaction(must(txRes, "Recording sale transaction")) };
  }

  const remaining = 1 - fraction;
  const updated = {
    current_value: Math.round(asset.currentValue * remaining * 100) / 100,
    cost_basis: Math.round(asset.costBasis * remaining * 100) / 100,
    weight_grams: asset.weightGrams != null ? Math.round(asset.weightGrams * remaining * 100) / 100 : null,
  };
  const [assetRes, txRes] = await Promise.all([
    supabase.from("assets").update(updated).eq("id", asset.id).eq("user_id", userId).select().single(),
    txPromise,
  ]);
  return { asset: mapAsset(must(assetRes, "Updating asset after partial sale")), transaction: mapTransaction(must(txRes, "Recording sale transaction")) };
}

/* =========================================================================
   SETTINGS
   ========================================================================= */
export async function setCurrency(userId, currency) {
  const res = await supabase.from("user_settings").update({ currency, updated_at: new Date().toISOString() }).eq("user_id", userId);
  must(res, "Updating currency");
}
export async function setTheme(userId, theme) {
  const res = await supabase.from("user_settings").update({ theme, updated_at: new Date().toISOString() }).eq("user_id", userId);
  must(res, "Updating theme");
}
export async function setRemindersEnabled(userId, enabled) {
  const res = await supabase.from("user_settings").update({ reminders_enabled: enabled, updated_at: new Date().toISOString() }).eq("user_id", userId);
  must(res, "Updating reminder preference");
}
export async function setFaceIdEnabled(userId, enabled, credentialId) {
  const res = await supabase.from("user_settings").update({ face_id_enabled: enabled, face_id_credential_id: credentialId, updated_at: new Date().toISOString() }).eq("user_id", userId);
  must(res, "Updating Face ID preference");
}
export async function setPushEnabled(userId, enabled) {
  const res = await supabase.from("user_settings").update({ push_enabled: enabled, updated_at: new Date().toISOString() }).eq("user_id", userId);
  must(res, "Updating push notification preference");
}
// Small per-user settings are kept together, in `extras`: card billing cycles, pots, the tour…
// Saves only the settings that changed, on top of what's in the database now: a second
// device that has been open since yesterday can't put its old pots back over the new ones.
// It writes only if nobody else did in between (another phone, or a bank message landing
// on the server at that moment), else it looks again.
export async function patchExtras(userId, patch) {
  for (let i = 0; i < 4; i++) {
    const now = must(await supabase.from("user_settings").select("extras, updated_at").eq("user_id", userId).single(), "Loading settings");
    const res = await supabase.from("user_settings").update({ extras: { ...(now?.extras || {}), ...patch }, updated_at: new Date().toISOString() })
      .eq("user_id", userId).eq("updated_at", now.updated_at).select("user_id");
    if (res.error && /extras/.test(res.error.message || "")) throw new Error("Run supabase/2026-12-upgrade.sql in Supabase first, then try again.");
    if (must(res, "Saving settings").length) return;
  }
  throw new Error("Saving settings failed: try once more");
}

// Your personal key: the end of the address your iPhone sends bank messages to, and what the
// widget reads with. A new one replaces the old. It isn't kept with the rest of your data on
// screen (or in an export): the pages that need it ask for it.
export async function myKey(userId) {
  const row = must(await supabase.from("user_settings").select("api_token").eq("user_id", userId).single(), "Loading your key");
  return row?.api_token || null;
}
export async function createApiToken(userId) {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const token = "ml_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const res = await supabase.from("user_settings").update({ api_token: token, updated_at: new Date().toISOString() }).eq("user_id", userId);
  if (res.error && /api_token/.test(res.error.message || "")) {
    throw new Error("Run supabase/2026-12-upgrade.sql in Supabase first, then try again.");
  }
  must(res, "Creating your key");
  return token;
}

// The drawing on a plan: its strokes, or none.
export async function loadSketch(userId, planId) {
  const row = must(await supabase.from("plan_sketches").select("strokes").eq("user_id", userId).eq("plan_id", planId).maybeSingle(), "Loading the drawing");
  return row?.strokes || [];
}
export async function saveSketch(userId, planId, strokes) {
  if (!strokes.length) return must(await supabase.from("plan_sketches").delete().eq("user_id", userId).eq("plan_id", planId), "Removing the drawing");
  return must(await supabase.from("plan_sketches").upsert({ user_id: userId, plan_id: planId, strokes, updated_at: new Date().toISOString() }, { onConflict: "user_id,plan_id" }), "Saving the drawing");
}

export async function setZakat(userId, config) {
  const res = await supabase.from("user_settings").update({ zakat: config, updated_at: new Date().toISOString() }).eq("user_id", userId);
  if (res.error && /zakat/.test(res.error.message || "")) {
    throw new Error("Zakat isn't set up in the database yet. Run supabase/2026-12-zakat.sql in Supabase, then try again.");
  }
  must(res, "Saving zakat settings");
}

export async function setEmergencyFund(userId, config) {
  const res = await supabase.from("user_settings").update({ emergency_fund: config, updated_at: new Date().toISOString() }).eq("user_id", userId);
  if (res.error && /emergency_fund/.test(res.error.message || "")) {
    throw new Error("Emergency fund isn't set up in the database yet. Run the one-line SQL from the README (emergency_fund column) in Supabase, then try again.");
  }
  must(res, "Saving emergency fund settings");
}
export async function setFxOverrides(userId, fxOverrides) {
  const res = await supabase.from("user_settings").update({ fx_overrides: fxOverrides, updated_at: new Date().toISOString() }).eq("user_id", userId);
  must(res, "Updating exchange rate overrides");
}

/* =========================================================================
   BULK OPERATIONS — clear all, load sample data, import a JSON export.
   ========================================================================= */
const DATA_TABLES = ["transactions", "recurring_payments", "installments", "debts", "budgets", "savings_goals", "assets", "accounts"];

async function wipeDataTables(userId) {
  for (const table of DATA_TABLES) {
    const res = await supabase.from(table).delete().eq("user_id", userId);
    if (res.error) throw new Error(`Clearing ${table} failed: ${res.error.message}`);
  }
}

export async function clearAllData(userId) {
  await wipeDataTables(userId);
  // Categories reset to just the defaults, same as the original "clear all" behavior.
  const resCat = await supabase.from("categories").delete().eq("user_id", userId);
  if (resCat.error) throw new Error("Clearing categories failed: " + resCat.error.message);
  await ensureDefaultCategories(userId);
  return fetchAllData(userId);
}

// Rebuilds the same realistic sample dataset as the original artifact,
// but as real inserted rows with server-assigned ids and foreign keys.
export async function seedDemoData(userId) {
  await wipeDataTables(userId);
  const resCat = await supabase.from("categories").delete().eq("user_id", userId);
  if (resCat.error) throw new Error("Resetting categories failed: " + resCat.error.message);
  await ensureDefaultCategories(userId);

  const catRes = await supabase.from("categories").select("id, name").eq("user_id", userId);
  if (catRes.error) throw new Error("Loading categories failed: " + catRes.error.message);
  const catByName = Object.fromEntries(catRes.data.map((c) => [c.name, c.id]));

  const today = todayISO();
  const accRows = [
    { user_id: userId, name: "Main Bank", type: "bank", initial_balance: 8000, status: "active" },
    { user_id: userId, name: "Cash Wallet", type: "cash", initial_balance: 600, status: "active" },
    { user_id: userId, name: "Credit Card", type: "credit", initial_balance: 0, status: "active" },
    { user_id: userId, name: "Savings Account", type: "savings", initial_balance: 12000, status: "active" },
  ];
  const accInserted = must(await supabase.from("accounts").insert(accRows).select(), "Seeding accounts");
  const acc = {
    bank: accInserted.find((a) => a.name === "Main Bank").id,
    cash: accInserted.find((a) => a.name === "Cash Wallet").id,
    credit: accInserted.find((a) => a.name === "Credit Card").id,
    savings: accInserted.find((a) => a.name === "Savings Account").id,
  };

  const tx = [];
  const pushTx = (daysAgo, type, amount, catName, accountId, notes, toAccountId) => {
    tx.push({
      user_id: userId, type, amount: Math.round(amount * 100) / 100, category_id: catByName[catName] || null,
      account_id: accountId, to_account_id: toAccountId || null, date: addDaysISO(today, -daysAgo), notes: notes || "",
    });
  };
  pushTx(62, "income", 15000, "Salary", acc.bank, "Monthly salary");
  pushTx(58, "expense", 1400, "Housing", acc.bank, "Rent");
  pushTx(55, "expense", 320, "Groceries", acc.cash, "Weekly groceries");
  pushTx(50, "expense", 180, "Fuel", acc.credit, "Fuel top-up");
  pushTx(47, "expense", 95, "Restaurants", acc.cash, "Dinner out");
  pushTx(44, "expense", 60, "Coffee", acc.cash, "Coffee runs");
  pushTx(40, "expense", 250, "Shopping", acc.credit, "Clothes");
  pushTx(35, "expense", 150, "Entertainment", acc.credit, "Cinema + streaming");
  pushTx(30, "transfer", 1000, null, acc.bank, "Move to cash", acc.cash);
  pushTx(32, "expense", 500, "Debt Payment", acc.bank, "iPhone installment #5");
  pushTx(20, "expense", 40, "Healthcare", acc.cash, "Pharmacy");
  pushTx(31, "income", 15000, "Salary", acc.bank, "Monthly salary");
  pushTx(28, "expense", 1400, "Housing", acc.bank, "Rent");
  pushTx(25, "expense", 300, "Groceries", acc.cash, "Groceries");
  pushTx(22, "expense", 210, "Fuel", acc.credit, "Fuel top-up");
  pushTx(19, "expense", 130, "Restaurants", acc.cash, "Family dinner");
  pushTx(16, "expense", 75, "Coffee", acc.cash, "Coffee runs");
  pushTx(14, "expense", 400, "Shopping", acc.credit, "Electronics accessory");
  pushTx(12, "expense", 50, "Entertainment", acc.credit, "Streaming");
  pushTx(10, "expense", 500, "Debt Payment", acc.bank, "iPhone installment #6");
  pushTx(8, "expense", 90, "Personal", acc.cash, "Grooming");
  pushTx(5, "expense", 60, "Bills", acc.bank, "Mobile top-up");
  pushTx(3, "expense", 45, "Coffee", acc.cash, "Coffee runs");
  pushTx(1, "expense", 120, "Groceries", acc.cash, "Groceries");
  must(await supabase.from("transactions").insert(tx), "Seeding transactions");

  const recurringRows = [
    { user_id: userId, name: "Netflix", amount: 50, frequency: "monthly", start_date: addMonthsISO(today, -3).slice(0, 8) + "10", category_id: catByName["Subscriptions"], account_id: acc.credit, active: true, commitment_type: "subscription", posted_dates: [] },
    { user_id: userId, name: "Internet", amount: 300, frequency: "monthly", start_date: addMonthsISO(today, -3).slice(0, 8) + "20", category_id: catByName["Bills"], account_id: acc.bank, active: true, commitment_type: "bill", posted_dates: [] },
    { user_id: userId, name: "Rent", amount: 1400, frequency: "monthly", start_date: addMonthsISO(today, -3).slice(0, 8) + "01", category_id: catByName["Housing"], account_id: acc.bank, active: true, commitment_type: "fixed", posted_dates: [addMonthsISO(today, -2).slice(0, 8) + "01", addMonthsISO(today, -1).slice(0, 8) + "01"] },
    { user_id: userId, name: "Gym Membership", amount: 120, frequency: "monthly", start_date: addMonthsISO(today, -2).slice(0, 8) + "05", category_id: catByName["Personal"], account_id: acc.credit, active: true, commitment_type: "subscription", posted_dates: [] },
  ];
  must(await supabase.from("recurring_payments").insert(recurringRows), "Seeding recurring payments");

  const instStart = addMonthsISO(today, -6);
  const instPayments = Array.from({ length: 6 }).map((_, i) => ({ id: uid(), date: addMonthsISO(instStart, i + 1), amount: 500 }));
  must(await supabase.from("installments").insert([{
    user_id: userId, name: "iPhone 15", total_amount: 6000, monthly_payment: 500, number_of_payments: 12,
    start_date: instStart, account_id: acc.bank, category_id: catByName["Debt Payment"], payments: instPayments,
  }]), "Seeding installments");

  must(await supabase.from("debts").insert([
    { user_id: userId, direction: "owe", person: "Ahmed", amount: 2000, date: addDaysISO(today, -40), due_date: addDaysISO(today, 20), notes: "Borrowed for car repair", status: "open", payments: [{ id: uid(), date: addDaysISO(today, -10), amount: 500, accountId: acc.bank }] },
    { user_id: userId, direction: "owed", person: "Mohamed", amount: 3000, date: addDaysISO(today, -25), due_date: addDaysISO(today, 35), notes: "Lent for laptop purchase", status: "open", payments: [{ id: uid(), date: addDaysISO(today, -5), amount: 1000, accountId: acc.bank }] },
  ]), "Seeding debts");

  must(await supabase.from("budgets").insert([
    { user_id: userId, category_id: catByName["Food"], amount: 900 },
    { user_id: userId, category_id: catByName["Groceries"], amount: 1100 },
    { user_id: userId, category_id: catByName["Fuel"], amount: 800 },
    { user_id: userId, category_id: catByName["Restaurants"], amount: 400 },
    { user_id: userId, category_id: catByName["Shopping"], amount: 500 },
    { user_id: userId, category_id: catByName["Entertainment"], amount: 250 },
  ]), "Seeding budgets");

  must(await supabase.from("savings_goals").insert([
    { user_id: userId, name: "New Car", target: 100000, target_date: addMonthsISO(today, 18), account_id: acc.savings, contributions: [{ id: uid(), date: addDaysISO(today, -55), amount: 5000, accountId: acc.bank }, { id: uid(), date: addDaysISO(today, -25), amount: 5000, accountId: acc.bank }] },
    { user_id: userId, name: "Emergency Fund", target: 20000, target_date: addMonthsISO(today, 10), account_id: acc.savings, contributions: [{ id: uid(), date: addDaysISO(today, -30), amount: 2000, accountId: acc.bank }] },
  ]), "Seeding savings goals");

  must(await supabase.from("assets").insert([
    { user_id: userId, name: "Gold bars (100g)", type: "gold", current_value: 26000, cost_basis: 21000, purchase_date: addMonthsISO(today, -14), notes: "" },
    { user_id: userId, name: "Apartment — Jeddah", type: "property", current_value: 620000, cost_basis: 540000, purchase_date: addMonthsISO(today, -30), notes: "Rented out" },
    { user_id: userId, name: "Tadawul index fund", type: "stocks", current_value: 18500, cost_basis: 20000, purchase_date: addMonthsISO(today, -8), notes: "" },
  ]), "Seeding assets");

  return fetchAllData(userId);
}

// Import a previously exported JSON file: wipes current data, then
// re-inserts everything from the file, remapping old ids to new
// server-assigned ids so foreign keys stay consistent.
export async function replaceAllData(userId, parsed) {
  await wipeDataTables(userId);
  const resCat = await supabase.from("categories").delete().eq("user_id", userId);
  if (resCat.error) throw new Error("Clearing categories failed: " + resCat.error.message);

  const catIdMap = {};
  if (Array.isArray(parsed.categories) && parsed.categories.length > 0) {
    const rows = parsed.categories.map((c) => ({ user_id: userId, name: c.name, type: c.type, icon: c.icon || "Tag", core: !!c.core }));
    const inserted = must(await supabase.from("categories").insert(rows).select(), "Importing categories");
    parsed.categories.forEach((c, i) => { catIdMap[c.id] = inserted[i].id; });
  } else {
    await ensureDefaultCategories(userId);
  }

  const accIdMap = {};
  if (Array.isArray(parsed.accounts) && parsed.accounts.length > 0) {
    const rows = parsed.accounts.map((a) => ({ user_id: userId, name: a.name, type: a.type, initial_balance: a.initialBalance || 0, status: a.status || "active" }));
    const inserted = must(await supabase.from("accounts").insert(rows).select(), "Importing accounts");
    parsed.accounts.forEach((a, i) => { accIdMap[a.id] = inserted[i].id; });
  }

  if (Array.isArray(parsed.transactions) && parsed.transactions.length > 0) {
    const linked = parsed.transactions.some((t) => t.feeFor), ids = {}; // a transfer and its fee stay together
    if (linked) for (const t of parsed.transactions) ids[t.id] = crypto.randomUUID();
    const rows = parsed.transactions.map((t) => ({
      ...(linked ? { id: ids[t.id], fee_for: ids[t.feeFor] || null } : {}),
      user_id: userId, type: t.type, amount: t.amount, category_id: catIdMap[t.categoryId] || null,
      account_id: accIdMap[t.accountId], to_account_id: t.toAccountId ? accIdMap[t.toAccountId] : null,
      date: t.date, notes: t.notes || "",
    })).filter((r) => r.account_id); // drop rows whose account wasn't in the file
    if (rows.length) must(await supabase.from("transactions").insert(rows), "Importing transactions");
  }

  if (Array.isArray(parsed.recurringPayments) && parsed.recurringPayments.length > 0) {
    const rows = parsed.recurringPayments.map((r) => ({
      user_id: userId, name: r.name, commitment_type: r.commitmentType || "subscription", amount: r.amount, frequency: r.frequency,
      start_date: r.startDate, end_date: r.endDate || null, category_id: catIdMap[r.categoryId] || null,
      account_id: accIdMap[r.accountId] || null, active: r.active !== false, posted_dates: r.postedDates || [],
    }));
    must(await supabase.from("recurring_payments").insert(rows), "Importing recurring payments");
  }

  if (Array.isArray(parsed.installments) && parsed.installments.length > 0) {
    const rows = parsed.installments.map((i) => ({
      user_id: userId, name: i.name, total_amount: i.totalAmount, monthly_payment: i.monthlyPayment,
      number_of_payments: i.numberOfPayments, start_date: i.startDate, category_id: catIdMap[i.categoryId] || null,
      account_id: accIdMap[i.accountId] || null, payments: i.payments || [],
    }));
    must(await supabase.from("installments").insert(rows), "Importing installments");
  }

  if (Array.isArray(parsed.debts) && parsed.debts.length > 0) {
    const rows = parsed.debts.map((d) => ({
      user_id: userId, direction: d.direction, person: d.person, amount: d.amount, date: d.date,
      due_date: d.dueDate || null, notes: d.notes || "", status: d.status || "open",
      payments: (d.payments || []).map((p) => ({ ...p, accountId: accIdMap[p.accountId] || p.accountId })),
    }));
    must(await supabase.from("debts").insert(rows), "Importing debts");
  }

  if (Array.isArray(parsed.budgets) && parsed.budgets.length > 0) {
    const rows = parsed.budgets.map((b) => ({ user_id: userId, category_id: catIdMap[b.categoryId], amount: b.amount })).filter((r) => r.category_id);
    if (rows.length) must(await supabase.from("budgets").insert(rows), "Importing budgets");
  }

  if (Array.isArray(parsed.savingsGoals) && parsed.savingsGoals.length > 0) {
    const rows = parsed.savingsGoals.map((g) => ({
      user_id: userId, name: g.name, target: g.target, target_date: g.targetDate || null, account_id: accIdMap[g.accountId] || null,
      contributions: (g.contributions || []).map((c) => ({ ...c, accountId: accIdMap[c.accountId] || c.accountId })),
    }));
    must(await supabase.from("savings_goals").insert(rows), "Importing savings goals");
  }

  if (Array.isArray(parsed.assets) && parsed.assets.length > 0) {
    const rows = parsed.assets.map((a) => ({
      user_id: userId, name: a.name, type: a.type, current_value: a.currentValue, cost_basis: a.costBasis || 0,
      purchase_date: a.purchaseDate || null, notes: a.notes || "",
    }));
    must(await supabase.from("assets").insert(rows), "Importing assets");
  }

  if (parsed.meta?.currency) await setCurrency(userId, parsed.meta.currency);

  return fetchAllData(userId);
}
/* =========================================================================
   SHARED ACCOUNTS — e.g. Israa shares her "home money" accounts with Ahmed.
   He can only read them. Needs supabase/2026-12-shared-accounts.sql.
   ========================================================================= */
export async function shareAccount(accountId, email, ownerName) {
  const res = await supabase.rpc("share_account_with", { p_account: accountId, p_email: email, p_name: ownerName || null });
  if (res.error) throw new Error(/function|schema cache/i.test(res.error.message) ? "Run the shared-accounts SQL in Supabase first." : res.error.message);
  return res.data;
}
// Put money into an account someone shares with you; returns the new row's id (it's theirs).
export async function sendToShared(accountId, amount, date, note) {
  const res = await supabase.rpc("send_to_shared", { p_account: accountId, p_amount: amount, p_date: date, p_note: note || "" });
  if (res.error) throw new Error(/function|schema cache/i.test(res.error.message) ? "Run part 2 of the shared-accounts SQL in Supabase first." : res.error.message);
  return res.data;
}
// Move a payment on an account shared with you to another of its owner's categories. Works only
// while the owner has "Can fix categories" on for that account; nothing else can be changed.
export async function fixSharedCategory(txId, categoryId) {
  const res = await supabase.rpc("fix_shared_category", { p_tx: txId, p_category: categoryId });
  if (res.error) throw new Error(res.error.message);
}
export async function setShareCanFix(shareId, on) {
  must(await supabase.from("account_shares").update({ can_fix: !!on }).eq("id", shareId).select().single(), "Saving");
}
export async function unshareAccount(shareId) {
  must(await supabase.from("account_shares").delete().eq("id", shareId), "Stopping the share");
}
// { mine: shares I made, withMe: shares to me, accounts, categories, transactions } — null if the SQL isn't run yet.
export async function fetchShared(userId) {
  const sh = await supabase.from("account_shares").select("*").order("created_at");
  if (sh.error) return null;
  const mine = sh.data.filter((x) => x.owner_id === userId);
  const withMe = sh.data.filter((x) => x.viewer_id === userId);
  if (!withMe.length) return { mine, withMe, accounts: [], categories: [], transactions: [] };
  const ids = withMe.map((x) => x.account_id), owners = [...new Set(withMe.map((x) => x.owner_id))];
  const list = ids.map((i) => `"${i}"`).join(",");
  const [acc, cats, txs] = await Promise.all([
    supabase.from("accounts").select("*").in("id", ids),
    supabase.from("categories").select("*").in("user_id", owners),
    every((o) => supabase.from("transactions").select("*", o).or(`account_id.in.(${list}),to_account_id.in.(${list})`).order("date", { ascending: false }).order("id")),
  ]);
  return {
    mine, withMe,
    accounts: (acc.data || []).map((r) => ({ ...mapAccount(r), ownerId: r.user_id })),
    categories: (cats.data || []).map(mapCategory),
    transactions: (txs.data || []).map(mapTransaction),
  };
}
