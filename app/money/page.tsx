"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowRightLeft,
  ArrowUpRight,
  Building2,
  ChevronLeft,
  ChevronRight,
  FilterX,
  Pencil,
  PiggyBank,
  Plus,
  Search,
  X,
} from "lucide-react";
import {
  useMoneyData,
  fmtMoney,
  accountBalance,
  ACCOUNT_TYPES,
  EXPENSE_TAGS,
  INCOME_TAGS,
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

type LedgerFilter = "all" | "expense" | "income" | "transfer";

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

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(y, (m || 1) - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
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
  const { accounts, transactions, savings, currency, setCurrency, addTxn, addToSavings } =
    useMoneyData();

  const today = todayISO();
  const currentMonthKey = today.slice(0, 7);

  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>("all");
  const [search, setSearch] = useState("");
  const [allMonthsMode, setAllMonthsMode] = useState(false);

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Txn | undefined>();
  const [savingsModal, setSavingsModal] = useState<SavingsGoal | "new" | undefined>();
  const [accountModal, setAccountModal] = useState<Account | "new" | undefined>();
  const [quickDepositId, setQuickDepositId] = useState<string | null>(null);
  const [quickDepositAmt, setQuickDepositAmt] = useState("");

  // Inline quick-log bar state
  const [qKind, setQKind] = useState<"expense" | "income">("expense");
  const [qAmount, setQAmount] = useState("");
  const [qTag, setQTag] = useState<string>(EXPENSE_TAGS[0]);
  const [qLabel, setQLabel] = useState("");
  const [qAccountId, setQAccountId] = useState<string>("");
  const qAmountRef = useRef<HTMLInputElement>(null);

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId);
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const activeCurrency = selectedAccount?.currency || currency;

  const netWorthDisplay = useMemo(
    () => formatMultiCurrencyBalance(accounts, transactions, currency),
    [accounts, transactions, currency],
  );

  // Scope transactions by account first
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

  // Transactions within the selected month (used for monthly metrics + category breakdown)
  const monthTxns = useMemo(
    () => accountScopedTxns.filter((t) => t.date.startsWith(selectedMonth)),
    [accountScopedTxns, selectedMonth],
  );

  // Monthly metrics (excluding transfers)
  const monthStats = useMemo(() => {
    let income = 0;
    let spent = 0;
    let incomeCount = 0;
    let spentCount = 0;
    const byTag = new Map<string, number>();

    for (const t of monthTxns) {
      if (t.transferAccountId) continue;
      if (t.amount >= 0) {
        income += t.amount;
        incomeCount += 1;
      } else {
        const abs = Math.abs(t.amount);
        spent += abs;
        spentCount += 1;
        const key = t.tag || "Other";
        byTag.set(key, (byTag.get(key) || 0) + abs);
      }
    }

    const days = daysElapsedInMonth(selectedMonth, today);
    const dailyAvg = spent > 0 ? Math.round((spent / days) * 100) / 100 : 0;
    const remaining = income - spent;
    const saveRate = income > 0 ? Math.round((remaining / income) * 100) : null;

    const categories = [...byTag.entries()]
      .map(([tag, amount]) => ({
        tag,
        amount,
        pct: spent > 0 ? Math.round((amount / spent) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    return { income, spent, incomeCount, spentCount, dailyAvg, remaining, saveRate, categories };
  }, [monthTxns, selectedMonth, today]);

  // Day-grouped ledger for selected month (or all months when searching/toggled)
  const ledgerDays = useMemo(() => {
    const source = allMonthsMode ? accountScopedTxns : monthTxns;
    const q = search.trim().toLowerCase();

    const filtered = source.filter((t) => {
      const isTransfer = Boolean(t.transferAccountId);
      if (ledgerFilter === "expense" && (isTransfer || t.amount >= 0)) return false;
      if (ledgerFilter === "income" && (isTransfer || t.amount < 0)) return false;
      if (ledgerFilter === "transfer" && !isTransfer) return false;
      if (selectedTag && (t.tag || "Other").toLowerCase() !== selectedTag.toLowerCase()) return false;
      if (q) {
        const hay = `${t.label} ${t.tag} ${t.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const grouped = new Map<string, Txn[]>();
    for (const t of filtered) {
      const arr = grouped.get(t.date) ?? [];
      arr.push(t);
      grouped.set(t.date, arr);
    }

    return [...grouped.entries()]
      .sort(([a], [b]) => (a > b ? -1 : 1))
      .map(([date, items]) => {
        let dayIn = 0;
        let dayOut = 0;
        for (const item of items) {
          if (item.transferAccountId) continue;
          if (item.amount >= 0) dayIn += item.amount;
          else dayOut += Math.abs(item.amount);
        }
        return { date, items, dayIn, dayOut };
      });
  }, [accountScopedTxns, monthTxns, allMonthsMode, ledgerFilter, selectedTag, search]);

  const totalSavedInGoals = useMemo(
    () => savings.reduce((s, g) => s + (g.current || 0), 0),
    [savings],
  );

  const handleQuickKind = (next: "expense" | "income") => {
    setQKind(next);
    const list: readonly string[] = next === "income" ? INCOME_TAGS : EXPENSE_TAGS;
    if (!list.includes(qTag)) setQTag(list[0]);
  };

  const handleQuickLog = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(qAmount);
    if (!Number.isFinite(num) || num <= 0) return;

    const targetDate =
      selectedMonth === currentMonthKey ? today : `${selectedMonth}-01`;
    const chosenAccountId = qAccountId || selectedAccountId || accounts[0]?.id || undefined;

    addTxn({
      label: qLabel.trim() || qTag,
      amount: qKind === "expense" ? -num : num,
      tag: qTag,
      date: targetDate,
      accountId: chosenAccountId,
    });
    setQAmount("");
    setQLabel("");
    qAmountRef.current?.focus();
  };

  const quickTags = qKind === "income" ? INCOME_TAGS : EXPENSE_TAGS;

  return (
    <Hydrate>
      <div className="space-y-5 pb-12">
        {/* Top Bar: Month Switcher + Currency + Detailed Log */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setAllMonthsMode(false);
                setSelectedMonth((m) => shiftMonthKey(m, -1));
              }}
              aria-label="Previous month"
              className="grid h-8 w-8 place-items-center rounded-full text-faint transition-colors hover:bg-surface-2 hover:text-text"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-text">
              {allMonthsMode ? "All months" : formatMonthLabel(selectedMonth)}
            </span>
            <button
              type="button"
              onClick={() => {
                setAllMonthsMode(false);
                setSelectedMonth((m) => shiftMonthKey(m, 1));
              }}
              aria-label="Next month"
              className="grid h-8 w-8 place-items-center rounded-full text-faint transition-colors hover:bg-surface-2 hover:text-text"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            {(selectedMonth !== currentMonthKey || allMonthsMode) && (
              <button
                type="button"
                onClick={() => {
                  setAllMonthsMode(false);
                  setSelectedMonth(currentMonthKey);
                }}
                className="ml-1 rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-muted hover:text-text"
              >
                This month
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              className="cursor-pointer rounded-lg border border-border/60 bg-surface-2/80 px-2.5 py-1.5 text-xs font-medium text-muted outline-none"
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
              className="btn-hero flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold"
            >
              <Plus className="h-3.5 w-3.5" /> Log
            </button>
          </div>
        </div>

        {/* ACCOUNTS & CARDS */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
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
            </div>
            <button
              onClick={() => setAccountModal("new")}
              className="flex items-center gap-1 text-[12px] font-medium text-muted hover:text-text"
            >
              <Plus className="h-3.5 w-3.5" /> Add account
            </button>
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

        {/* 3 USEFUL MONTHLY ORGANIZER TILES (Income · Spent + Daily Avg · Leftover / Saved %) */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Card className="p-4">
            <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-faint">
              <span>Income</span>
              <ArrowDownLeft className="h-3.5 w-3.5 text-success" />
            </div>
            <p className="mt-2 font-display text-2xl font-bold tabular text-success">
              +{fmtMoney(monthStats.income, activeCurrency)}
            </p>
            <p className="mt-0.5 text-[11px] text-faint tabular">
              {monthStats.incomeCount} {monthStats.incomeCount === 1 ? "entry" : "entries"}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-faint">
              <span>Spent</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-danger" />
            </div>
            <p className="mt-2 font-display text-2xl font-bold tabular text-text">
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
                "mt-2 font-display text-2xl font-bold tabular",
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
                ? `${fmtMoney(totalSavedInGoals, currency)} in goals`
                : "No income logged"}
            </p>
          </Card>
        </div>

        {/* INLINE QUICK-LOG BAR */}
        <form
          onSubmit={handleQuickLog}
          className="card flex flex-wrap items-center gap-2 p-2 sm:flex-nowrap"
        >
          <div className="flex shrink-0 rounded-lg bg-surface-2 p-0.5">
            {(["expense", "income"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => handleQuickKind(k)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[12px] font-semibold transition-colors",
                  qKind === k ? "bg-accent text-accent-fg" : "text-muted hover:text-text",
                )}
              >
                {k === "expense" ? "− Out" : "+ In"}
              </button>
            ))}
          </div>

          <input
            ref={qAmountRef}
            type="number"
            min="0"
            step="any"
            value={qAmount}
            onChange={(e) => setQAmount(e.target.value)}
            placeholder={`Amount (${activeCurrency})`}
            aria-label="Quick transaction amount"
            className="w-28 sm:w-32 rounded-lg bg-surface-2/60 px-2.5 py-1.5 text-[13.5px] font-semibold tabular text-text outline-none placeholder:font-normal placeholder:text-faint"
          />

          <select
            value={qTag}
            onChange={(e) => setQTag(e.target.value)}
            aria-label="Category"
            className="rounded-lg bg-surface-2/60 px-2.5 py-1.5 text-[12.5px] text-text outline-none"
          >
            {quickTags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>

          {accounts.length > 0 && (
            <select
              value={qAccountId || selectedAccountId || accounts[0]?.id || ""}
              onChange={(e) => setQAccountId(e.target.value)}
              aria-label="Account"
              className="hidden sm:block rounded-lg bg-surface-2/60 px-2.5 py-1.5 text-[12.5px] text-text outline-none"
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
            placeholder="Note (optional)"
            aria-label="Transaction note"
            className="min-w-[120px] flex-1 bg-transparent px-2 py-1.5 text-[13.5px] text-text outline-none placeholder:text-faint"
          />

          <button
            type="submit"
            disabled={!qAmount || Number(qAmount) <= 0}
            className="btn-hero shrink-0 rounded-lg px-3.5 py-1.5 text-[12.5px] font-semibold transition-opacity disabled:opacity-40"
          >
            Add
          </button>
        </form>

        {/* ORGANIZER: Category Breakdown + Savings Envelopes */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Category Breakdown */}
          <Card className="p-4 sm:p-5 lg:col-span-2">
            <SectionTitle
              action={
                selectedTag ? (
                  <button
                    type="button"
                    onClick={() => setSelectedTag(null)}
                    className="flex items-center gap-1 text-[11.5px] font-medium text-accent hover:opacity-80"
                  >
                    <X className="h-3 w-3" /> {selectedTag}
                  </button>
                ) : undefined
              }
            >
              Spending by category
            </SectionTitle>
            {monthStats.categories.length === 0 ? (
              <p className="py-6 text-center text-[12.5px] text-faint">
                No expenses in {formatMonthLabel(selectedMonth)}.
              </p>
            ) : (
              <div className="space-y-2.5">
                {monthStats.categories.map((cat) => {
                  const active = selectedTag?.toLowerCase() === cat.tag.toLowerCase();
                  return (
                    <button
                      key={cat.tag}
                      type="button"
                      onClick={() => setSelectedTag(active ? null : cat.tag)}
                      className={cn(
                        "block w-full rounded-xl p-2 text-left transition-colors",
                        active ? "bg-surface-2 ring-1 ring-accent/40" : "hover:bg-surface-2/60",
                      )}
                    >
                      <div className="mb-1 flex items-center justify-between text-[13px]">
                        <span className="font-medium text-text">{cat.tag}</span>
                        <span className="tabular text-muted">
                          <strong className="font-semibold text-text">
                            {fmtMoney(cat.amount, activeCurrency)}
                          </strong>{" "}
                          <span className="text-[11px] text-faint">{cat.pct}%</span>
                        </span>
                      </div>
                      <ProgressBar value={cat.pct} />
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Savings Envelopes */}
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
              <p className="py-6 text-center text-[12.5px] text-faint">No savings buckets yet.</p>
            ) : (
              <div className="space-y-3.5">
                {savings.map((g) => {
                  const pct = g.target > 0 ? Math.min(100, Math.round((g.current / g.target) * 100)) : 0;
                  const depositing = quickDepositId === g.id;
                  return (
                    <div key={g.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <button
                          type="button"
                          onClick={() => setSavingsModal(g)}
                          className="truncate font-medium text-text hover:text-accent text-left"
                        >
                          {g.name}
                        </button>
                        <div className="flex items-center gap-2 shrink-0">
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
                            className="min-w-0 flex-1 rounded-lg border border-border bg-surface-2 px-2.5 py-1 text-xs text-text outline-none"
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

        {/* DAY-BY-DAY LEDGER */}
        <Card className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1 rounded-lg bg-surface-2 p-0.5">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "expense", label: "Expenses" },
                  { id: "income", label: "Income" },
                  { id: "transfer", label: "Transfers" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLedgerFilter(tab.id)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors",
                    ledgerFilter === tab.id ? "bg-surface text-text shadow-xs" : "text-muted hover:text-text",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-lg border border-border bg-surface-2/50 px-2.5 py-1">
                <Search className="h-3.5 w-3.5 text-faint" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search…"
                  aria-label="Search transactions"
                  className="w-28 sm:w-40 bg-transparent text-xs text-text outline-none placeholder:text-faint"
                />
                {search && (
                  <button type="button" onClick={() => setSearch("")} aria-label="Clear search">
                    <X className="h-3 w-3 text-faint hover:text-text" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setAllMonthsMode((v) => !v)}
                className={cn(
                  "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                  allMonthsMode
                    ? "border-accent bg-accent text-accent-fg"
                    : "border-border text-muted hover:text-text",
                )}
              >
                All months
              </button>
            </div>
          </div>

          {ledgerDays.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-faint">
              No transactions match this view.
            </p>
          ) : (
            <div className="space-y-5">
              {ledgerDays.map(({ date, items, dayIn, dayOut }) => (
                <section key={date} className="space-y-1.5">
                  <div className="flex items-center justify-between border-b border-border/60 pb-1.5">
                    <h3 className="text-[12px] font-semibold text-muted">
                      {formatDayHeader(date)}
                    </h3>
                    <div className="flex items-center gap-2.5 text-[11.5px] tabular">
                      {dayIn > 0 && (
                        <span className="font-medium text-success">
                          +{fmtMoney(dayIn, activeCurrency)}
                        </span>
                      )}
                      {dayOut > 0 && (
                        <span className="font-medium text-muted">
                          −{fmtMoney(dayOut, activeCurrency)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="divide-y divide-border/50">
                    {items.map((x) => {
                      const isTransfer = Boolean(x.transferAccountId);
                      const fromAcc = x.accountId ? accountMap.get(x.accountId) : undefined;
                      const toAcc = x.transferAccountId
                        ? accountMap.get(x.transferAccountId)
                        : undefined;
                      const txnCurrency = fromAcc?.currency || currency;

                      return (
                        <div key={x.id} className="group flex items-center gap-3 py-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              {isTransfer && (
                                <ArrowRightLeft className="h-3.5 w-3.5 shrink-0 text-accent" />
                              )}
                              <p className="truncate text-[13.5px] font-medium text-text">
                                {x.label}
                              </p>
                            </div>
                            <p className="mt-0.5 text-[11px] text-faint">
                              {x.tag}
                              {fromAcc && !toAcc && ` · ${fromAcc.name}`}
                              {fromAcc && toAcc && ` · ${fromAcc.name} → ${toAcc.name}`}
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
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </Card>
      </div>

      <TxnForm
        open={creating}
        onClose={() => setCreating(false)}
        defaultAccountId={selectedAccountId ?? undefined}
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
        {!isNew && (
          <p className="text-[12px] text-faint">
            Saved: {fmtMoney(goal.current, currency)}
          </p>
        )}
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
