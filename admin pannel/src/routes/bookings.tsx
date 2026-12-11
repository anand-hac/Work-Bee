import { createFileRoute } from '@tanstack/react-router';
import { BookingsPage } from '@/components/workbee/management';
import { pageHead } from '@/lib/workbee/config';

export const Route = createFileRoute('/bookings')({
  head: () => pageHead('All bookings', 'Review WorkBee service requests, booking statuses, workers, and payments.'),
  component: BookingsPage,
});
