import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router';
import { Typography } from '@mui/material';
import { DashboardNavCard } from '../../components/DashboardNavCard';
import { useAuth } from '../../hooks/useAuth';
import { CardGrid, CardSlot, Root, WelcomeText } from './DashboardView.styles';

/**
 * Landing screen after login (`/`). Composes `useAuth()` (the composed hook
 * that already owns `user`/`memberships`) with local navigation to the
 * company-scoped Team/Restaurant Management screens — no domain state lives
 * here, only the `navigate()` callback prop wiring the pure
 * `DashboardNavCard` needs (frontend TDD §5).
 */
export function DashboardView() {
  const { user, memberships } = useAuth();
  const navigate = useNavigate();

  const companyId = memberships[0]?.companyId;

  const goToTeam = useCallback(() => {
    if (companyId) navigate(`/companies/${companyId}/team`);
  }, [companyId, navigate]);

  const goToRestaurants = useCallback(() => {
    if (companyId) navigate(`/companies/${companyId}/restaurants`);
  }, [companyId, navigate]);

  const goToReports = useCallback(() => {
    if (companyId) navigate(`/companies/${companyId}/reports/dashboard`);
  }, [companyId, navigate]);

  const cards = useMemo(
    () =>
      companyId
        ? [
            {
              key: 'team',
              title: 'Team',
              description: 'Invite and manage owners and managers for your company.',
              onNavigate: goToTeam,
            },
            {
              key: 'restaurants',
              title: 'Restaurants',
              description: 'Add restaurants and manage their staff and devices.',
              onNavigate: goToRestaurants,
            },
            {
              key: 'reports',
              title: 'Reports',
              description: 'View open shift/time-log counters and export payroll reports.',
              onNavigate: goToReports,
            },
          ]
        : [],
    [companyId, goToTeam, goToRestaurants, goToReports],
  );

  return (
    <Root>
      <Typography variant="h1" gutterBottom>
        Dashboard
      </Typography>
      <WelcomeText variant="body1">Welcome back, {user?.email ?? 'there'}.</WelcomeText>
      <CardGrid>
        {cards.map((card) => (
          <CardSlot key={card.key}>
            <DashboardNavCard title={card.title} description={card.description} onNavigate={card.onNavigate} />
          </CardSlot>
        ))}
      </CardGrid>
    </Root>
  );
}
