'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = true,
  presets,
  pending = false,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  presets?: string[];
  pending?: boolean;
  onSubmit: (reason: string) => void | Promise<void>;
}) {
  const [preset, setPreset] = useState(presets?.[0] ?? '');
  const [customText, setCustomText] = useState('');
  const [error, setError] = useState('');

  const handleConfirm = async () => {
    const finalReason =
      presets && presets.length > 0
        ? preset === 'Other'
          ? customText.trim()
          : customText.trim()
            ? `${preset}: ${customText.trim()}`
            : preset
        : customText.trim();

    if (finalReason.length < 2) {
      setError('Please provide a reason.');
      return;
    }
    setError('');
    await onSubmit(finalReason);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-4">
          {presets && presets.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="reason-preset">Reason</Label>
              <Select value={preset} onValueChange={setPreset}>
                <SelectTrigger id="reason-preset">
                  <SelectValue placeholder="Select a reason" />
                </SelectTrigger>
                <SelectContent>
                  {presets.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="reason-text">
              {presets ? 'Details (optional unless Other)' : 'Reason *'}
            </Label>
            <Textarea
              id="reason-text"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="Enter reason…"
              maxLength={250}
            />
            {error && <p className="text-xs text-danger">{error}</p>}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            onClick={handleConfirm}
            disabled={pending}
          >
            {pending ? 'Saving…' : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
