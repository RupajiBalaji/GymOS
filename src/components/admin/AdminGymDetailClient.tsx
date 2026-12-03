'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import type { Gym, GymStaffMember } from '@/types/domain';
import { toggleGymActive } from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function AdminGymDetailClient({
  gym,
  staff,
}: {
  gym: Gym;
  staff: GymStaffMember[];
}) {
  const [isActive, setIsActive] = useState(gym.is_active);

  const handleToggle = async (next: boolean) => {
    setIsActive(next);
    try {
      await toggleGymActive(gym.id, next);
      toast.success(next ? 'Gym activated' : 'Gym deactivated');
    } catch (err) {
      toast.error(toUserMessage(err));
      setIsActive(!next);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>{gym.name}</CardTitle>
            <CardDescription>
              {gym.city} · <span className="font-mono">{gym.slug}</span>
            </CardDescription>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted">{isActive ? 'Active' : 'Inactive'}</span>
            <Switch checked={isActive} onCheckedChange={handleToggle} aria-label="Toggle gym active" />
            <Button size="sm" asChild>
              <Link href={`/gym/${gym.slug}`}>
                <ExternalLink className="h-3.5 w-3.5" />
                Open as Staff
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3 text-sm">
          <div>
            <p className="text-xs text-muted">Phone</p>
            <p className="font-mono">{gym.phone ?? '—'}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Capacity</p>
            <p className="font-mono">{gym.capacity}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Geofence</p>
            <p>{gym.geofence_enforced ? `${gym.geofence_radius_m} m` : 'Disabled'}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Staff Accounts</CardTitle>
        </CardHeader>
        <CardContent>
          {staff.length === 0 ? (
            <p className="text-sm text-muted">No staff assigned yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {staff.map((s) => (
                <li key={`${s.user_id}-${s.role}`} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-text">{s.full_name ?? '—'}</p>
                    <p className="font-mono text-xs text-muted">{s.email}</p>
                  </div>
                  <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-semibold">
                    {s.role}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
