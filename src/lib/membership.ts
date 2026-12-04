import type { MemberOverview } from '@/types/domain';

export function pickPrimaryMembership(
  memberships: MemberOverview[]
): MemberOverview | null {
  if (memberships.length === 0) return null;
  return (
    memberships.find(
      (m) => m.membership_state === 'active' || m.membership_state === 'expiring'
    ) ??
    memberships.find((m) => m.membership_state === 'pending') ??
    memberships.find((m) => m.state === 'active') ??
    memberships[0]
  );
}
