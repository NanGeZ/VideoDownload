'use client';

import { toggleFeaturedAction } from '@/lib/actions/admin-shop';

/** 推荐位开关：勾选/取消后立即提交 */
export function FeaturedToggle({
  targetType,
  targetId,
  checked,
  label,
}: {
  targetType: 'species' | 'product';
  targetId: number;
  checked: boolean;
  label: string;
}) {
  return (
    <form
      action={toggleFeaturedAction.bind(null, targetType, targetId)}
      className="inline-flex items-center gap-2"
    >
      <input
        type="checkbox"
        name="value"
        value="true"
        defaultChecked={checked}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="h-4 w-4"
        aria-label={label}
      />
      <input type="hidden" name="value" value="false" />
      <button type="submit" className="sr-only">
        保存
      </button>
    </form>
  );
}
