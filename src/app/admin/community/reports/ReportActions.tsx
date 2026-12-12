'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { handleReportAction } from '@/lib/actions/admin';

/** 举报处理：处理备注输入 + 处理 / 忽略（带确认） */
export function ReportActions({ reportId }: { reportId: number }) {
  const router = useRouter();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(action: 'resolve' | 'dismiss') {
    const label = action === 'resolve' ? '处理' : '忽略';
    if (!window.confirm(`确定${label}该举报吗？`)) return;
    setBusy(true);
    const res = await handleReportAction(reportId, action, note.trim());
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
        placeholder="处理备注（可空）"
        className="input min-w-[160px] py-1.5 text-xs"
        disabled={busy}
      />
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => submit('resolve')} disabled={busy} className="btn-primary btn-sm">
          处理
        </button>
        <button type="button" onClick={() => submit('dismiss')} disabled={busy} className="btn-ghost btn-sm">
          忽略
        </button>
      </div>
    </div>
  );
}
