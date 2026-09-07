import { styled } from '@mui/material/styles';
import { Box, TableSortLabel } from '@mui/material';

export const EmptyStateRoot = styled(Box)(({ theme }) => ({
  padding: theme.spacing(4),
  textAlign: 'center',
  color: theme.palette.text.secondary,
})) as any;

export const SortLabel = styled(TableSortLabel)(({ theme }) => ({
  fontWeight: theme.typography.fontWeightMedium,
})) as any;

export const PaginationRoot = styled(Box)(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: theme.spacing(1),
  padding: theme.spacing(1, 2),
})) as any;
