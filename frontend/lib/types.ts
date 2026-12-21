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
  paid_at: string | null;
  created_at: string;
  client: ClientSummary | null;
};

export type Invoice = InvoiceSummary & {
  client_id: string;
  subtotal: number;
  tax_rate: number; // points de base : 2000 = 20 %
  discount: number;
  public_token: string;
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

export type MonthlyRevenue = {
  currency: string;
  months: { month: string; paid: number }[]; // "2026-12", centimes ; 12 derniers mois
};

export type DashboardStats = {
  totals: CurrencyTotals[];
  counts: Record<InvoiceStatus, number>;
  recent: InvoiceSummary[];
  monthly: MonthlyRevenue[];
};

export type Profile = {
  id: string;
  full_name: string | null;
  company: string | null;
  address: string | null;
  logo_url: string | null;
  currency: string;
  hourly_rate: number; // centimes par heure
  account_mode: AccountMode;
};

/** freelancer : tout ; student / team : sans factures ni clients */
export type AccountMode = "freelancer" | "student" | "team";

export type ProfileInput = Partial<
  Pick<Profile, "full_name" | "company" | "address" | "currency" | "hourly_rate" | "account_mode">
>;

// ---------- GitHub ----------

export type GitHubStatus = { configured: boolean; connected: boolean; login: string | null };

export type GitHubRepo = { full_name: string; private: boolean; pushed_at: string | null };

export type SuggestedCommit = { sha: string; message: string; authored_at: string; url: string };

export type TimeSuggestion = {
  description: string;
  hours: string; // ex. "1.25" (arrondi au quart d'heure)
  minutes: number;
  pr_url: string | null;
  commits: SuggestedCommit[];
};

export type TimeSuggestions = {
  repo: string;
  login: string;
  since: string;
  until: string;
  hourly_rate: number; // centimes
  total_hours: string;
  items: TimeSuggestion[];
};

// ---------- Surveillance des sites ----------

export type MonitorStatus = "unknown" | "up" | "down";

export type MonitorCheck = {
  checked_at: string;
  is_up: boolean;
  status_code: number | null;
  response_ms: number | null;
  error: string | null;
};

export type Monitor = {
  id: string;
  name: string;
  url: string;
  client: { id: string; name: string } | null;
  is_active: boolean;
  status: MonitorStatus;
  last_checked_at: string | null;
  last_status_code: number | null;
  last_response_ms: number | null;
  last_error: string | null;
  status_changed_at: string | null;
  created_at: string;
  recent_checks: MonitorCheck[]; // la plus récente en premier
  uptime_percent: number | null;
};

export type MonitorInput = { name: string; url: string; client_id: string | null };

// ---------- Projets (Kanban) ----------

export type TaskStatus = "todo" | "in_progress" | "done";

export type Task = {
  id: string;
  client_id: string | null;
  project_id: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  position: number;
  github_issue_url: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type TaskInput = {
  title: string;
  description: string | null;
  github_issue_url: string | null;
};

export type GitHubIssue = { number: number; title: string; html_url: string; updated_at: string | null };

// ---------- Projets perso (tableau Kanban sans client) ----------

export type Project = { id: string; name: string; created_at: string };

// ---------- Activité et revues de PR ----------

export type GitHubState = {
  configured: boolean;
  connected: boolean;
  login: string | null;
  error: string | null;
};

export type ActivityCommit = {
  sha: string;
  message: string;
  url: string;
  authored_at: string;
  branch: string;
};

export type ActivityPull = {
  repo: string;
  number: number;
  title: string;
  url: string;
  created_at: string;
  updated_at: string;
  merged_at: string | null;
  draft: boolean;
  comments: number;
  author: string;
};

export type RepoActivity = {
  repo: string;
  minutes: number;
  commits_count: number;
  days: { day: string; minutes: number; commits: ActivityCommit[] }[];
  pulls_opened: ActivityPull[];
  pulls_merged: ActivityPull[];
};

export type DoneTask = { id: string; title: string; completed_at: string; board: string | null };

export type ActivityReport = {
  since: string;
  until: string;
  github: GitHubState;
  total_minutes: number;
  commits_count: number;
  repos: RepoActivity[];
  days: { day: string; commits: number; minutes: number }[];
  tasks_done: DoneTask[];
};

export type ReviewPull = ActivityPull & {
  stale: boolean;
  review: "approved" | "changes_requested" | null;
};

export type ReviewsReport = { github: GitHubState; to_review: ReviewPull[]; mine: ReviewPull[] };

export type DeployProvider = "vercel" | "render";
export type DeployStatus = "ready" | "building" | "failed" | "canceled";

export type DeployProviderState = {
  provider: DeployProvider;
  connected: boolean;
  account: string | null;
  team_id: string | null;
  error: string | null;
};

export type Deploy = {
  provider: DeployProvider;
  id: string;
  project: string;
  status: DeployStatus;
  created_at: string;
  url: string | null;
  logs_url: string | null;
  branch: string | null;
  commit_sha: string | null;
  commit_message: string | null;
  production: boolean;
};

export type DeploysReport = {
  configured: boolean;
  providers: DeployProviderState[];
  deploys: Deploy[];
};
