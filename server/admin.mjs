import crypto from "node:crypto";
import {
  hashAdminPassword,
  signAdminToken,
  verifyAdminBearerToken,
  verifyAdminPassword,
} from "./auth.mjs";

const DEFAULT_CATEGORIES = [
  { id: "electrician", name: "Electrician", skills: ["Wiring", "Switchboard", "Fan & Light", "Inverter"], startingPrice: 299 },
  { id: "plumber", name: "Plumber", skills: ["Pipe leak", "Tap & Mixer", "Bathroom fitting", "Drainage"], startingPrice: 249 },
  { id: "ac-repair", name: "AC Repair", skills: ["AC servicing", "Gas refill", "PCB repair", "Installation"], startingPrice: 499 },
  { id: "carpenter", name: "Carpenter", skills: ["Door lock", "Furniture assembly", "Hinge repair", "Woodwork"], startingPrice: 349 },
  { id: "painter", name: "Painter", skills: ["Wall painting", "Waterproofing", "Texture finish"], startingPrice: 599 },
  { id: "cleaning", name: "Home Cleaning", skills: ["Deep clean", "Kitchen", "Bathroom", "Sofa shampoo"], startingPrice: 399 },
  { id: "appliance", name: "Appliance Repair", skills: ["Washing machine", "Fridge", "Microwave", "Geyser"], startingPrice: 349 },
  { id: "pest-control", name: "Pest Control", skills: ["Cockroach", "Termite", "Mosquito", "Rodent"], startingPrice: 449 },
];

const DEFAULT_SETTINGS = {
  matchingWeights: { skills: 30, distance: 25, availability: 20, rating: 10, experience: 10, reliability: 5 },
  assignmentControls: {
    requestTimeoutSec: 120,
    retryLimit: 3,
    enforceServiceRadius: true,
    preventDoubleBooking: true,
    requireVerifiedForAutoMatch: false,
  },
  platformFeePercent: 10,
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
  });
  res.end(JSON.stringify(data));
}

function asJson(val, fallback) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === "string") {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return val;
}

export async function ensureAdminSeedData(sql) {
  const now = Date.now();
  const adminCountRows = await sql`SELECT COUNT(*)::int AS cnt FROM admin_users`;
  if (Number(adminCountRows[0]?.cnt || 0) === 0) {
    const email = (process.env.ADMIN_EMAIL || "admin@workbee.com").trim().toLowerCase();
    const pass = process.env.ADMIN_PASSWORD || "WorkBee@2026";
    const id = "adm-super-1";
    await sql`
      INSERT INTO admin_users (id, name, email, role, password_hash, active, last_active_at, created_at)
      VALUES (${id}, 'WorkBee Super Admin', ${email}, 'Super admin', ${hashAdminPassword(pass)}, TRUE, ${now}, ${now})
      ON CONFLICT (email) DO NOTHING
    `;
  }

  const catCountRows = await sql`SELECT COUNT(*)::int AS cnt FROM service_categories`;
  if (Number(catCountRows[0]?.cnt || 0) === 0) {
    for (const c of DEFAULT_CATEGORIES) {
      await sql`
        INSERT INTO service_categories (id, name, skills, starting_price, image, active, created_at, updated_at)
        VALUES (${c.id}, ${c.name}, ${sql.json(c.skills)}, ${c.startingPrice}, '', TRUE, ${now}, ${now})
        ON CONFLICT (id) DO NOTHING
      `;
    }
  }

  const settingRows = await sql`SELECT COUNT(*)::int AS cnt FROM platform_settings`;
  if (Number(settingRows[0]?.cnt || 0) === 0) {
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      await sql`
        INSERT INTO platform_settings (key, value, updated_at)
        VALUES (${key}, ${sql.json(value)}, ${now})
        ON CONFLICT (key) DO NOTHING
      `;
    }
  }
}

async function logAdminAudit(sql, actor, action, recordType, recordId, previousValue, newValue) {
  await sql`
    INSERT INTO admin_audit_logs (id, actor, action, record_type, record_id, previous_value, new_value, created_at)
    VALUES (
      ${`aud-${crypto.randomUUID()}`},
      ${actor},
      ${action},
      ${recordType},
      ${String(recordId || "")},
      ${String(previousValue || "")},
      ${String(newValue || "")},
      ${Date.now()}
    )
  `;
}

export async function handleAdminRequest(req, res, pathname, sql, helpers) {
  const { readJsonBody, publicWorkerRow, serializeJob } = helpers;

  if (req.method === "POST" && pathname === "/api/admin/login") {
    const b = await readJsonBody(req);
    const email = String(b.email || "").trim().toLowerCase();
    const password = String(b.password || "");
    if (!email || !password) {
      sendJson(res, 400, { error: "Email and password are required" });
      return;
    }
    const rows = await sql`SELECT * FROM admin_users WHERE LOWER(email) = ${email} LIMIT 1`;
    const admin = rows[0];
    if (!admin || !admin.active || !verifyAdminPassword(password, admin.password_hash)) {
      sendJson(res, 401, { error: "Invalid administrator email or password" });
      return;
    }
    const now = Date.now();
    await sql`UPDATE admin_users SET last_active_at = ${now} WHERE id = ${admin.id}`;
    const token = signAdminToken(admin);
    sendJson(res, 200, {
      token,
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        lastActiveAt: now,
      },
    });
    return;
  }

  let session;
  try {
    session = verifyAdminBearerToken(req.headers.authorization);
  } catch (err) {
    sendJson(res, 401, { error: err instanceof Error ? err.message : "Unauthorized" });
    return;
  }

  if (req.method === "GET" && pathname === "/api/admin/me") {
    sendJson(res, 200, { admin: session });
    return;
  }

  if (req.method === "POST" && pathname === "/api/admin/change-password") {
    const b = await readJsonBody(req);
    const currentPassword = String(b.currentPassword || "");
    const newPassword = String(b.newPassword || "");
    if (newPassword.length < 6) {
      sendJson(res, 400, { error: "New password must be at least 6 characters" });
      return;
    }
    const rows = await sql`SELECT * FROM admin_users WHERE id = ${session.id}`;
    const admin = rows[0];
    if (!admin) {
      sendJson(res, 404, { error: "Admin account not found" });
      return;
    }
    if (currentPassword && !verifyAdminPassword(currentPassword, admin.password_hash)) {
      sendJson(res, 400, { error: "Current password is incorrect" });
      return;
    }
    await sql`UPDATE admin_users SET password_hash = ${hashAdminPassword(newPassword)} WHERE id = ${session.id}`;
    await logAdminAudit(sql, session.email, "password_updated", "admin_users", session.id, "***", "***");
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "GET" && pathname === "/api/admin/overview") {
    const [workers, customers, jobs, reviews, tickets, categories, announcements, admins, auditLogs, settingsRows] =
      await Promise.all([
        sql`SELECT * FROM workers ORDER BY updated_at DESC`,
        sql`SELECT * FROM customers ORDER BY created_at DESC`,
        sql`SELECT * FROM jobs ORDER BY created_at DESC`,
        sql`SELECT * FROM reviews ORDER BY created_at DESC`,
        sql`SELECT * FROM tickets ORDER BY created_at DESC`,
        sql`SELECT * FROM service_categories ORDER BY name ASC`,
        sql`SELECT * FROM announcements ORDER BY created_at DESC LIMIT 100`,
        sql`SELECT id, name, email, role, active, last_active_at, created_at FROM admin_users ORDER BY created_at ASC`,
        sql`SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT 100`,
        sql`SELECT * FROM platform_settings`,
      ]);

    const settings = { ...DEFAULT_SETTINGS };
    for (const s of settingsRows) {
      settings[s.key] = asJson(s.value, settings[s.key]);
    }

    const jobCountsByCustomer = new Map();
    const completedByCustomer = new Map();
    const jobStatsByWorker = new Map();
    for (const j of jobs) {
      jobCountsByCustomer.set(j.customer_id, (jobCountsByCustomer.get(j.customer_id) || 0) + 1);
      if (j.status === "completed") {
        completedByCustomer.set(j.customer_id, (completedByCustomer.get(j.customer_id) || 0) + 1);
      }
      if (j.worker_id) {
        const cur = jobStatsByWorker.get(j.worker_id) || { received: 0, accepted: 0, completed: 0, cancelled: 0 };
        cur.received += 1;
        if (!["request_sent", "rejected", "cancelled"].includes(j.status)) cur.accepted += 1;
        if (j.status === "completed") cur.completed += 1;
        if (j.status === "cancelled" || j.status === "rejected") cur.cancelled += 1;
        jobStatsByWorker.set(j.worker_id, cur);
      }
    }

    const userNames = new Map();
    for (const w of workers) userNames.set(w.id, { name: w.name, role: "Worker" });
    for (const c of customers) userNames.set(c.id, { name: c.name, role: "Customer" });

    sendJson(res, 200, {
      admin: session,
      workers: workers.map((w) => {
        const jStat = jobStatsByWorker.get(w.id) || { received: 0, accepted: 0, completed: 0, cancelled: 0 };
        return {
          ...publicWorkerRow(w, req),
          phone: w.phone,
          email: w.email,
          address: w.address,
          pin: w.pin,
          locationText: w.location_text,
          accountStatus: w.account_status || "active",
          verificationNote: w.verification_note || "",
          jobsReceived: jStat.received,
          jobsAccepted: jStat.accepted,
          jobsCancelled: jStat.cancelled,
        };
      }),
      customers: customers.map((c) => ({
        id: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        language: c.language,
        location: asJson(c.location, null),
        accountStatus: c.account_status || "active",
        totalBookings: jobCountsByCustomer.get(c.id) || 0,
        completedBookings: completedByCustomer.get(c.id) || 0,
        createdAt: Number(c.created_at),
        updatedAt: Number(c.updated_at),
      })),
      bookings: jobs.map((j) => serializeJob(j, "")),
      reviews: reviews.map((r) => ({
        id: r.id,
        jobId: r.job_id,
        workerId: r.worker_id,
        workerName: userNames.get(r.worker_id)?.name || "Worker",
        customerId: r.customer_id,
        authorName: r.author_name,
        rating: Number(r.rating),
        body: r.body,
        status: r.status || "published",
        moderationReason: r.moderation_reason || "",
        createdAt: Number(r.created_at),
      })),
      tickets: tickets.map((t) => ({
        id: t.id,
        userId: t.user_id,
        userName: userNames.get(t.user_id)?.name || t.user_id,
        userKind: userNames.get(t.user_id)?.role || "Customer",
        type: t.type,
        subject: t.subject,
        description: t.description,
        bookingId: t.booking_id || undefined,
        status: t.status || "open",
        priority: t.priority || "normal",
        assignedAgent: t.assigned_agent || "",
        createdAt: Number(t.created_at),
        updatedAt: Number(t.updated_at || t.created_at),
      })),
      categories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        skills: asJson(c.skills, []),
        startingPrice: Number(c.starting_price),
        image: c.image || "",
        active: Boolean(c.active),
        workerCount: workers.filter((w) => w.category_id === c.id || w.profession.toLowerCase() === c.name.toLowerCase()).length,
        createdAt: Number(c.created_at),
        updatedAt: Number(c.updated_at),
      })),
      announcements: announcements.map((a) => ({
        id: a.id,
        title: a.title,
        message: a.message,
        audience: a.audience,
        scheduledFor: a.scheduled_for || "",
        status: a.status,
        deliveredCount: Number(a.delivered_count || 0),
        createdBy: a.created_by,
        createdAt: Number(a.created_at),
      })),
      admins: admins.map((a) => ({
        id: a.id,
        name: a.name,
        email: a.email,
        role: a.role,
        active: Boolean(a.active),
        lastActiveAt: a.last_active_at ? Number(a.last_active_at) : null,
        createdAt: Number(a.created_at),
      })),
      auditLogs: auditLogs.map((l) => ({
        id: l.id,
        actor: l.actor,
        action: l.action,
        recordType: l.record_type,
        recordId: l.record_id,
        previousValue: l.previous_value,
        newValue: l.new_value,
        createdAt: Number(l.created_at),
      })),
      settings,
    });
    return;
  }

  if (req.method === "POST" && pathname.startsWith("/api/admin/workers/") && pathname.endsWith("/verify")) {
    const id = decodeURIComponent(pathname.slice("/api/admin/workers/".length, -"/verify".length));
    const b = await readJsonBody(req);
    const rows = await sql`SELECT * FROM workers WHERE id = ${id}`;
    const worker = rows[0];
    if (!worker) {
      sendJson(res, 404, { error: "Worker not found" });
      return;
    }
    const nextStatus = String(b.status || "verified");
    const verified = nextStatus === "verified";
    const note = String(b.note || "");
    const now = Date.now();
    await sql`
      UPDATE workers SET
        verified = ${verified},
        verification_status = ${nextStatus},
        verification_note = ${note},
        updated_at = ${now}
      WHERE id = ${id}
    `;
    const msg = verified
      ? "Your WorkBee Partner profile has been verified! Customers will now see your verified badge."
      : nextStatus === "rejected"
        ? `Verification update: ${note || "Please review and resubmit your profile details."}`
        : `Verification status changed to ${nextStatus}. ${note}`.trim();
    await sql`
      INSERT INTO notifications (id, user_id, sender_id, kind, title, body, read, booking_id, created_at, updated_at)
      VALUES (${`notif-${crypto.randomUUID()}`}, ${id}, ${session.id}, 'verification', ${verified ? "Account verified" : "Verification update"}, ${msg}, FALSE, NULL, ${now}, ${now})
    `;
    await logAdminAudit(sql, session.email, "worker_verification", "worker", id, worker.verification_status, nextStatus);
    sendJson(res, 200, { ok: true, verified, verificationStatus: nextStatus });
    return;
  }

  if (req.method === "POST" && pathname.startsWith("/api/admin/workers/") && pathname.endsWith("/status")) {
    const id = decodeURIComponent(pathname.slice("/api/admin/workers/".length, -"/status".length));
    const b = await readJsonBody(req);
    const rows = await sql`SELECT * FROM workers WHERE id = ${id}`;
    const worker = rows[0];
    if (!worker) {
      sendJson(res, 404, { error: "Worker not found" });
      return;
    }
    const accountStatus = b.accountStatus !== undefined ? String(b.accountStatus) : worker.account_status || "active";
    const isOnline = accountStatus === "suspended" ? false : b.isOnline !== undefined ? Boolean(b.isOnline) : Boolean(worker.is_online);
    const now = Date.now();
    await sql`
      UPDATE workers SET account_status = ${accountStatus}, is_online = ${isOnline}, updated_at = ${now} WHERE id = ${id}
    `;
    await logAdminAudit(
      sql,
      session.email,
      "worker_status",
      "worker",
      id,
      `${worker.account_status || "active"}/${worker.is_online}`,
      `${accountStatus}/${isOnline}`,
    );
    sendJson(res, 200, { ok: true, accountStatus, isOnline });
    return;
  }

  if (req.method === "POST" && pathname.startsWith("/api/admin/customers/") && pathname.endsWith("/status")) {
    const id = decodeURIComponent(pathname.slice("/api/admin/customers/".length, -"/status".length));
    const b = await readJsonBody(req);
    const rows = await sql`SELECT * FROM customers WHERE id = ${id}`;
    const cust = rows[0];
    if (!cust) {
      sendJson(res, 404, { error: "Customer not found" });
      return;
    }
    const accountStatus = String(b.accountStatus || "active");
    await sql`UPDATE customers SET account_status = ${accountStatus}, updated_at = ${Date.now()} WHERE id = ${id}`;
    await logAdminAudit(sql, session.email, "customer_status", "customer", id, cust.account_status || "active", accountStatus);
    sendJson(res, 200, { ok: true, accountStatus });
    return;
  }

  if (req.method === "POST" && pathname.startsWith("/api/admin/jobs/") && pathname.endsWith("/assign")) {
    const id = decodeURIComponent(pathname.slice("/api/admin/jobs/".length, -"/assign".length));
    const b = await readJsonBody(req);
    const workerId = String(b.workerId || "").trim();
    const [jobRows, workerRows] = await Promise.all([
      sql`SELECT * FROM jobs WHERE id = ${id}`,
      sql`SELECT * FROM workers WHERE id = ${workerId}`,
    ]);
    const job = jobRows[0];
    const worker = workerRows[0];
    if (!job || !worker) {
      sendJson(res, 404, { error: "Booking or worker not found" });
      return;
    }
    const now = Date.now();
    const status = b.autoAccept ? "accepted" : "request_sent";
    const history = [...asJson(job.history, []), { status, at: now }];
    await sql`
      UPDATE jobs SET
        worker_id = ${worker.id},
        worker_name = ${worker.name},
        offered_worker_id = ${worker.id},
        status = ${status},
        step = 0,
        history = ${sql.json(history)},
        updated_at = ${now}
      WHERE id = ${id}
    `;
    await sql`
      INSERT INTO notifications (id, user_id, sender_id, kind, title, body, read, booking_id, created_at, updated_at)
      VALUES (${`notif-${crypto.randomUUID()}`}, ${worker.id}, ${session.id}, 'job', 'Admin assigned job', ${`Booking ${job.code} (${job.title}) has been assigned to you.`}, FALSE, ${id}, ${now}, ${now})
    `;
    await logAdminAudit(sql, session.email, "job_assign", "job", job.code, job.worker_name, worker.name);
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "POST" && pathname.startsWith("/api/admin/jobs/") && pathname.endsWith("/status")) {
    const id = decodeURIComponent(pathname.slice("/api/admin/jobs/".length, -"/status".length));
    const b = await readJsonBody(req);
    const rows = await sql`SELECT * FROM jobs WHERE id = ${id}`;
    const job = rows[0];
    if (!job) {
      sendJson(res, 404, { error: "Booking not found" });
      return;
    }
    const now = Date.now();
    const nextStatus = String(b.status || job.status);
    const stepMap = {
      request_sent: 0,
      accepted: 0,
      on_the_way: 1,
      verifying: 2,
      in_progress: 3,
      completed: 5,
      cancelled: job.step,
      rejected: job.step,
    };
    const nextStep = stepMap[nextStatus] ?? Number(job.step || 0);
    const history = [...asJson(job.history, []), { status: nextStatus, at: now }];
    await sql`
      UPDATE jobs SET
        status = ${nextStatus},
        step = ${nextStep},
        cancel_reason = ${nextStatus === "cancelled" ? String(b.reason || "Cancelled by admin") : job.cancel_reason},
        history = ${sql.json(history)},
        updated_at = ${now}
      WHERE id = ${id}
    `;
    await logAdminAudit(sql, session.email, "job_status", "job", job.code, job.status, nextStatus);
    sendJson(res, 200, { ok: true, status: nextStatus });
    return;
  }

  if (req.method === "POST" && pathname === "/api/admin/categories") {
    const b = await readJsonBody(req);
    const name = String(b.name || "").trim();
    if (!name) {
      sendJson(res, 400, { error: "Category name is required" });
      return;
    }
    const id = String(b.id || name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
    const skills = Array.isArray(b.skills)
      ? b.skills.map(String).filter(Boolean)
      : String(b.skills || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
    const startingPrice = Math.max(0, Number(b.startingPrice || 299));
    const now = Date.now();
    await sql`
      INSERT INTO service_categories (id, name, skills, starting_price, image, active, created_at, updated_at)
      VALUES (${id}, ${name}, ${sql.json(skills)}, ${startingPrice}, ${String(b.image || "")}, TRUE, ${now}, ${now})
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        skills = EXCLUDED.skills,
        starting_price = EXCLUDED.starting_price,
        image = CASE WHEN EXCLUDED.image <> '' THEN EXCLUDED.image ELSE service_categories.image END,
        updated_at = EXCLUDED.updated_at
    `;
    await logAdminAudit(sql, session.email, "category_upsert", "service_category", id, "", name);
    sendJson(res, 201, { ok: true, id });
    return;
  }

  if (req.method === "PATCH" && pathname.startsWith("/api/admin/categories/")) {
    const id = decodeURIComponent(pathname.slice("/api/admin/categories/".length));
    const b = await readJsonBody(req);
    const rows = await sql`SELECT * FROM service_categories WHERE id = ${id}`;
    const cat = rows[0];
    if (!cat) {
      sendJson(res, 404, { error: "Category not found" });
      return;
    }
    const nextActive = b.active !== undefined ? Boolean(b.active) : Boolean(cat.active);
    const nextPrice = b.startingPrice !== undefined ? Number(b.startingPrice) : Number(cat.starting_price);
    await sql`
      UPDATE service_categories SET active = ${nextActive}, starting_price = ${nextPrice}, updated_at = ${Date.now()} WHERE id = ${id}
    `;
    await logAdminAudit(sql, session.email, "category_update", "service_category", id, String(cat.active), String(nextActive));
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "POST" && pathname === "/api/admin/announcements") {
    const b = await readJsonBody(req);
    const title = String(b.title || "").trim();
    const message = String(b.message || "").trim();
    const audience = String(b.audience || "All eligible workers");
    if (!title || !message) {
      sendJson(res, 400, { error: "Title and message are required" });
      return;
    }
    const now = Date.now();
    const targetIds = new Set();
    if (audience.toLowerCase().includes("worker") || audience.toLowerCase().includes("all")) {
      const wRows = await sql`SELECT id FROM workers`;
      for (const w of wRows) targetIds.add(w.id);
    }
    if (audience.toLowerCase().includes("customer") || audience.toLowerCase().includes("all")) {
      const cRows = await sql`SELECT id FROM customers`;
      for (const c of cRows) targetIds.add(c.id);
    }
    for (const uid of targetIds) {
      await sql`
        INSERT INTO notifications (id, user_id, sender_id, kind, title, body, read, booking_id, created_at, updated_at)
        VALUES (${`notif-${crypto.randomUUID()}`}, ${uid}, ${session.id}, 'announcement', ${title}, ${message}, FALSE, NULL, ${now}, ${now})
      `;
    }
    const id = `ann-${crypto.randomUUID()}`;
    await sql`
      INSERT INTO announcements (id, title, message, audience, scheduled_for, status, delivered_count, created_by, created_at)
      VALUES (${id}, ${title}, ${message}, ${audience}, ${String(b.scheduledFor || "")}, 'sent', ${targetIds.size}, ${session.email}, ${now})
    `;
    await logAdminAudit(sql, session.email, "announcement_sent", "announcement", id, "", `${audience} (${targetIds.size})`);
    sendJson(res, 201, { ok: true, id, deliveredCount: targetIds.size });
    return;
  }

  if (req.method === "PATCH" && pathname.startsWith("/api/admin/tickets/")) {
    const id = decodeURIComponent(pathname.slice("/api/admin/tickets/".length));
    const b = await readJsonBody(req);
    const rows = await sql`SELECT * FROM tickets WHERE id = ${id}`;
    const t = rows[0];
    if (!t) {
      sendJson(res, 404, { error: "Ticket not found" });
      return;
    }
    const nextStatus = b.status !== undefined ? String(b.status) : t.status;
    const nextPriority = b.priority !== undefined ? String(b.priority) : t.priority || "normal";
    const nextAgent = b.assignedAgent !== undefined ? String(b.assignedAgent) : t.assigned_agent || session.name;
    await sql`
      UPDATE tickets SET status = ${nextStatus}, priority = ${nextPriority}, assigned_agent = ${nextAgent}, updated_at = ${Date.now()} WHERE id = ${id}
    `;
    await logAdminAudit(sql, session.email, "ticket_update", "ticket", id, t.status, nextStatus);
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "PATCH" && pathname.startsWith("/api/admin/reviews/")) {
    const id = decodeURIComponent(pathname.slice("/api/admin/reviews/".length));
    const b = await readJsonBody(req);
    const rows = await sql`SELECT * FROM reviews WHERE id = ${id}`;
    const r = rows[0];
    if (!r) {
      sendJson(res, 404, { error: "Review not found" });
      return;
    }
    const nextStatus = String(b.status || "published");
    const reason = String(b.reason || "");
    await sql`UPDATE reviews SET status = ${nextStatus}, moderation_reason = ${reason} WHERE id = ${id}`;
    await logAdminAudit(sql, session.email, "review_moderation", "review", id, r.status || "published", nextStatus);
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "PUT" && pathname === "/api/admin/settings") {
    const b = await readJsonBody(req);
    const key = String(b.key || "").trim();
    if (!key) {
      sendJson(res, 400, { error: "Setting key is required" });
      return;
    }
    const now = Date.now();
    await sql`
      INSERT INTO platform_settings (key, value, updated_at)
      VALUES (${key}, ${sql.json(b.value ?? {})}, ${now})
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at
    `;
    await logAdminAudit(sql, session.email, "settings_update", "platform_settings", key, "", JSON.stringify(b.value ?? {}));
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "POST" && pathname === "/api/admin/admins") {
    const b = await readJsonBody(req);
    const name = String(b.name || "").trim();
    const email = String(b.email || "").trim().toLowerCase();
    const role = String(b.role || "Worker manager");
    const password = String(b.password || "WorkBee@2026");
    if (!name || !email) {
      sendJson(res, 400, { error: "Name and email are required" });
      return;
    }
    const id = `adm-${crypto.randomUUID()}`;
    const now = Date.now();
    await sql`
      INSERT INTO admin_users (id, name, email, role, password_hash, active, last_active_at, created_at)
      VALUES (${id}, ${name}, ${email}, ${role}, ${hashAdminPassword(password)}, TRUE, ${now}, ${now})
      ON CONFLICT (email) DO UPDATE SET
        name = EXCLUDED.name,
        role = EXCLUDED.role,
        active = TRUE
    `;
    await logAdminAudit(sql, session.email, "admin_upsert", "admin_users", email, "", role);
    sendJson(res, 201, { ok: true });
    return;
  }

  sendJson(res, 404, { error: "Admin endpoint not found" });
}
