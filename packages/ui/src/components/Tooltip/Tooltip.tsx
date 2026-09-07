import { ReactElement, ReactNode, memo, useState } from 'react';
import { StyledTooltip } from './Tooltip.styles';

export interface TooltipProps {
  title: ReactNode;
  children: ReactElement;
  placement?: 'top' | 'bottom' | 'left' | 'right';
  trigger?: 'hover' | 'click';
  disabled?: boolean;
}

export const Tooltip = memo(function Tooltip({
  title,
  children,
  placement = 'top',
  trigger = 'hover',
  disabled = false,
}: TooltipProps) {
  const [clickOpen, setClickOpen] = useState(false);

  const wrappedChildren = disabled ? <span>{children}</span> : children;

  if (trigger === 'click') {
    return (
      <StyledTooltip
        title={title}
        placement={placement}
        open={clickOpen}
        onClose={() => setClickOpen(false)}
        disableHoverListener
        disableFocusListener
        disableTouchListener
      >
        <span onClick={() => setClickOpen((open) => !open)}>{wrappedChildren}</span>
      </StyledTooltip>
    );
  }

  return (
    <StyledTooltip title={title} placement={placement}>
      {wrappedChildren}
    </StyledTooltip>
  );
});
