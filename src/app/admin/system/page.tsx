import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default function AdminSystemPage() {
  redirect('/admin/system/settings');
}
