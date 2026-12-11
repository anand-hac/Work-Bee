import { createFileRoute } from '@tanstack/react-router';
import { VerificationPage } from '@/components/workbee/management';
import { pageHead } from '@/lib/workbee/config';

export const Route = createFileRoute('/verification')({
  head: () => pageHead('Worker verification', 'Review WorkBee partner applications and identity verification with audited admin controls.'),
  component: VerificationPage,
});
