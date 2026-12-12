'use client';

import { useRouter } from 'next/navigation';
import { deleteCategoryAction } from '@/lib/actions/admin';
import { ActionButton } from '@/components/admin/ui';

/** 分类删除按钮：带确认，删除被拦截（存在子分类/关联内容）时弹出原因 */
export function CategoryDeleteButton({ categoryId, name }: { categoryId: number; name: string }) {
  const router = useRouter();

  return (
    <ActionButton
      confirm={`确定删除分类「${name}」吗？`}
      action={async () => {
        const res = await deleteCategoryAction(categoryId);
        if (res?.error) {
          window.alert(res.error);
          return;
        }
        router.refresh();
      }}
    >
      删除
    </ActionButton>
  );
}
