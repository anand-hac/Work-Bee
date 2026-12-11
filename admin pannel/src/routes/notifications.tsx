import { createFileRoute } from '@tanstack/react-router';
import { NotificationsPage } from '@/components/workbee/management';
import { pageHead } from '@/lib/workbee/config';

export const Route = createFileRoute('/notifications')({
  head: () => pageHead('Notification control center', 'Manage WorkBee announcements, audiences, schedules, and push delivery status.'),
  component: NotificationsPage,
});
