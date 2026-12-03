'use client';

import { useAuth } from '@/hooks/use-gymos';
import { MemberHomeSkeleton } from '@/components/shared/Skeletons';
import { ProfileClient } from '@/components/member-app/ProfileClient';

export default function ProfilePage() {
  const { hydrated, ctx } = useAuth();
  if (!hydrated || !ctx.user) return <MemberHomeSkeleton />;
  return <ProfileClient email={ctx.user.email} profile={ctx.profile} />;
}
