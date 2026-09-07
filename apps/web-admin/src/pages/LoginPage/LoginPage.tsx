import { useNavigate } from 'react-router';
import { LoginView } from '../../views/LoginView';

/** Route: `/login` (US-F1.2). */
export function LoginPage() {
  const navigate = useNavigate();
  return <LoginView onSuccess={() => navigate('/', { replace: true })} />;
}
