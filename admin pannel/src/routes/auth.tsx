import { createFileRoute } from '@tanstack/react-router';
import { AuthPage } from '@/components/workbee/settings';
import { pageHead } from '@/lib/workbee/config';

export const Route = createFileRoute('/auth')({
  head: () => pageHead('Admin sign in', 'Secure administrator access to the centralized WorkBee platform.'),
  component: AuthPage,
});
