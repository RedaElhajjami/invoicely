import { formatMoney } from "@/lib/money";

// Facture d'exemple (contenu fictif) affichée sur l'accueil et la connexion.
const ITEMS = [
  { description: "Identité visuelle : logo et charte", quantity: 1, amount: 180000 },
  { description: "Déclinaison packaging, 3 formats", quantity: 3, amount: 72000 },
  { description: "Séance photo produits (demi-journée)", quantity: 1, amount: 45000 },
];
const SUBTOTAL = ITEMS.reduce((sum, item) => sum + item.amount, 0);
const TAX = Math.round(SUBTOTAL * 0.2);

export function SampleInvoice({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`document w-full text-graphite ${compact ? "p-6 text-[13px]" : "p-8 text-sm"}`}
      aria-label="Exemple de facture payée"
      role="img"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-bold">Inès Moreau</p>
          <p className="text-pencil">Design graphique, Lyon</p>
        </div>
        <div className="text-right">
          <p className="text-pencil">Facture</p>
          <p className="figures font-bold">INV-2026-0042</p>
        </div>
      </div>

      <div className="mt-6 flex justify-between gap-4 border-t border-rule pt-4">
        <div>
          <p className="text-pencil">Facturé à</p>
          <p className="font-semibold">Boulangerie Atlas</p>
        </div>
        <div className="text-right">
          <p className="text-pencil">À payer avant le</p>
          <p className="figures font-semibold">15 janvier 2027</p>
        </div>
      </div>

      <table className="mt-6 w-full">
        <tbody>
          {ITEMS.map((item) => (
            <tr key={item.description} className="border-b border-rule">
              <td className="py-2 pr-4">{item.description}</td>
              <td className="figures py-2 text-right whitespace-nowrap">
                {formatMoney(item.amount)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-5 flex items-end justify-between gap-4">
        <div className={`stamp stamp-in ${compact ? "text-xl" : "text-2xl sm:text-3xl"}`} aria-hidden="true">
          Payée
          <span className="mt-1 text-[0.4em] font-bold tracking-normal">le 9 janvier 2027</span>
        </div>
        <dl className="figures w-full max-w-60 space-y-1">
          <div className="flex justify-between text-pencil">
            <dt>TVA 20 %</dt>
            <dd>{formatMoney(TAX)}</dd>
          </div>
          <div className="flex items-baseline justify-between border-t border-graphite pt-2">
            <dt className="font-semibold">Total</dt>
            <dd className={`font-extrabold ${compact ? "text-xl" : "text-2xl"}`}>
              <span className="highlight">{formatMoney(SUBTOTAL + TAX)}</span>
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
