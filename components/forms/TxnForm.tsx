"use client";

import { useMemo, useState } from "react";
import { ArrowRightLeft, ChevronDown } from "lucide-react";
import { Modal, Field, FormFooter, Segmented, inputCls } from "@/components/ui/Modal";
import {
  useMoneyData,
  INCOME_TAGS,
  EXPENSE_TAGS,
  type Txn,
} from "@/lib/data/domains/money";
import { todayISO } from "@/lib/date";
import { cn } from "@/lib/utils";

export function TxnForm(props: {
  open: boolean;
  onClose: () => void;
  txn?: Txn;
  defaultAccountId?: string;
}) {
  if (!props.open) return null;
  return <TxnFormInner key={props.txn?.id ?? "new"} {...props} />;
}

function TxnFormInner({
  open,
  onClose,
  txn,
  defaultAccountId,
}: {
  open: boolean;
  onClose: () => void;
  txn?: Txn;
  defaultAccountId?: string;
}) {
  const { addTxn, updateTxn, deleteTxn, currency, accounts } = useMoneyData();

  const initialKind: "expense" | "income" | "transfer" = txn
    ? txn.transferAccountId
      ? "transfer"
      : txn.amount >= 0
      ? "income"
      : "expense"
    : "expense";

  const initialTags = initialKind === "income" ? INCOME_TAGS : EXPENSE_TAGS;

  const [label, setLabel] = useState(txn?.label ?? "");
  const [amount, setAmount] = useState(txn ? String(Math.abs(txn.amount)) : "");
  const [kind, setKind] = useState<"expense" | "income" | "transfer">(initialKind);
  const [tag, setTag] = useState<string>(txn?.tag ?? initialTags[0]);
  const [date, setDate] = useState(txn?.date ?? todayISO());
  const [accountId, setAccountId] = useState<string>(
    txn?.accountId ?? defaultAccountId ?? (accounts[0]?.id ?? ""),
  );
  const [transferAccountId, setTransferAccountId] = useState<string>(
    txn?.transferAccountId ?? (accounts[1]?.id ?? accounts[0]?.id ?? ""),
  );
  const [showDate, setShowDate] = useState(Boolean(txn));

  const handleKindChange = (newKind: "expense" | "income" | "transfer") => {
    setKind(newKind);
    if (newKind === "transfer") {
      setTag("Transfer");
      if (!transferAccountId && accounts.length > 1) {
        setTransferAccountId(accounts.find((a) => a.id !== accountId)?.id ?? accounts[1]?.id ?? "");
      }
    } else {
      const newTags = newKind === "income" ? (INCOME_TAGS as readonly string[]) : (EXPENSE_TAGS as readonly string[]);
      if (!newTags.includes(tag) || tag === "Transfer") {
        setTag(newTags[0]);
      }
    }
  };

  const availableTags = useMemo(() => {
    if (kind === "transfer") return ["Transfer"];
    const base: readonly string[] = kind === "income" ? INCOME_TAGS : EXPENSE_TAGS;
    if (tag && !base.includes(tag)) return [tag, ...base];
    return base;
  }, [kind, tag]);

  const n = Number(amount);
  const valid =
    n > 0 &&
    (kind !== "transfer" || (Boolean(accountId) && Boolean(transferAccountId) && accountId !== transferAccountId));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;

    const input = {
      label: label.trim() || (kind === "transfer" ? "Transfer" : tag),
      amount: kind === "expense" ? -n : n,
      tag: kind === "transfer" ? "Transfer" : tag,
      date,
      accountId: accountId || undefined,
      transferAccountId: kind === "transfer" ? transferAccountId || undefined : undefined,
    };

    if (txn) updateTxn(txn.id, input);
    else addTxn(input);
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
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <select className={inputCls} value={tag} onChange={(e) => setTag(e.target.value)}>
                {availableTags.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </Field>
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
          </div>
        )}

        <Field label="Note (optional)">
          <input
            className={inputCls}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={kind === "transfer" ? "Transfer" : tag}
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
          submitLabel={txn ? "Save" : "Save"}
          disabled={!valid}
        />
      </form>
    </Modal>
  );
}
