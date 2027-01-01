// Training courses sold one at a time. Price in cents; access in days.
// sellable: false = listed but not for sale yet (awaiting a state or board confirmation).
const xr = (ed, state, aud, price, sellable, status) => ({
  name: `X-ray Operator Radiation Safety: ${state} Edition${aud ? " (" + aud + ")" : ""}`,
  price, days: 365, path: `/courses/xr-${ed}/`, page: "xray", edition: ed, sellable, status,
});
export const COURSES = {
  "dot-ram": { name: "DOT Hazmat Shipper Training: Radioactive Materials", price: 14900, days: 365, path: "/courses/dot-ram/", page: "dot-ram", sellable: true },
  "rpt": { name: "Radiopharmaceutical Therapy Safety for Clinical and Outpatient Staff", price: 15000, days: 365, path: "/courses/rpt/", page: "rpt", sellable: true },
  // license: optional facility license (unlimited staff at one facility for its term). cert: course_id recorded on completions.
  "anc": { name: "Radiation Safety for Hospital Ancillary Staff", price: 5000, days: 365, path: "/courses/anc/", page: "anc", sellable: true, cert: "AEGIS-ANC", license: { price: 75000, days: 365 } },
  "rso": { name: "The Medical RSO: Running a Radiation Safety Program", price: 25000, days: 365, path: "/courses/rso/", page: "rso", sellable: true },
  // Downloadable document package: one license per facility, 12 months of downloads and updates.
  "rso-pkg": { name: "RSO Program Templates: Radiation Safety Program Documents", price: 39900, days: 365, path: "/courses/rso-pkg/", kind: "download", sellable: true },
  // Bundle: one payment opens everything in "includes" for the buyer. One ancillary staff seat is included, and the buyer
  // can add more at checkout (staffCourse, up to MAX_SEATS in all). Every staff seat is a code the buyer hands out.
  // Price set by Lael Jan 1, 2027. It is also shown in public/courses/rso-complete/index.html.
  "rso-complete": { name: "RSO Program Complete: Medical RSO course, Ancillary Staff course and RSO Program Templates", price: 54900, days: 365, path: "/courses/rso-complete/", kind: "bundle", includes: ["rso", "rso-pkg"], staffCourse: "anc", sellable: true },
  // Online question bank (one person per purchase); access is checked in the database by has_nmt_access().
  "nmt-bank": { name: "Nuclear Medicine Technologist Exam Prep (ARRT(N) and NMTCB CNMT)", price: 15000, days: 183, path: "/nmt/app/", kind: "qbank", sellable: true },
  "fluoro": { name: "Fluoroscopy Radiation Safety for the Technologist", price: 15000, days: 365, path: "/courses/fluoro/", page: "fluoro", sellable: true },
  "xr-ga-med": xr("ga-med", "Georgia", "Medical", 15900, true),
  "xr-ga-dent": xr("ga-dent", "Georgia", "Dental", 15900, true),
  "xr-ga-vet": xr("ga-vet", "Georgia", "Veterinary", 15900, true),
  "xr-al": xr("al", "Alabama", "", 12900, true),
  "xr-id": xr("id", "Idaho", "", 12900, true),
  "xr-nv-dent": xr("nv-dent", "Nevada", "Dental", 12900, true),
  "xr-nv-vet": xr("nv-vet", "Nevada", "Veterinary", 12900, true),
  "xr-pa-vet": xr("pa-vet", "Pennsylvania", "Veterinary", 12900, true),
  "xr-fl-vet": xr("fl-vet", "Florida", "Veterinary", 12900, true),
  "xr-ca-vet": xr("ca-vet", "California", "Veterinary", 12900, true),
  "xr-sc-vet": xr("sc-vet", "South Carolina", "Veterinary", 12900, true),
  "xr-ky-dent": xr("ky-dent", "Kentucky", "Dental", 15900, false, "Pending confirmation from the Kentucky Board of Dentistry"),
  "xr-tn": xr("tn", "Tennessee", "Medical", 9900, false, "Pending Tennessee Board of Medical Examiners approval"),
  "xr-ms": xr("ms", "Mississippi", "Limited operators", 12900, false, "Pending Mississippi Board of Medical Licensure approval"),
};

// Every catalog ID whose purchase opens this item: the item itself plus any bundle that includes it.
export const grantedBy = (id) => [id, ...Object.entries(COURSES).filter(([, c]) => (c.includes || []).includes(id)).map(([k]) => k)];

// Group pricing: discount by number of seats bought in one order. 11 or more: invoice by request.
export const MAX_SEATS = 10;
export const groupDiscount = (n) => (n >= 6 ? 0.15 : n >= 3 ? 0.10 : 0);
export const unitPrice = (c, n) => Math.round(c.price * (1 - groupDiscount(n)));

// Added staff on a bundle: the first is included; the rest pay the staff course's group rate for the total number.
export const staffUnit = (c, n) => unitPrice(COURSES[c.staffCourse], n);
