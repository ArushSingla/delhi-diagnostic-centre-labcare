import crypto from "node:crypto";

export const specimenService = {
  /**
   * Determine laboratory tube type based on test investigation category & sample
   */
  getVacutainerInfo(test) {
    const s = (test.sampleType || "").toLowerCase();
    const c = (test.category || "").toLowerCase();

    if (s.includes("fluoride") || s.includes("grey") || test.code === "GLU001" || test.code === "GLU002") {
      return {
        tubeType: "Fluoride Grey",
        additive: "Sodium Fluoride / Potassium Oxalate",
        colorHex: "#64748b",
        purpose: "Glycolysis inhibition for blood sugar",
      };
    }
    if (s.includes("edta") || s.includes("purple") || c.includes("hematology") || test.code === "CBC001" || test.code === "HBA1C") {
      return {
        tubeType: "EDTA Purple / Lavender",
        additive: "K2/K3 EDTA Anticoagulant",
        colorHex: "#7c3aed",
        purpose: "Complete blood count & HbA1c whole blood",
      };
    }
    if (s.includes("citrate") || s.includes("blue") || test.code === "PT001") {
      return {
        tubeType: "Sodium Citrate Light Blue",
        additive: "3.2% Buffered Sodium Citrate",
        colorHex: "#0284c7",
        purpose: "Coagulation tests (PT/INR)",
      };
    }
    if (s.includes("urine")) {
      return {
        tubeType: "Sterile Urine Container",
        additive: "Preservative-free",
        colorHex: "#eab308",
        purpose: "Urinalysis Routine & Microscopy",
      };
    }

    return {
      tubeType: "SST Gold / Red Top",
      additive: "Clot Activator & Polymer Gel Separator",
      colorHex: "#eab308",
      purpose: "Serum Biochemistry, Immunology, Endocrinology",
    };
  },

  /**
   * Generate Barcode string for specimen label
   */
  generateBarcode(appointmentId) {
    const prefix = "SPC";
    const year = new Date().getFullYear();
    const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
    const apptSuffix = appointmentId ? appointmentId.slice(-4).toUpperCase() : "0000";
    return `${prefix}-${year}-${apptSuffix}-${rand}`;
  },

  /**
   * Valid specimen tracking stages
   */
  STAGES: [
    "SAMPLE_COLLECTED",
    "IN_TRANSIT",
    "RECEIVED_AT_LAB",
    "CENTRIFUGED",
    "ANALYZING",
    "TESTING_COMPLETE",
  ],
};
