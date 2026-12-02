"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowRightLeft,
  ArrowUpRight,
  Building2,
  Calendar,
  ChevronDown,
  FilterX,
  Folder,
  Pencil,
  PiggyBank,
  Plus,
  X,
} from "lucide-react";
import {
  useMoneyData,
  fmtMoney,
  accountBalance,
  ACCOUNT_TYPES,
  type Txn,
  type SavingsGoal,
  type Account,
} from "@/lib/data/domains/money";
import { Card, ProgressBar, SectionTitle } from "@/components/ui/primitives";
import { TxnForm } from "@/components/forms/TxnForm";
import { AccountModal, ACCOUNT_THEMES, AccountIcon } from "@/components/forms/AccountModal";
import { Modal, Field, FormFooter, inputCls } from "@/components/ui/Modal";
import { Hydrate } from "@/lib/hydration";
import { fromISO, relLabel, todayISO } from "@/lib/date";
import { cn } from "@/lib/utils";

type MoneyTab = "expense" | "income" | "transfer";
type GroupView = "category" | "day";

const ALL_CURRENCIES = (
  typeof Intl !== "undefined" && Intl.supportedValuesOf
    ? Intl.supportedValuesOf("currency")
    : ["USD", "EUR", "GBP", "CAD", "AUD", "JPY"]
).filter((c) => c !== "DZD");

function getFlagEmoji(currencyCode: string) {
  if (currencyCode.startsWith("X")) return "🌍";
  const countryCode = currencyCode.substring(0, 2);
  const codePoints = countryCode
    .toUpperCase()
    .split("")
    .map((char) => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

function getCurrencyLabel(currency: string) {
  const flag = getFlagEmoji(currency);
  try {
    const parts = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      currencyDisplay: "symbol",
    }).formatToParts(0);
    const symbol = parts.find((x) => x.type === "currency")?.value;
    const suffix = symbol && symbol !== currency ? ` (${symbol})` : "";
    return `${flag} ${currency}${suffix}`;
  } catch {
    return `${flag} ${currency}`;
  }
}

function formatMultiCurrencyBalance(
  accounts: Account[],
  transactions: Txn[],
  defaultCurrency: string,
): string {
  const totals = new Map<string, number>();
  if (accounts.length === 0) {
    totals.set(
      defaultCurrency,
      transactions.reduce((sum, txn) => sum + (txn.amount || 0), 0),
    );
  } else {
    for (const account of accounts) {
      const code = account.currency || defaultCurrency;
      totals.set(code, (totals.get(code) || 0) + accountBalance(account, transactions));
    }
  }
  return [...totals.entries()]
    .filter(([, amount]) => amount !== 0 || totals.size === 1)
    .map(([code, amount]) => fmtMoney(amount, code))
    .join(" · ");
}

function formatMonthShort(monthKey: string): { month: string; year: string } {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(y, (m || 1) - 1, 1);
  return {
    month: d.toLocaleDateString("en-US", { month: "short" }),
    year: String(y),
  };
}

function formatMonthFull(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(y, (m || 1) - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

function formatDayHeader(iso: string): string {
  const rel = relLabel(iso);
  const full = fromISO(iso).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  if (rel === "Today" || rel === "Yesterday") return `${rel} · ${full}`;
  return full;
}

function daysElapsedInMonth(monthKey: string, today: string): number {
  const [y, m] = monthKey.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  if (monthKey === today.slice(0, 7)) {
    return Math.max(1, Number(today.slice(8, 10)) || 1);
  }
  return daysInMonth;
}

export default function MoneyPage() {
  const {
    accounts,
    transactions,
    savings,
    expenseCategories,
    incomeCategories,
    currency,
    setCurrency,
    addTxn,
    addToSavings,
    addCategory,
    deleteCategory,
  } = useMoneyData();

  const today = todayISO();
  const currentMonthKey = today.slice(0, 7);

  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);
  const [extraMonths, setExtraMonths] = useState<string[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<MoneyTab>("expense");
  const [groupView, setGroupView] = useState<GroupView>("category");
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  // Custom category creator
  const [addingCat, setAddingCat] = useState(false);
  const [newCatInput, setNewCatInput] = useState("");

  // Inline quick-log bar
  const [qAmount, setQAmount] = useState("");
  const [qCategory, setQCategory] = useState("");
  const [qLabel, setQLabel] = useState("");
  const [qAccountId, setQAccountId] = useState("");
  const qAmountRef = useRef<HTMLInputElement>(null);

  // Modals
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Txn | undefined>();
  const [savingsModal, setSavingsModal] = useState<SavingsGoal | "new" | undefined>();
  const [accountModal, setAccountModal] = useState<Account | "new" | undefined>();
  const [quickDepositId, setQuickDepositId] = useState<string | null>(null);
  const [quickDepositAmt, setQuickDepositAmt] = useState("");

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId);
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const activeCurrency = selectedAccount?.currency || currency;

  const netWorthDisplay = useMemo(
    () => formatMultiCurrencyBalance(accounts, transactions, currency),
    [accounts, transactions, currency],
  );

  // Transactions scoped by selected account (excluding Opening balance)
  const accountScopedTxns = useMemo(
    () =>
      transactions
        .filter((x) => x.label !== "Opening balance")
        .filter((t) =>
          selectedAccountId
            ? t.accountId === selectedAccountId || t.transferAccountId === selectedAccountId
            : true,
        ),
    [transactions, selectedAccountId],
  );

  // Build clickable Months Shelf (current month + every month with transactions + user-picked months)
  const monthCards = useMemo(() => {
    const map = new Map<string, { income: number; spent: number; count: number }>();
    map.set(currentMonthKey, { income: 0, spent: 0, count: 0 });
    for (const m of extraMonths) {
      if (!map.has(m)) map.set(m, { income: 0, spent: 0, count: 0 });
    }
    if (!map.has(selectedMonth)) {
      map.set(selectedMonth, { income: 0, spent: 0, count: 0 });
    }

    for (const t of accountScopedTxns) {
      const mKey = t.date.slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(mKey)) continue;
      const entry = map.get(mKey) ?? { income: 0, spent: 0, count: 0 };
      entry.count += 1;
      if (!t.transferAccountId) {
        if (t.amount >= 0) entry.income += t.amount;
        else entry.spent += Math.abs(t.amount);
      }
      map.set(mKey, entry);
    }

    return [...map.entries()]
      .sort(([a], [b]) => (a > b ? -1 : 1))
      .map(([key, stats]) => ({ key, ...stats }));
  }, [accountScopedTxns, currentMonthKey, extraMonths, selectedMonth]);

  // Transactions inside the chosen month
  const monthTxns = useMemo(
    () => accountScopedTxns.filter((t) => t.date.startsWith(selectedMonth)),
    [accountScopedTxns, selectedMonth],
  );

  // Monthly totals
  const monthStats = useMemo(() => {
    let income = 0;
    let spent = 0;
    let incomeCount = 0;
    let spentCount = 0;
    let transferCount = 0;

    for (const t of monthTxns) {
      if (t.transferAccountId) {
        transferCount += 1;
        continue;
      }
      if (t.amount >= 0) {
        income += t.amount;
        incomeCount += 1;
      } else {
        spent += Math.abs(t.amount);
        spentCount += 1;
      }
    }

    const days = daysElapsedInMonth(selectedMonth, today);
    const dailyAvg = spent > 0 ? Math.round((spent / days) * 100) / 100 : 0;
    const remaining = income - spent;
    const saveRate = income > 0 ? Math.round((remaining / income) * 100) : null;

    return { income, spent, incomeCount, spentCount, transferCount, dailyAvg, remaining, saveRate };
  }, [monthTxns, selectedMonth, today]);

  // Active tab's transactions inside the selected month
  const tabTxns = useMemo(() => {
    return monthTxns
      .filter((t) => {
        const isTransfer = Boolean(t.transferAccountId);
        if (activeTab === "transfer") return isTransfer;
        if (isTransfer) return false;
        return activeTab === "income" ? t.amount >= 0 : t.amount < 0;
      })
      .sort((a, b) => (a.date > b.date ? -1 : 1));
  }, [monthTxns, activeTab]);

  // Tab total for percentage bars
  const tabTotal = useMemo(
    () => tabTxns.reduce((sum, t) => sum + Math.abs(t.amount), 0),
    [tabTxns],
  );

  // Grouped by Category Folders (for chosen month + active tab)
  const categoryFolders = useMemo(() => {
    const groups = new Map<string, { name: string; total: number; items: Txn[] }>();
    for (const t of tabTxns) {
      const name = (t.tag || "Uncategorized").trim() || "Uncategorized";
      const key = name.toLowerCase();
      const entry = groups.get(key) ?? { name, total: 0, items: [] };
      entry.total += Math.abs(t.amount);
      entry.items.push(t);
      groups.set(key, entry);
    }
    return [...groups.values()]
      .map((g) => ({
        ...g,
        pct: tabTotal > 0 ? Math.round((g.total / tabTotal) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [tabTxns, tabTotal]);

  // Grouped by Day (for chosen month + active tab)
  const dayFolders = useMemo(() => {
    const groups = new Map<string, { date: string; total: number; items: Txn[] }>();
    for (const t of tabTxns) {
      const entry = groups.get(t.date) ?? { date: t.date, total: 0, items: [] };
      entry.total += Math.abs(t.amount);
      entry.items.push(t);
      groups.set(t.date, entry);
    }
    return [...groups.values()].sort((a, b) => (a.date > b.date ? -1 : 1));
  }, [tabTxns]);

  const currentUserCategories = activeTab === "income" ? incomeCategories : expenseCategories;

  const totalSavedInGoals = useMemo(
    () => savings.reduce((s, g) => s + (g.current || 0), 0),
    [savings],
  );

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCatInput.trim();
    if (!clean || activeTab === "transfer") return;
    await addCategory(activeTab, clean);
    setQCategory(clean);
    setNewCatInput("");
    setAddingCat(false);
  };

  const handleQuickLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTab === "transfer") return;
    const num = Number(qAmount);
    if (!Number.isFinite(num) || num <= 0) return;

    const targetDate = selectedMonth === currentMonthKey ? today : `${selectedMonth}-01`;
    const chosenAccountId = qAccountId || selectedAccountId || accounts[0]?.id || undefined;
    const chosenCategory = qCategory.trim() || "Uncategorized";

    await addTxn({
      label: qLabel.trim() || chosenCategory,
      amount: activeTab === "expense" ? -num : num,
      tag: chosenCategory,
      date: targetDate,
      accountId: chosenAccountId,
    });
    setQAmount("");
    setQLabel("");
    qAmountRef.current?.focus();
  };

  const toggleGroup = (key: string) =>
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));

  const renderTxnRow = (x: Txn, showDate: boolean) => {
    const isTransfer = Boolean(x.transferAccountId);
    const fromAcc = x.accountId ? accountMap.get(x.accountId) : undefined;
    const toAcc = x.transferAccountId ? accountMap.get(x.transferAccountId) : undefined;
    const txnCurrency = fromAcc?.currency || currency;

    return (
      <div key={x.id} className="group flex items-center gap-3 py-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {isTransfer && <ArrowRightLeft className="h-3.5 w-3.5 shrink-0 text-accent" />}
            <p className="truncate text-[13.5px] font-medium text-text">{x.label}</p>
          </div>
          <p className="mt-0.5 text-[11px] text-faint">
            {showDate && relLabel(x.date)}
            {showDate && (fromAcc || toAcc) ? " · " : ""}
            {!showDate && !isTransfer && x.tag ? `${x.tag}` : ""}
            {!showDate && !isTransfer && x.tag && fromAcc ? " · " : ""}
            {fromAcc && !toAcc && fromAcc.name}
            {fromAcc && toAcc && `${fromAcc.name} → ${toAcc.name}`}
          </p>
        </div>

        <span
          className="tabular text-[13.5px] font-semibold"
          style={{
            color: isTransfer
              ? "var(--accent)"
              : x.amount >= 0
              ? "var(--success)"
              : "var(--text)",
          }}
        >
          {isTransfer ? "" : x.amount >= 0 ? "+" : ""}
          {fmtMoney(x.amount, txnCurrency)}
        </span>

        <button
          onClick={() => setEditing(x)}
          aria-label="Edit transaction"
          className="grid h-6 w-6 place-items-center rounded-md text-faint opacity-70 transition-opacity hover:bg-surface-2 hover:text-muted sm:opacity-0 sm:group-hover:opacity-100"
        >
          <Pencil className="h-3 w-3" />
        </button>
      </div>
    );
  };

  return (
    <Hydrate>
      <div className="space-y-5 pb-12">
        {/* TOP ACTIONS + ACCOUNTS */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                Accounts
              </h2>
              {selectedAccountId && (
                <button
                  onClick={() => setSelectedAccountId(null)}
                  className="flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-accent hover:bg-surface-hover"
                >
                  <FilterX className="h-3 w-3" /> All accounts
                </button>
              )}
              <button
                onClick={() => setAccountModal("new")}
                className="flex items-center gap-1 text-[11.5px] font-medium text-muted hover:text-text"
              >
                <Plus className="h-3 w-3" /> Add
              </button>
            </div>

            <div className="flex items-center gap-2">
              <select
                className="cursor-pointer rounded-lg border border-border/60 bg-surface-2/80 px-2.5 py-1 text-xs font-medium text-muted outline-none"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                title="Currency"
                aria-label="Display currency"
              >
                {currency !== "DA" && !ALL_CURRENCIES.includes(currency) && (
                  <option value={currency}>{currency}</option>
                )}
                <option value="DA">DZD (DA)</option>
                {ALL_CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {getCurrencyLabel(c)}
                  </option>
                ))}
              </select>
              <button
                onClick={() => setCreating(true)}
                className="btn-hero flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-semibold"
              >
                <Plus className="h-3.5 w-3.5" /> Log
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => setSelectedAccountId(null)}
              className={cn(
                "group relative flex flex-col justify-between overflow-hidden rounded-[18px] border p-4 text-left transition-all",
                selectedAccountId === null
                  ? "border-accent bg-surface ring-1 ring-accent/40"
                  : "border-border bg-surface hover:border-border-strong",
              )}
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Total Balance
                </span>
                <Building2 className="h-4 w-4 text-faint" />
              </div>
              <p className="mt-3 text-xl font-bold text-text tabular">{netWorthDisplay}</p>
            </button>

            {accounts.map((acc) => {
              const isSelected = selectedAccountId === acc.id;
              const theme = ACCOUNT_THEMES.find((t) => t.id === acc.color) || ACCOUNT_THEMES[0];
              const accBal = accountBalance(acc, transactions);
              const accCurr = acc.currency || currency;
              const typeLabel = ACCOUNT_TYPES.find((t) => t.type === acc.type)?.label || "Account";

              return (
                <div
                  key={acc.id}
                  onClick={() => setSelectedAccountId(isSelected ? null : acc.id)}
                  className={cn(
                    "group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-[18px] border p-4 text-white transition-all shadow-sm bg-gradient-to-br",
                    theme.bg,
                    theme.border,
                    isSelected ? "ring-2 ring-white/90" : "hover:brightness-105",
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider opacity-80">
                      {typeLabel}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAccountModal(acc);
                        }}
                        aria-label="Edit account"
                        className="grid h-6 w-6 place-items-center rounded-md bg-black/20 text-white/80 opacity-0 transition-opacity hover:bg-black/40 hover:text-white group-hover:opacity-100"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <AccountIcon name={acc.icon} className="h-3.5 w-3.5 text-white/90" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <h3 className="truncate text-xs font-medium text-white/85">{acc.name}</h3>
                    <p className="mt-0.5 text-lg font-bold tabular text-white">
                      {fmtMoney(accBal, accCurr)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* MONTHS SHELF — Pick a month to inspect its organized Expenses & Income */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
              Months
            </h2>
            <label className="relative flex cursor-pointer items-center gap-1 rounded-full border border-dashed border-border px-2.5 py-0.5 text-[11px] font-medium text-faint transition-colors hover:border-border-strong hover:text-text">
              <Calendar className="h-3 w-3" />
              <span>Pick month</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) return;
                  setSelectedMonth(val);
                  setExtraMonths((prev) => (prev.includes(val) ? prev : [...prev, val]));
                }}
                aria-label="Jump to month"
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            </label>
          </div>

          <div className="flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none]">
            {monthCards.map((m) => {
              const { month, year } = formatMonthShort(m.key);
              const active = selectedMonth === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setSelectedMonth(m.key)}
                  className={cn(
                    "flex min-w-[126px] shrink-0 flex-col justify-between rounded-[16px] border px-3.5 py-2.5 text-left transition-all",
                    active
                      ? "border-accent bg-surface ring-1 ring-accent/40"
                      : "border-border bg-surface/60 hover:border-border-strong hover:bg-surface",
                  )}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-[14px] font-semibold text-text">
                      {month}
                    </span>
                    <span className="text-[10.5px] tabular text-faint">{year}</span>
                  </div>
                  <div className="mt-2 space-y-0.5 text-[11px] tabular">
                    {m.count === 0 ? (
                      <span className="text-faint">Empty</span>
                    ) : (
                      <>
                        {m.income > 0 && (
                          <div className="font-medium text-success">
                            +{fmtMoney(m.income, activeCurrency)}
                          </div>
                        )}
                        {m.spent > 0 && (
                          <div className="font-medium text-muted">
                            −{fmtMoney(m.spent, activeCurrency)}
                          </div>
                        )}
                        {m.income === 0 && m.spent === 0 && (
                          <span className="text-faint">{m.count} transfer</span>
                        )}
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* SELECTED MONTH WORKSPACE */}
        <div className="space-y-4">
          {/* 3 Monthly Summary Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card className="p-4">
              <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-faint">
                <span>Income · {formatMonthShort(selectedMonth).month}</span>
                <ArrowDownLeft className="h-3.5 w-3.5 text-success" />
              </div>
              <p className="mt-1.5 font-display text-2xl font-bold tabular text-success">
                +{fmtMoney(monthStats.income, activeCurrency)}
              </p>
              <p className="mt-0.5 text-[11px] text-faint tabular">
                {monthStats.incomeCount} {monthStats.incomeCount === 1 ? "entry" : "entries"}
              </p>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-faint">
                <span>Spent · {formatMonthShort(selectedMonth).month}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-danger" />
              </div>
              <p className="mt-1.5 font-display text-2xl font-bold tabular text-text">
                {fmtMoney(monthStats.spent, activeCurrency)}
              </p>
              <p className="mt-0.5 text-[11px] text-faint tabular">
                {fmtMoney(monthStats.dailyAvg, activeCurrency)} / day avg
              </p>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-faint">
                <span>{monthStats.remaining >= 0 ? "Leftover" : "Overspent"}</span>
                <PiggyBank className="h-3.5 w-3.5 text-accent" />
              </div>
              <p
                className={cn(
                  "mt-1.5 font-display text-2xl font-bold tabular",
                  monthStats.remaining >= 0 ? "text-text" : "text-danger",
                )}
              >
                {monthStats.remaining >= 0 ? "+" : ""}
                {fmtMoney(monthStats.remaining, activeCurrency)}
              </p>
              <p className="mt-0.5 text-[11px] text-faint tabular">
                {monthStats.saveRate !== null
                  ? `${monthStats.saveRate}% saved`
                  : totalSavedInGoals > 0
                  ? `${fmtMoney(totalSavedInGoals, currency)} in buckets`
                  : "No income logged"}
              </p>
            </Card>
          </div>

          {/* Month Organizer Card: Expenses | Income | Transfers + Custom Categories + Folders */}
          <Card className="p-4 sm:p-5 space-y-4">
            {/* Tabs + Group-by Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border/70 pb-3">
              <div className="flex items-center gap-4">
                {(
                  [
                    { id: "expense", label: "Expenses", count: monthStats.spentCount },
                    { id: "income", label: "Income", count: monthStats.incomeCount },
                    ...(monthStats.transferCount > 0
                      ? [{ id: "transfer" as const, label: "Transfers", count: monthStats.transferCount }]
                      : []),
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(t.id);
                      setQCategory("");
                      setAddingCat(false);
                    }}
                    className={cn(
                      "flex items-center gap-1.5 text-[13.5px] font-semibold transition-colors",
                      activeTab === t.id ? "text-text" : "text-faint hover:text-muted",
                    )}
                  >
                    {t.label}
                    {t.count > 0 && (
                      <span className="rounded-full bg-surface-2 px-1.5 py-0.5 text-[10.5px] tabular text-muted">
                        {t.count}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-surface-2 p-0.5">
                <button
                  type="button"
                  onClick={() => setGroupView("category")}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                    groupView === "category" ? "bg-surface text-text shadow-xs" : "text-muted hover:text-text",
                  )}
                >
                  By category
                </button>
                <button
                  type="button"
                  onClick={() => setGroupView("day")}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                    groupView === "day" ? "bg-surface text-text shadow-xs" : "text-muted hover:text-text",
                  )}
                >
                  By day
                </button>
              </div>
            </div>

            {/* User's Own Custom Categories Bar (Expenses / Income) */}
            {activeTab !== "transfer" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] font-medium text-faint">Categories:</span>
                  {currentUserCategories.map((cat) => {
                    const selected = qCategory.toLowerCase() === cat.toLowerCase();
                    return (
                      <span
                        key={cat}
                        className={cn(
                          "group inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium transition-colors",
                          selected
                            ? "bg-accent text-accent-fg"
                            : "bg-surface-2 text-muted hover:text-text",
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => setQCategory(selected ? "" : cat)}
                          className="outline-none"
                        >
                          {cat}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void deleteCategory(activeTab, cat);
                            if (selected) setQCategory("");
                          }}
                          aria-label={`Remove ${cat}`}
                          className={cn(
                            "rounded-full p-0.5 transition-opacity",
                            selected
                              ? "opacity-70 hover:opacity-100"
                              : "opacity-50 hover:text-danger hover:opacity-100",
                          )}
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </span>
                    );
                  })}

                  {addingCat ? (
                    <form onSubmit={handleAddCategory} className="inline-flex items-center gap-1">
                      <input
                        autoFocus
                        value={newCatInput}
                        onChange={(e) => setNewCatInput(e.target.value)}
                        placeholder="Category name…"
                        className="w-32 rounded-full border border-border bg-surface-2 px-2.5 py-1 text-[12px] text-text outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!newCatInput.trim()}
                        className="rounded-full bg-accent px-2.5 py-1 text-[11.5px] font-semibold text-accent-fg disabled:opacity-40"
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingCat(false);
                          setNewCatInput("");
                        }}
                        className="p-1 text-faint hover:text-text"
                        aria-label="Cancel"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingCat(true)}
                      className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-2.5 py-1 text-[11.5px] font-medium text-faint transition-colors hover:border-border-strong hover:text-text"
                    >
                      <Plus className="h-3 w-3" /> New category
                    </button>
                  )}
                </div>

                {/* Inline Quick-Log Bar (scoped to chosen month + chosen category) */}
                <form
                  onSubmit={handleQuickLog}
                  className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/70 bg-surface-2/40 p-2 sm:flex-nowrap"
                >
                  <input
                    ref={qAmountRef}
                    type="number"
                    min="0"
                    step="any"
                    value={qAmount}
                    onChange={(e) => setQAmount(e.target.value)}
                    placeholder={`Amount (${activeCurrency})`}
                    aria-label="Amount"
                    className="w-28 sm:w-32 rounded-lg bg-surface px-2.5 py-1.5 text-[13.5px] font-semibold tabular text-text outline-none placeholder:font-normal placeholder:text-faint"
                  />

                  {accounts.length > 0 && (
                    <select
                      value={qAccountId || selectedAccountId || accounts[0]?.id || ""}
                      onChange={(e) => setQAccountId(e.target.value)}
                      aria-label="Account"
                      className="rounded-lg bg-surface px-2.5 py-1.5 text-[12.5px] text-text outline-none"
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  )}

                  <input
                    value={qLabel}
                    onChange={(e) => setQLabel(e.target.value)}
                    placeholder={
                      qCategory
                        ? `Note in ${qCategory} (optional)`
                        : activeTab === "income"
                        ? "Source / note (optional)"
                        : "Note (optional)"
                    }
                    aria-label="Note"
                    className="min-w-[130px] flex-1 bg-transparent px-2 py-1.5 text-[13.5px] text-text outline-none placeholder:text-faint"
                  />

                  <button
                    type="submit"
                    disabled={!qAmount || Number(qAmount) <= 0}
                    className="btn-hero shrink-0 rounded-lg px-3.5 py-1.5 text-[12.5px] font-semibold transition-opacity disabled:opacity-40"
                  >
                    Add {activeTab === "income" ? "income" : "expense"}
                  </button>
                </form>
              </div>
            )}

            {/* ORGANIZED MONTH FOLDERS (By Category OR By Day) */}
            {tabTxns.length === 0 ? (
              <p className="py-10 text-center text-[13px] text-faint">
                No {activeTab === "income" ? "income" : activeTab === "transfer" ? "transfers" : "expenses"} in{" "}
                {formatMonthFull(selectedMonth)}.
              </p>
            ) : groupView === "category" ? (
              <div className="space-y-2.5">
                {categoryFolders.map((folder) => {
                  const key = `${selectedMonth}:${activeTab}:cat:${folder.name.toLowerCase()}`;
                  const isOpen = Boolean(expandedGroups[key]);
                  return (
                    <div
                      key={folder.name}
                      className="overflow-hidden rounded-[15px] border border-border/70 bg-surface-2/30"
                    >
                      <button
                        type="button"
                        onClick={() => toggleGroup(key)}
                        aria-expanded={isOpen}
                        className="flex w-full flex-col gap-2 px-3.5 py-3 text-left transition-colors hover:bg-surface-2/60"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-2">
                            <ChevronDown
                              className={cn(
                                "h-3.5 w-3.5 shrink-0 text-faint transition-transform",
                                !isOpen && "-rotate-90",
                              )}
                            />
                            <Folder className="h-3.5 w-3.5 shrink-0 text-muted" />
                            <span className="truncate text-[13.5px] font-semibold text-text">
                              {folder.name}
                            </span>
                            <span className="text-[11px] tabular text-faint">
                              {folder.items.length}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-baseline gap-2 tabular">
                            <span
                              className={cn(
                                "text-[13.5px] font-semibold",
                                activeTab === "income" ? "text-success" : "text-text",
                              )}
                            >
                              {activeTab === "income" ? "+" : "−"}
                              {fmtMoney(folder.total, activeCurrency)}
                            </span>
                            <span className="text-[11px] text-faint">{folder.pct}%</span>
                          </div>
                        </div>
                        <ProgressBar
                          value={folder.pct}
                          color={activeTab === "income" ? "var(--success)" : "var(--accent)"}
                        />
                      </button>

                      {isOpen && (
                        <div className="divide-y divide-border/50 border-t border-border/60 bg-surface px-3.5 py-1">
                          {folder.items.map((item) => renderTxnRow(item, true))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2.5">
                {dayFolders.map((day) => {
                  const key = `${selectedMonth}:${activeTab}:day:${day.date}`;
                  const isOpen = expandedGroups[key] ?? true;
                  return (
                    <div
                      key={day.date}
                      className="overflow-hidden rounded-[15px] border border-border/70 bg-surface-2/30"
                    >
                      <button
                        type="button"
                        onClick={() => toggleGroup(key)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-surface-2/60"
                      >
                        <div className="flex items-center gap-2">
                          <ChevronDown
                            className={cn(
                              "h-3.5 w-3.5 shrink-0 text-faint transition-transform",
                              !isOpen && "-rotate-90",
                            )}
                          />
                          <span className="text-[12.5px] font-semibold text-muted">
                            {formatDayHeader(day.date)}
                          </span>
                          <span className="text-[11px] tabular text-faint">{day.items.length}</span>
                        </div>
                        <span
                          className={cn(
                            "tabular text-[13px] font-semibold",
                            activeTab === "income" ? "text-success" : "text-text",
                          )}
                        >
                          {activeTab === "income" ? "+" : activeTab === "transfer" ? "" : "−"}
                          {fmtMoney(day.total, activeCurrency)}
                        </span>
                      </button>

                      {isOpen && (
                        <div className="divide-y divide-border/50 border-t border-border/60 bg-surface px-3.5 py-1">
                          {day.items.map((item) => renderTxnRow(item, false))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* SAVINGS BUCKETS */}
          <Card className="p-4 sm:p-5">
            <SectionTitle
              action={
                <button
                  onClick={() => setSavingsModal("new")}
                  className="text-[12px] font-medium text-accent hover:opacity-80"
                >
                  + Bucket
                </button>
              }
            >
              Savings
            </SectionTitle>
            {savings.length === 0 ? (
              <p className="py-4 text-center text-[12.5px] text-faint">No savings buckets yet.</p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {savings.map((g) => {
                  const pct = g.target > 0 ? Math.min(100, Math.round((g.current / g.target) * 100)) : 0;
                  const depositing = quickDepositId === g.id;
                  return (
                    <div key={g.id} className="space-y-1.5 rounded-xl border border-border/60 bg-surface-2/30 p-3">
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <button
                          type="button"
                          onClick={() => setSavingsModal(g)}
                          className="truncate text-left font-medium text-text hover:text-accent"
                        >
                          {g.name}
                        </button>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="tabular text-[11.5px] text-faint">{pct}%</span>
                          <button
                            type="button"
                            onClick={() => {
                              setQuickDepositId(depositing ? null : g.id);
                              setQuickDepositAmt("");
                            }}
                            aria-label={`Add to ${g.name}`}
                            className="grid h-6 w-6 place-items-center rounded-md bg-surface-2 text-muted hover:text-text"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <ProgressBar value={pct} />
                      <div className="tabular text-[11px] text-faint">
                        {fmtMoney(g.current, currency)} / {fmtMoney(g.target, currency)}
                      </div>
                      {depositing && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const n = Number(quickDepositAmt);
                            if (n) addToSavings(g.id, n);
                            setQuickDepositId(null);
                            setQuickDepositAmt("");
                          }}
                          className="flex items-center gap-1.5 pt-1"
                        >
                          <input
                            autoFocus
                            type="number"
                            step="any"
                            value={quickDepositAmt}
                            onChange={(e) => setQuickDepositAmt(e.target.value)}
                            placeholder={`+ amount (${currency})`}
                            className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-text outline-none"
                          />
                          <button
                            type="submit"
                            className="rounded-lg bg-accent px-2.5 py-1 text-xs font-semibold text-accent-fg"
                          >
                            Add
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>

      <TxnForm
        open={creating}
        onClose={() => setCreating(false)}
        defaultAccountId={selectedAccountId ?? undefined}
        defaultDate={selectedMonth === currentMonthKey ? today : `${selectedMonth}-01`}
        defaultKind={activeTab}
      />
      <TxnForm open={!!editing} onClose={() => setEditing(undefined)} txn={editing} />
      <AccountModal
        open={!!accountModal}
        onClose={() => setAccountModal(undefined)}
        account={accountModal === "new" || !accountModal ? undefined : accountModal}
      />
      <SavingsModal target={savingsModal} onClose={() => setSavingsModal(undefined)} />
    </Hydrate>
  );
}

function SavingsModal({
  target,
  onClose,
}: {
  target?: SavingsGoal | "new";
  onClose: () => void;
}) {
  if (!target) return null;
  const goal = target === "new" ? undefined : target;
  return <SavingsModalInner key={goal?.id ?? "new"} goal={goal} onClose={onClose} />;
}

function SavingsModalInner({
  goal,
  onClose,
}: {
  goal?: SavingsGoal;
  onClose: () => void;
}) {
  const { addSavings, updateSavings, addToSavings, deleteSavings, currency } = useMoneyData();
  const isNew = !goal;

  const [name, setName] = useState(goal?.name ?? "");
  const [targetAmt, setTargetAmt] = useState(goal ? String(goal.target) : "");
  const [add, setAdd] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !Number(targetAmt)) return;
    if (isNew) {
      addSavings(name.trim(), Number(targetAmt));
    } else {
      updateSavings(goal.id, { name: name.trim(), target: Number(targetAmt) });
      if (Number(add)) addToSavings(goal.id, Number(add));
    }
    onClose();
  };

  return (
    <Modal open={true} onClose={onClose} title={isNew ? "New savings bucket" : "Edit bucket"}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name">
          <input
            autoFocus
            className={inputCls}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Emergency fund"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Target (${currency})`}>
            <input
              type="number"
              min={1}
              className={inputCls}
              value={targetAmt}
              onChange={(e) => setTargetAmt(e.target.value)}
              placeholder="0"
            />
          </Field>
          {!isNew && (
            <Field label={`Add (${currency})`}>
              <input
                type="number"
                className={inputCls}
                value={add}
                onChange={(e) => setAdd(e.target.value)}
                placeholder="+0"
              />
            </Field>
          )}
        </div>
        {!isNew && <p className="text-[12px] text-faint">Saved: {fmtMoney(goal.current, currency)}</p>}
        <FormFooter
          submitLabel={isNew ? "Create" : "Save"}
          disabled={!name.trim() || !Number(targetAmt)}
          onDelete={
            goal
              ? () => {
                  deleteSavings(goal.id);
                  onClose();
                }
              : undefined
          }
        />
      </form>
    </Modal>
  );
}
