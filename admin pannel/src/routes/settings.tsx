import { createFileRoute } from '@tanstack/react-router';
import { SettingsPage } from '@/components/workbee/settings';
import { pageHead } from '@/lib/workbee/config';

export const Route = createFileRoute('/settings')({
  head: () => pageHead('Platform settings', 'Configure WorkBee shared connections, assignment requirements, admin permissions, and platform settings.'),
  component: SettingsPage,
});
