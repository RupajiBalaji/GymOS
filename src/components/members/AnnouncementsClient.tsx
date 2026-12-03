'use client';

import { useState } from 'react';
import { Megaphone, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { Announcement } from '@/types/domain';
import { createAnnouncement, deleteAnnouncement } from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import { formatDateTimeIST } from '@/lib/format';
import { EmptyState } from '@/components/shared/EmptyState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function AnnouncementsClient({
  gymId,
  announcements,
}: {
  gymId: string;
  announcements: Announcement[];
}) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createAnnouncement(gymId, { title, body });
      toast.success('Announcement posted');
      setTitle('');
      setBody('');
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setSaving(true);
    try {
      await deleteAnnouncement(gymId, deleteId);
      toast.success('Announcement deleted');
      setDeleteId(null);
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-1 h-fit">
        <CardHeader>
          <CardTitle>Post Announcement</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="ann-title">Title *</Label>
              <Input
                id="ann-title"
                required
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Sunday timing update"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ann-body">Details (optional)</Label>
              <Textarea
                id="ann-body"
                maxLength={500}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Gym will be open 6 AM – 12 PM this Sunday."
              />
            </div>
            <Button type="submit" className="w-full" disabled={saving}>
              <Plus className="h-4 w-4" />
              {saving ? 'Posting…' : 'Post'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="lg:col-span-2 space-y-3">
        {announcements.length === 0 ? (
          <EmptyState
            title="No announcements yet"
            description="Post updates, holiday hours, or events for your members."
            icon={<Megaphone className="h-6 w-6" />}
          />
        ) : (
          announcements.map((a) => (
            <Card key={a.id}>
              <CardContent className="flex items-start justify-between gap-4 p-4">
                <div>
                  <h3 className="font-semibold text-text">{a.title}</h3>
                  {a.body && <p className="mt-1 text-sm text-muted">{a.body}</p>}
                  <p className="mt-2 text-xs text-muted">{formatDateTimeIST(a.created_at)}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Delete announcement"
                  onClick={() => setDeleteId(a.id)}
                  className="text-muted hover:text-danger"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete Announcement?"
        description="This will remove the announcement from member Home and Lobby displays."
        confirmLabel="Delete"
        destructive
        pending={saving}
        onConfirm={handleDelete}
      />
    </div>
  );
}
