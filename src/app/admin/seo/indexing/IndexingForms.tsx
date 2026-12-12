'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { Field, Panel } from '@/components/admin/ui';
import { saveSettingAction } from '@/lib/actions/admin-shop';
import type { ActionState } from '@/lib/actions/auth';

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary btn-sm" disabled={pending}>
      {pending ? '保存中…' : label}
    </button>
  );
}

/** 搜索引擎验证 + AI 爬虫策略（group=verify）与热门搜索词（group=seo） */
export function IndexingForms({
  verifyBaidu,
  verifyGoogle,
  verifyBing,
  aiCrawlerPolicy,
  hotSearches,
}: {
  verifyBaidu: string;
  verifyGoogle: string;
  verifyBing: string;
  aiCrawlerPolicy: string;
  hotSearches: string;
}) {
  const [verifyState, verifyAction] = useFormState<ActionState, FormData>(saveSettingAction, {});
  const [searchState, searchAction] = useFormState<ActionState, FormData>(saveSettingAction, {});

  return (
    <div className="space-y-5">
      <form action={verifyAction} className="space-y-5">
        <input type="hidden" name="group" value="verify" />
        {verifyState.error && (
          <p className="rounded-md border border-maple/30 bg-maple-blush px-4 py-2.5 text-sm text-maple">
            {verifyState.error}
          </p>
        )}
        {verifyState.success && (
          <p className="rounded-md border border-forest/25 bg-forest-mist px-4 py-2.5 text-sm text-forest">
            {verifyState.success}
          </p>
        )}

        <Panel>
          <h2 className="mb-1 text-base font-semibold text-forest">搜索引擎验证代码</h2>
          <p className="mb-4 text-xs text-ink-faint">
            填入各站长平台给出的 meta 验证内容（仅填 content 值即可），保存后由页面 head 输出
          </p>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="百度站长验证">
              <input name="verifyBaidu" defaultValue={verifyBaidu} className="input" placeholder={'content="xxxxx"'} />
            </Field>
            <Field label="Google 验证">
              <input name="verifyGoogle" defaultValue={verifyGoogle} className="input" placeholder={'content="xxxxx"'} />
            </Field>
            <Field label="Bing 验证">
              <input name="verifyBing" defaultValue={verifyBing} className="input" placeholder={'content="xxxxx"'} />
            </Field>
          </div>
          <div className="mt-4 max-w-md">
            <Field label="AI 爬虫抓取策略" hint="影响 robots.txt 中 AI Crawler 规则">
              <select name="aiCrawlerPolicy" defaultValue={aiCrawlerPolicy || 'allow'} className="input">
                <option value="allow">允许 AI 爬虫抓取（allow）</option>
                <option value="disallow-ai">禁止 AI 爬虫抓取（disallow-ai）</option>
                <option value="custom">自定义（custom）</option>
              </select>
            </Field>
          </div>
        </Panel>

        <SubmitButton label="保存验证配置" />
      </form>

      <form action={searchAction} className="space-y-5">
        <input type="hidden" name="group" value="seo" />
        {searchState.error && (
          <p className="rounded-md border border-maple/30 bg-maple-blush px-4 py-2.5 text-sm text-maple">
            {searchState.error}
          </p>
        )}
        {searchState.success && (
          <p className="rounded-md border border-forest/25 bg-forest-mist px-4 py-2.5 text-sm text-forest">
            {searchState.success}
          </p>
        )}

        <Panel>
          <h2 className="mb-1 text-base font-semibold text-forest">热门搜索词（GEO）</h2>
          <p className="mb-4 text-xs text-ink-faint">
            JSON 数组字符串，用于站内热搜与 llms.txt / GEO 场景的常见问题引导，如 ["日本枫树怎么养", "红舞姬和橙之梦的区别"]
          </p>
          <Field label="热门搜索词" hint="必须是合法 JSON 数组">
            <textarea name="hot_searches" defaultValue={hotSearches} className="input h-40 resize-y font-mono text-xs" />
          </Field>
        </Panel>

        <SubmitButton label="保存搜索词" />
      </form>
    </div>
  );
}
