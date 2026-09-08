import { styled } from '@mui/material/styles';
import { Box } from '@mui/material';

// Page background is the Marine Design System's `--light-gray` token — see
// marine-design-system.html `body { background: var(--light-gray); }`. This
// is what makes card/container surfaces (white) read as elevated instead of
// blending into a plain white page.
export const Root = styled(Box)(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  minHeight: '100vh',
  width: '100%',
  backgroundColor: theme.palette.background.default,
})) as any;

export const HeaderSlot = styled(Box)(() => ({
  flexShrink: 0,
})) as any;

// Content column width/padding mirrors marine-design-system.md
// `.web-page-header-inner` (§Templates → Web Page Header): centered,
// max-width 1280px, 24px horizontal padding on tablet, 40px on desktop
// (`>=1025px`) — this keeps page content aligned to the same column grid the
// design system uses everywhere else.
export const MainContent = styled(Box)(({ theme }) => ({
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'auto',
  width: '100%',
  maxWidth: 1280,
  margin: '0 auto',
  padding: theme.spacing(3),
  [theme.breakpoints.up(1025)]: {
    padding: theme.spacing(3, 5),
  },
})) as any;
