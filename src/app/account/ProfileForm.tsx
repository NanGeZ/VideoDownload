'use client';

import { useFormState, useFormStatus } from 'react-dom';
import type { ActionState } from '@/lib/actions/auth';
import { updateProfileAction } from '@/lib/actions/community';
import { ImageUpload } from '@/components/ImageUpload';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? '保存中…' : '保存资料'}
    </button>
  );
}

export function ProfileForm({
  initial,
}: {
  initial: { nickname: string; bio: string; avatarUrl: string | null };
}) {
  const [state, formAction] = useFormState<ActionState, FormData>(updateProfileAction, {});

  return (
    <form action={formAction} className="card p-6 sm:p-8">
      <div className="section-kicker mb-3">
        <span className="label-en">Profile</span>
      </div>
      <h2 className="text-xl font-bold text-forest">个人资料</h2>
      <p className="mt-1.5 text-sm text-ink-soft">这些信息会展示在你的主页与帖子中。</p>

      <div className="mt-6">
        <label htmlFor="profile-nickname" className="text-sm font-medium text-forest">昵称</label>
        <input
          id="profile-nickname"
          name="nickname"
          type="text"
          required
          minLength={2}
          maxLength={24}
          defaultValue={initial.nickname}
          className="input mt-2"
        />
        <p className="mt-1.5 text-xs text-ink-faint">2-24 个字符。</p>
      </div>

      <div className="mt-5">
        <label htmlFor="profile-bio" className="text-sm font-medium text-forest">个人简介</label>
        <textarea
          id="profile-bio"
          name="bio"
          maxLength={200}
          defaultValue={initial.bio}
          placeholder="介绍一下你的养枫经历…"
          className="input mt-2 h-24 resize-none"
        />
        <p className="mt-1.5 text-xs text-ink-faint">最多 200 字。</p>
      </div>

      <div className="mt-5">
        <p className="text-sm font-medium text-forest">头像</p>
        <div className="mt-2">
          <ImageUpload
            name="avatarUrl"
            initialUrls={initial.avatarUrl ? [initial.avatarUrl] : []}
            label="上传头像"
          />
        </div>
      </div>

      {state.error && <p className="mt-4 text-sm text-maple">{state.error}</p>}
      {state.success && <p className="mt-4 text-sm text-forest-moss">{state.success}</p>}

      <div className="mt-6 border-t border-warm-line pt-6">
        <SubmitButton />
      </div>
    </form>
  );
}
