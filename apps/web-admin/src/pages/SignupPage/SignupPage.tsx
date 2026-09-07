import { useNavigate } from 'react-router';
import { SignupView } from '../../views/SignupView';

/** Route: `/signup` (US-F1.1). No business logic — navigation on success only. */
export function SignupPage() {
  const navigate = useNavigate();
  return <SignupView onSuccess={() => navigate('/', { replace: true })} />;
}
