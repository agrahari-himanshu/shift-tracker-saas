import { styled } from '@mui/material/styles';
import { Stack, Typography } from '@mui/material';

// Single-column-cell row content inside a `DataTable` (see `TimeLogsEditorView`) —
// mirrors `CompanyRow.styles.ts`'s convention of not giving this its own bordered
// card shell, since the table already provides one.
export const Root = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: theme.spacing(2),
  width: '100%',
}));

export const IdentityGroup = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacing(2),
  minWidth: 0,
}));

export const NameStack = styled(Stack)(() => ({
  flexDirection: 'column',
  gap: 2,
  minWidth: 0,
}));

export const StaffName = styled(Typography)(({ theme }) => ({
  fontWeight: theme.typography.fontWeightBold,
  color: theme.palette.text.primary,
}));

export const MetricsGroup = styled(Stack)(({ theme }) => ({
  flexDirection: 'column',
  gap: theme.spacing(0.5),
  minWidth: 0,
}));

export const PolicyToggleLabel = styled(Typography)(({ theme }) => ({
  cursor: 'pointer',
  textDecoration: 'underline',
  color: theme.palette.primary.main,
}));

export const PolicySnapshotJson = styled('pre')(({ theme }) => ({
  margin: 0,
  fontFamily: theme.typography.fontFamily,
  fontSize: theme.typography.caption.fontSize,
  whiteSpace: 'pre-wrap',
  maxWidth: theme.spacing(40),
}));

export const ActionsGroup = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacing(2),
  flexShrink: 0,
}));
