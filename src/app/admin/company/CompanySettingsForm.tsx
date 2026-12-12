'use client';

import { useFormState } from 'react-dom';
import { saveSettingAction } from '@/lib/actions/admin-shop';
import type { ActionState } from '@/lib/actions/auth';
import { Field, Panel } from '@/components/admin/ui';
import { ImageUpload } from '@/components/ImageUpload';

function SaveButton() {
  return (
    <button type="submit" className="btn-primary btn-sm">
      保存
    </button>
  );
}

function FormMessage({ state }: { state: ActionState }) {
  return (
    <p className={`text-xs ${state.error ? 'text-maple' : 'text-forest-moss'}`}>
      {state.error || state.success || ''}
    </p>
  );
}

/** 企业信息配置：公司资料 / 联系方式 / 抖音与直播入口（分组保存） */
export function CompanySettingsForm({
  data,
}: {
  data: {
    company: string;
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
  };
}) {
  const [generalState, generalAction] = useFormState(saveSettingAction, {});
  const [contactState, contactAction] = useFormState(saveSettingAction, {});
  const [liveState, liveAction] = useFormState(saveSettingAction, {});

  return (
    <div className="space-y-6">
      <Panel>
        <h2 className="text-base font-semibold text-forest">企业资料</h2>
        <p className="mt-1 text-xs text-ink-faint">显示在页脚、关于我们与联系方式页面</p>
        <form action={generalAction} className="mt-4 grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="group" value="general" />
          <Field label="公司全称" required>
            <input name="company" defaultValue={data.company} className="input" required />
          </Field>
          <div className="flex items-end"><SaveButton /></div>
          <FormMessage state={generalState} />
        </form>
      </Panel>

      <Panel>
        <h2 className="text-base font-semibold text-forest">联系方式</h2>
        <p className="mt-1 text-xs text-ink-faint">留空的字段不会在前台展示，请填写真实信息</p>
        <form action={contactAction} className="mt-4 grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="group" value="contact" />
          <Field label="客服电话">
            <input name="phone" defaultValue={data.phone} className="input" placeholder="如 400-xxx-xxxx" />
          </Field>
          <Field label="客服邮箱">
            <input name="email" defaultValue={data.email} className="input" type="email" />
          </Field>
          <Field label="公司地址">
            <input name="address" defaultValue={data.address} className="input" />
          </Field>
          <Field label="客服微信名称">
            <input name="wechatName" defaultValue={data.wechatName} className="input" placeholder="如：枫友圈客服" />
          </Field>
          <Field label="客服微信二维码" hint="上传或填写图片地址">
            <ImageUpload name="wechatQr" initialUrls={data.wechatQr ? [data.wechatQr] : []} />
          </Field>
          <div className="flex items-end"><SaveButton /></div>
          <FormMessage state={contactState} />
        </form>
      </Panel>

      <Panel>
        <h2 className="text-base font-semibold text-forest">抖音与直播入口</h2>
        <p className="mt-1 text-xs text-ink-faint">全站悬浮直播入口与商品页「直播购买」按钮使用以下配置</p>
        <form action={liveAction} className="mt-4 grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="group" value="live" />
          <Field label="抖音账号名称">
            <input name="douyinName" defaultValue={data.douyinName} className="input" />
          </Field>
          <Field label="抖音主页地址">
            <input name="douyinUrl" defaultValue={data.douyinUrl} className="input" placeholder="https://www.douyin.com/..." />
          </Field>
          <Field label="直播间地址">
            <input name="douyinLiveUrl" defaultValue={data.douyinLiveUrl} className="input" placeholder="https://..." />
          </Field>
          <Field label="直播状态">
            <select name="liveStatus" defaultValue={data.liveStatus} className="input">
              <option value="OFF">未开播（OFF）</option>
              <option value="LIVE">直播中（LIVE）</option>
              <option value="REPLAY">回放/预告（REPLAY）</option>
            </select>
          </Field>
          <Field label="直播间标题">
            <input name="liveTitle" defaultValue={data.liveTitle} className="input" />
          </Field>
          <Field label="直播封面图">
            <ImageUpload name="liveCover" initialUrls={data.liveCover ? [data.liveCover] : []} />
          </Field>
          <div className="flex items-end"><SaveButton /></div>
          <FormMessage state={liveState} />
        </form>
      </Panel>
    </div>
  );
}
