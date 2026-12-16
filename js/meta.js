// Browsing groups. These are subject areas to make the list easier to scan, not official college names.
export const FIELDS = [
  { id: "eng", label: "هندسة" },
  { id: "cs", label: "حاسب وبيانات" },
  { id: "sci", label: "علوم" },
  { id: "bus", label: "أعمال" },
  { id: "des", label: "تصميم وعمارة" },
];
const MAP = {
  "BIOE Pre-Med": "eng", PETE: "eng", AE: "eng", EE: "eng", ME: "eng", ISE: "eng", CHE: "eng", EEPH: "eng", MINE: "eng",
  CIE: "eng", BIOE: "eng", SDE: "eng", MSE: "eng", CE: "eng",
  AISC: "cs", SWE: "cs", COE: "cs", CS: "cs", DSE: "cs",
  GEOL: "sci", GEOP: "sci", MATH: "sci", CHEM: "sci", PHYS: "sci", AS: "sci", ESE: "sci",
  MKT: "bus", HRM: "bus", FIN: "bus", ACCT: "bus", MIS: "bus",
  ARE: "des", ITD: "des", SSC: "des",
};
export const fieldOf = (code) => MAP[code] || "eng";
export const fieldLabel = (code) => FIELDS.find((f) => f.id === fieldOf(code))?.label ?? "";
