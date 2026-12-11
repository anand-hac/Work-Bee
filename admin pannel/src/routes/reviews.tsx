import { createFileRoute } from '@tanstack/react-router';
import { ReviewsPage } from '@/components/workbee/management';
import { pageHead } from '@/lib/workbee/config';

export const Route = createFileRoute('/reviews')({
  head: () => pageHead('Reviews & ratings', 'Review WorkBee customer feedback, partner ratings, and transparent moderation history.'),
  component: ReviewsPage,
});
