import { createFileRoute } from '@tanstack/react-router';
export const Route = createFileRoute('/api/public/management-advisor')({
 server: {handlers: {POST: async ({request}) => {
  const { handleAdvisorRequest } = await import('@/lib/workbee/advisor.server');
  return handleAdvisorRequest(request);
 }}},
});
