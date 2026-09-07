import { Box, Typography } from '@mui/material';
import { AppShell } from '@shift-tracker/ui';

export function DashboardPage() {
  return (
    <AppShell>
      <Box sx={{ p: 3 }}>
        <Typography variant="h1" gutterBottom>
          Dashboard
        </Typography>
        <Typography variant="body1">Coming soon.</Typography>
      </Box>
    </AppShell>
  );
}
