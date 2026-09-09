import type { Meta, StoryObj } from '@storybook/react';
import { AiDraftReviewBanner } from './AiDraftReviewBanner';

const meta: Meta<typeof AiDraftReviewBanner> = {
  title: 'Components/AiDraftReviewBanner',
  component: AiDraftReviewBanner,
};
export default meta;

type Story = StoryObj<typeof AiDraftReviewBanner>;

export const Empty: Story = {
  args: {
    draftShiftCount: 0,
    isPublishing: false,
    onPublish: () => alert('Published!'),
    onDiscard: () => alert('Discarded!'),
  },
};

export const WithDrafts: Story = {
  args: {
    draftShiftCount: 5,
    isPublishing: false,
    onPublish: () => alert('Publishing 5 shifts...'),
    onDiscard: () => alert('Discarding 5 shifts...'),
  },
};

export const Publishing: Story = {
  args: {
    draftShiftCount: 3,
    isPublishing: true,
    onPublish: () => {},
    onDiscard: () => {},
  },
};

export const LargeDraftCount: Story = {
  args: {
    draftShiftCount: 42,
    isPublishing: false,
    onPublish: () => alert('Publishing 42 shifts...'),
    onDiscard: () => alert('Discarding 42 shifts...'),
  },
};
