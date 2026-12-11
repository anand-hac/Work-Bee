import { describe, expect, it } from 'vitest';
import { matchingWeights } from '@/lib/workbee/config';

describe('WorkBee required assignment weights', () => {
 it('weights skills at 30%', () => expect(matchingWeights.skills).toBe(30));
 it('weights distance at 25%', () => expect(matchingWeights.distance).toBe(25));
 it('weights availability at 20%', () => expect(matchingWeights.availability).toBe(20));
 it('weights rating at 10%', () => expect(matchingWeights.rating).toBe(10));
 it('weights experience at 10%', () => expect(matchingWeights.experience).toBe(10));
 it('weights reliability at 5%', () => expect(matchingWeights.reliability).toBe(5));
 it('uses a total weighting of 100%', () => expect(Object.values(matchingWeights).reduce((sum,value)=>sum+value,0)).toBe(100));
});
