import { styled, CSSObject } from '@mui/material/styles';
import { Box } from '@mui/material';

const rootStyles: CSSObject = {
  display: 'flex',
  flexDirection: 'column',
  minHeight: '100vh',
  width: '100%',
};

export const Root = styled(Box)(rootStyles) as any;

const headerSlotStyles: CSSObject = {
  flexShrink: 0,
};

export const HeaderSlot = styled(Box)(headerSlotStyles) as any;

const mainContentStyles: CSSObject = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'auto',
};

export const MainContent = styled(Box)(mainContentStyles) as any;
