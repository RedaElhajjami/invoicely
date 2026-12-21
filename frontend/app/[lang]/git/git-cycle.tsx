import { Fragment } from "react";

import type { Dictionary } from "@/lib/i18n";

const STEPS = ["git add", "git commit", "git push"];

/**
 * Le schéma du haut : les quatre endroits où vit un changement, et la commande qui le fait avancer.
 * Sur mobile, il se lit de haut en bas.
 */
export function GitCycle({ t }: { t: Dictionary["git"] }) {
  return (
    <section aria-labelledby="git-cycle-title" className="rounded-2xl bg-night p-6 text-white sm:p-8">
      <h2 id="git-cycle-title" className="display text-xl font-bold">
        {t.cycleTitle}
      </h2>
      <ol className="mt-6 grid gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] lg:items-center">
        {t.stations.map((station, i) => (
          <Fragment key={station.name}>
            <li className="rounded-xl border border-white/15 px-4 py-3">
              <p className="font-bold">{station.name}</p>
              <p className="text-sm text-white/65">{station.text}</p>
            </li>
            {i < STEPS.length && (
              <li className="flex items-center gap-2 pl-4 lg:flex-col lg:gap-1 lg:pl-0">
                <code className="rounded-md bg-highlighter px-2 py-0.5 font-mono text-[0.8125rem] font-semibold text-night">
                  {STEPS[i]}
                </code>
                <span aria-hidden="true" className="text-lg leading-none text-white/50">
                  <span className="lg:hidden">↓</span>
                  <span className="hidden lg:inline">→</span>
                </span>
              </li>
            )}
          </Fragment>
        ))}
      </ol>
      <p className="mt-4 flex flex-wrap items-center gap-2 border-t border-dashed border-white/20 pt-4 text-sm text-white/75">
        <span aria-hidden="true" className="text-lg leading-none text-white/50">↩</span>
        <code className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[0.8125rem] font-semibold text-white">
          git pull
        </code>
        {t.backToYou}
      </p>
    </section>
  );
}
