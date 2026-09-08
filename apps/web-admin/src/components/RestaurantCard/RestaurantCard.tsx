import { memo } from 'react';
import { Typography } from '@mui/material';
import { Button } from '@shift-tracker/ui';
import type { RestaurantResponseDto } from '@shift-tracker/types';
import { ActionButtons, DetailsBox, MetaText, Root } from './RestaurantCard.styles';

export interface RestaurantCardProps {
  restaurant: RestaurantResponseDto;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

/**
 * Pure component (frontend TDD §3) — no context, no fetching. `onEdit`/`onDelete`
 * are callback props; this card never calls `restaurantService` directly.
 */
export const RestaurantCard = memo(function RestaurantCard({ restaurant, onEdit, onDelete }: RestaurantCardProps) {
  return (
    <Root>
      <DetailsBox>
        <Typography variant="body1">{restaurant.name}</Typography>
        <MetaText>{restaurant.address}</MetaText>
        <MetaText>{restaurant.timezone}</MetaText>
      </DetailsBox>
      <ActionButtons>
        <Button variant="text" onClick={() => onEdit(restaurant.id)}>
          Edit
        </Button>
        <Button variant="text" color="error" onClick={() => onDelete(restaurant.id)}>
          Delete
        </Button>
      </ActionButtons>
    </Root>
  );
});
