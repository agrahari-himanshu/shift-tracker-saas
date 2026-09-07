import { Typography } from '@mui/material';
import { useNavigate, useSearchParams } from 'react-router';
import { ResetPasswordView } from '../../views/ResetPasswordView';

/** Route: `/reset-password?token=...` (US-F1.4). */
export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');

  if (!token) {
    return <Typography variant="body1">This reset link is missing its token.</Typography>;
  }

  return <ResetPasswordView token={token} onSuccess={() => navigate('/login', { replace: true })} />;
}
