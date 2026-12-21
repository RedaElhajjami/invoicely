import type { ReactNode } from "react";

/** En-tête de page : grand titre étroit à gauche, actions à droite. */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 pb-8">
      <div className="space-y-3">
        <h1 className="page-title">{title}</h1>
        {description && <p className="max-w-2xl text-lg text-pencil">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Conteneur des pages de l'app connectée, à droite du menu latéral. */
export function PageShell({ children }: { children: ReactNode }) {
  return (
    <main className="app-main w-full flex-1 pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
      <div className="mx-auto w-full max-w-6xl px-5 pt-8 pb-20 sm:px-8 lg:px-10 lg:pt-10">
        {children}
      </div>
    </main>
  );
}
