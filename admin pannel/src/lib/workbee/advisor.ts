import { z } from 'zod';

export const advisorInputSchema = z.object({ request: z.string().trim().min(10, 'Describe your request in at least 10 characters.').max(2000, 'Keep your request within 2,000 characters.') }).strict();
export const advisorRoutes = ['/workers', '/verification', '/customers', '/assignments', '/bookings', '/payments', '/notifications', '/reports', '/support', '/reviews', '/services', '/settings'] as const;
export const recommendationSchema = z.object({
 chamber: z.enum(['worker', 'customer', 'global', 'both']),
 summary: z.string().min(1).max(600),
 reason: z.string().min(1).max(600),
 steps: z.array(z.object({ title: z.string().min(1).max(150), detail: z.string().min(1).max(650), route: z.enum(advisorRoutes) }).strict()).min(1).max(5),
 caution: z.string().min(1).max(700),
}).strict();
export type Recommendation = z.infer<typeof recommendationSchema>;
export const advisorEventSchema = z.discriminatedUnion('type', [
 z.object({ type: z.literal('progress'), message: z.string() }),
 z.object({ type: z.literal('result'), recommendation: recommendationSchema }),
 z.object({ type: z.literal('error'), message: z.string() }),
]);
export const chamberLabels = {worker:'Chamber 01 · Worker Partner',customer:'Chamber 02 · Customers & Assignments',global:'Global Admin',both:'Both management chambers'} as const;
export const recommendationJsonSchema = {
 type: 'object', additionalProperties: false,
 required: ['chamber','summary','reason','steps','caution'],
 properties: {
  chamber: {type:'string',enum:['worker','customer','global','both']}, summary:{type:'string'}, reason:{type:'string'},
  steps:{type:'array',minItems:1,maxItems:5,items:{type:'object',additionalProperties:false,required:['title','detail','route'],properties:{title:{type:'string'},detail:{type:'string'},route:{type:'string',enum:[...advisorRoutes]}}}},
  caution:{type:'string'},
 },
};
