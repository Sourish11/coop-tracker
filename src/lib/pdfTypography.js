const KEY = "coop_pdf_typography";

export const PDF_FONTS = [
  { key: "Helvetica",   label: "Helvetica" },
  { key: "Times-Roman", label: "Times New Roman" },
  { key: "Courier",     label: "Courier" },
];

export const PDF_FONT_SIZES = [
  { key: 10, label: "10pt" },
  { key: 11, label: "11pt" },
  { key: 12, label: "12pt" },
];

export const PDF_LINE_SPACINGS = [
  { key: 1.0,  label: "Compact (1.0)" },
  { key: 1.15, label: "Normal (1.15)" },
  { key: 1.5,  label: "Relaxed (1.5)" },
];

export const PDF_MARGINS = [
  { key: "narrow", label: "Narrow",  value: 28 },
  { key: "normal", label: "Normal",  value: 40 },
  { key: "wide",   label: "Wide",    value: 56 },
];

const DEFAULTS = {
  font: "Helvetica",
  fontSize: 11,
  lineSpacing: 1.15,
  margins: "normal",
};

export function loadPdfTypography() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function savePdfTypography(settings) {
  localStorage.setItem(KEY, JSON.stringify(settings));
}

export function getPdfMarginValue(settings) {
  return PDF_MARGINS.find((m) => m.key === settings.margins)?.value ?? 40;
}
