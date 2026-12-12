import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default function AdminSeoPage() {
  redirect('/admin/seo/settings');
}
