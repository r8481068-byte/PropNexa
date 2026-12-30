const path = require("path");

require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const {
  getGeminiConfigStatus,
  testGeminiConnection,
} = require("../services/geminiService");

const runGeminiTest = async () => {
  const status = getGeminiConfigStatus();

  console.log("Gemini Config Status:", {
    apiKeyPresent: status.apiKeyPresent,
    modelConfigured: status.modelConfigured,
    model: status.model || "(not set)",
  });

  if (!status.apiKeyPresent || !status.modelConfigured) {
    console.error("\nGemini connection test skipped: missing configuration.");
    console.error("Add these variables locally to Backend/.env:");
    if (!status.apiKeyPresent) {
      console.error("  GEMINI_API_KEY=<your_google_ai_studio_api_key>");
    }
    if (!status.modelConfigured) {
      console.error("  GEMINI_MODEL=gemini-3.5-flash-lite");
    }
    process.exitCode = 1;
    return;
  }

  try {
    console.log("Sending test prompt to Gemini Interactions API...");
    const startedAt = Date.now();
    const result = await testGeminiConnection();
    const totalDurationMs = Date.now() - startedAt;

    console.log("Gemini connection test PASSED.");
    console.log("Model used:", result.model);
    console.log("Request duration (ms):", result.durationMs ?? totalDurationMs);
    console.log("Total duration (ms):", totalDurationMs);
    console.log("Response length:", result.text.length);
    console.log("Response preview:", result.text.slice(0, 120));
    process.exitCode = 0;
  } catch (error) {
    console.error("Gemini connection test FAILED.");
    console.error("Error code:", error.code || "UNKNOWN");
    console.error("HTTP status:", error.statusCode ?? null);
    console.error("Message:", error.message);
    process.exitCode = 1;
  }
};

runGeminiTest();
