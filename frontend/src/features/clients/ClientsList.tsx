import React, { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Building2, Mail, Phone, Plus, Ruler, Search, User } from "lucide-react";
import { extractApiErrorMessage } from "../../api/client";
import { createClient } from "../../api/clients";
import { EmptyState, InlineBanner } from "../../components/FeedbackStates";
import { Modal } from "../../components/Modal";
import {
  CLIENT_TYPE_LABELS,
  type Client,
  type ClientType,
} from "../../types/erp";

export interface ClientsListProps {
  clients: Client[];
  onInspectMeasurements: (client: Client) => void;
}

export const ClientsList: React.FC<ClientsListProps> = ({
  clients,
  onInspectMeasurements,
}) => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<ClientType | "ALL">("ALL");
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState("");
  const [taxId, setTaxId] = useState("");
  const [clientType, setClientType] = useState<ClientType>("CORPORATE");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (typeFilter !== "ALL" && c.client_type !== typeFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.tax_id.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
      );
    });
  }, [clients, search, typeFilter]);

  const createMutation = useMutation({
    mutationFn: createClient,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["clients"] });
      setModalOpen(false);
      setName("");
      setTaxId("");
      setEmail("");
      setPhone("");
      setAddress("");
      setFormError(null);
    },
    onError: (err: unknown) => {
      setFormError(extractApiErrorMessage(err));
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    createMutation.mutate({
      name: name.trim(),
      tax_id: taxId.trim().toUpperCase(),
      client_type: clientType,
      email: email.trim(),
      phone: phone.trim(),
      address: address.trim(),
      is_active: true,
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cliente por razón social, RIF o correo..."
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as ClientType | "ALL")
            }
            className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200"
          >
            <option value="ALL">Todos los tipos</option>
            <option value="CORPORATE">Corporativos</option>
            <option value="INDIVIDUAL">Individuales</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 transition"
        >
          <Plus className="w-4 h-4" />
          Nuevo Cliente
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Sin clientes coincidentes"
          description="Registra un cliente corporativo o particular para gestionar sus fichas antropométricas y órdenes."
          actionLabel="Registrar Cliente"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((client) => {
            const count =
              client.measurement_profiles?.length ?? client.profiles_count ?? 0;
            return (
              <div
                key={client.id}
                className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-800 text-amber-300 border border-slate-700">
                      {client.client_type === "CORPORATE" ? (
                        <Building2 className="w-3 h-3" />
                      ) : (
                        <User className="w-3 h-3" />
                      )}
                      {CLIENT_TYPE_LABELS[client.client_type]}
                    </span>
                    <span className="font-mono text-xs text-slate-400">
                      {client.tax_id}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-white">
                    {client.name}
                  </h3>

                  <div className="space-y-1 text-xs text-slate-400">
                    {client.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-slate-500" />
                        <span>{client.email}</span>
                      </div>
                    )}
                    {client.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-slate-500" />
                        <span>{client.phone}</span>
                      </div>
                    )}
                    {client.address && (
                      <p className="text-slate-500 pt-1">{client.address}</p>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-slate-400">
                    <strong className="text-white font-mono">{count}</strong>{" "}
                    fichas antropométricas
                  </span>
                  <button
                    type="button"
                    onClick={() => onInspectMeasurements(client)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-amber-300 inline-flex items-center gap-1.5 transition"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    Gestionar Medidas
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registrar Nuevo Cliente"
        subtitle="Clientes corporativos, organismos de seguridad o particulares"
      >
        <form onSubmit={handleCreate} className="space-y-3.5 text-xs">
          {formError && (
            <InlineBanner
              variant="error"
              message={formError}
              onDismiss={() => setFormError(null)}
            />
          )}

          <div>
            <label className="block text-slate-300 mb-1">
              Razón Social o Nombre Completo *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Blindados Industriales del Centro C.A."
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">
                RIF / Documento Fiscal *
              </label>
              <input
                type="text"
                required
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                placeholder="J-40998877-1"
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Tipo</label>
              <select
                value={clientType}
                onChange={(e) => setClientType(e.target.value as ClientType)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
              >
                <option value="CORPORATE">Corporativo</option>
                <option value="INDIVIDUAL">Individual</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Correo</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="compras@empresa.com"
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Teléfono</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+58 241-000-0000"
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 mb-1">Dirección</label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Dirección fiscal o de despacho..."
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold"
            >
              {createMutation.isPending ? "Guardando..." : "Guardar Cliente"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
