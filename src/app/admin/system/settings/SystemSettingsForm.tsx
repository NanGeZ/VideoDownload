'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { Field, Panel } from '@/components/admin/ui';
import { ImageUpload } from '@/components/ImageUpload';
import { saveSettingAction } from '@/lib/actions/admin-shop';
import type { ActionState } from '@/lib/actions/auth';

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? '保存中…' : label}
    </button>
  );
}

function ErrorText({ state }: { state: ActionState }) {
  if (!state.error) return null;
  return (
    <p className="rounded-md border border-maple/30 bg-maple-blush px-4 py-2.5 text-sm text-maple">{state.error}</p>
  );
}

function SuccessText({ state }: { state: ActionState }) {
  if (!state.success) return null;
  return (
    <p className="rounded-md border border-forest/25 bg-forest-mist px-4 py-2.5 text-sm text-forest">{state.success}</p>
  );
}

export interface SystemSettingsData {
  siteName: string;
  logoUrl: string;
  company: string;
  icp: string;
  police: string;
  email: string;
  phone: string;
  address: string;
  wechatQr: string;
  wechatName: string;
  douyinName: string;
  douyinUrl: string;
  douyinLiveUrl: string;
  liveStatus: string;
  liveTitle: string;
  liveCover: string;
}

/** 站点设置：基础信息 / 联系方式 / 直播（三个分组表单） */
export function SystemSettingsForm({ data }: { data: SystemSettingsData }) {
  const [generalState, generalAction] = useFormState<ActionState, FormData>(saveSettingAction, {});
  const [contactState, contactAction] = useFormState<ActionState, FormData>(saveSettingAction, {});
  const [liveState, liveAction] = useFormState<ActionState, FormData>(saveSettingAction, {});

  return (
    <div className="space-y-5">
      <form action={generalAction} className="space-y-5">
        <input type="hidden" name="group" value="general" />
        <ErrorText state={generalState} />
        <SuccessText state={generalState} />

        <Panel>
          <h2 className="mb-4 text-base font-semibold text-forest">基础信息</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="站点名称" required>
              <input name="siteName" defaultValue={data.siteName} required className="input" />
            </Field>
            <Field label="企业名称">
              <input name="company" defaultValue={data.company} className="input" />
            </Field>
            <Field label="Logo">
              <ImageUpload name="logoUrl" initialUrls={data.logoUrl ? [data.logoUrl] : []} label="上传 Logo" />
            </Field>
            <div className="grid gap-4">
              <Field label="ICP 备案号">
                <input name="icp" defaultValue={data.icp} className="input" placeholder="京ICP备xxxxxxxx号" />
              </Field>
              <Field label="公安备案号">
                <input name="police" defaultValue={data.police} className="input" placeholder="京公网安备 xxxxxxxxxxx 号" />
              </Field>
            </div>
          </div>
        </Panel>

        <SubmitButton label="保存基础信息" />
      </form>

      <form action={contactAction} className="space-y-5">
        <input type="hidden" name="group" value="contact" />
        <ErrorText state={contactState} />
        <SuccessText state={contactState} />

        <Panel>
          <h2 className="mb-4 text-base font-semibold text-forest">联系方式</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="联系邮箱">
              <input name="email" type="email" defaultValue={data.email} className="input" />
            </Field>
            <Field label="联系电话">
              <input name="phone" defaultValue={data.phone} className="input" />
            </Field>
            <Field label="联系地址">
              <input name="address" defaultValue={data.address} className="input" />
            </Field>
            <Field label="微信名称">
              <input name="wechatName" defaultValue={data.wechatName} className="input" />
            </Field>
            <Field label="微信二维码">
              <ImageUpload name="wechatQr" initialUrls={data.wechatQr ? [data.wechatQr] : []} label="上传二维码" />
            </Field>
          </div>
        </Panel>

        <SubmitButton label="保存联系方式" />
      </form>

      <form action={liveAction} className="space-y-5">
        <input type="hidden" name="group" value="live" />
        <ErrorText state={liveState} />
        <SuccessText state={liveState} />

        <Panel>
          <h2 className="mb-4 text-base font-semibold text-forest">直播配置</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="抖音账号名称">
              <input name="douyinName" defaultValue={data.douyinName} className="input" />
            </Field>
            <Field label="抖音主页链接">
              <input name="douyinUrl" defaultValue={data.douyinUrl} className="input" placeholder="https://www.douyin.com/…" />
            </Field>
            <Field label="直播间链接">
              <input name="douyinLiveUrl" defaultValue={data.douyinLiveUrl} className="input" placeholder="https://live.douyin.com/…" />
            </Field>
            <Field label="直播状态">
              <select name="liveStatus" defaultValue={data.liveStatus || 'OFF'} className="input">
                <option value="OFF">未开播（OFF）</option>
                <option value="LIVE">直播中（LIVE）</option>
                <option value="REPLAY">回放（REPLAY）</option>
              </select>
            </Field>
            <Field label="直播标题">
              <input name="liveTitle" defaultValue={data.liveTitle} className="input" />
            </Field>
            <Field label="直播封面">
              <ImageUpload name="liveCover" initialUrls={data.liveCover ? [data.liveCover] : []} label="上传封面" />
            </Field>
          </div>
        </Panel>

        <SubmitButton label="保存直播配置" />
      </form>
    </div>
  );
}
