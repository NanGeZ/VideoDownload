import Link from 'next/link';
import { cn, formatDate, formatPrice, truncate } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';

/** 品种卡片（枫树百科） */
export function SpeciesCard({
  species,
  className,
}: {
  species: {
    slug: string;
    nameZh: string;
    nameEn?: string | null;
    coverUrl?: string | null;
    springColor?: string | null;
    autumnColor?: string | null;
    verificationStatus?: string;
  };
  className?: string;
}) {
  return (
    <Link
      href={`/wiki/${species.slug}`}
      className={cn('card card-hover group block overflow-hidden', className)}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-forest-mist">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={species.coverUrl || '/images/placeholder-plant.svg'}
          alt={species.nameZh}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
        {species.verificationStatus === 'PENDING' && (
          <span className="badge-warn absolute left-3 top-3">资料待核实</span>
        )}
      </div>
      <div className="p-4">
        <h3 className="text-base font-semibold text-forest group-hover:text-maple">
          {species.nameZh}
        </h3>
        {species.nameEn && (
          <p className="mt-0.5 font-display text-xs italic text-ink-faint">{species.nameEn}</p>
        )}
        {(species.springColor || species.autumnColor) && (
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-soft">
            {[species.springColor, species.autumnColor].filter(Boolean).join(' · ')}
          </p>
        )}
      </div>
    </Link>
  );
}

/** 文章卡片（种植养护 / 企业动态） */
export function ArticleCard({
  article,
  className,
}: {
  article: {
    slug: string;
    title: string;
    summary?: string | null;
    coverUrl?: string | null;
    publishedAt?: Date | string | null;
    readingMinutes?: number | null;
    category?: { name: string } | null;
  };
  className?: string;
}) {
  return (
    <Link href={`/guide/${article.slug}`} className={cn('card card-hover group block overflow-hidden', className)}>
      <div className="relative aspect-[16/9] overflow-hidden bg-forest-mist">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={article.coverUrl || '/images/placeholder-plant.svg'}
          alt={article.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
      </div>
      <div className="p-5">
        <div className="flex items-center gap-2 text-xs text-ink-faint">
          {article.category && <span className="badge-forest">{article.category.name}</span>}
          {article.publishedAt && <time dateTime={new Date(article.publishedAt).toISOString()}>{formatDate(article.publishedAt)}</time>}
          {article.readingMinutes ? <span>约 {article.readingMinutes} 分钟</span> : null}
        </div>
        <h3 className="mt-2.5 line-clamp-2 text-lg font-semibold leading-snug text-forest group-hover:text-maple">
          {article.title}
        </h3>
        {article.summary && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-soft">{article.summary}</p>
        )}
      </div>
    </Link>
  );
}

const POST_TYPE_LABEL: Record<string, { label: string; className: string }> = {
  IDENTIFY: { label: '品种鉴定', className: 'badge-maple' },
  QA: { label: '养护问答', className: 'badge-forest' },
  SHOWCASE: { label: '晒树', className: 'badge-gold' },
  DIARY: { label: '成长日记', className: 'badge-forest' },
  TRADE: { label: '买卖交流', className: 'badge-neutral' },
  DISCUSSION: { label: '综合交流', className: 'badge-neutral' },
};

export function PostTypeBadge({ type }: { type: string }) {
  const meta = POST_TYPE_LABEL[type] ?? POST_TYPE_LABEL.DISCUSSION;
  return <span className={meta.className}>{meta.label}</span>;
}

/** 帖子卡片（社区） */
export function PostCard({
  post,
  className,
}: {
  post: {
    id: number;
    title: string;
    content: string;
    type: string;
    isEssence?: boolean;
    likesCount: number;
    commentsCount: number;
    views?: number;
    createdAt: Date | string;
    images?: Array<{ url: string; alt?: string | null }>;
    user: { id: number; nickname: string; avatarUrl?: string | null };
    category?: { name: string } | null;
  };
  className?: string;
}) {
  return (
    <article className={cn('card card-hover overflow-hidden', className)}>
      <div className="flex gap-4 p-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <PostTypeBadge type={post.type} />
            {post.category && <span className="text-xs text-ink-faint">{post.category.name}</span>}
            {post.isEssence && <span className="badge-gold">精华</span>}
          </div>
          <h3 className="mt-2 line-clamp-2 text-lg font-semibold leading-snug">
            <Link href={`/post/${post.id}`} className="text-forest hover:text-maple">
              {post.title}
            </Link>
          </h3>
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-soft">
            {truncate(post.content, 100)}
          </p>
          <div className="mt-3 flex items-center gap-4 text-xs text-ink-faint">
            <Link href={`/u/${post.user.id}`} className="flex items-center gap-1.5 hover:text-forest">
              <Avatar nickname={post.user.nickname} avatarUrl={post.user.avatarUrl} size="sm" />
              {post.user.nickname}
            </Link>
            <time dateTime={new Date(post.createdAt).toISOString()}>{formatDate(post.createdAt)}</time>
            <span>{post.commentsCount} 评论</span>
            <span>{post.likesCount} 赞</span>
          </div>
        </div>
        {post.images && post.images.length > 0 && (
          <div className="hidden h-24 w-24 shrink-0 overflow-hidden rounded-md border border-warm-line sm:block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={post.images[0].url} alt={post.images[0].alt || post.title} loading="lazy" className="h-full w-full object-cover" />
          </div>
        )}
      </div>
    </article>
  );
}

/** 商品卡片（植物商城） */
export function ProductCard({
  product,
  className,
}: {
  product: {
    slug: string;
    name: string;
    subtitle?: string | null;
    coverUrl?: string | null;
    priceFrom?: number | null;
    originalPriceFrom?: number | null;
    salesCount?: number;
    species?: { nameZh: string } | null;
    skus?: Array<{ price: number }>;
  };
  className?: string;
}) {
  const price = product.priceFrom ?? (product.skus && product.skus.length > 0
    ? Math.min(...product.skus.map((s) => s.price))
    : null);

  return (
    <Link href={`/product/${product.slug}`} className={cn('card card-hover group block overflow-hidden', className)}>
      <div className="relative aspect-square overflow-hidden bg-forest-mist">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={product.coverUrl || '/images/placeholder-plant.svg'}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
      </div>
      <div className="p-4">
        <h3 className="line-clamp-1 text-base font-semibold text-forest group-hover:text-maple">
          {product.name}
        </h3>
        {product.subtitle && (
          <p className="mt-1 line-clamp-1 text-xs text-ink-soft">{product.subtitle}</p>
        )}
        <div className="mt-3 flex items-baseline justify-between">
          <div className="flex items-baseline gap-1.5">
            <span className="text-lg font-semibold text-maple">{price != null ? formatPrice(price) : '咨询客服'}</span>
            {price != null && <span className="text-xs text-ink-faint">起</span>}
            {product.originalPriceFrom != null && product.originalPriceFrom > (price ?? 0) && (
              <span className="text-xs text-ink-faint line-through">{formatPrice(product.originalPriceFrom)}</span>
            )}
          </div>
          {product.salesCount ? <span className="text-xs text-ink-faint">已售 {product.salesCount}</span> : null}
        </div>
        {product.species && (
          <p className="mt-2 text-xs text-ink-faint">品种：{product.species.nameZh}</p>
        )}
      </div>
    </Link>
  );
}
