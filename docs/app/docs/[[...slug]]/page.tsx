import { source } from '@/lib/source';
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from 'fumadocs-ui/layouts/docs/page';
import { notFound } from 'next/navigation';
import { getMDXComponents } from '@/components/mdx';
import type { Metadata } from 'next';
import { createRelativeLink } from 'fumadocs-ui/mdx';
import { SkillFacts, SkillPhase } from '@/components/skill-header';
import { basePath, githubFile } from '@/lib/shared';
import { findSkill } from '@/lib/skills';

export default async function Page(props: PageProps<'/docs/[[...slug]]'>) {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();

  const { body: MDX, toc } = await page.data.load();
  // Le bouton fetch cette adresse dans le navigateur : Next.js ne la préfixe pas
  const markdownUrl = `${basePath}/llms.mdx${page.url}.md`;
  // Pages générées : le fichier dont elles sont tirées (README d'un skill, schémas…), sinon la page elle-même
  const githubUrl = githubFile(page.data.source ?? `docs/content/docs/${page.path}`);
  // Page d'un skill : titre et texte court de l'accueil, la description longue du SKILL.md restant celle des métadonnées
  const found = page.slugs[0] === 'skills' ? findSkill(page.slugs[1]) : undefined;

  return (
    <DocsPage toc={toc} full={page.data.full}>
      {found ? <SkillPhase {...found} /> : null}
      <DocsTitle>{found?.skill.title ?? page.data.title}</DocsTitle>
      <DocsDescription className="mb-0">{found?.skill.text ?? page.data.description}</DocsDescription>
      {found ? <SkillFacts name={found.skill.name} version={page.data.version} outputs={found.skill.outputs} /> : null}
      <div className="flex flex-row gap-2 items-center border-b pb-6">
        <MarkdownCopyButton markdownUrl={markdownUrl} />
        <ViewOptionsPopover markdownUrl={markdownUrl} githubUrl={githubUrl} />
      </div>
      <DocsBody>
        <MDX
          components={getMDXComponents({
            // Liens relatifs entre fichiers de content/docs
            a: createRelativeLink(source, page),
          })}
        />
      </DocsBody>
    </DocsPage>
  );
}

export async function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata(props: PageProps<'/docs/[[...slug]]'>): Promise<Metadata> {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();

  const found = page.slugs[0] === 'skills' ? findSkill(page.slugs[1]) : undefined;
  return {
    title: found ? `${found.skill.name} · ${found.skill.title}` : page.data.title,
    description: page.data.description,
  };
}
