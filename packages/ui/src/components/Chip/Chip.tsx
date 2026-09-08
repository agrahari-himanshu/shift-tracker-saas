import { memo, ReactNode } from 'react';
import MuiChip from '@mui/material/Chip';
import { StyledChip, DotIcon, STATUS_COLORS, PILL_COLORS, FINANCIAL_COLORS } from './Chip.styles';

export interface ChipProps {
  variant?: 'status' | 'pill' | 'financial';
  label: string;
  color?: string;
  icon?: ReactNode;
  disabled?: boolean;
}

export const Chip = memo(function Chip({
  variant = 'status',
  label,
  color = 'new',
  icon,
  disabled = false,
}: ChipProps) {
  let sx = {};

  if (variant === 'status') {
    const colors = STATUS_COLORS[color as keyof typeof STATUS_COLORS] || STATUS_COLORS.new;
    sx = {
      backgroundColor: colors.bg,
      color: colors.text,
      borderRadius: '100px',
    };
  } else if (variant === 'pill') {
    const bgColor = PILL_COLORS[color as keyof typeof PILL_COLORS] || PILL_COLORS.complete;
    sx = {
      backgroundColor: bgColor,
      color: '#fff',
      borderRadius: '200px',
    };
  } else if (variant === 'financial') {
    const colors = FINANCIAL_COLORS[color as keyof typeof FINANCIAL_COLORS] || FINANCIAL_COLORS.paid;
    sx = {
      backgroundColor: colors.bg,
      color: colors.text,
      borderRadius: '4px',
    };
  }

  const dotIcon = variant === 'status' ? <DotIcon /> : undefined;
  const finalIcon = icon || dotIcon;

  return (
    <StyledChip
      label={label}
      {...(finalIcon && { icon: finalIcon as React.ReactElement })}
      disabled={disabled}
      sx={sx}
    />
  );
});
