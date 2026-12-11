import { LayoutDashboard, HardHat, Users, CalendarDays, CreditCard, Bell, ChartNoAxesCombined, Headphones, Settings, Shapes, Star, Radio, ShieldCheck, Sparkles } from 'lucide-react';

export const navigation = [
  { label: 'Overview', to: '/', icon: LayoutDashboard, group: 'WORKSPACE' },
  { label: 'AI Request Advisor', to: '/advisor', icon: Sparkles, group: 'WORKSPACE' },
  { label: 'Worker Partner', to: '/workers', icon: HardHat, group: 'CHAMBERS', chamber: '01' },
  { label: 'Customers & Assignments', to: '/customers', icon: Users, group: 'CHAMBERS', chamber: '02' },
  { label: 'All Bookings', to: '/bookings', icon: CalendarDays, group: 'MANAGEMENT' },
  { label: 'Payments', to: '/payments', icon: CreditCard, group: 'MANAGEMENT' },
  { label: 'Service Categories', to: '/services', icon: Shapes, group: 'MANAGEMENT' },
  { label: 'Notifications', to: '/notifications', icon: Bell, group: 'MANAGEMENT' },
  { label: 'Reports & Analytics', to: '/reports', icon: ChartNoAxesCombined, group: 'MANAGEMENT' },
  { label: 'Reviews & Ratings', to: '/reviews', icon: Star, group: 'MANAGEMENT' },
  { label: 'Support Center', to: '/support', icon: Headphones, group: 'MANAGEMENT' },
  { label: 'Settings', to: '/settings', icon: Settings, group: 'PLATFORM' },
] as const;
export const searchPages = [...navigation,
  { label: 'Assignment Control Center', to: '/assignments', icon: Radio, group: 'CHAMBERS' },
  { label: 'Worker Verification', to: '/verification', icon: ShieldCheck, group: 'CHAMBERS' },
] as const;
export const matchingWeights = { skills: 30, distance: 25, availability: 20, rating: 10, experience: 10, reliability: 5 } as const;
export const bookingStatuses = ['Pending', 'Finding worker', 'Request sent', 'Accepted', 'Worker preparing', 'On the way', 'Arrived', 'Verification pending', 'Work started', 'Completed', 'Cancelled', 'Failed assignment'] as const;
export function pageHead(title: string, description: string) {
  return { meta: [{ title: `${title} · WorkBee Admin` }, { name: 'description', content: description }, { property: 'og:title', content: `${title} · WorkBee Admin` }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] };
}
