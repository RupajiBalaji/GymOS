'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Download, KeyRound, LogOut, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { Profile } from '@/types/database';
import { exportMyData, signOut, updateProfile } from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import { Avatar } from '@/components/shared/Avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function ProfileClient({
  email,
  profile,
}: {
  email: string;
  profile: Profile | null;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [dob, setDob] = useState(profile?.dob ?? '');
  const [gender, setGender] = useState<'male' | 'female' | 'other' | ''>(
    (profile?.gender as 'male' | 'female' | 'other' | '') ?? '',
  );
  const [heightCm, setHeightCm] = useState(profile?.height_cm ? String(profile.height_cm) : '');
  const [goal, setGoal] = useState(profile?.goal ?? '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        full_name: fullName,
        phone,
        dob,
        gender,
        height_cm: heightCm ? Number(heightCm) : null,
        goal,
      });
      toast.success('Profile saved');
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadData = async () => {
    try {
      const json = await exportMyData();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'gymos-my-data.json';
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Downloaded your personal data');
    } catch (err) {
      toast.error(toUserMessage(err));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <Avatar name={fullName || email} size="lg" />
        <div>
          <h1 className="font-display text-2xl font-bold text-text">{fullName || 'My Profile'}</h1>
          <p className="text-xs text-muted">{email}</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Personal Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="p-name">Full Name</Label>
              <Input id="p-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="p-phone">Phone</Label>
                <Input
                  id="p-phone"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="p-dob">Date of Birth</Label>
                <Input id="p-dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Gender</Label>
                <Select value={gender} onValueChange={(v) => setGender(v as typeof gender)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="p-height">Height (cm)</Label>
                <Input
                  id="p-height"
                  type="number"
                  min={80}
                  max={260}
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="p-goal">Fitness Goal</Label>
              <Input
                id="p-goal"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Fat loss, muscle gain, strength…"
              />
            </div>
            <Button type="submit" className="w-full" disabled={saving}>
              {saving ? 'Saving…' : 'Save Profile'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 space-y-2.5">
          <Button variant="outline" className="w-full justify-start" asChild>
            <Link href="/account/password">
              <KeyRound className="h-4 w-4" />
              Change Password
            </Link>
          </Button>
          <Button variant="outline" className="w-full justify-start" onClick={handleDownloadData}>
            <Download className="h-4 w-4" />
            Download My Data (JSON)
          </Button>
          <Button
            variant="outline"
            className="w-full justify-start text-muted"
            disabled
            title="Account deletion is requested via your gym or platform admin (coming soon)"
          >
            <Trash2 className="h-4 w-4" />
            Delete Account (request via gym)
          </Button>
          <Button
            variant="destructive"
            className="w-full justify-start"
            onClick={async () => {
              await signOut();
              router.push('/login');
            }}
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
