'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { handleCorrectionAction } from '@/lib/actions/admin';

/** 纠错处理：管理员备注输入 + 通过 / 驳回（带确认） */
export function CorrectionActions({ correctionId }: { correctionId: number }) {
  const router = useRouter();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(action: 'accept' | 'reject') {
    const label = action === 'accept' ? '通过' : '驳回';
    if (!window.confirm(`确定${label}该纠错申请吗？`)) return;
    setBusy(true);
    const res = await handleCorrectionAction(correctionId, action, note.trim());
    setBusy(false);
    if (res?.error) {
      window.alert(res.error);
      return;
    }
    setNote('');
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="管理员备注（可空）"
        className="input min-w-[160px] py-1.5 text-xs"
        disabled={busy}
      />
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => submit('accept')} disabled={busy} className="btn-primary btn-sm">
          通过
        </button>
        <button type="button" onClick={() => submit('reject')} disabled={busy} className="btn-ghost btn-sm">
          驳回
        </button>
      </div>
    </div>
  );
}
