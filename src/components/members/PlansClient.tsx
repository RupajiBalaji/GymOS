'use client';

import { useState } from 'react';
import { Plus, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import type { Plan } from '@/types/domain';
import { savePlan } from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import { formatDurationDays, formatINR, paiseToRupees, rupeesToPaise } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type PlanWithCount = Plan & { active_count: number };

export function PlansClient({
  gymId,
  plans,
}: {
  gymId: string;
  plans: PlanWithCount[];
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PlanWithCount | null>(null);
  const [name, setName] = useState('');
  const [days, setDays] = useState('30');
  const [priceRupees, setPriceRupees] = useState('1200');
  const [pending, setPending] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDays('30');
    setPriceRupees('1200');
    setDialogOpen(true);
  };

  const openEdit = (p: PlanWithCount) => {
    setEditing(p);
    setName(p.name);
    setDays(String(p.duration_days));
    setPriceRupees(String(paiseToRupees(p.price_paise)));
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    try {
      await savePlan(gymId, editing?.id ?? null, {
        name,
        duration_days: Number(days),
        price_paise: rupeesToPaise(priceRupees),
        is_active: editing ? editing.is_active : true,
      });
      toast.success(editing ? 'Plan updated' : 'Plan created');
      setDialogOpen(false);
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setPending(false);
    }
  };

  const handleToggle = async (p: PlanWithCount, nextVal: boolean) => {
    try {
      await savePlan(gymId, p.id, {
        name: p.name,
        duration_days: p.duration_days,
        price_paise: p.price_paise,
        is_active: nextVal,
      });
      toast.success(nextVal ? `${p.name} activated` : `${p.name} deactivated`);
    } catch (err) {
      toast.error(toUserMessage(err));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New Plan
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {plans.map((p) => (
          <Card key={p.id} className={!p.is_active ? 'opacity-60' : ''}>
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div>
                <CardTitle>{p.name}</CardTitle>
                <CardDescription>{formatDurationDays(p.duration_days)}</CardDescription>
              </div>
              <Switch
                checked={p.is_active}
                onCheckedChange={(v) => handleToggle(p, v)}
                aria-label={`Toggle ${p.name} active`}
              />
            </CardHeader>
            <CardContent className="flex items-end justify-between">
              <div>
                <p className="font-mono text-2xl font-bold text-accent">
                  {formatINR(p.price_paise)}
                </p>
                <p className="mt-1 text-xs text-muted">
                  <span className="font-mono font-semibold text-text">{p.active_count}</span> active
                  subscribers
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => openEdit(p)}>
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Plan' : 'Create Plan'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="mt-3 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="plan-name">Plan Name</Label>
              <Input
                id="plan-name"
                required
                minLength={2}
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Quarterly"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="plan-days">Duration (days)</Label>
                <Input
                  id="plan-days"
                  type="number"
                  required
                  min={1}
                  max={1100}
                  value={days}
                  onChange={(e) => setDays(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="plan-price">Price (₹)</Label>
                <Input
                  id="plan-price"
                  type="number"
                  required
                  min={0}
                  value={priceRupees}
                  onChange={(e) => setPriceRupees(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? 'Saving…' : 'Save Plan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
