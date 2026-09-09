import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

export const Root = styled(Stack)<{ $source: 'MANUAL' | 'AI_GENERATED' }>(({ theme, $source }) => ({
  padding: theme.spacing(1),
  borderRadius: theme.shape.borderRadius,
  cursor: 'pointer',
  gap: theme.spacing(0.5),
  border: `1px solid ${theme.palette.divider}`,
  backgroundColor: $source === 'AI_GENERATED' ? theme.palette.info.light : theme.palette.background.paper,
}));
