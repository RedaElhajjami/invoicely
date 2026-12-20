"use client";

import { useCallback, useEffect, useState } from "react";

import { apiFetch } from "@/lib/api";
import type { Client, ClientInput } from "@/lib/types";

import { ClientForm } from "./client-form";
import { SkeletonTable } from "@/components/skeleton";

export function ClientsManager() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setClients(await apiFetch<Client[]>("/clients"));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial des données
    void load();
  }, [load]);

  async function create(input: ClientInput) {
    await apiFetch<Client>("/clients", { method: "POST", body: JSON.stringify(input) });
    await load();
  }

  async function update(id: string, input: ClientInput) {
    await apiFetch<Client>(`/clients/${id}`, { method: "PATCH", body: JSON.stringify(input) });
    setEditingId(null);
    await load();
  }

  async function remove(client: Client) {
    if (!window.confirm(`Supprimer le client « ${client.name} » ?`)) return;
    try {
      await apiFetch<void>(`/clients/${client.id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_20rem]">
      <section aria-label="Mes clients" className="min-w-0 space-y-3">
        {error && (
          <p role="alert" className="error-text">
            {error}
          </p>
        )}
        {loading ? (
          <SkeletonTable label="Chargement des clients" />
        ) : clients.length === 0 ? (
          <div className="sheet border-dashed p-10 text-center">
            <p className="font-semibold">Aucun client pour l&apos;instant</p>
            <p className="mt-1 text-pencil">
              Ajoutez votre premier client avec le formulaire pour pouvoir lui facturer.
            </p>
          </div>
        ) : (
          <div className="sheet overflow-x-auto">
            <table className="ledger">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Email</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {clients.map((client) =>
                  editingId === client.id ? (
                    <tr key={client.id} className="bg-ink-wash/40">
                      <td colSpan={3} className="py-5">
                        <ClientForm
                          layout="inline"
                          initial={client}
                          onSubmit={(input) => update(client.id, input)}
                          onCancel={() => setEditingId(null)}
                        />
                      </td>
                    </tr>
                  ) : (
                    <tr key={client.id}>
                      <td>
                        <p className="font-semibold">{client.name}</p>
                        {client.company && <p className="text-pencil">{client.company}</p>}
                      </td>
                      <td className="max-w-56 truncate text-pencil">{client.email}</td>
                      <td>
                        <div className="flex justify-end gap-1">
                          <button
                            onClick={() => setEditingId(client.id)}
                            className="btn btn-quiet btn-sm"
                          >
                            Modifier
                          </button>
                          <button
                            onClick={() => remove(client)}
                            className="btn btn-quiet btn-sm hover:text-overdue"
                          >
                            Supprimer
                          </button>
                        </div>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="new-client" className="sheet p-6 lg:sticky lg:top-6">
        <h2 id="new-client" className="mb-5 text-lg font-bold">
          Nouveau client
        </h2>
        <ClientForm onSubmit={create} />
      </section>
    </div>
  );
}
