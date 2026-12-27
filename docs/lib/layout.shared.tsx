import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { Logo } from '@/components/logo';
import { docsRoute, repoUrl } from './shared';

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: <Logo />,
    },
    links: [
      { text: 'Documentation', url: docsRoute, active: 'nested-url' },
      { text: 'Galerie', url: `${docsRoute}/galerie` },
    ],
    githubUrl: repoUrl,
  };
}
