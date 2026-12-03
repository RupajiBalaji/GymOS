'use client';

import { PageHeader } from '@/components/shared/PageHeader';
import { CreateGymWizardClient } from '@/components/admin/CreateGymWizardClient';

export default function CreateGymPage() {
  return (
    <div>
      <PageHeader
        title="Create Gym"
        description="Onboard a new gym, owner account, and default plans."
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Create Gym' },
        ]}
      />
      <CreateGymWizardClient />
    </div>
  );
}
