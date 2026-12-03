'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, KeyRound, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { createGymWizard } from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import { rupeesToPaise } from '@/lib/format';
import { createGymWizardSchema } from '@/lib/validation/schemas';
import { CopyButton } from '@/components/shared/CopyButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
}

export function CreateGymWizardClient() {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Gym
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [city, setCity] = useState('Hyderabad');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [capacity, setCapacity] = useState('80');

  // Step 2: Owner
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');

  // Step 3: Default Plans
  const [plans, setPlans] = useState([
    { name: 'Monthly', duration_days: 30, price_rupees: 1200 },
    { name: 'Quarterly', duration_days: 90, price_rupees: 3300 },
    { name: 'Annual', duration_days: 365, price_rupees: 10500 },
  ]);

  const [pending, setPending] = useState(false);
  const [created, setCreated] = useState<{
    gymId: string;
    slug: string;
    ownerEmail: string;
    tempPassword: string;
  } | null>(null);

  const handleSubmit = async () => {
    const parsed = createGymWizardSchema.safeParse({
      name,
      slug,
      city,
      address,
      phone,
      capacity: Number(capacity),
      owner_name: ownerName,
      owner_email: ownerEmail,
      plans,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Invalid gym details');
      return;
    }

    setPending(true);
    try {
      const res = await createGymWizard({
        name: parsed.data.name,
        slug: parsed.data.slug,
        city: parsed.data.city,
        address: parsed.data.address,
        phone: parsed.data.phone,
        capacity: parsed.data.capacity,
        owner_name: parsed.data.owner_name,
        owner_email: parsed.data.owner_email,
        plans: parsed.data.plans.map((p) => ({
          name: p.name,
          duration_days: p.duration_days,
          price_paise: rupeesToPaise(p.price_rupees),
        })),
      });
      setCreated(res);
      toast.success('Gym created!');
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setPending(false);
    }
  };

  if (created) {
    return (
      <Card className="max-w-xl border-accent/40">
        <CardHeader>
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <CardTitle>Gym Created: {name}</CardTitle>
          <CardDescription>
            Share the owner credentials below (shown once).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-[10px] border border-border bg-surface-2 p-4 font-mono text-xs space-y-1">
            <p className="flex items-center gap-1.5 font-semibold text-accent">
              <KeyRound className="h-3.5 w-3.5" />
              Owner Credentials
            </p>
            <p>Email: {created.ownerEmail}</p>
            <p>Temp Password: {created.tempPassword}</p>
          </div>
          <CopyButton
            text={`Gym: ${name}\nEmail: ${created.ownerEmail}\nTemp Password: ${created.tempPassword}`}
            label="Copy credentials"
          />
          <div className="flex flex-wrap gap-2 pt-2">
            <Button asChild>
              <Link href={`/gym/${created.slug}`}>Open Gym Dashboard</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href={`/gym/${created.slug}/qr`}>Print QR Poster</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <div className="flex items-center gap-2 text-xs font-mono text-muted">
          <span className={step === 1 ? 'text-accent font-semibold' : ''}>1. Gym</span>
          <span>→</span>
          <span className={step === 2 ? 'text-accent font-semibold' : ''}>2. Owner</span>
          <span>→</span>
          <span className={step === 3 ? 'text-accent font-semibold' : ''}>3. Plans &amp; Review</span>
        </div>
        <CardTitle>
          {step === 1 ? 'Gym Details' : step === 2 ? 'Owner Account' : 'Default Plans & Review'}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {step === 1 && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="w-name">Gym Name *</Label>
                <Input
                  id="w-name"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!slug || slug === toSlug(name)) {
                      setSlug(toSlug(e.target.value));
                    }
                  }}
                  placeholder="Apex Barbell Club"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="w-slug">URL Slug *</Label>
                <Input
                  id="w-slug"
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase())}
                  placeholder="apex-barbell-club"
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="w-city">City *</Label>
                <Input id="w-city" required value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="w-phone">Phone *</Label>
                <Input
                  id="w-phone"
                  required
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="9000000006"
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="w-addr">Address</Label>
                <Input id="w-addr" value={address} onChange={(e) => setAddress(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="w-cap">Capacity *</Label>
                <Input
                  id="w-cap"
                  type="number"
                  required
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <Button onClick={() => setStep(2)} disabled={!name || !slug || !phone}>
                Next: Owner →
              </Button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="w-oname">Owner Full Name *</Label>
              <Input
                id="w-oname"
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Vikram Rao"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="w-oemail">Owner Email *</Label>
              <Input
                id="w-oemail"
                type="email"
                required
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="owner@apexbarbell.in"
              />
            </div>
            <div className="flex justify-between pt-2">
              <Button variant="outline" onClick={() => setStep(1)}>
                ← Back
              </Button>
              <Button onClick={() => setStep(3)} disabled={!ownerName || !ownerEmail}>
                Next: Plans →
              </Button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div className="space-y-2">
              {plans.map((p, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_90px_100px_36px] gap-2 items-center">
                  <Input
                    value={p.name}
                    onChange={(e) =>
                      setPlans((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)),
                      )
                    }
                  />
                  <Input
                    type="number"
                    value={p.duration_days}
                    onChange={(e) =>
                      setPlans((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, duration_days: Number(e.target.value) } : x,
                        ),
                      )
                    }
                  />
                  <Input
                    type="number"
                    value={p.price_rupees}
                    onChange={(e) =>
                      setPlans((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, price_rupees: Number(e.target.value) } : x,
                        ),
                      )
                    }
                  />
                  <button
                    type="button"
                    aria-label="Remove plan"
                    onClick={() => setPlans((prev) => prev.filter((_, i) => i !== idx))}
                    disabled={plans.length <= 1}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:text-danger disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setPlans((prev) => [
                    ...prev,
                    { name: 'Half-yearly', duration_days: 180, price_rupees: 6000 },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add Plan
              </Button>
            </div>

            <div className="rounded-[10px] bg-surface-2 p-3 text-xs text-muted">
              Creating <strong className="text-text">{name}</strong> (<span className="font-mono">{slug}</span>) for owner{' '}
              <strong className="text-text">{ownerEmail}</strong> with {plans.length} plans.
            </div>

            <div className="flex justify-between pt-2">
              <Button variant="outline" onClick={() => setStep(2)} disabled={pending}>
                ← Back
              </Button>
              <Button onClick={handleSubmit} disabled={pending}>
                {pending ? 'Creating Gym…' : 'Create Gym & Owner'}
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
