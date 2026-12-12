'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

/** 商品图廊：主图 + 缩略图切换 */
export function ProductGallery({
  images,
  alt,
}: {
  images: Array<{ url: string; alt?: string | null }>;
  alt: string;
}) {
  const [active, setActive] = useState(0);
  const list = images.length > 0 ? images : [{ url: '/images/placeholder-plant.svg', alt }];
  const current = list[Math.min(active, list.length - 1)];

  return (
    <div>
      <div className="aspect-[4/3] overflow-hidden rounded-lg border border-warm-line bg-forest-mist">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={current.url}
          alt={current.alt || alt}
          className="h-full w-full object-cover"
        />
      </div>
      {list.length > 1 && (
        <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
          {list.map((img, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setActive(i)}
              className={cn(
                'h-20 w-20 shrink-0 overflow-hidden rounded-md border transition-colors',
                i === active ? 'border-maple' : 'border-warm-line hover:border-forest/40',
              )}
              aria-label={`查看第 ${i + 1} 张图片`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt={img.alt || alt} loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
