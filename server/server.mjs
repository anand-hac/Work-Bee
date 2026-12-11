import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

import { verifyFirebaseBearerToken } from "./auth.mjs";
import { ensureDatabaseAndSchema, getSql, loadEnvFile } from "./db.mjs";
import { handleAdminRequest } from "./admin.mjs";

loadEnvFile();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = process.env.VERCEL
  ? path.join("/tmp", "workbee-uploads")
  : path.join(__dirname, "uploads");
try {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
} catch {
  // Ignore if filesystem is read-only; uploads are persisted in PostgreSQL uploaded_files.
}

const API_PORT = Number(process.env.PORT || process.env.API_PORT || 4000);
const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "worker-bee-da6b3";
const OTP_TTL_MS = 24 * 60 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 3;

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
  });
  res.end(JSON.stringify(data));
}

async function readJsonBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > 10 * 1024 * 1024) {
      throw new Error("Request body too large");
    }
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8").trim();
  return text ? JSON.parse(text) : {};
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

function requestBaseUrl(req) {
  const hostHeader = String(req?.headers?.host || `127.0.0.1:${API_PORT}`);
  const fwdProto = String(req?.headers?.["x-forwarded-proto"] || "").split(",")[0].trim();
  const isLocalHost =
    hostHeader.startsWith("127.0.0.1") ||
    hostHeader.startsWith("localhost") ||
    /^(\d{1,3}\.){3}\d{1,3}(:\d+)?$/.test(hostHeader);
  const proto = fwdProto || (isLocalHost ? "http" : "https");
  return `${proto}://${hostHeader}`;
}

function rewriteUploadUrl(url, baseUrl) {
  const s = String(url || "").trim();
  if (!s) return "";
  if (s.startsWith("/uploads/")) return `${baseUrl}${s}`;
  const m = s.match(/^https?:\/\/[^/]+(\/uploads\/.+)$/);
  if (m) return `${baseUrl}${m[1]}`;
  return s;
}

function publicWorkerRow(row, req) {
  const baseUrl = requestBaseUrl(req);
  const rawPortfolio = asJson(row.portfolio, []);
  const portfolio = Array.isArray(rawPortfolio)
    ? rawPortfolio.map((item) => ({
        ...item,
        ...(item?.image ? { image: rewriteUploadUrl(item.image, baseUrl) } : {}),
        ...(item?.src ? { src: rewriteUploadUrl(item.src, baseUrl) } : {}),
        ...(item?.before ? { before: rewriteUploadUrl(item.before, baseUrl) } : {}),
      }))
    : [];
  return {
    id: row.id,
    name: row.name,
    categoryId: row.category_id,
    profession: row.profession,
    photo: rewriteUploadUrl(row.photo, baseUrl),
    verified: row.verified,
    verificationStatus: row.verification_status,
    rating: Number(row.rating),
    reviewCount: Number(row.review_count),
    experienceYears: Number(row.experience_years),
    completedJobs: Number(row.completed_jobs),
    lat: Number(row.lat),
    lng: Number(row.lng),
    serviceRadiusKm: Number(row.service_radius_km),
    isOnline: Boolean(row.is_online),
    availableNow: Boolean(row.is_online),
    startingPrice: Number(row.starting_price),
    skills: asJson(row.skills, []),
    languages: asJson(row.languages, []),
    areas: asJson(row.areas, []),
    city: row.city,
    about: row.about,
    workingDays: asJson(row.working_days, [1, 2, 3, 4, 5, 6]),
    slots: asJson(row.slots, []),
    startTime: row.start_time,
    endTime: row.end_time,
    reliability: Number(row.reliability),
    portfolio,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

function serializeJob(row, requesterUid) {
  const isCustomer = row.customer_id === requesterUid;
  const paymentObj = asJson(row.payment, {
    status: row.payment_status,
    method: row.payment_method,
    at: row.paid_at ? Number(row.paid_at) : null,
  });
  return {
    id: row.id,
    code: row.code,
    customerId: row.customer_id,
    customerName: row.customer_name,
    workerId: row.worker_id,
    workerName: row.worker_name,
    offeredWorkerId: row.offered_worker_id,
    candidates: asJson(row.candidates, []),
    categoryId: row.category_id,
    category: row.category,
    skill: row.skill,
    title: row.title,
    description: row.description,
    instructions: row.instructions,
    area: row.area,
    address: asJson(row.address, {}),
    addressLabel: row.address_label,
    addressLine: row.address_line,
    lat: Number(row.lat),
    lng: Number(row.lng),
    distanceKm: Number(row.distance_km),
    date: row.job_date,
    scheduledAt: row.scheduled_at,
    slot: row.slot,
    method: row.method,
    status: row.status,
    step: Number(row.step),
    history: asJson(row.history, []),
    estimate: Number(row.estimate),
    amount: Number(row.amount),
    payment: paymentObj,
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    paidAt: row.paid_at ? Number(row.paid_at) : null,
    otp: isCustomer && row.otp_code
      ? {
          code: row.otp_code,
          issuedAt: Number(row.otp_issued_at || row.created_at),
          attempts: Number(row.otp_attempts || 0),
          verified: Boolean(row.otp_verified),
        }
      : null,
    otpAttempts: Number(row.otp_attempts || 0),
    otpVerified: Boolean(row.otp_verified),
    cancelReason: row.cancel_reason || undefined,
    rejectReason: row.reject_reason || undefined,
    completionNote: row.completion_note || undefined,
    review: asJson(row.review, undefined),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

function makeOtpCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

async function handleRequest(req, res) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type,Authorization",
    });
    res.end();
    return;
  }

  const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = reqUrl.pathname;
  const sql = getSql();

  // Health check (also verifies PostgreSQL connection)
  if (req.method === "GET" && pathname === "/health") {
    try {
      await sql`SELECT 1`;
      sendJson(res, 200, { ok: true, database: "postgresql" });
    } catch (err) {
      sendJson(res, 503, { ok: false, error: err instanceof Error ? err.message : String(err) });
    }
    return;
  }

  // Static uploaded images (served from PostgreSQL first, disk fallback for older local uploads)
  if (req.method === "GET" && pathname.startsWith("/uploads/")) {
    const safeRel = path
      .normalize(pathname.replace(/^\/uploads\//, ""))
      .replace(/^(\.\.(\/|\\|$))+/, "")
      .replace(/\\/g, "/");
    if (safeRel) {
      const stored = await sql`SELECT mime, data FROM uploaded_files WHERE key = ${safeRel} LIMIT 1`;
      if (stored[0]) {
        res.writeHead(200, {
          "Content-Type": stored[0].mime || "image/jpeg",
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": "public, max-age=86400",
        });
        res.end(Buffer.from(stored[0].data));
        return;
      }
    }
    const absPath = path.join(UPLOADS_DIR, safeRel);
    if (!absPath.startsWith(UPLOADS_DIR) || !fs.existsSync(absPath) || fs.statSync(absPath).isDirectory()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(absPath).toLowerCase();
    const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
    res.writeHead(200, {
      "Content-Type": mime,
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=86400",
    });
    fs.createReadStream(absPath).pipe(res);
    return;
  }

  // Public catalog: workers + reviews (excludes suspended workers)
  if (req.method === "GET" && pathname === "/api/catalog") {
    const [workers, reviews] = await Promise.all([
      sql`SELECT * FROM workers WHERE COALESCE(account_status, 'active') <> 'suspended' ORDER BY updated_at DESC`,
      sql`SELECT * FROM reviews WHERE COALESCE(status, 'published') <> 'removed' ORDER BY created_at DESC`,
    ]);
    sendJson(res, 200, {
      workers: workers.map((w) => publicWorkerRow(w, req)),
      reviews: reviews.map((r) => ({
        id: r.id,
        jobId: r.job_id,
        workerId: r.worker_id,
        customerId: r.customer_id,
        authorName: r.author_name,
        rating: Number(r.rating),
        body: r.body,
        createdAt: Number(r.created_at),
      })),
    });
    return;
  }

  // Centralized Admin Panel API
  if (pathname === "/api/admin" || pathname.startsWith("/api/admin/")) {
    await handleAdminRequest(req, res, pathname, sql, {
      readJsonBody,
      publicWorkerRow,
      serializeJob,
    });
    return;
  }

  // Everything else requires verified Firebase Auth token
  let user;
  try {
    user = await verifyFirebaseBearerToken(req.headers.authorization, FIREBASE_PROJECT_ID);
  } catch (err) {
    sendJson(res, 401, { error: err instanceof Error ? err.message : "Unauthorized" });
    return;
  }

  // Upload image (stored in PostgreSQL so images persist across cloud deploys)
  if (req.method === "POST" && pathname === "/api/uploads") {
    const body = await readJsonBody(req);
    const dataUrl = String(body.dataUrl || "");
    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) {
      sendJson(res, 400, { error: "Invalid image data" });
      return;
    }
    const mime = match[1];
    const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
    const fileName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
    const key = `${user.uid}/${fileName}`;
    const buffer = Buffer.from(match[2], "base64");
    await sql`
      INSERT INTO uploaded_files (key, mime, data, created_at)
      VALUES (${key}, ${mime}, ${buffer}, ${Date.now()})
    `;
    try {
      const userDir = path.join(UPLOADS_DIR, user.uid);
      fs.mkdirSync(userDir, { recursive: true });
      fs.writeFileSync(path.join(userDir, fileName), buffer);
    } catch {
      // Optional local cache
    }
    sendJson(res, 200, { url: `${requestBaseUrl(req)}/uploads/${key}` });
    return;
  }

  // ---------------- PARTNER ENDPOINTS ----------------

  if (req.method === "GET" && pathname === "/api/partner/me") {
    const uid = user.uid;
    const rows = await sql`SELECT * FROM workers WHERE id = ${uid}`;
    let row = rows[0];
    if (!row) {
      const now = Date.now();
      const name = (user.name || user.email.split("@")[0] || "WorkBee Partner").slice(0, 100);
      const inserted = await sql`
        INSERT INTO workers (id, name, email, photo, created_at, updated_at)
        VALUES (${uid}, ${name}, ${user.email}, ${user.picture || ""}, ${now}, ${now})
        RETURNING *
      `;
      row = inserted[0];
    }

    const [jobs, notifications] = await Promise.all([
      sql`SELECT * FROM jobs WHERE worker_id = ${uid} OR offered_worker_id = ${uid} ORDER BY created_at DESC`,
      sql`SELECT * FROM notifications WHERE user_id = ${uid} ORDER BY created_at DESC LIMIT 50`,
    ]);

    sendJson(res, 200, {
      worker: {
        ...publicWorkerRow(row, req),
        phone: row.phone,
        email: row.email,
        address: row.address,
        pin: row.pin,
        locationText: row.location_text,
      },
      jobs: jobs.map((j) => serializeJob(j, uid)),
      notifications: notifications.map((n) => ({
        id: n.id,
        kind: n.kind,
        title: n.title,
        body: n.body,
        read: Boolean(n.read),
        bookingId: n.booking_id,
        createdAt: Number(n.created_at),
      })),
    });
    return;
  }

  if (req.method === "PUT" && pathname === "/api/partner/me") {
    const uid = user.uid;
    const b = await readJsonBody(req);
    const now = Date.now();
    const existingRows = await sql`SELECT * FROM workers WHERE id = ${uid}`;
    const existing = existingRows[0];

    const verificationStatus = existing?.verification_status === "verified"
      ? "verified"
      : b.verificationStatus === "in_review"
        ? "in_review"
        : "unverified";

    const rows = await sql`
      INSERT INTO workers (
        id, name, category_id, profession, photo, verified, verification_status,
        rating, review_count, experience_years, completed_jobs, lat, lng,
        service_radius_km, is_online, starting_price, skills, languages, areas,
        city, about, working_days, slots, start_time, end_time, reliability,
        portfolio, phone, email, address, pin, location_text, created_at, updated_at
      ) VALUES (
        ${uid},
        ${String(b.name || user.name || "WorkBee Partner").slice(0, 100)},
        ${String(b.categoryId || "electrician").slice(0, 50)},
        ${String(b.profession || "Electrician").slice(0, 100)},
        ${String(b.photo || "")},
        ${Boolean(existing?.verified ?? false)},
        ${verificationStatus},
        ${Number(existing?.rating ?? 0)},
        ${Number(existing?.review_count ?? 0)},
        ${Math.max(0, Math.min(80, Number(b.experienceYears ?? 1)))},
        ${Number(existing?.completed_jobs ?? 0)},
        ${Number(b.lat ?? existing?.lat ?? 12.9716)},
        ${Number(b.lng ?? existing?.lng ?? 77.5946)},
        ${Math.max(1, Math.min(500, Number(b.serviceRadiusKm ?? 15)))},
        ${Boolean(b.isOnline ?? existing?.is_online ?? true)},
        ${Math.max(0, Number(b.startingPrice ?? 299))},
        ${sql.json(Array.isArray(b.skills) ? b.skills : [])},
        ${sql.json(Array.isArray(b.languages) ? b.languages : [])},
        ${sql.json(Array.isArray(b.areas) ? b.areas : [])},
        ${String(b.city || "Bengaluru").slice(0, 100)},
        ${String(b.about || "").slice(0, 2000)},
        ${sql.json(Array.isArray(b.workingDays) ? b.workingDays : [1, 2, 3, 4, 5, 6])},
        ${sql.json(Array.isArray(b.slots) ? b.slots : [])},
        ${String(b.startTime || "09:00")},
        ${String(b.endTime || "19:00")},
        ${Number(existing?.reliability ?? 0.98)},
        ${sql.json(Array.isArray(b.portfolio) ? b.portfolio : [])},
        ${String(b.phone || "").slice(0, 20)},
        ${String(b.email || user.email || "").slice(0, 200)},
        ${String(b.address || "").slice(0, 500)},
        ${String(b.pin || "").slice(0, 10)},
        ${String(b.locationText || "").slice(0, 200)},
        ${Number(existing?.created_at ?? now)},
        ${now}
      )
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        category_id = EXCLUDED.category_id,
        profession = EXCLUDED.profession,
        photo = EXCLUDED.photo,
        verification_status = EXCLUDED.verification_status,
        experience_years = EXCLUDED.experience_years,
        lat = EXCLUDED.lat,
        lng = EXCLUDED.lng,
        service_radius_km = EXCLUDED.service_radius_km,
        is_online = EXCLUDED.is_online,
        starting_price = EXCLUDED.starting_price,
        skills = EXCLUDED.skills,
        languages = EXCLUDED.languages,
        areas = EXCLUDED.areas,
        city = EXCLUDED.city,
        about = EXCLUDED.about,
        working_days = EXCLUDED.working_days,
        slots = EXCLUDED.slots,
        start_time = EXCLUDED.start_time,
        end_time = EXCLUDED.end_time,
        portfolio = EXCLUDED.portfolio,
        phone = EXCLUDED.phone,
        email = EXCLUDED.email,
        address = EXCLUDED.address,
        pin = EXCLUDED.pin,
        location_text = EXCLUDED.location_text,
        updated_at = EXCLUDED.updated_at
      RETURNING *
    `;

    const row = rows[0];
    sendJson(res, 200, {
      worker: {
        ...publicWorkerRow(row, req),
        phone: row.phone,
        email: row.email,
        address: row.address,
        pin: row.pin,
        locationText: row.location_text,
      },
    });
    return;
  }

  if (req.method === "PATCH" && pathname === "/api/partner/online") {
    const b = await readJsonBody(req);
    const now = Date.now();
    await sql`UPDATE workers SET is_online = ${Boolean(b.isOnline)}, updated_at = ${now} WHERE id = ${user.uid}`;
    sendJson(res, 200, { ok: true, isOnline: Boolean(b.isOnline) });
    return;
  }

  // ---------------- CUSTOMER ENDPOINTS ----------------

  if (req.method === "GET" && pathname === "/api/customer/me") {
    const uid = user.uid;
    const rows = await sql`SELECT * FROM customers WHERE id = ${uid}`;
    let cust = rows[0];
    if (!cust) {
      const now = Date.now();
      const name = (user.name || user.email.split("@")[0] || "Customer").slice(0, 100);
      const inserted = await sql`
        INSERT INTO customers (id, name, email, phone, language, created_at, updated_at)
        VALUES (${uid}, ${name}, ${user.email}, '', 'English', ${now}, ${now})
        RETURNING *
      `;
      cust = inserted[0];
    }
    const [addresses, favorites, jobs, notifications, tickets] = await Promise.all([
      sql`SELECT * FROM customer_addresses WHERE customer_id = ${uid} ORDER BY created_at ASC`,
      sql`SELECT worker_id FROM customer_favorites WHERE customer_id = ${uid}`,
      sql`SELECT * FROM jobs WHERE customer_id = ${uid} ORDER BY created_at DESC`,
      sql`SELECT * FROM notifications WHERE user_id = ${uid} ORDER BY created_at DESC LIMIT 50`,
      sql`SELECT * FROM tickets WHERE user_id = ${uid} ORDER BY created_at DESC`,
    ]);

    sendJson(res, 200, {
      customer: {
        id: cust.id,
        name: cust.name,
        email: cust.email,
        phone: cust.phone,
        language: cust.language,
        location: cust.location || null,
      },
      addresses: addresses.map((a) => ({ id: a.id, label: a.label, line: a.line, lat: Number(a.lat), lng: Number(a.lng) })),
      favorites: favorites.map((f) => f.worker_id),
      bookings: jobs.map((j) => serializeJob(j, uid)),
      notifications: notifications.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        at: Number(n.created_at),
        read: Boolean(n.read),
        bookingId: n.booking_id || undefined,
      })),
      tickets: tickets.map((t) => ({
        id: t.id,
        type: t.type,
        subject: t.subject,
        description: t.description,
        bookingId: t.booking_id || undefined,
        status: t.status,
        createdAt: Number(t.created_at),
      })),
    });
    return;
  }

  if (req.method === "PATCH" && pathname === "/api/customer/me") {
    const b = await readJsonBody(req);
    const now = Date.now();
    await sql`
      UPDATE customers SET
        name = COALESCE(${b.name !== undefined ? String(b.name).slice(0, 100) : null}, name),
        phone = COALESCE(${b.phone !== undefined ? String(b.phone).slice(0, 20) : null}, phone),
        language = COALESCE(${b.language !== undefined ? String(b.language).slice(0, 40) : null}, language),
        location = COALESCE(${b.location !== undefined ? sql.json(b.location) : null}, location),
        updated_at = ${now}
      WHERE id = ${user.uid}
    `;
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "POST" && pathname === "/api/customer/addresses") {
    const b = await readJsonBody(req);
    const id = `addr-${crypto.randomUUID()}`;
    const now = Date.now();
    await sql`
      INSERT INTO customer_addresses (id, customer_id, label, line, lat, lng, created_at)
      VALUES (${id}, ${user.uid}, ${String(b.label || "Home")}, ${String(b.line || "")}, ${Number(b.lat)}, ${Number(b.lng)}, ${now})
    `;
    sendJson(res, 201, { address: { id, label: String(b.label || "Home"), line: String(b.line || ""), lat: Number(b.lat), lng: Number(b.lng) } });
    return;
  }

  if (req.method === "DELETE" && pathname.startsWith("/api/customer/addresses/")) {
    const id = pathname.slice("/api/customer/addresses/".length);
    await sql`DELETE FROM customer_addresses WHERE id = ${id} AND customer_id = ${user.uid}`;
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "POST" && pathname === "/api/customer/favorites") {
    const b = await readJsonBody(req);
    const workerId = String(b.workerId || "");
    if (b.on) {
      await sql`
        INSERT INTO customer_favorites (customer_id, worker_id, created_at)
        VALUES (${user.uid}, ${workerId}, ${Date.now()})
        ON CONFLICT DO NOTHING
      `;
    } else {
      await sql`DELETE FROM customer_favorites WHERE customer_id = ${user.uid} AND worker_id = ${workerId}`;
    }
    sendJson(res, 200, { ok: true });
    return;
  }

  // ---------------- SHARED JOBS & OTP ----------------

  if (req.method === "POST" && pathname === "/api/jobs") {
    const b = await readJsonBody(req);
    const now = Date.now();
    const id = `job-${crypto.randomUUID()}`;
    const code = `WB-${Math.floor(100000 + Math.random() * 900000)}`;
    const otpCode = makeOtpCode();
    const history = [{ status: "request_sent", at: now }];

    const inserted = await sql`
      INSERT INTO jobs (
        id, code, customer_id, customer_name, worker_id, worker_name, offered_worker_id,
        candidates, category_id, category, skill, title, description, instructions,
        area, address, address_label, address_line, lat, lng, distance_km,
        job_date, scheduled_at, slot, method, status, step, history,
        estimate, amount, otp_code, otp_issued_at, otp_attempts, otp_verified,
        created_at, updated_at
      ) VALUES (
        ${id}, ${code}, ${user.uid}, ${String(b.customerName || user.name || "Customer")},
        ${String(b.workerId)}, ${String(b.workerName || "Partner")}, ${String(b.workerId)},
        ${sql.json(Array.isArray(b.candidates) ? b.candidates : [b.workerId])},
        ${String(b.categoryId || "electrician")}, ${String(b.category || "Electrician")},
        ${String(b.skill || "")}, ${String(b.title || b.skill || "Service")},
        ${String(b.description || "")}, ${String(b.instructions || "")},
        ${String(b.area || "")}, ${sql.json(b.address || {})},
        ${String(b.addressLabel || "")}, ${String(b.addressLine || "")},
        ${Number(b.lat ?? 12.9716)}, ${Number(b.lng ?? 77.5946)}, ${Number(b.distanceKm ?? 0)},
        ${String(b.date || "")}, ${String(b.scheduledAt || "")}, ${String(b.slot || "")},
        ${String(b.method || "specific")}, 'request_sent', 0, ${sql.json(history)},
        ${Number(b.estimate ?? 299)}, ${Number(b.estimate ?? 299)},
        ${otpCode}, ${now}, 0, FALSE, ${now}, ${now}
      )
      RETURNING *
    `;

    const nid = `notif-${crypto.randomUUID()}`;
    await sql`
      INSERT INTO notifications (id, user_id, sender_id, kind, title, body, read, booking_id, created_at, updated_at)
      VALUES (${nid}, ${String(b.workerId)}, ${user.uid}, 'job', 'New job request', ${`${b.customerName || "A customer"} needs ${b.skill || b.category} in ${b.area || "your area"}.`}, FALSE, ${id}, ${now}, ${now})
    `;

    sendJson(res, 201, { job: serializeJob(inserted[0], user.uid) });
    return;
  }

  if (req.method === "POST" && pathname.startsWith("/api/jobs/") && pathname.endsWith("/respond")) {
    const id = pathname.slice("/api/jobs/".length, -"/respond".length);
    const b = await readJsonBody(req);
    const rows = await sql`SELECT * FROM jobs WHERE id = ${id}`;
    const job = rows[0];
    if (!job || (job.worker_id !== user.uid && job.offered_worker_id !== user.uid)) {
      sendJson(res, 403, { error: "Forbidden" });
      return;
    }
    const now = Date.now();
    const history = asJson(job.history, []);

    if (b.accept) {
      history.push({ status: "accepted", at: now });
      await sql`
        UPDATE jobs SET
          worker_id = ${user.uid},
          worker_name = ${String(b.workerName || user.name || "WorkBee Partner")},
          offered_worker_id = ${user.uid},
          status = 'accepted',
          step = 0,
          otp_issued_at = ${now},
          history = ${sql.json(history)},
          updated_at = ${now}
        WHERE id = ${id}
      `;
      await sql`
        INSERT INTO notifications (id, user_id, sender_id, kind, title, body, read, booking_id, created_at, updated_at)
        VALUES (${`notif-${crypto.randomUUID()}`}, ${job.customer_id}, ${user.uid}, 'job', 'Booking confirmed', ${`${b.workerName || "Your professional"} accepted booking ${job.code}. Share your 4-digit Location OTP (${job.otp_code}) only when they reach the right place.`}, FALSE, ${id}, ${now}, ${now})
      `;
      sendJson(res, 200, { ok: true });
      return;
    }

    const candidates = asJson(job.candidates, []).map(String);
    const idx = candidates.indexOf(user.uid);
    const nextCandidate = idx >= 0 && idx + 1 < candidates.length ? candidates[idx + 1] : null;
    if (nextCandidate) {
      history.push({ status: "request_sent", at: now });
      await sql`
        UPDATE jobs SET
          worker_id = ${nextCandidate},
          offered_worker_id = ${nextCandidate},
          status = 'request_sent',
          history = ${sql.json(history)},
          updated_at = ${now}
        WHERE id = ${id}
      `;
      sendJson(res, 200, { ok: true });
      return;
    }

    history.push({ status: "rejected", at: now });
    await sql`
      UPDATE jobs SET
        offered_worker_id = NULL,
        status = 'rejected',
        reject_reason = ${String(b.reason || "Worker unavailable")},
        history = ${sql.json(history)},
        updated_at = ${now}
      WHERE id = ${id}
    `;
    await sql`
      INSERT INTO notifications (id, user_id, sender_id, kind, title, body, read, booking_id, created_at, updated_at)
      VALUES (${`notif-${crypto.randomUUID()}`}, ${job.customer_id}, ${user.uid}, 'job', 'Request declined', ${`Your booking ${job.code} was declined.`}, FALSE, ${id}, ${now}, ${now})
    `;
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "POST" && pathname.startsWith("/api/jobs/") && pathname.endsWith("/advance")) {
    const id = pathname.slice("/api/jobs/".length, -"/advance".length);
    const b = await readJsonBody(req);
    const rows = await sql`SELECT * FROM jobs WHERE id = ${id}`;
    const job = rows[0];
    if (!job || (job.worker_id !== user.uid && job.offered_worker_id !== user.uid)) {
      sendJson(res, 403, { error: "Forbidden" });
      return;
    }
    const now = Date.now();
    const to = Number(b.to || 0);
    const statusMap = { 1: "on_the_way", 2: "verifying", 3: "in_progress", 4: "in_progress", 5: "completed" };
    const nextStatus = statusMap[to] || "accepted";
    const history = [...asJson(job.history, []), { status: nextStatus, at: now }];

    await sql`
      UPDATE jobs SET
        status = ${nextStatus},
        step = ${to},
        history = ${sql.json(history)},
        completion_note = COALESCE(${b.note ? String(b.note) : null}, completion_note),
        updated_at = ${now}
      WHERE id = ${id}
    `;

    if (to === 5) {
      await sql`UPDATE workers SET completed_jobs = completed_jobs + 1, updated_at = ${now} WHERE id = ${user.uid}`;
    }
    if (b.msg || to === 5) {
      await sql`
        INSERT INTO notifications (id, user_id, sender_id, kind, title, body, read, booking_id, created_at, updated_at)
        VALUES (${`notif-${crypto.randomUUID()}`}, ${job.customer_id}, ${user.uid}, ${to === 5 ? "payment" : "job"}, ${to === 5 ? "Job completed" : "Job status update"}, ${String(b.msg || `Work completed for ${job.code}. Please confirm cash payment.`)}, FALSE, ${id}, ${now}, ${now})
      `;
    }
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "POST" && pathname.startsWith("/api/jobs/") && pathname.endsWith("/verify-otp")) {
    const id = pathname.slice("/api/jobs/".length, -"/verify-otp".length);
    const b = await readJsonBody(req);
    const rows = await sql`SELECT * FROM jobs WHERE id = ${id}`;
    const job = rows[0];
    if (!job || (job.worker_id !== user.uid && job.offered_worker_id !== user.uid)) {
      sendJson(res, 403, { ok: false, error: "Forbidden" });
      return;
    }
    const attempts = Number(job.otp_attempts || 0);
    if (attempts >= OTP_MAX_ATTEMPTS) {
      sendJson(res, 200, { ok: false, error: "Wrong place / too many wrong attempts. Ask the customer for a new 4-digit OTP." });
      return;
    }
    if (job.otp_issued_at && Date.now() - Number(job.otp_issued_at) > OTP_TTL_MS) {
      sendJson(res, 200, { ok: false, error: "Location OTP expired. Ask the customer for a new 4-digit OTP." });
      return;
    }
    const clean = String(b.otp || "").trim();
    if (clean !== String(job.otp_code)) {
      const nextAttempts = attempts + 1;
      await sql`UPDATE jobs SET otp_attempts = ${nextAttempts}, updated_at = ${Date.now()} WHERE id = ${id}`;
      const left = OTP_MAX_ATTEMPTS - nextAttempts;
      sendJson(res, 200, {
        ok: false,
        attempts: nextAttempts,
        attemptsLeft: left,
        wrongLocation: true,
        error:
          left > 0
            ? `Wrong OTP — wrong place or code mismatch. Verify customer address (${left} attempt${left === 1 ? "" : "s"} left).`
            : "Wrong place / too many wrong attempts. Ask the customer for a new 4-digit OTP.",
      });
      return;
    }
    const now = Date.now();
    const history = [...asJson(job.history, []), { status: "in_progress", at: now }];
    await sql`
      UPDATE jobs SET
        otp_verified = TRUE,
        status = 'in_progress',
        step = 3,
        history = ${sql.json(history)},
        updated_at = ${now}
      WHERE id = ${id}
    `;
    await sql`
      INSERT INTO notifications (id, user_id, sender_id, kind, title, body, read, booking_id, created_at, updated_at)
      VALUES (${`notif-${crypto.randomUUID()}`}, ${job.customer_id}, ${user.uid}, 'job', 'Location verified', ${`${job.worker_name || "Your professional"} reached the right place and verified OTP for ${job.code}. Work is starting now.`}, FALSE, ${id}, ${now}, ${now})
    `;
    sendJson(res, 200, { ok: true, message: "Verified! Worker reached the right place." });
    return;
  }

  if (req.method === "POST" && pathname.startsWith("/api/jobs/") && pathname.endsWith("/reissue-otp")) {
    const id = pathname.slice("/api/jobs/".length, -"/reissue-otp".length);
    const now = Date.now();
    const nextOtp = makeOtpCode();
    await sql`
      UPDATE jobs SET otp_code = ${nextOtp}, otp_issued_at = ${now}, otp_attempts = 0, otp_verified = FALSE, updated_at = ${now}
      WHERE id = ${id} AND customer_id = ${user.uid}
    `;
    sendJson(res, 200, { ok: true, code: nextOtp, issuedAt: now });
    return;
  }

  if (req.method === "POST" && pathname.startsWith("/api/jobs/") && pathname.endsWith("/cancel")) {
    const id = pathname.slice("/api/jobs/".length, -"/cancel".length);
    const b = await readJsonBody(req);
    const rows = await sql`SELECT * FROM jobs WHERE id = ${id} AND customer_id = ${user.uid}`;
    const job = rows[0];
    if (!job) {
      sendJson(res, 404, { error: "Booking not found" });
      return;
    }
    const now = Date.now();
    const history = [...asJson(job.history, []), { status: "cancelled", at: now }];
    await sql`
      UPDATE jobs SET status = 'cancelled', cancel_reason = ${String(b.reason || "")}, history = ${sql.json(history)}, updated_at = ${now}
      WHERE id = ${id}
    `;
    if (job.worker_id) {
      await sql`
        INSERT INTO notifications (id, user_id, sender_id, kind, title, body, read, booking_id, created_at, updated_at)
        VALUES (${`notif-${crypto.randomUUID()}`}, ${job.worker_id}, ${user.uid}, 'job', 'Booking cancelled', ${`Customer cancelled booking ${job.code}.`}, FALSE, ${id}, ${now}, ${now})
      `;
    }
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "POST" && pathname.startsWith("/api/jobs/") && pathname.endsWith("/cash")) {
    const id = pathname.slice("/api/jobs/".length, -"/cash".length);
    const now = Date.now();
    const pay = { status: "cash_due", method: "cash", at: now };
    await sql`
      UPDATE jobs SET payment = ${sql.json(pay)}, payment_status = 'cash_due', payment_method = 'cash', paid_at = ${now}, updated_at = ${now}
      WHERE id = ${id} AND customer_id = ${user.uid}
    `;
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "POST" && pathname.startsWith("/api/jobs/") && pathname.endsWith("/review")) {
    const id = pathname.slice("/api/jobs/".length, -"/review".length);
    const b = await readJsonBody(req);
    const rows = await sql`SELECT * FROM jobs WHERE id = ${id} AND customer_id = ${user.uid}`;
    const job = rows[0];
    if (!job) {
      sendJson(res, 404, { error: "Booking not found" });
      return;
    }
    const now = Date.now();
    const rating = Math.max(1, Math.min(5, Math.round(Number(b.rating || 5))));
    const text = String(b.text || "");
    const rid = `rev-${crypto.randomUUID()}`;
    await sql`
      INSERT INTO reviews (id, job_id, worker_id, customer_id, author_name, rating, body, created_at)
      VALUES (${rid}, ${id}, ${job.worker_id}, ${user.uid}, ${String(b.authorName || user.name || "Customer")}, ${rating}, ${text}, ${now})
    `;
    await sql`UPDATE jobs SET review = ${sql.json({ rating, text })}, updated_at = ${now} WHERE id = ${id}`;
    const wRows = await sql`SELECT rating, review_count FROM workers WHERE id = ${job.worker_id}`;
    if (wRows[0]) {
      const prevCount = Number(wRows[0].review_count || 0);
      const prevRating = Number(wRows[0].rating || rating);
      const nextCount = prevCount + 1;
      const nextRating = Math.round(((prevRating * prevCount + rating) / nextCount) * 10) / 10;
      await sql`UPDATE workers SET rating = ${nextRating}, review_count = ${nextCount}, updated_at = ${now} WHERE id = ${job.worker_id}`;
    }
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "POST" && pathname === "/api/notifications/read-all") {
    const now = Date.now();
    await sql`UPDATE notifications SET read = TRUE, updated_at = ${now} WHERE user_id = ${user.uid} AND read = FALSE`;
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "POST" && pathname === "/api/tickets") {
    const b = await readJsonBody(req);
    const id = `tkt-${crypto.randomUUID()}`;
    const now = Date.now();
    await sql`
      INSERT INTO tickets (id, user_id, type, subject, description, booking_id, status, created_at)
      VALUES (${id}, ${user.uid}, ${String(b.type || "problem")}, ${String(b.subject || "")}, ${String(b.description || "")}, ${b.bookingId ? String(b.bookingId) : null}, 'open', ${now})
    `;
    sendJson(res, 201, {
      ticket: { id, type: String(b.type || "problem"), subject: String(b.subject || ""), description: String(b.description || ""), bookingId: b.bookingId || undefined, status: "open", createdAt: now },
    });
    return;
  }

  sendJson(res, 404, { error: "Not found" });
}

export async function handleApiRequest(req, res) {
  await ensureDatabaseAndSchema();
  await handleRequest(req, res);
}

export default async function handler(req, res) {
  try {
    await handleApiRequest(req, res);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) {
      sendJson(res, 500, { error: err instanceof Error ? err.message : "Server error" });
    }
  }
}

const isEntrypoint =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint && !process.env.VERCEL) {
  ensureDatabaseAndSchema()
    .then(() => {
      const server = http.createServer((req, res) => {
        void handleRequest(req, res).catch((err) => {
          console.error(err);
          if (!res.headersSent) {
            sendJson(res, 500, { error: err instanceof Error ? err.message : "Server error" });
          }
        });
      });
      server.listen(API_PORT, "0.0.0.0", () => {
        console.log(`WorkBee PostgreSQL API listening on http://0.0.0.0:${API_PORT}`);
      });
    })
    .catch((err) => {
      console.error("Failed to start WorkBee PostgreSQL API:", err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
