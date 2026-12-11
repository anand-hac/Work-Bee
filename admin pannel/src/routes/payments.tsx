import { createFileRoute } from '@tanstack/react-router';
import { PaymentsPage } from '@/components/workbee/management';
import { pageHead } from '@/lib/workbee/config';

export const Route = createFileRoute('/payments')({
  head: () => pageHead('Payments & finance', 'Monitor WorkBee provider-confirmed payments, refunds, and platform revenue.'),
  component: PaymentsPage,
});
