import { styled } from '@mui/material/styles';
import { Stack, Typography } from '@mui/material';
import { Button } from '@shift-tracker/ui';

export const Root = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  gap: theme.spacing(2),
  padding: theme.spacing(4),
}));

export const ErrorText = styled(Typography)(({ theme }) => ({
  color: theme.palette.error.main,
}));

/** Row of small status pills above the heading — date / live clock / (optional) location. */
export const HeaderChipRow = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  flexWrap: 'wrap',
  gap: theme.spacing(1.5),
  marginBottom: theme.spacing(1),
}));

export const Heading = styled(Typography)(() => ({
  textAlign: 'center',
}));

export const Subtitle = styled(Typography)(({ theme }) => ({
  textAlign: 'center',
  color: theme.palette.text.secondary,
  marginBottom: theme.spacing(1),
}));

export const CardLabel = styled(Typography)(({ theme }) => ({
  textTransform: 'uppercase',
  letterSpacing: theme.spacing(0.25),
  color: theme.palette.text.secondary,
  fontWeight: theme.typography.fontWeightBold,
  fontSize: theme.typography.caption.fontSize,
}));

export const CtaButton = styled(Button)(({ theme }) => ({
  width: '100%',
  marginTop: theme.spacing(1),
}));
