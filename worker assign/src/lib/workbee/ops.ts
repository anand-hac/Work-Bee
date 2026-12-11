/** Operations helpers. */
import type { BookingStatus } from "./types";

export interface OpsJob {
  id: string;
  customer: string;
  workerId: string;
  skill: string;
  description: string;
  address: string;
  date: string;
  slot: string;
  status: BookingStatus;
  paymentStatus: string;
  estimate: number;
}

export async function listOpsJobs(): Promise<OpsJob[]> {
  return [];
}

export const opsRespond = async (_id: string, _accept: boolean) => true;
export const opsAdvance = async (_id: string) => true;
export const opsVerifyArrival = async (_id: string, _code: string) => "wrong";
export const opsMarkPaid = async (_id: string) => true;
