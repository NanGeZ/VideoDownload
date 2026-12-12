import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { AdminHeader } from '@/components/admin/ui';
import { PageForm, type PageFormValues } from '../PageForm';

export const dynamic = 'force-dynamic';

export default async function EditPagePage({ params }: { params: { id: string } }) {
  const id = Number(params.id);
  const page = Number.isFinite(id) ? await db.page.findUnique({ where: { id } }) : null;
  if (!page) redirect('/admin/content/pages');

  const values: PageFormValues = {
    id: page.id,
    slug: page.slug,
    title: page.title,
    summary: page.summary ?? '',
    coverUrl: page.coverUrl ?? '',
    content: page.content,
    template: page.template,
    status: page.status,
    seoTitle: page.seoTitle ?? '',
    seoDescription: page.seoDescription ?? '',
    seoKeywords: page.seoKeywords ?? '',
    canonical: page.canonical ?? '',
    robots: page.robots ?? '',
  };

  return (
    <div>
      <AdminHeader title="编辑页面" description={`正在编辑：${page.title}`} />
      <PageForm page={values} />
    </div>
  );
}
