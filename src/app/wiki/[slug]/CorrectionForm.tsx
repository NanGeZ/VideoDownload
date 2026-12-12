'use client';

import { useEffect, useRef } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { submitCorrectionAction } from '@/lib/actions/interactions';
import type { ActionState } from '@/lib/actions/auth';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-maple btn-sm" disabled={pending}>
      {pending ? '提交中…' : '提交纠错'}
    </button>
  );
}

/** 品种纠错 / 补充表单（登录后可用） */
export function CorrectionForm({ speciesId, path }: { speciesId: number; path: string }) {
  const [state, formAction] = useFormState<ActionState, FormData>(async (_prev, formData) => {
    const content = String(formData.get('content') ?? '');
    return submitCorrectionAction(speciesId, content, path);
  }, {});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="w-full">
      <textarea
        name="content"
        required
        minLength={5}
        maxLength={2000}
        placeholder="例如：秋色描述与实际表现不符，建议补充「低温后转为橙红」……"
        className="input h-28 resize-none"
      />
      <div className="mt-2 flex items-center justify-between gap-4">
        <p className={`text-xs ${state.error ? 'text-maple' : 'text-forest-moss'}`}>
          {state.error || state.success || ''}
        </p>
        <SubmitButton />
      </div>
    </form>
  );
}
