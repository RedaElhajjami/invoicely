// Types partagés avec l'API FastAPI

export type Client = {
  id: string;
  name: string;
  email: string;
  company: string | null;
  address: string | null;
  created_at: string;
};

export type ClientInput = {
  name: string;
  email: string;
  company: string | null;
  address: string | null;
};

export type InvoiceStatus = "draft" | "sent" | "paid" | "overdue" | "cancelled";

export type ClientSummary = { id: string; name: string; email: string };

export type InvoiceItem = {
  id: string;
  description: string;
  quantity: string;
  unit_price: number; // centimes
  amount: number; // centimes
  position: number;
};

export type InvoiceSummary = {
  id: string;
  number: string;
  status: InvoiceStatus;
  issue_date: string;
  due_date: string;
  currency: string;
  total: number; // centimes
  created_at: string;
  client: ClientSummary | null;
};

export type Invoice = InvoiceSummary & {
  client_id: string;
  subtotal: number;
  tax_rate: number; // points de base : 2000 = 20 %
  discount: number;
  public_token: string;
  paid_at: string | null;
  items: InvoiceItem[];
};

export type InvoiceItemInput = { description: string; quantity: string; unit_price: number };

export type InvoiceInput = {
  client_id: string;
  issue_date: string;
  due_date: string;
  currency: string;
  tax_rate: number;
  discount: number;
  items: InvoiceItemInput[];
};

export type PublicInvoice = {
  number: string;
  status: InvoiceStatus;
  issue_date: string;
  due_date: string;
  currency: string;
  subtotal: number;
  tax_rate: number;
  discount: number;
  total: number;
  paid_at: string | null;
  client: { name: string; company: string | null } | null;
  issuer: {
    full_name: string | null;
    company: string | null;
    address: string | null;
    logo_url: string | null;
  };
  items: { description: string; quantity: string; unit_price: number; amount: number }[];
};

export type CurrencyTotals = {
  currency: string;
  invoiced: number;
  paid: number;
  pending: number;
  overdue: number;
};

export type DashboardStats = {
  totals: CurrencyTotals[];
  counts: Record<InvoiceStatus, number>;
  recent: InvoiceSummary[];
};
