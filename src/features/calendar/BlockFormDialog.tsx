import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormDialog } from '@/components/common/FormDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { CalendarBlock } from '@/types/database';
import { useDeleteCalendarBlock, useSaveCalendarBlock } from './useCalendar';

interface BlockFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialDate: string;
  block?: CalendarBlock | null;
}

export function BlockFormDialog({
  open,
  onOpenChange,
  initialDate,
  block,
}: BlockFormDialogProps) {
  const { t } = useTranslation();
  const saveBlock = useSaveCalendarBlock();
  const deleteBlock = useDeleteCalendarBlock();

  const [startDate, setStartDate] = useState(initialDate);
  const [endDate, setEndDate] = useState(initialDate);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (open) {
      setStartDate(block?.start_date ?? initialDate);
      setEndDate(block?.end_date ?? initialDate);
      setTitle(block?.title ?? '');
      setNotes(block?.notes ?? '');
      setError(null);
    }
  }, [open, block, initialDate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError(t('common.required'));
      return;
    }
    if (endDate < startDate) {
      setError(t('calendar.block.endBeforeStart'));
      return;
    }
    setError(null);
    try {
      await saveBlock.mutateAsync({
        id: block?.id,
        start_date: startDate,
        end_date: endDate,
        title: title.trim(),
        notes: notes.trim() || null,
      });
      onOpenChange(false);
    } catch {
      // toast handled by useCrudMutation
    }
  }

  async function handleDelete() {
    if (!block) return;
    await deleteBlock.mutateAsync(block.id);
    setConfirmDelete(false);
    onOpenChange(false);
  }

  return (
    <>
      <FormDialog
        open={open}
        onOpenChange={onOpenChange}
        title={block ? t('calendar.block.editTitle') : t('calendar.block.addTitle')}
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="blk-start">{t('calendar.block.startDate')} *</Label>
              <Input
                id="blk-start"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (endDate < e.target.value) setEndDate(e.target.value);
                }}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="blk-end">{t('calendar.block.endDate')} *</Label>
              <Input
                id="blk-end"
                type="date"
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="blk-title">{t('calendar.block.titleLabel')} *</Label>
            <Input
              id="blk-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('calendar.block.titlePlaceholder')}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="blk-notes">{t('common.notes')}</Label>
            <Input
              id="blk-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}

          <div className="flex items-center justify-between gap-2 pt-2">
            {block ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-destructive"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                {t('common.delete')}
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={saveBlock.isPending}>
              {saveBlock.isPending ? t('common.saving') : t('common.save')}
            </Button>
          </div>
        </form>
      </FormDialog>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t('calendar.block.deleteTitle')}
        description={t('calendar.block.deleteConfirm', { title: block?.title ?? '' })}
        destructive
        loading={deleteBlock.isPending}
        onConfirm={handleDelete}
      />
    </>
  );
}
