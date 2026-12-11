export type CategoryId =
  | "electrician"
  | "plumber"
  | "carpenter"
  | "painter"
  | "cleaner"
  | "ac-technician"
  | "mechanic"
  | "house-cleaning"
  | "construction"
  | "gardener"
  | "appliance-repair"
  | "delivery-helper"
  | "other";

export interface Category {
  id: CategoryId;
  name: string;
  image: string;
  blurb: string;
  skills: string[];
  fromPrice: number;
}

export interface Review {
  id: string;
  author: string;
  rating: number;
  when: string;
  text: string;
}

export interface PortfolioItem {
  id: string;
  title: string;
  description: string;
  image: string;
  before?: string;
}

/** Public discovery shape. It deliberately has no phone number or other private contact field. */
export interface Worker {
  id: string;
  name: string;
  categoryId: CategoryId;
  profession: string;
  photo: string;
  verified: boolean;
  rating: number;
  reviewCount: number;
  experienceYears: number;
  completedJobs: number;
  lat: number;
  lng: number;
  serviceRadiusKm: number;
  availableNow: boolean;
  startingPrice: number;
  skills: string[];
  languages: string[];
  areas: string[];
  about: string;
  /** 0 = Sunday … 6 = Saturday */
  workingDays: number[];
  slots: string[];
  /** 0–1 share of accepted jobs the worker completed on time. */
  reliability: number;
  portfolio: PortfolioItem[];
  reviews: Review[];
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface CustomerLocation extends GeoPoint {
  label: string;
  detail: string;
  source: "area" | "gps" | "pin";
}

export interface SavedAddress extends GeoPoint {
  id: string;
  label: string;
  line: string;
}

export type BookingStatus =
  | "finding"
  | "request_sent"
  | "accepted"
  | "preparing"
  | "on_the_way"
  | "nearby"
  | "arrived"
  | "verifying"
  | "in_progress"
  | "completed"
  | "cancelled";

export type PaymentMethod = "upi" | "gpay" | "phonepe" | "card" | "netbanking" | "cash";

export interface PaymentRecord {
  /** cash_due: the customer chose cash and has not paid yet. paid: confirmed by WorkBee staff. */
  status: "unpaid" | "cash_due" | "paid";
  method?: PaymentMethod;
  at?: number;
}

export interface OtpState {
  code: string;
  issuedAt: number;
  attempts: number;
  verified: boolean;
}

export interface Booking {
  id: string;
  workerId: string;
  categoryId: CategoryId;
  skill: string;
  description: string;
  instructions: string;
  address: SavedAddress;
  /** YYYY-MM-DD in the customer's local time. */
  date: string;
  slot: string;
  method: "specific" | "auto";
  status: BookingStatus;
  history: { status: BookingStatus; at: number }[];
  estimate: number;
  payment: PaymentRecord;
  otp: OtpState | null;
  review?: { rating: number; text: string };
  cancelReason?: string;
  createdAt: number;
}

export interface SupportTicket {
  id: string;
  type: "booking" | "payment" | "worker" | "problem";
  subject: string;
  description: string;
  bookingId?: string;
  status: "open" | "in_review" | "resolved";
  createdAt: number;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  at: number;
  read: boolean;
  bookingId?: string;
}
