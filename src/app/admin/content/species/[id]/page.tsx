import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { AdminHeader } from '@/components/admin/ui';
import { SpeciesForm, type SpeciesFormValues } from '../SpeciesForm';

export const dynamic = 'force-dynamic';

export default async function EditSpeciesPage({ params }: { params: { id: string } }) {
  const id = Number(params.id);
  const species = Number.isFinite(id)
    ? await db.species.findUnique({ where: { id }, include: { images: { orderBy: { sortOrder: 'asc' } } } })
    : null;
  if (!species) redirect('/admin/content/species');

  const values: SpeciesFormValues = {
    id: species.id,
    slug: species.slug,
    nameZh: species.nameZh,
    nameEn: species.nameEn ?? '',
    alias: species.alias ?? '',
    scientificName: species.scientificName ?? '',
    family: species.family ?? '',
    genus: species.genus ?? '',
    origin: species.origin ?? '',
    intro: species.intro ?? '',
    leafTrait: species.leafTrait ?? '',
    springColor: species.springColor ?? '',
    summerColor: species.summerColor ?? '',
    autumnColor: species.autumnColor ?? '',
    branchTrait: species.branchTrait ?? '',
    growthHabit: species.growthHabit ?? '',
    plantShape: species.plantShape ?? '',
    suitableEnv: species.suitableEnv ?? '',
    hardiness: species.hardiness ?? '',
    lightNeed: species.lightNeed ?? '',
    growthRate: species.growthRate ?? '',
    careDifficulty: species.careDifficulty ?? '',
    propagation: species.propagation ?? '',
    tissueCulture: species.tissueCulture ?? '',
    faq: species.faq ?? '',
    verificationStatus: species.verificationStatus,
    sourceNote: species.sourceNote ?? '',
    coverUrl: species.coverUrl ?? '',
    imageUrls: species.images.map((img) => img.url),
    isRecommended: species.isRecommended,
    sortOrder: species.sortOrder,
    status: species.status,
    seoTitle: species.seoTitle ?? '',
    seoDescription: species.seoDescription ?? '',
    seoKeywords: species.seoKeywords ?? '',
    canonical: species.canonical ?? '',
    robots: species.robots ?? '',
  };

  return (
    <div>
      <AdminHeader title="编辑品种" description={`正在编辑：${species.nameZh}`} />
      <SpeciesForm species={values} />
    </div>
  );
}
