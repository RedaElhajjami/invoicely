"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { apiFetch } from "@/lib/api";
import { useFormat, useT } from "@/lib/i18n/provider";
import { computeTotals, lineAmount, parseMoney, parseQuantity } from "@/lib/money";
import type { Client, Invoice, InvoiceInput, Task } from "@/lib/types";

import { GitHubImport, type ImportedRow } from "./github-import";

type ItemRow = { description: string; quantity: string; unitPrice: string };

const EMPTY_ROW: ItemRow = { description: "", quantity: "1", unitPrice: "" };

function today(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export function InvoiceForm({ initial }: { initial?: Invoice }) {
  const router = useRouter();
  const t = useT();
  const f = useFormat();
  const formatMoney = f.money;
  const [clients, setClients] = useState<Client[]>([]);
  // Depuis la page Projets : /invoices/new?client=...&tasks=id1,id2 (tâches terminées)
  const params = useSearchParams();
  const fromClient = initial ? null : params.get("client");
  const fromTasks = initial ? null : params.get("tasks");
  const [clientId, setClientId] = useState(initial?.client_id ?? fromClient ?? "");
  const [importedCount, setImportedCount] = useState(0);
  const [issueDate, setIssueDate] = useState(initial?.issue_date ?? today());
  const [dueDate, setDueDate] = useState(initial?.due_date ?? today(30));
  const [currency, setCurrency] = useState(initial?.currency ?? "EUR");
  const [taxPercent, setTaxPercent] = useState(
    initial ? f.decimal(String(initial.tax_rate / 100)) : "20",
  );
  const [discount, setDiscount] = useState(initial ? f.toInput(initial.discount) : "0");
  const [rows, setRows] = useState<ItemRow[]>(
    initial?.items.map((i) => ({
      description: i.description,
      quantity: f.decimal(i.quantity),
      unitPrice: f.toInput(i.unit_price),
    })) ?? [{ ...EMPTY_ROW }],
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showImport, setShowImport] = useState(false);

  useEffect(() => {
    apiFetch<Client[]>("/clients")
      .then(setClients)
      .catch((e: unknown) => setError(String(e)));
  }, []);

  // Une ligne par tâche terminée (quantité 1, prix à remplir)
  useEffect(() => {
    if (!fromClient || !fromTasks) return;
    const ids = new Set(fromTasks.split(","));
    apiFetch<Task[]>(`/tasks?client_id=${encodeURIComponent(fromClient)}`)
      .then((list) => {
        const picked = list.filter((task) => ids.has(task.id));
        if (picked.length === 0) return;
        setRows(picked.map((task) => ({ description: task.title, quantity: "1", unitPrice: "" })));
        setImportedCount(picked.length);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [fromClient, fromTasks]);

  // Aperçu des totaux, calculé comme le backend (en centimes)
  const amounts = rows.map((r) => {
    const q = parseQuantity(r.quantity);
    const p = parseMoney(r.unitPrice);
    return q !== null && p !== null ? lineAmount(q, p) : 0;
  });
  const taxRate = parseMoney(taxPercent) ?? 0; // "20" -> 2000 points de base
  const discountCents = parseMoney(discount) ?? 0;
  const totals = computeTotals(amounts, taxRate, discountCents);

  function addImportedRows(imported: ImportedRow[]) {
    // Les lignes vides (ex. la première ligne par défaut) sont remplacées
    setRows((current) => [
      ...current.filter((r) => r.description.trim() || r.unitPrice.trim()),
      ...imported,
    ]);
    setShowImport(false);
  }

  function updateRow(index: number, patch: Partial<ItemRow>) {
    setRows((current) => current.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const items = [];
    for (const [index, row] of rows.entries()) {
      const quantity = parseQuantity(row.quantity);
      const unitPrice = parseMoney(row.unitPrice);
      if (!row.description.trim() || quantity === null || quantity === 0 || unitPrice === null) {
        setError(t.invoiceForm.lineError(index + 1));
        return;
      }
      items.push({
        description: row.description.trim(),
        quantity: (quantity / 100).toFixed(2),
        unit_price: unitPrice,
      });
    }

    const payload: InvoiceInput = {
      client_id: clientId,
      issue_date: issueDate,
      due_date: dueDate,
      currency,
      tax_rate: taxRate,
      discount: discountCents,
      items,
    };

    setSaving(true);
    try {
      const saved = initial
        ? await apiFetch<Invoice>(`/invoices/${initial.id}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
          })
        : await apiFetch<Invoice>("/invoices", { method: "POST", body: JSON.stringify(payload) });
      router.push(`/invoices/${saved.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[1fr_19rem]">
      <div className="min-w-0 space-y-8">
        <section aria-labelledby="invoice-info" className="sheet p-6">
          <h2 id="invoice-info" className="mb-5 text-lg font-bold">
            {t.invoiceForm.info}
          </h2>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
            <label className="field sm:col-span-2">
              {t.common.client}
              <select
                required
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="input"
              >
                <option value="">{t.invoiceForm.chooseClient}</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.company ? ` (${c.company})` : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              {t.invoiceForm.issueDate}
              <input
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="input figures"
              />
            </label>
            <label className="field">
              {t.invoiceForm.dueDate}
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="input figures"
              />
            </label>
          </div>
        </section>

        <section aria-labelledby="invoice-lines" className="sheet p-6">
          <h2 id="invoice-lines" className="mb-5 text-lg font-bold">
            {t.invoiceForm.lines}
          </h2>
          {importedCount > 0 && (
            <p role="status" className="mb-4 rounded-lg bg-highlighter/30 px-3 py-2 text-sm font-semibold">
              {t.invoiceForm.fromTasks(importedCount)}
            </p>
          )}
          <div className="hidden grid-cols-[1fr_5.5rem_8rem_7.5rem_2rem] gap-3 border-b border-graphite pb-2 text-xs font-semibold text-pencil sm:grid">
            <span>{t.invoiceForm.description}</span>
            <span>{t.invoiceForm.quantity}</span>
            <span>{t.invoiceForm.unitPrice}</span>
            <span className="text-right">{t.invoiceForm.amount}</span>
          </div>
          <div className="divide-y divide-rule">
            {rows.map((row, index) => (
              <div
                key={index}
                className="grid grid-cols-[minmax(0,1fr)] grid-cols-[1fr_1fr_2rem] items-center gap-3 py-3 sm:grid-cols-[1fr_5.5rem_8rem_7.5rem_2rem]"
              >
                <input
                  aria-label={t.invoiceForm.lineField(index + 1, t.invoiceForm.description)}
                  placeholder={t.invoiceForm.linePlaceholder}
                  value={row.description}
                  onChange={(e) => updateRow(index, { description: e.target.value })}
                  className="input col-span-3 sm:col-span-1"
                />
                <input
                  aria-label={t.invoiceForm.lineField(index + 1, t.invoiceForm.quantity)}
                  inputMode="decimal"
                  placeholder="1"
                  value={row.quantity}
                  onChange={(e) => updateRow(index, { quantity: e.target.value })}
                  className="input figures"
                />
                <input
                  aria-label={t.invoiceForm.lineField(index + 1, t.invoiceForm.unitPrice)}
                  inputMode="decimal"
                  placeholder={f.toInput(0)}
                  value={row.unitPrice}
                  onChange={(e) => updateRow(index, { unitPrice: e.target.value })}
                  className="input figures"
                />
                <span className="figures col-span-2 text-right text-sm font-semibold sm:col-span-1">
                  {formatMoney(amounts[index], currency)}
                </span>
                <button
                  type="button"
                  onClick={() => setRows((r) => r.filter((_, i) => i !== index))}
                  disabled={rows.length === 1}
                  className="grid size-8 place-items-center rounded-md text-pencil hover:bg-overdue-wash hover:text-overdue disabled:pointer-events-none disabled:opacity-30"
                  aria-label={t.invoiceForm.removeLine(index + 1)}
                >
                  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                    <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRows((r) => [...r, { ...EMPTY_ROW }])}
              className="btn btn-secondary btn-sm"
            >
              {t.invoiceForm.addLine}
            </button>
            <button
              type="button"
              onClick={() => setShowImport((v) => !v)}
              aria-expanded={showImport}
              className="btn btn-quiet btn-sm"
            >
              {t.invoiceForm.importGithub}
            </button>
          </div>
        </section>

        {showImport && (
          <GitHubImport
            currency={currency}
            onAdd={addImportedRows}
            onClose={() => setShowImport(false)}
          />
        )}
      </div>

      <aside className="sheet space-y-5 p-6 lg:sticky lg:top-6">
        <div className="grid grid-cols-3 gap-3">
          <label className="field">
            {t.invoiceForm.currency}
            <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="input px-2">
              <option value="EUR">EUR</option>
              <option value="USD">USD</option>
              <option value="MAD">MAD</option>
              <option value="GBP">GBP</option>
            </select>
          </label>
          <label className="field">
            {t.invoiceForm.taxPercent}
            <input
              inputMode="decimal"
              value={taxPercent}
              onChange={(e) => setTaxPercent(e.target.value)}
              className="input figures"
            />
          </label>
          <label className="field">
            {t.invoiceForm.discount}
            <input
              inputMode="decimal"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              className="input figures"
            />
          </label>
        </div>

        <dl className="figures space-y-2 border-t border-rule pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-pencil">{t.invoiceForm.subtotal}</dt>
            <dd>{formatMoney(totals.subtotal, currency)}</dd>
          </div>
          {discountCents > 0 && (
            <div className="flex justify-between">
              <dt className="text-pencil">{t.invoiceForm.discount}</dt>
              <dd>− {formatMoney(discountCents, currency)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-pencil">{t.invoiceForm.tax}</dt>
            <dd>{formatMoney(totals.tax, currency)}</dd>
          </div>
          <div className="flex items-baseline justify-between border-t border-graphite pt-3">
            <dt className="font-semibold">{t.common.total}</dt>
            <dd className="text-2xl font-extrabold tracking-tight">{formatMoney(totals.total, currency)}</dd>
          </div>
        </dl>

        {error && (
          <p role="alert" className="error-text">
            {error}
          </p>
        )}

        <div className="flex flex-col gap-2">
          <button type="submit" disabled={saving} className="btn btn-primary w-full">
            {saving ? t.common.saving : initial ? t.invoiceForm.saveDraft : t.invoiceForm.createDraft}
          </button>
          <button type="button" onClick={() => router.back()} className="btn btn-quiet w-full">
            {t.common.cancel}
          </button>
        </div>
      </aside>
    </form>
  );
}
