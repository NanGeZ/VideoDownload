/** 帖子类型（与数据库 Post.type 约定值一致） */
export const POST_TYPES = [
  { value: 'DISCUSSION', label: '综合交流' },
  { value: 'IDENTIFY', label: '品种鉴定' },
  { value: 'QA', label: '养护问答' },
  { value: 'SHOWCASE', label: '晒树' },
  { value: 'DIARY', label: '成长日记' },
  { value: 'TRADE', label: '买卖交流' },
] as const;

export const POST_TYPE_VALUES: string[] = POST_TYPES.map((t) => t.value);

export function postTypeLabel(value: string) {
  return POST_TYPES.find((t) => t.value === value)?.label ?? '综合交流';
}
