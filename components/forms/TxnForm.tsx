"use client";

import { useMemo, useState } from "react";
import { ArrowRightLeft, ChevronDown, Plus } from "lucide-react";
import { Modal, Field, FormFooter, Segmented, inputCls } from "@/components/ui/Modal";
import { useMoneyData, type Txn } from "@/lib/data/domains/money";
import { todayISO } from "@/lib/date";
import { cn } from "@/lib/utils";

export function TxnForm(props: {
  open: boolean;
  onClose: () => void;
  txn?: Txn;
  defaultAccountId?: string;
  defaultDate?: string;
  defaultKind?: "expense" | "income" | "transfer";
}) {
  if (!props.open) return null;
  return <TxnFormInner key={props.txn?.id ?? "new"} {...props} />;
}

function TxnFormInner({
  open,
  onClose,
  txn,
  defaultAccountId,
  defaultDate,
  defaultKind,
}: {
  open: boolean;
  onClose: () => void;
  txn?: Txn;
  defaultAccountId?: string;
  defaultDate?: string;
  defaultKind?: "expense" | "income" | "transfer";
}) {
  const {
    addTxn,
    updateTxn,
    deleteTxn,
    addCategory,
    currency,
    accounts,
    expenseCategories,
    incomeCategories,
  } = useMoneyData();

  const initialKind: "expense" | "income" | "transfer" = txn
    ? txn.transferAccountId
      ? "transfer"
      : txn.amount >= 0
      ? "income"
      : "expense"
    : (defaultKind ?? "expense");

  const [label, setLabel] = useState(txn?.label ?? "");
  const [amount, setAmount] = useState(txn ? String(Math.abs(txn.amount)) : "");
  const [kind, setKind] = useState<"expense" | "income" | "transfer">(initialKind);
  const [tag, setTag] = useState<string>(
    txn?.tag ?? (initialKind === "income" ? (incomeCategories[0] ?? "") : (expenseCategories[0] ?? "")),
  );
  const [newCatOpen, setNewCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [date, setDate] = useState(txn?.date ?? defaultDate ?? todayISO());
  const [accountId, setAccountId] = useState<string>(
    txn?.accountId ?? defaultAccountId ?? (accounts[0]?.id ?? ""),
  );
  const [transferAccountId, setTransferAccountId] = useState<string>(
    txn?.transferAccountId ?? (accounts[1]?.id ?? accounts[0]?.id ?? ""),
  );
  const [showDate, setShowDate] = useState(Boolean(txn || defaultDate));

  const userCategories = useMemo(() => {
    if (kind === "transfer") return ["Transfer"];
    const base = kind === "income" ? incomeCategories : expenseCategories;
    if (tag && tag !== "Uncategorized" && !base.some((c) => c.toLowerCase() === tag.toLowerCase())) {
      return [tag, ...base];
    }
    return base;
  }, [kind, incomeCategories, expenseCategories, tag]);

  const handleKindChange = (newKind: "expense" | "income" | "transfer") => {
    setKind(newKind);
    setNewCatOpen(false);
    if (newKind === "transfer") {
      setTag("Transfer");
      if (!transferAccountId && accounts.length > 1) {
        setTransferAccountId(accounts.find((a) => a.id !== accountId)?.id ?? accounts[1]?.id ?? "");
      }
    } else {
      const nextCats = newKind === "income" ? incomeCategories : expenseCategories;
      setTag(nextCats[0] ?? "");
    }
  };

  const handleCreateCategory = async () => {
    const clean = newCatName.trim();
    if (!clean || kind === "transfer") return;
    await addCategory(kind, clean);
    setTag(clean);
    setNewCatName("");
    setNewCatOpen(false);
  };

  const n = Number(amount);
  const valid =
    n > 0 &&
    (kind !== "transfer" || (Boolean(accountId) && Boolean(transferAccountId) && accountId !== transferAccountId));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;

    const cleanTag = kind === "transfer" ? "Transfer" : tag.trim() || "Uncategorized";
    const input = {
      label: label.trim() || (kind === "transfer" ? "Transfer" : cleanTag),
      amount: kind === "expense" ? -n : n,
      tag: cleanTag,
      date,
      accountId: accountId || undefined,
      transferAccountId: kind === "transfer" ? transferAccountId || undefined : undefined,
    };

    if (txn) await updateTxn(txn.id, input);
    else await addTxn(input);
    onClose();
  };

  const isDirty = Boolean(
    label.trim() !== (txn?.label ?? "") ||
      amount.trim() !== (txn ? `${Math.abs(txn.amount)}` : ""),
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={txn ? "Edit transaction" : "Log transaction"}
      preventBackdropClose={true}
      dirty={isDirty}
      confirmDiscardMessage="Discard unsaved changes?"
    >
      <form onSubmit={submit} className="space-y-4">
        <Segmented
          value={kind}
          onChange={handleKindChange}
          options={[
            { value: "expense", label: "Expense" },
            { value: "income", label: "Income" },
            { value: "transfer", label: "Transfer" },
          ]}
        />

        <Field label={`Amount (${currency})`}>
          <input
            autoFocus
            className={inputCls}
            type="number"
            min="0"
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
          />
        </Field>

        {kind === "transfer" ? (
          <div className="space-y-3 rounded-[14px] border border-border bg-surface-2/60 p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-muted">
              <ArrowRightLeft className="h-3.5 w-3.5 text-accent" />
              <span>Transfer</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="From">
                <select className={inputCls} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                  {accounts.length === 0 && <option value="">No accounts</option>}
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id} disabled={a.id === transferAccountId}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="To">
                <select
                  className={inputCls}
                  value={transferAccountId}
                  onChange={(e) => setTransferAccountId(e.target.value)}
                >
                  {accounts.length === 0 && <option value="">No accounts</option>}
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id} disabled={a.id === accountId}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </div>
        ) : (
          <>
            <Field label="Category">
              <div className="flex flex-wrap items-center gap-1.5">
                {userCategories.map((c) => {
                  const active = tag.toLowerCase() === c.toLowerCase();
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setTag(active ? "" : c)}
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                        active ? "bg-accent text-accent-fg" : "bg-surface-2 text-muted hover:text-text",
                      )}
                    >
                      {c}
                    </button>
                  );
                })}
                {newCatOpen ? (
                  <div className="flex items-center gap-1">
                    <input
                      autoFocus
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleCreateCategory();
                        }
                      }}
                      placeholder="Category name"
                      className="w-32 rounded-full border border-border bg-surface-2 px-2.5 py-1 text-xs text-text outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCreateCategory()}
                      className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-accent-fg"
                    >
                      Add
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setNewCatOpen(true)}
                    className="flex items-center gap-1 rounded-full border border-dashed border-border px-2.5 py-1 text-xs font-medium text-faint hover:border-border-strong hover:text-text"
                  >
                    <Plus className="h-3 w-3" /> New category
                  </button>
                )}
              </div>
            </Field>

            {accounts.length > 0 && (
              <Field label="Account">
                <select className={inputCls} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                  <option value="">General</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </>
        )}

        <Field label="Note (optional)">
          <input
            className={inputCls}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={kind === "transfer" ? "Transfer" : tag || "What was it?"}
          />
        </Field>

        <button
          type="button"
          onClick={() => setShowDate((v) => !v)}
          className="flex items-center gap-1.5 text-xs font-medium text-muted hover:text-text"
        >
          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", !showDate && "-rotate-90")} />
          Date ({date})
        </button>

        {showDate && (
          <Field label="Date">
            <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        )}

        <FormFooter
          onDelete={txn ? () => { deleteTxn(txn.id); onClose(); } : undefined}
          submitLabel="Save"
          disabled={!valid}
        />
      </form>
    </Modal>
  );
}
