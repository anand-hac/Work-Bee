import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const SAMPLES = [
  { customer_first_name: "Priya", category: "Electrical", title: "Ceiling fan installation", description: "Install 2 new ceiling fans in bedroom and hall.", area: "Indiranagar", address: "12th Main Rd, Indiranagar, Bengaluru", instructions: "Please carry a ladder.", estimated_amount: 650, distance_km: 2.4 },
  { customer_first_name: "Rahul", category: "Electrical", title: "Switchboard repair", description: "Kitchen switchboard sparking; replace 2 switches.", area: "Koramangala", address: "5th Block, Koramangala, Bengaluru", instructions: "Main switch is near the door.", estimated_amount: 420, distance_km: 4.1 },
];

// Stands in for the customer app: creates a request offered to the signed-in worker
// and an arrival code, which only the customer would normally see.
export const sendTestRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sample = SAMPLES[Math.floor(Math.random() * SAMPLES.length)] ?? SAMPLES[0]!;
    const { data: job, error } = await supabaseAdmin
      .from("jobs")
      .insert({ ...sample, offered_worker_id: context.userId, scheduled_at: new Date(Date.now() + 3 * 3600_000).toISOString() })
      .select("id, booking_code")
      .single();
    if (error || !job) throw new Error("Could not create test request");
    const otp = String(Math.floor(1000 + Math.random() * 9000));
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(otp));
    const hash = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    await supabaseAdmin.from("arrival_verifications").insert({ job_id: job.id, otp_hash: hash, expires_at: new Date(Date.now() + 24 * 3600_000).toISOString() });
    await supabaseAdmin.from("notifications").insert({ user_id: context.userId, kind: "job", title: "New job request", body: `${sample.customer_first_name} needs: ${sample.title}` });
    return { bookingCode: job.booking_code, customerOtp: otp };
  });
