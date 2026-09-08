import { memo, ReactNode, ElementType } from 'react';
import {
  DotIcon,
  STATUS_STYLED_MAP,
  PILL_STYLED_MAP,
  FINANCIAL_STYLED_MAP,
} from './Chip.styles';

export interface ChipProps {
  variant?: 'status' | 'pill' | 'financial';
  label: string;
  color?: string;
  icon?: ReactNode;
  disabled?: boolean;
}

const getStyledComponent = (
  variant: 'status' | 'pill' | 'financial',
  color: string
): ElementType => {
  if (variant === 'status') {
    return STATUS_STYLED_MAP[color as keyof typeof STATUS_STYLED_MAP] || STATUS_STYLED_MAP.new;
  }
  if (variant === 'pill') {
    return PILL_STYLED_MAP[color as keyof typeof PILL_STYLED_MAP] || PILL_STYLED_MAP.complete;
  }
  // financial
  return FINANCIAL_STYLED_MAP[color as keyof typeof FINANCIAL_STYLED_MAP] || FINANCIAL_STYLED_MAP.paid;
};

export const Chip = memo(function Chip({
  variant = 'status',
  label,
  color = 'new',
  icon,
  disabled = false,
}: ChipProps) {
  const StyledComponent = getStyledComponent(variant, color);
  const dotIcon = variant === 'status' ? <DotIcon /> : undefined;
  const finalIcon = icon || dotIcon;

  return (
    <StyledComponent
      label={label}
      {...(finalIcon && { icon: finalIcon as React.ReactElement })}
      disabled={disabled}
    />
  );
});
