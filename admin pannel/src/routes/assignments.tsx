import { createFileRoute } from '@tanstack/react-router';
import { AssignmentsPage } from '@/components/workbee/management';
import { pageHead } from '@/lib/workbee/config';

export const Route = createFileRoute('/assignments')({
  head: () => pageHead('Assignment control center', 'Monitor WorkBee matching, worker eligibility, requests, and live assignment operations.'),
  component: AssignmentsPage,
});
