import { createFileRoute } from '@tanstack/react-router';
import { SupportPage } from '@/components/workbee/management';
import { pageHead } from '@/lib/workbee/config';

export const Route = createFileRoute('/support')({
  head: () => pageHead('Support center', 'Manage support cases from both the WorkBee Partner and Customer applications.'),
  component: SupportPage,
});
