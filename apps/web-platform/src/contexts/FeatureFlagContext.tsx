import { useState } from 'react';
import createContainer from 'constate';
import type { CompanyFeatureFlagResponseDto } from '@shift-tracker/types';

/** Raw context (frontend TDD §4.2) — state only, `web-platform`-only. */
function useFeatureFlagContextValue() {
  const [flags, setFlags] = useState<CompanyFeatureFlagResponseDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  return { flags, setFlags, isLoading, setIsLoading };
}

export const [FeatureFlagProvider, useFeatureFlagContext] = createContainer(useFeatureFlagContextValue);
