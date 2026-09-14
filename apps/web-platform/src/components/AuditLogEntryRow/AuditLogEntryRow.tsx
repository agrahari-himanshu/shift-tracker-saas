import { memo } from 'react';
import { Typography } from '@mui/material';
import { Tooltip } from '@shift-tracker/ui';
import type { AuditLogEntryResponseDto } from '@shift-tracker/types';
import {
  ActionLabel,
  EntityGroup,
  IdentityGroup,
  MetadataJson,
  MetadataToggleLabel,
  NameStack,
  Root,
} from './AuditLogEntryRow.styles';

export interface AuditLogEntryRowProps {
  entry: AuditLogEntryResponseDto;
}

/**
 * Pure component (frontend TDD §3) — single-column-cell row content for the
 * `AuditLogViewerView`'s `DataTable`, mirroring `CompanyRow`/`FeatureFlagRow`'s
 * shape. No context, no fetching, no callback props needed — this is a
 * read-only viewer (US knowledge-gaps list item 1), not an editor.
 *
 * Renders one `AuditLogEntryResponseDto` row plus a `Tooltip`-based
 * click-to-expand JSON viewer over `metadata` (the audited before/after
 * payload captured by `AuditLogInterceptor`) — never rendered inline/always
 * visible, since most rows won't need it and the raw payload can be large.
 */
export const AuditLogEntryRow = memo(function AuditLogEntryRow({ entry }: AuditLogEntryRowProps) {
  return (
    <Root>
      <IdentityGroup>
        <NameStack>
          <ActionLabel variant="body2">{entry.action}</ActionLabel>
          <Typography variant="caption" color="text.secondary">
            {entry.entityType} · {entry.entityId}
          </Typography>
        </NameStack>
      </IdentityGroup>

      <EntityGroup>
        <Typography variant="caption" color="text.secondary">
          {entry.companyId ?? 'platform'} · actor {entry.actorUserId}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {new Date(entry.createdAt).toLocaleString()}
        </Typography>
      </EntityGroup>

      {entry.metadata ? (
        <Tooltip title={<MetadataJson>{JSON.stringify(entry.metadata, null, 2)}</MetadataJson>} trigger="click">
          <MetadataToggleLabel variant="caption">
            View metadata
          </MetadataToggleLabel>
        </Tooltip>
      ) : null}
    </Root>
  );
});
