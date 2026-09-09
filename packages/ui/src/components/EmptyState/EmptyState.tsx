import { ReactNode, memo } from 'react';
import { Typography } from '@mui/material';
import { Root } from './EmptyState.styles';

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

/**
 * Consistent "nothing here yet" treatment (frontend TDD §3.1) across every
 * list in every app. Pure: no fetching, no knowledge of why the list is empty.
 */
export const EmptyState = memo(function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <Root>
      <Typography variant="subtitle1">{title}</Typography>
      {description ? <Typography variant="body2">{description}</Typography> : null}
      {action ?? null}
    </Root>
  );
});
