import { createFileRoute } from '@tanstack/react-router';
import { CustomersPage } from '@/components/workbee/management';
import { pageHead } from '@/lib/workbee/config';

export const Route = createFileRoute('/customers')({
  head: () => pageHead('Customers & Assignments', 'Manage WorkBee customers and their service bookings in the customer management chamber.'),
  component: CustomersPage,
});
