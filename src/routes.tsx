import type { RouteRecord } from 'vite-react-ssg';
import { Layout } from './components/Layout';
import { paths } from './content';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProjectPage } from './pages/ProjectPage';

// The devlog routes return with the devlog.
export const routes: RouteRecord[] = [
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      // A project, its privacy policy, and its account-deletion page are one page in three views:
      // moving between them turns it.
      { path: 'projects/:slug', element: <ProjectPage />, getStaticPaths: () => paths.projects },
      // Only projects with a loaded privacy.mdx (unfilled ones: dev and Netlify previews only).
      {
        path: 'projects/:slug/privacy',
        element: <ProjectPage view="privacy" />,
        getStaticPaths: () => paths.privacy,
      },
      // Only projects with a loaded delete-account.mdx, which goes live with the policy.
      {
        path: 'projects/:slug/delete-account',
        element: <ProjectPage view="deletion" />,
        getStaticPaths: () => paths.deletion,
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
