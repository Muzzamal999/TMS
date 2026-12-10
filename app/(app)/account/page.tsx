import { requireRole } from '@/lib/auth';
import { PageHeader, Card } from '@/components/ui';
import { ROLE_LABEL } from '@/lib/types';
import { AccountForms } from './AccountForms';

export default async function AccountPage() {
  const profile = await requireRole();
  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="My account" subtitle={`${profile.email} · ${ROLE_LABEL[profile.role]}${profile.roll_no ? ` · Roll no ${profile.roll_no}` : ''}`} />
      <Card><AccountForms name={profile.full_name} /></Card>
    </div>
  );
}
