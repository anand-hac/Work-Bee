import { createFileRoute } from '@tanstack/react-router';
import { ReportsPage } from '@/components/workbee/management';
import { pageHead } from '@/lib/workbee/config';

export const Route = createFileRoute('/reports')({
  head: () => pageHead('Reports & analytics', 'Analyze WorkBee registrations, service demand, assignment outcomes, and financial performance.'),
  component: ReportsPage,
});
