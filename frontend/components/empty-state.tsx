import type { ComponentType, ReactNode } from "react";

/** Écran vide : ce qui manque, et comment le remplir. */
export function EmptyState({
  Icon,
  title,
  children,
  action,
}: {
  Icon: ComponentType<{ size?: number }>;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="sheet flex flex-col items-center border-dashed px-6 py-12 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-ink-wash text-ink">
        <Icon size={26} />
      </span>
      <p className="mt-4 text-lg font-bold">{title}</p>
      {children && <p className="mt-1 max-w-md text-pencil">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
