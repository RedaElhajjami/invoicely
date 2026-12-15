import type { ReactNode } from "react";

/** En-tête de page : titre à gauche, actions à droite. */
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
      <div className="space-y-2">
        <h1 className="page-title">{title}</h1>
        {description && <p className="max-w-prose text-pencil">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Conteneur standard des pages de l'app connectée. */
export function PageShell({ children }: { children: ReactNode }) {
  return <main className="mx-auto w-full max-w-6xl flex-1 px-6 pb-20 pt-10">{children}</main>;
}
