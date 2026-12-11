import { createFileRoute } from '@tanstack/react-router';
import { Overview } from '@/components/workbee/overview';
import { pageHead } from '@/lib/workbee/config';

export const Route = createFileRoute('/')({
  head: () => pageHead('Business overview', 'Monitor the WorkBee partner and customer platform from one centralized administration console.'),
  component: Overview,
});
