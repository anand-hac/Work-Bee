import { createFileRoute } from '@tanstack/react-router';
import { AuthPage } from '@/components/workbee/settings';
import { pageHead } from '@/lib/workbee/config';
export const Route = createFileRoute('/reset-password')({
 head: () => pageHead('Reset password', 'Recover secure access to your WorkBee administration account.'),
 component: ResetPassword,
});
function ResetPassword() { return <AuthPage reset/>; }
