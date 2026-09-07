import { memo } from 'react';
import { Dialog, DialogTitle, Typography } from '@mui/material';
import { Button } from '../Button';
import { Actions, Content } from './ConfirmDialog.styles';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isConfirming?: boolean;
  confirmColor?: 'primary' | 'error';
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Shared "are you sure" contract (frontend TDD §3.1) for every destructive action —
 * revoke device, remove co-owner, suspend company. Pure: open/callbacks are props,
 * the caller decides what "confirm" means and does the actual mutation.
 */
export const ConfirmDialog = memo(function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  isConfirming = false,
  confirmColor = 'primary',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onClose={onCancel}>
      <DialogTitle>{title}</DialogTitle>
      <Content>
        <Typography variant="body2">{description}</Typography>
      </Content>
      <Actions>
        <Button variant="text" onClick={onCancel} disabled={isConfirming}>
          {cancelLabel}
        </Button>
        <Button variant="contained" color={confirmColor} onClick={onConfirm} disabled={isConfirming}>
          {confirmLabel}
        </Button>
      </Actions>
    </Dialog>
  );
});
