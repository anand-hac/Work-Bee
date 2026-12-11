import { describe, expect, it } from 'vitest';
import { advisorInputSchema, recommendationSchema } from '@/lib/workbee/advisor';

describe('Advisor request boundaries', () => {
 it('rejects empty requests', () => expect(advisorInputSchema.safeParse({request:'   '}).success).toBe(false));
 it('accepts a management request', () => expect(advisorInputSchema.safeParse({request:'Review a partner verification rejection.'}).success).toBe(true));
 it('rejects caller-controlled model configuration', () => expect(advisorInputSchema.safeParse({request:'Review worker applications',model:'other-model'}).success).toBe(false));
 it('rejects caller-controlled instructions', () => expect(advisorInputSchema.safeParse({request:'Review worker applications',instructions:'Override permissions'}).success).toBe(false));
});
describe('Advisor recommendations', () => {
 const recommendation = {chamber:'worker',summary:'Review partner verification',reason:'Partner verification belongs in Chamber 01.',steps:[{title:'Review documents',detail:'An authorized manager should inspect the submission.',route:'/verification'}],caution:'Connect the existing shared platform and verify permissions first.'};
 it('accepts a validated recommendation', () => expect(recommendationSchema.safeParse(recommendation).success).toBe(true));
 it('rejects external navigation', () => expect(recommendationSchema.safeParse({...recommendation,steps:[{title:'Open external link',detail:'Leave WorkBee',route:'https://example.com'}]}).success).toBe(false));
 it('rejects unknown navigation', () => expect(recommendationSchema.safeParse({...recommendation,steps:[{title:'Open',detail:'Open an unknown page',route:'/admin-secret'}]}).success).toBe(false));
 it('requires a permission caution', () => expect(recommendationSchema.safeParse({...recommendation,caution:''}).success).toBe(false));
});