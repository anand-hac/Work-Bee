import { describe, expect, it, vi } from 'vitest';
import { handleAdvisorRequest } from '@/lib/workbee/advisor.server';

vi.mock('@lovable.dev/ai-gateway', () => ({ GatewayError: class extends Error {}, streamResponse: vi.fn() }));
describe('Advisor HTTP boundaries', () => {
 it('rejects a cross-origin request', async () => {
  const response=await handleAdvisorRequest(new Request('https://workbee.example/api/public/management-advisor',{method:'POST',headers:{Origin:'https://other.example','Content-Type':'application/json'},body:JSON.stringify({request:'Review worker verification'})}));
  expect(response.status).toBe(403);
 });
 it('rejects missing origin rather than treating it as an admin session', async () => {
  const response=await handleAdvisorRequest(new Request('https://workbee.example/api/public/management-advisor',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({request:'Review worker verification'})}));
  expect(response.status).toBe(403);
 });
 it('rejects raw gateway parameters before inference', async () => {
  const response=await handleAdvisorRequest(new Request('https://workbee.example/api/public/management-advisor',{method:'POST',headers:{Origin:'https://workbee.example','Content-Type':'application/json'},body:JSON.stringify({request:'Review worker verification',model:'other-model',tools:[]})}));
  expect(response.status).toBe(400);
 });
});
