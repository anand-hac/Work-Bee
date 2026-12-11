import { createFileRoute } from '@tanstack/react-router';
import { RequestAdvisor } from '@/components/workbee/advisor';
import { pageHead } from '@/lib/workbee/config';

export const Route = createFileRoute('/advisor')({
 head: () => pageHead('AI Request Advisor', 'Describe a WorkBee management request and receive AI recommendations for the right chamber and next steps.'),
 component: AdvisorPage,
});
function AdvisorPage() {
 return <main className="wb-content"><div className="wb-page-heading"><div><h1>AI request advisor</h1><p>WorkBee administration</p></div></div><RequestAdvisor/></main>;
}