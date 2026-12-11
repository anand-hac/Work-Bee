import { createFileRoute } from '@tanstack/react-router';
import { WorkersPage } from '@/components/workbee/management';
import { pageHead } from '@/lib/workbee/config';

export const Route = createFileRoute('/workers')({
  head: () => pageHead('Worker Partner Management', 'Manage WorkBee partner registrations, verification, availability, and performance.'),
  component: WorkersPage,
});
