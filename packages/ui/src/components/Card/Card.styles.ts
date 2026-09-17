import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

// Generic "white surface" card treatment (extracted from the kiosk PIN-screen
// redesign's local `Card` — frontend TDD §6): rounded corners, 1px divider
// border, subtle elevation. `$maxWidthUnits` is a transient prop (never
// reaches the DOM) so callers can size the card without hardcoding a
// kiosk-specific `theme.spacing(50)` here.
export const StyledCard = styled(Stack, {
  shouldForwardProp: (prop) => prop !== '$maxWidthUnits',
})<{ $maxWidthUnits: number }>(({ theme, $maxWidthUnits }) => ({
  width: '100%',
  maxWidth: theme.spacing($maxWidthUnits),
  alignItems: 'center',
  gap: theme.spacing(3),
  padding: theme.spacing(4),
  backgroundColor: theme.palette.background.paper,
  borderRadius: theme.shape.borderRadius * 2,
  border: `1px solid ${theme.palette.divider}`,
  boxShadow: theme.shadows[1],
})) as any;
