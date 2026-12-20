import type { Metadata } from "next";

import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";

import { ProjectsBoard } from "./projects-board";

export const metadata: Metadata = { title: "Projets" };

export default function ProjectsPage() {
  return (
    <>
      <AppNav current="projects" />
      <PageShell>
        <PageHeader
          title="Projets"
          description="Un tableau par client : glissez les tâches d'une colonne à l'autre, et reliez-les aux issues GitHub du projet."
        />
        <ProjectsBoard />
      </PageShell>
    </>
  );
}
