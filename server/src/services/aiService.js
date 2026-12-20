import { config } from "../config/env.js";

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
};
