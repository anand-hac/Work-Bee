import { createFileRoute } from '@tanstack/react-router';
import { ServicesPage } from '@/components/workbee/management';
import { pageHead } from '@/lib/workbee/config';

export const Route = createFileRoute('/services')({
  head: () => pageHead('Service categories', 'Manage the WorkBee service catalog shared by the Partner and Customer apps.'),
  component: ServicesPage,
});
