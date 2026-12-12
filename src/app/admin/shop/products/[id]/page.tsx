import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { AdminHeader } from '@/components/admin/ui';
import { ProductForm } from '../ProductForm';

export const dynamic = 'force-dynamic';

export default async function AdminProductEditPage({ params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isFinite(id)) notFound();

  const [product, categories, speciesList] = await Promise.all([
    db.product.findUnique({
      where: { id },
      include: {
        skus: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
        images: { orderBy: { sortOrder: 'asc' } },
      },
    }),
    db.category.findMany({
      where: { type: 'shop' },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: { id: true, name: true },
    }),
    db.species.findMany({
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: { id: true, nameZh: true },
    }),
  ]);

  if (!product) notFound();

  return (
    <div>
      <AdminHeader
        title={`编辑商品：${product.name}`}
        description="修改商品信息、规格与 SEO 设置，保存后立即生效"
      />
      <ProductForm
        categories={categories}
        speciesList={speciesList}
        product={{
          id: product.id,
          name: product.name,
          slug: product.slug,
          subtitle: product.subtitle ?? '',
          categoryId: product.categoryId,
          speciesId: product.speciesId,
          description: product.description ?? '',
          coverUrl: product.coverUrl ?? '',
          videoUrl: product.videoUrl ?? '',
          shippingNote: product.shippingNote ?? '',
          afterSaleNote: product.afterSaleNote ?? '',
          plantingAdvice: product.plantingAdvice ?? '',
          skuLabel: product.skuLabel,
          status: product.status,
          isRecommended: product.isRecommended,
          seoTitle: product.seoTitle ?? '',
          seoDescription: product.seoDescription ?? '',
          seoKeywords: product.seoKeywords ?? '',
          canonical: product.canonical ?? '',
          robots: product.robots ?? '',
        }}
        skus={product.skus.map((s) => ({
          id: s.id,
          name: s.name,
          spec: s.spec,
          price: s.price,
          originalPrice: s.originalPrice,
          stock: s.stock,
          sortOrder: s.sortOrder,
          status: s.status,
        }))}
        images={product.images.map((img) => img.url)}
      />
    </div>
  );
}
