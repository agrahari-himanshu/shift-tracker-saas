import { styled } from '@mui/material/styles';
import { Chip } from '@mui/material';

export const StyledChip = styled(Chip)(({ theme }) => ({
  fontWeight: theme.typography.fontWeightMedium,
})) as any;
