export const CATEGORY_COLORS = {
  Excellent: "var(--c-excellent)",
  Good: "var(--c-good)",
  Moderate: "var(--c-moderate)",
  "Needs Improvement": "var(--c-poor)",
};

export function categoryFor(score) {
  if (score >= 80) return "Excellent";
  if (score >= 60) return "Good";
  if (score >= 40) return "Moderate";
  return "Needs Improvement";
}

export const colorForScore = (score) => CATEGORY_COLORS[categoryFor(score)];

export const RAW_FIELDS = [
  { key: "occupants", label: "Students + staff on campus", unit: "people", step: "1", min: "1" },
  { key: "electricity_kwh", label: "Electricity consumed", unit: "kWh", min: "0" },
  { key: "renewable_kwh", label: "…of which from renewables", unit: "kWh", min: "0" },
  { key: "water_kl", label: "Water consumed", unit: "kL", min: "0" },
  { key: "waste_kg", label: "Waste generated", unit: "kg", min: "0" },
  { key: "recycled_kg", label: "…of which recycled / composted", unit: "kg", min: "0" },
  { key: "paper_reams", label: "Paper consumed", unit: "reams (500 sheets)", min: "0" },
  { key: "green_cover_pct", label: "Green cover", unit: "% of campus area", min: "0", max: "100" },
  {
    key: "carbon_tco2e",
    label: "Measured carbon emissions",
    unit: "t CO₂e",
    min: "0",
    optional: true,
    hint: "Leave blank to estimate from electricity and landfilled waste.",
  },
];

export function currentPeriod() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// Illustrative figures for a mid-sized engineering college (not real data).
export const SAMPLE = {
  institution: "Demo Engineering College",
  occupants: "4200",
  electricity_kwh: "84000",
  renewable_kwh: "16800",
  water_kl: "9500",
  waste_kg: "13800",
  recycled_kg: "5500",
  paper_reams: "620",
  green_cover_pct: "17",
  carbon_tco2e: "",
};
