import { config } from "../config/env.js";

const LAB_FACTS = {
  name: "Delhi Diagnostic Centre",
  fullName: "Delhi Diagnostic Centre & Research Laboratory",
  address: "Shop No. 25, Gohana Road, near Bal Bhawan, Rani Talab, Jind, Haryana 126102",
  phone: "+91 93068 48671",
  email: "care@delhilab.in",
  website: "www.delhilab.in",
  pathologist: "Dr. Amit Singla",
  pathologistTitle: "Consultant Pathologist",
  accreditation: "NABL ISO 15189:2012 Compliant · ICMR Approved Lab",
  hoursWeekday: "Monday – Saturday: 6:30 AM – 8:30 PM",
  hoursSunday: "Sunday: 7:00 AM – 2:00 PM",
  homeFeeText: "FREE on orders of ₹500 or above (₹100 for smaller orders)",
  homePincodeRule: "Home sample collection is available ONLY for pincode 126102 (Jind). Patients from other pincodes can book a Centre Visit.",
};

function normalizeTestMatch(tests, queryLower) {
  const tokens = queryLower
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  const aliases = {
    sugar: ["glucose", "fbs", "ppbs", "hba1c", "diabetes"],
    diabetes: ["hba1c", "glucose", "fbs", "ppbs"],
    cholesterol: ["lipid"],
    heart: ["lipid", "crp", "hs-crp"],
    liver: ["lft", "bilirubin"],
    kidney: ["kft", "creatinine", "urea", "uric"],
    thyroid: ["tsh", "thyroid"],
    vitamin: ["vitd", "vitamin", "b12"],
    fever: ["cbc", "dengue", "widal", "crp"],
    blood: ["cbc"],
    urine: ["urine", "urn"],
    iron: ["ferritin", "iron"],
  };

  const expanded = new Set(tokens);
  for (const t of tokens) {
    if (aliases[t]) aliases[t].forEach((a) => expanded.add(a));
  }

  return tests.filter((t) => {
    const nameL = String(t.name || "").toLowerCase();
    const codeL = String(t.code || "").toLowerCase();
    if (codeL && queryLower.includes(codeL)) return true;
    const words = nameL.split(/\s+/).filter((w) => w.length >= 3);
    if (words.some((w) => expanded.has(w) && w.length >= 3)) return true;
    for (const term of expanded) {
      if (term.length >= 3 && (nameL.includes(term) || codeL.includes(term))) {
        return true;
      }
    }
    return false;
  });
}

function detectUrgentMedicalQuery(message) {
  const text = ` ${String(message || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ")} `;
  const patterns = [
    // Cancer & serious growths
    { re: /\b(cancer|tumor|tumour|carcinoma|leukemia|lymphoma|malignan|biopsy|chemo|chemotherapy|oncolog|metastasis|breast lump|gaan?th)\b/, category: "major condition" },
    // Cardiac / stroke / breathing emergencies
    { re: /\b(heart attack|cardiac arrest|chest pain|seene me dard|chhati me dard|stroke|paralysis|lakwa|shortness of breath|difficulty breathing|cant breathe|can t breathe|saans nahi|breathing problem|unconscious|behosh|seizure|convulsion)\b/, category: "emergency symptom" },
    // Severe bleeding / acute danger / crisis
    { re: /\b(severe bleeding|heavy bleeding|blood vomiting|vomiting blood|khoon ki ulti|coughing blood|blood in stool|blood in urine|poison|overdose|zahar|suicid|self harm|kill myself|end my life)\b/, category: "emergency" },
    // Major organ / critical infectious diseases
    { re: /\b(kidney failure|renal failure|liver failure|cirrhosis|sepsis|meningitis|hiv|aids|tuberculosis|hepatitis|brain bleed|brain hemorrhage|aneurysm|heart failure|critical value)\b/, category: "major disease" },
  ];
  const hit = patterns.find((p) => p.re.test(text));
  return hit ? { urgent: true, category: hit.category } : { urgent: false, category: null };
}

function buildSuggestions(intent) {
  switch (intent) {
    case "report":
      return ["Do I need to fast before a lipid profile?", "What are my upcoming appointments?", "Show health packages"];
    case "appointment":
      return ["Check my latest report", "Home collection charges", "Lab address & timings"];
    case "package":
      return ["Home collection charges", "Price of CBC and Thyroid", "Lab timings"];
    case "test":
      return ["Show health packages", "Fasting instructions", "Home collection charges"];
    default:
      return ["What is the price of CBC?", "Show health packages", "Check my latest report", "Home collection charges"];
  }
}

export const aiService = {
  /**
   * Generate simple, easy-to-understand clinical explanations for patient test results
   */
  async generateReportExplanation(report) {
    const testsSummary = (report.tests || [])
      .map(
        (t) =>
          `- ${t.test?.name}: ${t.resultValue || "Pending"} ${t.unit || ""} (Ref: ${t.referenceRange || "Standard"}, Flag: ${t.flag || "NORMAL"})`,
      )
      .join("\n");

    const prompt = `You are a certified clinical laboratory assistant. Provide a brief, patient-friendly, objective summary of the following laboratory test findings in plain non-medical English.

Laboratory Findings:
${testsSummary}

Rules:
1. Explain what each tested parameter does in the body.
2. Note whether values are within reference range or flagged.
3. Remind the patient that results should always be correlated with symptoms and reviewed with their treating physician.
4. Keep the tone calm, professional, and informative.`;

    if (config.groqApiKey) {
      try {
        const response = await fetch(config.aiApiUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${config.groqApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: config.aiModel,
            messages: [{ role: "user", content: prompt }],
            temperature: 0.3,
            max_tokens: 500,
          }),
          signal: AbortSignal.timeout(10000),
        });

        if (response.ok) {
          const data = await response.json();
          const text = data.choices?.[0]?.message?.content;
          if (text) return text.trim();
        }
      } catch (err) {
        console.warn("AI API request failed, using structured clinical fallback:", err.message);
      }
    }

    // High quality clinical rule-based fallback
    const abnormalItems = (report.tests || []).filter(
      (t) => t.flag === "HIGH" || t.flag === "LOW" || t.flag === "CRITICAL",
    );

    let summary = `Clinical Laboratory Summary for Report #${report.reportNumber}:\n\n`;
    if (abnormalItems.length > 0) {
      summary += `Noted Variations:\n`;
      abnormalItems.forEach((t) => {
        summary += `• ${t.test?.name}: Observed ${t.resultValue} ${t.unit || ""} (${t.flag === "HIGH" ? "Higher" : "Lower"} than standard reference interval ${t.referenceRange || ""}).\n`;
      });
      summary += `\nClinical Advice: These parameters should be discussed with your physician for contextual assessment alongside any symptoms or medical history.`;
    } else {
      summary += `All tested parameters appear within expected physiological reference intervals. Continue maintaining a balanced lifestyle and discuss these routine results with your primary healthcare provider.`;
    }

    return summary;
  },

  /**
   * Context-aware patient chatbot backed by Groq LLM (when configured) and live DB fallback
   */
  async generatePatientChatReply({
    message,
    history = [],
    patient = null,
    tests = [],
    packages = [],
    appointments = [],
    reports = [],
  }) {
    const cleanMsg = String(message || "").trim();
    const lower = cleanMsg.toLowerCase();
    const urgentCheck = detectUrgentMedicalQuery(cleanMsg);
    const alertPayload = {
      urgentAlert: true,
      alertTitle: "Important Medical Alert — Consult a Doctor Immediately",
      alertMessage:
        "This question involves a potentially serious medical condition or symptom. Please consult a qualified doctor or visit the nearest hospital right away. For emergencies in India, call 112 or 108.",
    };

    // Build compact authoritative context for LLM
    const testContext = tests
      .slice(0, 30)
      .map(
        (t) =>
          `${t.name} (${t.code}): ₹${Math.round(t.pricePaise / 100)}, Sample: ${t.sampleType || "Blood"}, Prep: ${t.preparation || "No fasting"}, TAT: ${t.turnaroundHours || 12}h`,
      )
      .join("\n");

    const packageContext = packages
      .slice(0, 10)
      .map((p) => `${p.name}: ₹${Math.round(p.pricePaise / 100)}`)
      .join("\n");

    const apptContext = appointments
      .slice(0, 3)
      .map(
        (a) =>
          `${new Date(a.scheduledAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} | Status: ${a.status} | Payment: ${a.paymentStatus} | ₹${Math.round((a.paymentAmountPaise || 0) / 100)}`,
      )
      .join("\n");

    const reportContext = reports
      .slice(0, 2)
      .map((r) => {
        const items = (r.tests || [])
          .map((t) => `${t.test?.name}: ${t.resultValue || "Pending"} ${t.unit || ""} (${t.flag || "NORMAL"})`)
          .join("; ");
        return `Report #${r.reportNumber}: ${items}`;
      })
      .join("\n");

    if (config.groqApiKey) {
      try {
        const systemPrompt = `You are the friendly, knowledgeable AI health assistant for ${LAB_FACTS.name} in Jind, Haryana.
Reply concisely and clearly in the SAME language the user writes (English or Hinglish).
Use short paragraphs, clean bullet points (starting with "• "), and **bold** for test names, prices, and key facts so replies are super easy to scan on mobile.
Never diagnose a disease or prescribe medicines; always remind the user to consult their doctor for abnormal findings or symptoms.
If the user asks about a major/dangerous disease or serious symptom (e.g. cancer, tumor, heart attack, chest pain, stroke, breathing difficulty, severe bleeding, kidney/liver failure, HIV, TB, poisoning, suicidal thoughts), begin your response with the exact token [URGENT_ALERT] on the first line, briefly give calm general information if helpful, and clearly advise seeing a qualified doctor immediately (or calling 112 / 108 in an emergency).

LAB FACTS:
- Lab Name: ${LAB_FACTS.fullName} (${LAB_FACTS.name})
- Consultant Pathologist / Doctor: ${LAB_FACTS.pathologist} (${LAB_FACTS.pathologistTitle})
- Accreditation: ${LAB_FACTS.accreditation}
- Address: ${LAB_FACTS.address}
- Phone/WhatsApp: ${LAB_FACTS.phone}
- Email: ${LAB_FACTS.email}
- Website: ${LAB_FACTS.website}
- Hours: ${LAB_FACTS.hoursWeekday}; ${LAB_FACTS.hoursSunday}
- Home collection fee: ${LAB_FACTS.homeFeeText}
- Home collection pincode rule: ${LAB_FACTS.homePincodeRule}
- Patient: ${patient?.fullName || "Patient"} (ID: ${patient?.patientCode || "N/A"})

AVAILABLE TESTS:
${testContext || "N/A"}

HEALTH PACKAGES:
${packageContext || "N/A"}

PATIENT'S RECENT APPOINTMENTS:
${apptContext || "No recent appointments"}

PATIENT'S PUBLISHED REPORTS:
${reportContext || "No published reports yet"}

Use ONLY exact prices and facts from the data above. When helpful, end with a short next step (e.g. "You can book this directly from the Book a Test button.").`;

        const safeHistory = Array.isArray(history)
          ? history
              .slice(-6)
              .filter(
                (m) =>
                  m &&
                  (m.role === "user" || m.role === "assistant") &&
                  typeof m.content === "string" &&
                  m.content.trim(),
              )
              .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 600) }))
          : [];

        const response = await fetch(config.aiApiUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${config.groqApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: config.aiModel,
            messages: [
              { role: "system", content: systemPrompt },
              ...safeHistory,
              { role: "user", content: cleanMsg.slice(0, 800) },
            ],
            temperature: 0.35,
            max_tokens: 550,
          }),
          signal: AbortSignal.timeout(12000),
        });

        if (response.ok) {
          const data = await response.json();
          const text = data.choices?.[0]?.message?.content;
          if (text) {
            const rawReply = text.trim();
            const aiFlaggedUrgent = rawReply.includes("[URGENT_ALERT]");
            const cleanedReply = rawReply.replace(/\[URGENT_ALERT\]\s*/g, "").trim();
            const isUrgent = urgentCheck.urgent || aiFlaggedUrgent;
            return {
              reply: cleanedReply,
              source: "ai",
              ...(isUrgent ? alertPayload : {}),
              suggestions: buildSuggestions(
                lower.includes("report") ? "report" : lower.includes("package") ? "package" : "default",
              ),
            };
          }
          console.warn("AI chat API returned empty content for model:", config.aiModel);
        } else {
          const errText = await response.text().catch(() => "");
          console.warn(
            `AI chat API error (${response.status}) [model=${config.aiModel}]:`,
            errText.slice(0, 400),
          );
        }
      } catch (err) {
        console.warn("AI chat API failed, falling back to live DB assistant:", err.message);
      }
    }

    // Live DB-aware fallback assistant (always accurate even without GROQ_API_KEY)
    const matchedTests = normalizeTestMatch(tests, lower);

    // 0. Urgent / major disease safety alert (always triggers even if AI API is unavailable)
    if (urgentCheck.urgent) {
      return {
        reply:
          "Because this relates to a **serious medical condition or urgent symptom**, please do not rely on online chat or lab tests alone.\n• **Consult a qualified doctor or specialist immediately** for proper examination and guidance.\n• If you are experiencing severe symptoms right now (chest pain, breathing trouble, heavy bleeding, fainting), **visit the nearest emergency room or call 112 / 108 immediately**.\n• If a doctor has already prescribed screening tests, our lab team can assist you at **+91 93068 48671**.",
        source: "assistant",
        ...alertPayload,
        suggestions: ["Lab address & timings", "Check my latest report", "Show health packages"],
      };
    }

    // 1. Patient's own reports
    if (
      (lower.includes("my report") ||
        lower.includes("latest report") ||
        lower.includes("meri report") ||
        (lower.includes("report") && (lower.includes("status") || lower.includes("check") || lower.includes("result") || lower.includes("high") || lower.includes("low")))) &&
      !lower.includes("how long") &&
      !lower.includes("time")
    ) {
      if (!reports.length) {
        return {
          reply: "You don't have any published reports yet. Once our pathologist verifies your samples, your PDF report will appear in the My Reports tab.",
          source: "assistant",
          suggestions: buildSuggestions("appointment"),
        };
      }
      const latest = reports[0];
      const flagged = (latest.tests || []).filter((t) =>
        ["HIGH", "LOW", "CRITICAL"].includes(t.flag),
      );
      let reply = `Your latest published report is #${latest.reportNumber}:\n`;
      if (flagged.length > 0) {
        reply += flagged
          .slice(0, 5)
          .map((t) => `• ${t.test?.name}: ${t.resultValue} ${t.unit || ""} (${t.flag})`)
          .join("\n");
        reply += "\n\nPlease review these flagged values with your doctor.";
      } else {
        reply += "All recorded parameters in your latest report are within reference range.";
      }
      reply += "\n\nYou can download the signed PDF from the My Reports tab.";
      return { reply, source: "assistant", suggestions: buildSuggestions("report") };
    }

    // 2. Patient's own appointments
    if (
      lower.includes("appointment") ||
      lower.includes("booking") ||
      lower.includes("my test") ||
      lower.includes("slot") ||
      lower.includes("patient id") ||
      lower.includes("uhid")
    ) {
      if (lower.includes("patient id") || lower.includes("uhid")) {
        return {
          reply: `Your Patient ID (UHID) is ${patient?.patientCode || "not assigned yet"}. You can share this ID at reception or during home collection.`,
          source: "assistant",
          suggestions: buildSuggestions("appointment"),
        };
      }
      if (!appointments.length) {
        return {
          reply: "You have no upcoming appointments booked yet. Click 'Book a Test' to schedule a home collection or centre visit.",
          source: "assistant",
          suggestions: buildSuggestions("package"),
        };
      }
      const lines = appointments.slice(0, 3).map((a) => {
        const dt = new Date(a.scheduledAt).toLocaleString("en-IN", {
          dateStyle: "medium",
          timeStyle: "short",
        });
        return `• ${dt} — ${a.status} (Payment: ${a.paymentStatus}, ₹${Math.round((a.paymentAmountPaise || 0) / 100)})`;
      });
      return {
        reply: `Here are your recent appointments:\n${lines.join("\n")}\n\nOpen the Appointments & Bills tab for details or invoices.`,
        source: "assistant",
        suggestions: buildSuggestions("appointment"),
      };
    }

    // 3. Health packages
    if (lower.includes("package") || lower.includes("checkup") || lower.includes("full body") || lower.includes("offer")) {
      if (packages.length > 0) {
        const list = packages
          .slice(0, 6)
          .map((p) => `• ${p.name} — ₹${Math.round(p.pricePaise / 100)}`)
          .join("\n");
        return {
          reply: `Here are our available health packages:\n${list}\n\nHome sample collection is ${LAB_FACTS.homeFeeText}. Open the Health Packages tab to book.`,
          source: "assistant",
          suggestions: buildSuggestions("package"),
        };
      }
    }

    // 4. Specific test details (price, fasting, sample, turnaround) from live DB
    if (
      matchedTests.length > 0 &&
      (lower.includes("price") ||
        lower.includes("cost") ||
        lower.includes("rate") ||
        lower.includes("kitna") ||
        lower.includes("fast") ||
        lower.includes("prepare") ||
        lower.includes("prep") ||
        lower.includes("time") ||
        lower.includes("long") ||
        lower.includes("sample") ||
        matchedTests.length <= 3)
    ) {
      const items = matchedTests.slice(0, 4).map((t) => {
        const price = Math.round((t.pricePaise || 0) / 100);
        const prep = t.preparation || "No fasting required";
        const tat = t.turnaroundHours ? `${t.turnaroundHours}h` : "Same day";
        return `• ${t.name} — ₹${price}\n  Sample: ${t.sampleType || "Blood"} | Prep: ${prep} | Report: ~${tat}`;
      });
      return {
        reply: `Here are the details from our lab menu:\n${items.join("\n")}\n\nHome collection is ${LAB_FACTS.homeFeeText}.`,
        source: "assistant",
        suggestions: buildSuggestions("test"),
      };
    }

    // 5. Fasting & preparation guidance
    if (
      lower.includes("fast") ||
      lower.includes("eat") ||
      lower.includes("food") ||
      lower.includes("bhuk") ||
      lower.includes("khana") ||
      lower.includes("water") ||
      lower.includes("pani") ||
      lower.includes("tea") ||
      lower.includes("coffee") ||
      lower.includes("chai") ||
      lower.includes("medicine") ||
      lower.includes("dawai")
    ) {
      return {
        reply:
          "Fasting guidelines:\n• Fasting Blood Sugar, Lipid Profile & Full Body checkups usually need 8–12 hours without food.\n• Plain water is allowed and helps make sample draw easier.\n• Avoid tea, coffee, milk, juice, and smoking during fasting.\n• Do not stop prescribed medicines without asking your doctor first.",
        source: "assistant",
        suggestions: buildSuggestions("test"),
      };
    }

    // 6. Home collection & charges
    if (
      lower.includes("home") ||
      lower.includes("pickup") ||
      lower.includes("doorstep") ||
      lower.includes("ghar") ||
      lower.includes("charge") ||
      lower.includes("fee") ||
      lower.includes("delivery")
    ) {
      return {
        reply: `Home sample collection is ${LAB_FACTS.homeFeeText}.\n\nA trained phlebotomist visits your chosen time slot (6:30 AM onwards) with sterile single-use equipment. You can book from the 'Book a Test' button.`,
        source: "assistant",
        suggestions: buildSuggestions("package"),
      };
    }

    // 6.5. Doctor / Pathologist / Team info
    if (
      /\b(doctor|dr|pathologist|consultant|technologist|lab\s*tech|owner|head|director)\b/i.test(lower) &&
      !/\b(consult (?:a|your|my) doctor|ask (?:a|your|my) doctor)\b/i.test(lower)
    ) {
      return {
        reply: `**Consultant Pathologist at ${LAB_FACTS.name}:**\n• **${LAB_FACTS.pathologist}** — ${LAB_FACTS.pathologistTitle} (reviews and authorises all reports)\n\nFor appointments or queries, call or WhatsApp **${LAB_FACTS.phone}**.`,
        source: "assistant",
        suggestions: ["Lab address & timings", "Show health packages", "Check my latest report"],
      };
    }

    // 7. Lab name, identity, location, hours, phone, email, accreditation
    if (
      /\b(lab\s*(?:name|ka\s*naam|naam)|centre\s*name|center\s*name|name\s*of\s*(?:the\s*|this\s*|your\s*)?(?:lab|centre|center)|which\s*lab|what\s*(?:is\s*(?:the\s*|your\s*)?)?lab|who\s*are\s*you|about\s*(?:the\s*|this\s*)?lab|email|website|nabl|icmr|accreditation|certif)/i.test(lower)
    ) {
      return {
        reply: `**${LAB_FACTS.fullName}** (${LAB_FACTS.name})\n• **Consultant Pathologist:** ${LAB_FACTS.pathologist}\n• **Accreditation:** ${LAB_FACTS.accreditation}\n• **Address:** ${LAB_FACTS.address}\n• **Hours:** ${LAB_FACTS.hoursWeekday} | ${LAB_FACTS.hoursSunday}\n• **Phone / WhatsApp:** ${LAB_FACTS.phone}\n• **Email:** ${LAB_FACTS.email}`,
        source: "assistant",
        suggestions: ["Show health packages", "Home collection charges", "What is the price of CBC?"],
      };
    }

    if (
      lower.includes("address") ||
      lower.includes("location") ||
      lower.includes("where") ||
      lower.includes("kahan") ||
      lower.includes("timing") ||
      lower.includes("hour") ||
      lower.includes("open") ||
      lower.includes("sunday") ||
      lower.includes("phone") ||
      lower.includes("contact") ||
      lower.includes("call") ||
      lower.includes("whatsapp")
    ) {
      return {
        reply: `${LAB_FACTS.name}\nAddress: ${LAB_FACTS.address}\nHours: ${LAB_FACTS.hoursWeekday} | ${LAB_FACTS.hoursSunday}\nPhone / WhatsApp: ${LAB_FACTS.phone}`,
        source: "assistant",
        suggestions: buildSuggestions("default"),
      };
    }

    if (lower.includes("pincode") || lower.includes("pin code") || lower.includes("126102") || lower.includes("area") || lower.includes("home collection") || lower.includes("home sample")) {
      return {
        reply: `**Home Sample Collection:**\n• Available **only for pincode 126102** (Jind).\n• Fee: ${LAB_FACTS.homeFeeText}.\n• If your pincode is outside 126102, you can still book a **Centre Visit** at ${LAB_FACTS.address}.`,
        source: "assistant",
        suggestions: ["Show health packages", "Lab address & timings", "Check my latest report"],
      };
    }

    if (lower.includes("pay") || lower.includes("upi") || lower.includes("card") || lower.includes("cash") || lower.includes("gst") || lower.includes("bill") || lower.includes("invoice") || lower.includes("80d")) {
      return {
        reply:
          "We accept UPI (Google Pay, PhonePe, Paytm), Debit/Credit cards, Net Banking, and Cash on Collection / Centre Counter. Official GST invoices are available for download in your portal and qualify under Section 80D where applicable.",
        source: "assistant",
        suggestions: buildSuggestions("appointment"),
      };
    }

    // 8. Report turnaround time
    if (lower.includes("report") || lower.includes("when") || lower.includes("how long") || lower.includes("tat") || lower.includes("time")) {
      return {
        reply:
          "Most routine tests (CBC, Blood Sugar, Urine Routine) are verified within 4–6 hours. Specialized panels (Thyroid, HbA1c, Vitamin D, B12) typically publish within 12–24 hours. Verified PDF reports are uploaded to your My Reports tab.",
        source: "assistant",
        suggestions: buildSuggestions("report"),
      };
    }

    // 9. Greeting / general fallback
    const greet = patient?.fullName ? `Hi ${patient.fullName.split(" ")[0]}! ` : "Hi! ";
    return {
      reply: `${greet}I can help you with:\n• Test prices, fasting rules & report times (e.g. "Price of CBC")\n• Available health packages\n• Your upcoming appointments & Patient ID\n• A summary of your latest published report\n• Home collection charges & lab timings\n\nFor specific symptoms or medical advice, please consult your doctor.`,
      source: "assistant",
      suggestions: buildSuggestions("default"),
    };
  },
};
