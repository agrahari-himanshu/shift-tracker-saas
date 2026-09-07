import { Box, Typography } from '@mui/material';
import { AdminShellView } from '../views/AdminShellView';

export function DashboardPage() {
  return (
    <AdminShellView>
      <Box sx={{ p: 3 }}>
        <Typography variant="h1" gutterBottom>
          Dashboard
        </Typography>
        <Typography variant="body1">Coming soon.</Typography>
      </Box>
    </AdminShellView>
  );
}
