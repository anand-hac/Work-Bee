import c_ac_technician from "@/assets/wb/c-ac-technician.png";
import c_appliance_repair from "@/assets/wb/c-appliance-repair.png";
import c_carpenter from "@/assets/wb/c-carpenter.png";
import c_cleaner from "@/assets/wb/c-cleaner.png";
import c_construction from "@/assets/wb/c-construction.png";
import c_delivery_helper from "@/assets/wb/c-delivery-helper.png";
import c_electrician from "@/assets/wb/c-electrician.png";
import c_gardener from "@/assets/wb/c-gardener.png";
import c_house_cleaning from "@/assets/wb/c-house-cleaning.png";
import c_mechanic from "@/assets/wb/c-mechanic.png";
import c_other from "@/assets/wb/c-other.png";
import c_painter from "@/assets/wb/c-painter.png";
import c_plumber from "@/assets/wb/c-plumber.png";
import heroImg from "@/assets/wb/hero.png";

/** Local bundled assets embedded in the mobile APK for offline-safe rendering. */
export const IMG = {
  hero: heroImg,
  worker: {
    ravi: heroImg,
    deepa: heroImg,
    imran: heroImg,
    suresh: heroImg,
    anita: heroImg,
    lakshmi: heroImg,
    manoj: heroImg,
    arjun: heroImg,
    kavya: heroImg,
    prakash: heroImg,
    naveen: heroImg,
    farhan: heroImg,
  },
  cat: {
    electrician: c_electrician,
    plumber: c_plumber,
    carpenter: c_carpenter,
    painter: c_painter,
    cleaner: c_cleaner,
    "ac-technician": c_ac_technician,
    mechanic: c_mechanic,
    "house-cleaning": c_house_cleaning,
    construction: c_construction,
    gardener: c_gardener,
    "appliance-repair": c_appliance_repair,
    "delivery-helper": c_delivery_helper,
    other: c_other,
  },
  work: {
    electrical: c_electrician,
    plumbing: c_plumber,
    plumbingBefore: c_plumber,
    carpentry: c_carpenter,
    painting: c_painter,
    paintingBefore: c_painter,
  },
};

const BY_KEY: Record<string, string> = {
  hero: IMG.hero,
  ...Object.fromEntries(Object.entries(IMG.worker).map(([k, v]) => [`w-${k}`, v])),
  ...Object.fromEntries(Object.entries(IMG.cat).map(([k, v]) => [`c-${k}`, v])),
  "p-electrical": IMG.work.electrical,
  "p-plumbing": IMG.work.plumbing,
  "p-plumbing-before": IMG.work.plumbingBefore,
  "p-carpentry": IMG.work.carpentry,
  "p-painting": IMG.work.painting,
  "p-painting-before": IMG.work.paintingBefore,
};

/** Turns a picture key stored in the database into a URL; full URLs pass through. */
export function imageFor(key: string): string {
  if (!key || key.startsWith("/__l5e/")) return "";
  if (key.startsWith("http") || key.startsWith("/") || key.startsWith("./") || key.startsWith("data:")) return key;
  return BY_KEY[key] ?? "";
}
