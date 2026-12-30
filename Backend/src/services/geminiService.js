const { GoogleGenAI } = require("@google/genai");

const DEFAULT_TIMEOUT_MS = 20000;
const DEFAULT_MAX_RETRIES = 2;
const RETRY_BASE_DELAY_MS = 500;
const RETRYABLE_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

class GeminiServiceError extends Error {
  constructor(code, message, { statusCode = null, retryable = false } = {}) {
    super(message);
    this.name = "GeminiServiceError";
    this.code = code;
    this.statusCode = statusCode;
    this.retryable = retryable;
  }
}

let cachedClient = null;
let cachedKeyFingerprint = null;

// Remove any accidental occurrences of the API key from log/error strings
const sanitizeMessage = (message, apiKey) => {
  let safe = String(message || "Unexpected Gemini error");
  if (apiKey && typeof apiKey === "string" && apiKey.length >= 6) {
    safe = safe.split(apiKey).join("[REDACTED]");
  }
  return safe.replace(/AIza[0-9A-Za-z_-]{15,}/g, "[REDACTED]");
};

// Inspect configuration status safely without exposing secret values
const getGeminiConfigStatus = () => {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  const model = (process.env.GEMINI_MODEL || "").trim();

  return {
    apiKeyPresent: Boolean(apiKey),
    modelConfigured: Boolean(model),
    model: model || null,
  };
};

// Validate and return required configuration
const readValidatedConfig = () => {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  const model = (process.env.GEMINI_MODEL || "").trim();

  if (!apiKey) {
    throw new GeminiServiceError(
      "GEMINI_CONFIG_ERROR",
      "GEMINI_API_KEY is missing in Backend/.env. Add your key locally and retry."
    );
  }

  if (!model || /\s/.test(model)) {
    throw new GeminiServiceError(
      "GEMINI_CONFIG_ERROR",
      "GEMINI_MODEL is missing or invalid in Backend/.env (e.g., gemini-3.5-flash-lite)."
    );
  }

  return { apiKey, model };
};

// Lazily initialize and reuse the official GoogleGenAI client
const getGeminiClient = (apiKey) => {
  // Simple non-secret length + suffix fingerprint avoids holding stale clients
  const fingerprint = `${apiKey.length}:${apiKey.slice(-4)}`;

  if (!cachedClient || cachedKeyFingerprint !== fingerprint) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedKeyFingerprint = fingerprint;
  }

  return cachedClient;
};

// Extract plain text safely from an Interactions API response
const extractInteractionText = (interaction) => {
  if (!interaction || typeof interaction !== "object") {
    return "";
  }

  if (
    typeof interaction.output_text === "string" &&
    interaction.output_text.trim()
  ) {
    return interaction.output_text.trim();
  }

  if (Array.isArray(interaction.outputs)) {
    const parts = interaction.outputs
      .filter((item) => item && typeof item.text === "string")
      .map((item) => item.text.trim())
      .filter(Boolean);

    if (parts.length > 0) {
      return parts.join("\n");
    }
  }

  return "";
};

// Map SDK/runtime errors to safe, classified GeminiServiceError instances
const classifyGeminiError = (error, apiKey, model) => {
  if (error instanceof GeminiServiceError) {
    return error;
  }

  const status = error?.status ?? error?.statusCode ?? null;
  const rawMessage = sanitizeMessage(error?.message, apiKey);
  const lower = rawMessage.toLowerCase();

  if (
    error?.name === "AbortError" ||
    error?.name === "TimeoutError" ||
    lower.includes("timeout") ||
    lower.includes("timed out")
  ) {
    return new GeminiServiceError(
      "GEMINI_TIMEOUT",
      "Gemini API request timed out.",
      { statusCode: status, retryable: true }
    );
  }

  if (status === 401 || status === 403 || lower.includes("api key not valid")) {
    return new GeminiServiceError(
      "GEMINI_AUTH_ERROR",
      "Gemini authentication failed. Verify GEMINI_API_KEY in Backend/.env.",
      { statusCode: status, retryable: false }
    );
  }

  if (status === 404 || lower.includes("model") && lower.includes("not found")) {
    return new GeminiServiceError(
      "GEMINI_MODEL_ERROR",
      `Configured Gemini model "${model}" was not found or is unsupported.`,
      { statusCode: status, retryable: false }
    );
  }

  if (status === 400) {
    return new GeminiServiceError(
      "GEMINI_INVALID_REQUEST",
      "Gemini API rejected the request as invalid.",
      { statusCode: status, retryable: false }
    );
  }

  if (status === 429 || lower.includes("quota") || lower.includes("rate limit")) {
    return new GeminiServiceError(
      "GEMINI_RATE_LIMIT",
      "Gemini API quota or rate limit exceeded. Please try again later.",
      { statusCode: status, retryable: true }
    );
  }

  if (
    lower.includes("fetch failed") ||
    lower.includes("econnreset") ||
    lower.includes("enotfound") ||
    lower.includes("network")
  ) {
    return new GeminiServiceError(
      "GEMINI_NETWORK_ERROR",
      "Network error while contacting Gemini API.",
      { statusCode: status, retryable: true }
    );
  }

  const isRetryableServer =
    typeof status === "number" && RETRYABLE_STATUS_CODES.has(status);

  return new GeminiServiceError(
    "GEMINI_API_ERROR",
    isRetryableServer
      ? "Gemini API is temporarily unavailable."
      : "Unexpected Gemini API error occurred.",
    { statusCode: status, retryable: isRetryableServer }
  );
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Send a plain-text prompt to Gemini via the Interactions API.
 * Retries only transient failures with bounded exponential backoff.
 */
const generateText = async (
  prompt,
  {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxRetries = DEFAULT_MAX_RETRIES,
  } = {}
) => {
  if (typeof prompt !== "string" || !prompt.trim()) {
    throw new GeminiServiceError(
      "GEMINI_INVALID_REQUEST",
      "Prompt must be a non-empty string."
    );
  }

  const { apiKey, model } = readValidatedConfig();
  const client = getGeminiClient(apiKey);
  const attemptsAllowed = Math.max(0, Math.min(3, maxRetries)) + 1;

  let lastError = null;

  for (let attempt = 1; attempt <= attemptsAllowed; attempt++) {
    const attemptStartedAt = Date.now();

    try {
      // Disable internal SDK retries so our bounded retry policy stays deterministic
      const interaction = await client.interactions.create(
        {
          model,
          input: prompt.trim(),
        },
        {
          timeout_ms: timeoutMs,
          retries: { strategy: "none" },
        }
      );

      const durationMs = Date.now() - attemptStartedAt;
      const text = extractInteractionText(interaction);

      if (!text) {
        throw new GeminiServiceError(
          "GEMINI_EMPTY_RESPONSE",
          "Gemini API returned an empty text response.",
          { retryable: false }
        );
      }

      return {
        text,
        model,
        interactionId: interaction.id || null,
        durationMs,
      };
    } catch (error) {
      const durationMs = Date.now() - attemptStartedAt;
      const classified = classifyGeminiError(error, apiKey, model);
      lastError = classified;

      const diagnostics = {
        code: classified.code,
        statusCode: classified.statusCode,
        attempt,
        maxAttempts: attemptsAllowed,
        durationMs,
        timeoutMs,
        errorName: error?.name || null,
        causeCode: error?.cause?.code || null,
        causeSyscall: error?.cause?.syscall || null,
        causeMessage: error?.cause?.message
          ? sanitizeMessage(error.cause.message, apiKey).slice(0, 160)
          : null,
      };

      if (!classified.retryable || attempt >= attemptsAllowed) {
        console.error("[GeminiService] Request failed:", diagnostics);
        throw classified;
      }

      console.warn("[GeminiService] Transient failure, retrying:", diagnostics);
      const delayMs = RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1);
      await sleep(delayMs);
    }
  }

  throw lastError;
};

/**
 * Run a lightweight harmless connectivity check against Gemini.
 */
const testGeminiConnection = async () => {
  const result = await generateText(
    "Reply with exactly: PropNexa Gemini connection OK",
    {
      timeoutMs: 15000,
      maxRetries: 1,
    }
  );

  return result;
};

module.exports = {
  GeminiServiceError,
  getGeminiConfigStatus,
  generateText,
  testGeminiConnection,
};
