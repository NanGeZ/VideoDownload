import { AdminHeader } from '@/components/admin/ui';
import { SpeciesForm } from '../SpeciesForm';

export const dynamic = 'force-dynamic';

export default async function NewSpeciesPage() {
  return (
    <div>
      <AdminHeader title="新建品种" description="录入枫树品种百科资料" />
      <SpeciesForm />
    </div>
  );
}
