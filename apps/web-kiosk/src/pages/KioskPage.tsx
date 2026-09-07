import { Box, Typography } from '@mui/material';

export function KioskPage() {
  return (
    <Box
      sx={{
        width: '100%',
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Typography variant="h1" gutterBottom>
        Shift Tracker Kiosk
      </Typography>
      <Typography variant="body1">Coming soon.</Typography>
    </Box>
  );
}
