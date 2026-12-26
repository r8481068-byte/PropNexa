const { GeminiServiceError } = require("../services/geminiService");
const {
  PropertySearchError,
  searchApprovedProperties,
} = require("../services/propertySearchService");
const {
  MAX_AI_QUERY_LENGTH,
  AISearchError,
  validateRefinementState,
  buildSearchSummary,
  attachFactualExplanations,
  parseNaturalLanguageQuery,
  parseRefinementQuery,
} = require("../services/aiSearchService");

// Map Gemini & AI errors to safe, user-friendly HTTP responses (no secrets/stack traces)
const handleAIError = (res, error, contextLabel) => {
  if (error instanceof AISearchError) {
    return res.status(error.statusCode || 502).json({
      success: false,
      code: error.code,
      message: error.message,
    });
  }

  if (error instanceof PropertySearchError) {
    return res.status(error.statusCode || 400).json({
      success: false,
      message: error.message,
    });
  }

  if (error instanceof GeminiServiceError) {
    const statusMap = {
      GEMINI_CONFIG_ERROR: 503,
      GEMINI_AUTH_ERROR: 502,
      GEMINI_MODEL_ERROR: 502,
      GEMINI_INVALID_REQUEST: 400,
      GEMINI_RATE_LIMIT: 429,
      GEMINI_TIMEOUT: 504,
      GEMINI_NETWORK_ERROR: 502,
      GEMINI_EMPTY_RESPONSE: 502,
      GEMINI_API_ERROR: 502,
    };

    const messageMap = {
      GEMINI_CONFIG_ERROR: "AI search service is currently unavailable.",
      GEMINI_AUTH_ERROR: "AI search service configuration error.",
      GEMINI_MODEL_ERROR: "AI search model is currently unavailable.",
      GEMINI_INVALID_REQUEST: "Please enter a valid search query.",
      GEMINI_RATE_LIMIT:
        "AI search is busy right now. Please try again shortly.",
      GEMINI_TIMEOUT: "AI search timed out. Please try again.",
      GEMINI_NETWORK_ERROR:
        "Unable to reach the AI search service. Please try again.",
      GEMINI_EMPTY_RESPONSE:
        "AI could not interpret your search. Please try rephrasing it.",
      GEMINI_API_ERROR: "AI search encountered an error. Please try again.",
    };

    return res.status(statusMap[error.code] || 502).json({
      success: false,
      code: error.code,
      message:
        messageMap[error.code] ||
        "AI search encountered an error. Please try again.",
    });
  }

  console.error(`[${contextLabel}] Unexpected error:`, error?.message || error);

  return res.status(500).json({
    success: false,
    message: "Failed to process AI property search.",
  });
};

// Execute shared Phase 5 search + attach deterministic factual explanations
const executeSearchWithExplanations = async (parsedData, page, limit) => {
  if (
    parsedData.intent !== "property_search" ||
    parsedData.needsClarification
  ) {
    return {
      properties: [],
      pagination: {
        currentPage: 1,
        totalPages: 0,
        totalProperties: 0,
        limit: Number(limit) || 9,
        hasNextPage: false,
        hasPrevPage: false,
      },
      summary:
        parsedData.clarificationQuestion ||
        "Please clarify your property search request.",
      explanations: {},
    };
  }

  const queryParams = {
    ...parsedData.filters,
    sort: parsedData.sort || (parsedData.filters.search ? "relevant" : "newest"),
    page: page || 1,
    limit: limit || 9,
  };

  if (Array.isArray(queryParams.amenities)) {
    queryParams.amenities = queryParams.amenities.join(",");
  }

  const result = await searchApprovedProperties(queryParams);
  const { explanations } = attachFactualExplanations(
    result.properties,
    parsedData.filters,
    result.pagination.totalProperties
  );

  return {
    ...result,
    summary: buildSearchSummary(
      result.pagination.totalProperties,
      parsedData.filters,
      parsedData.sort
    ),
    explanations,
  };
};

// @desc    Parse natural-language search query via Gemini & run approved Phase 5 search
// @route   POST /api/ai/search
// @access  Public (rate-limited, returns approved properties only)
const aiSearch = async (req, res) => {
  try {
    const { query, page, limit } = req.body || {};

    if (typeof query !== "string") {
      return res.status(400).json({
        success: false,
        message: "Search query must be a string.",
      });
    }

    const trimmedQuery = query.trim();

    if (!trimmedQuery) {
      return res.status(400).json({
        success: false,
        message: "Search query cannot be empty.",
      });
    }

    if (trimmedQuery.length < 3) {
      return res.status(400).json({
        success: false,
        message: "Search query must be at least 3 characters.",
      });
    }

    if (trimmedQuery.length > MAX_AI_QUERY_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Search query must not exceed ${MAX_AI_QUERY_LENGTH} characters.`,
      });
    }

    const { data: parsedData } = await parseNaturalLanguageQuery(trimmedQuery);
    const searchResults = await executeSearchWithExplanations(
      parsedData,
      page,
      limit
    );

    return res.status(200).json({
      success: true,
      data: parsedData,
      searchResults,
    });
  } catch (error) {
    return handleAIError(res, error, "AISearch");
  }
};

// @desc    Conversational search refinement preserving unchanged validated filters
// @route   POST /api/ai/refine
// @access  Public (rate-limited, returns approved properties only)
const aiRefine = async (req, res) => {
  try {
    const { message, currentFilters, currentSort, page, limit } =
      req.body || {};

    if (typeof message !== "string") {
      return res.status(400).json({
        success: false,
        message: "Refinement message must be a string.",
      });
    }

    const trimmedMessage = message.trim();

    if (!trimmedMessage) {
      return res.status(400).json({
        success: false,
        message: "Refinement message cannot be empty.",
      });
    }

    if (trimmedMessage.length > MAX_AI_QUERY_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Refinement message must not exceed ${MAX_AI_QUERY_LENGTH} characters.`,
      });
    }

    // Strictly validate current client-supplied search state before sending to Gemini
    const safeState = validateRefinementState(currentFilters, currentSort);

    const { data: parsedData } = await parseRefinementQuery(
      trimmedMessage,
      safeState
    );

    // If clarification is needed, preserve existing validated filters so nothing is lost
    const responseData = parsedData.needsClarification
      ? {
          ...parsedData,
          filters:
            Object.keys(parsedData.filters).length > 0
              ? parsedData.filters
              : safeState.filters,
          sort: parsedData.sort ?? safeState.sort,
        }
      : parsedData;

    const searchResults = await executeSearchWithExplanations(
      responseData,
      page,
      limit
    );

    return res.status(200).json({
      success: true,
      data: responseData,
      searchResults,
    });
  } catch (error) {
    return handleAIError(res, error, "AIRefine");
  }
};

module.exports = {
  aiSearch,
  aiRefine,
};
