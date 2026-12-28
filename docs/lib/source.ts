import { llms, loader } from 'fumadocs-core/source';
import { basePath, docsRoute, siteUrl } from './shared';
import { defineDocs } from 'fumadocs-mdx/macro';
import { applyMdxPreset } from 'fumadocs-mdx/config';
import { remarkMdxMermaid } from 'fumadocs-core/mdx-plugins';
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema';
import { z } from 'zod';
import { codeThemes, codeTransformers } from './code-highlight';

const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    // source : fichier du dépôt dont la page est tirée, version : celle d'un skill (pages générées par scripts/generate-pages.mjs)
    schema: pageSchema.extend({ source: z.string().optional(), version: z.string().optional() }),
    // Options par défaut, sauf les blocs de code dans un langage inconnu de Shiki (gitignore…) : du texte brut,
    // plutôt qu'un build qui échoue sur un README de skill
    mdxOptions: applyMdxPreset({
      // Blocs ```mermaid rendus en schémas (components/mermaid.tsx)
      remarkPlugins: [remarkMdxMermaid],
      // Thèmes et couleurs des en-têtes de scripts (```text usage) : lib/code-highlight.ts. La classe language-… permet
      // de revenir à la ligne dans les blocs de texte et de prose (app/global.css), pas dans le code
      rehypeCodeOptions: {
        fallbackLanguage: 'text',
        addLanguageClass: true,
        themes: codeThemes,
        transformers: codeTransformers,
      },
    }),
  },
  meta: {
    schema: metaSchema,
  },
});

export const source = loader(docs.toFumadocsSource(), {
  baseUrl: docsRoute,
  plugins: [],
});

export const docsLlms = llms(source, {
  renderPage: async (page) => `# ${page.data.title} (${siteUrl}${page.url})

${await page.data.getText('processed')}`,
  // Liens vers les pages Markdown (/llms.mdx/…), absolus sur le site déployé
  renderUrl: (item) => `${siteUrl || basePath}${/^\/.*\.(md|txt)$/.test(item.url) ? `/llms.mdx${item.url}` : item.url}`,
});
