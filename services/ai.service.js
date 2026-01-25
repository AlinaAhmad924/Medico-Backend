// services/ai.service.js
const { OpenAI } = require("openai");

function safeDefaultTriage(symptoms) {
    return {
        summary: "AI service is currently unavailable.",
        severity: "medium",
        recommendedSpecialist: "General Physician",
        redFlags: [],
        homeCare: ["Rest", "Hydration"],
        whenToSeekUrgentCare: ["If symptoms worsen or you feel unsafe"],
        disclaimer: "Not a diagnosis. Consult a qualified doctor.",
        input: symptoms,
    };
}

function safeDefaultSummary() {
    return {
        clinicalSummary: "AI service is currently unavailable.",
        keySymptoms: [],
        assessment: "",
        plan: [],
        followUp: "",
        warnings: [],
        disclaimer: "Doctor verification required.",
    };
}

function tryParseJSON(text) {
    // Try direct parse
    try {
        return JSON.parse(text);
    } catch (_) {}

    // Try extracting JSON block
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start !== -1 && end !== -1 && end > start) {
        const maybe = text.slice(start, end + 1);
        try {
            return JSON.parse(maybe);
        } catch (_) {}
    }
    return null;
}

if (!process.env.OPENAI_API_KEY) {
    console.warn("⚠️ OPENAI_API_KEY not set. AI features disabled.");
    module.exports = {
        analyzeSymptoms: async() => "AI service disabled",
        triageSymptomsJSON: async(symptoms) => safeDefaultTriage(symptoms),
        summarizeNotesJSON: async() => safeDefaultSummary(),
    };
} else {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    exports.analyzeSymptoms = async(symptoms) => {
        try {
            const response = await openai.chat.completions.create({
                model: "gpt-3.5-turbo",
                messages: [{
                        role: "system",
                        content: "You are a helpful medical assistant. Provide brief, general advice and suggest which type of doctor to see.",
                    },
                    {
                        role: "user",
                        content: `Patient reports: ${symptoms}. What could this be and which specialist should they consult?`,
                    },
                ],
                max_tokens: 150,
            });

            return response.choices[0].message.content;
        } catch (error) {
            console.error("❌ AI service error:", error.message);
            return "Unable to analyze symptoms at this time.";
        }
    };

    exports.triageSymptomsJSON = async(symptoms) => {
        try {
            const prompt = `
Return ONLY valid JSON (no markdown, no extra text). 
You are doing a general triage (NOT diagnosis). 
Output schema:
{
  "summary": string,
  "severity": "low"|"medium"|"high",
  "recommendedSpecialist": string,
  "redFlags": string[],
  "homeCare": string[],
  "whenToSeekUrgentCare": string[],
  "disclaimer": string
}
Rules:
- If symptoms include chest pain, severe breathlessness, fainting, severe bleeding, stroke-like signs -> severity must be "high" and include redFlags.
- Keep advice general and safe.

Symptoms: ${symptoms}
`;

            const response = await openai.chat.completions.create({
                model: "gpt-3.5-turbo",
                messages: [{ role: "user", content: prompt }],
                max_tokens: 300,
                temperature: 0.2,
            });

            const text = response.choices[0].message.content || "";
            const parsed = tryParseJSON(text);

            if (!parsed) return safeDefaultTriage(symptoms);

            // Ensure minimal fields exist
            parsed.disclaimer =
                parsed.disclaimer ||
                "Not a diagnosis. Consult a qualified doctor for medical concerns.";

            return parsed;
        } catch (error) {
            console.error("❌ AI triage error:", error.message);
            return safeDefaultTriage(symptoms);
        }
    };

    exports.summarizeNotesJSON = async(notes) => {
        try {
            const prompt = `
Return ONLY valid JSON (no markdown, no extra text).
You are summarizing doctor notes into a structured plan.
Output schema:
{
  "clinicalSummary": string,
  "keySymptoms": string[],
  "assessment": string,
  "plan": string[],
  "followUp": string,
  "warnings": string[],
  "disclaimer": string
}
Rules:
- Keep it concise, medically neutral.
- Include "Doctor verification required." in disclaimer.

Doctor notes:
${notes}
`;

            const response = await openai.chat.completions.create({
                model: "gpt-3.5-turbo",
                messages: [{ role: "user", content: prompt }],
                max_tokens: 350,
                temperature: 0.2,
            });

            const text = response.choices[0].message.content || "";
            const parsed = tryParseJSON(text);

            if (!parsed) return safeDefaultSummary();

            parsed.disclaimer = parsed.disclaimer || "Doctor verification required.";
            return parsed;
        } catch (error) {
            console.error("❌ AI summarize notes error:", error.message);
            return safeDefaultSummary();
        }
    };
}