'use client';

import { useRef, useState } from 'react';

/**
 * 图片上传控件（前台与后台通用）
 * - 单图模式：name 对应隐藏域存放 URL
 * - 多图模式：name + "[]" 多个隐藏域，配合下方列表顺序
 */
export function ImageUpload({
  name,
  multiple = false,
  initialUrls = [],
  label = '上传图片',
}: {
  name: string;
  multiple?: boolean;
  initialUrls?: string[];
  label?: string;
}) {
  const [urls, setUrls] = useState<string[]>(initialUrls);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError('');
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const form = new FormData();
        form.append('file', file);
        const res = await fetch('/api/upload', { method: 'POST', body: form });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || '上传失败');
          continue;
        }
        uploaded.push(data.url);
      }
      setUrls((prev) => (multiple ? [...prev, ...uploaded] : uploaded.slice(0, 1)));
    } catch {
      setError('上传失败，请重试');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="btn-ghost btn-sm"
        >
          {uploading ? '上传中…' : label}
        </button>
        <span className="text-xs text-ink-faint">支持 JPG/PNG/WebP/GIF，单张 ≤5MB</span>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
        multiple={multiple}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      {error && <p className="mt-1.5 text-xs text-maple">{error}</p>}

      {urls.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-3">
          {urls.map((url, i) => (
            <div key={`${url}-${i}`} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`上传图片 ${i + 1}`} className="h-20 w-20 rounded-md border border-warm-line object-cover" />
              <button
                type="button"
                onClick={() => setUrls((prev) => prev.filter((_, idx) => idx !== i))}
                className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-maple text-xs text-white"
                aria-label="删除图片"
              >
                ×
              </button>
              {i === 0 && multiple && (
                <span className="absolute bottom-1 left-1 rounded bg-forest/80 px-1 text-[9px] text-cream">封面</span>
              )}
            </div>
          ))}
        </div>
      )}

      {urls.map((url, i) => (
        <input key={`hidden-${url}-${i}`} type="hidden" name={multiple ? `${name}[]` : name} value={url} />
      ))}
    </div>
  );
}
