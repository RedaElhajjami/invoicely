import type { Metadata } from "next";

import { AppNav } from "@/components/app-nav";
import { PageHeader, PageShell } from "@/components/page-header";
import { getDictionary, toLocale } from "@/lib/i18n";

import { ProjectsBoard } from "./projects-board";

export async function generateMetadata({ params }: PageProps<"/[lang]/projects">): Promise<Metadata> {
  return { title: getDictionary(toLocale((await params).lang)).projects.title };
}

export default async function ProjectsPage({ params }: PageProps<"/[lang]/projects">) {
  const t = getDictionary(toLocale((await params).lang));
  return (
    <>
      <AppNav current="projects" />
      <PageShell>
        <PageHeader
          title={t.projects.title}
          description={t.projects.description}
        />
        <ProjectsBoard />
      </PageShell>
    </>
  );
}
