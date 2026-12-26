import { useRef, useState } from "react";
import {
  Sparkles,
  Search,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Send,
  RotateCcw,
  MessageSquare,
} from "lucide-react";

const DEFAULT_MAX_LENGTH = 300;

const AI_SEARCH_SUGGESTIONS = [
  "Find 2 BHK flats in Noida under 80 lakhs.",
  "Show furnished apartments in Greater Noida.",
  "Find rental properties under 25000 per month.",
  "Show villas with parking and garden.",
];

const REFINEMENT_SUGGESTIONS = [
  "Only furnished ones",
  "Sort by lowest price",
  "Remove bedroom filter",
  "Clear all filters",
];

const AISearchBar = ({
  onSubmit = null,
  onRefine = null,
  onResetSession = null,
  loading: externalLoading = false,
  error: externalError = "",
  summary = "",
  clarification = "",
  conversation = [],
  hasActiveSession = false,
  maxLength = DEFAULT_MAX_LENGTH,
  className = "",
}) => {
  const inputRef = useRef(null);
  const refineInputRef = useRef(null);

  const [query, setQuery] = useState("");
  const [refineMessage, setRefineMessage] = useState("");
  const [localError, setLocalError] = useState("");
  const [localSubmitting, setLocalSubmitting] = useState(false);
  const [submittedQuery, setSubmittedQuery] = useState("");

  const isBusy = externalLoading || localSubmitting;
  const activeError = externalError || localError;
  const remaining = maxLength - query.length;
  const nearLimit = remaining <= 40;

  const handleChange = (event) => {
    const nextValue = event.target.value;
    setQuery(nextValue);
    if (localError) setLocalError("");
    if (submittedQuery && nextValue !== submittedQuery) {
      setSubmittedQuery("");
    }
  };

  const handleSelectSuggestion = (prompt) => {
    if (isBusy) return;
    setQuery(prompt);
    setLocalError("");
    setSubmittedQuery("");
    inputRef.current?.focus();
  };

  const handleClear = () => {
    if (isBusy) return;
    setQuery("");
    setRefineMessage("");
    setLocalError("");
    setSubmittedQuery("");
    if (typeof onResetSession === "function") {
      onResetSession();
    }
    inputRef.current?.focus();
  };

  const handleSubmit = async (event) => {
    event?.preventDefault();
    if (isBusy) return;

    const trimmed = query.trim();

    if (!trimmed) {
      setLocalError(
        "Please describe what kind of property you are looking for."
      );
      setSubmittedQuery("");
      inputRef.current?.focus();
      return;
    }

    if (trimmed.length < 3) {
      setLocalError(
        "Please enter a slightly more detailed search (at least 3 characters)."
      );
      setSubmittedQuery("");
      inputRef.current?.focus();
      return;
    }

    if (trimmed.length > maxLength) {
      setLocalError(`Search query must be ${maxLength} characters or fewer.`);
      setSubmittedQuery("");
      return;
    }

    setLocalError("");

    if (typeof onSubmit === "function") {
      try {
        setLocalSubmitting(true);
        await onSubmit(trimmed);
        setSubmittedQuery(trimmed);
      } catch (err) {
        setSubmittedQuery("");
        setLocalError(
          err?.message || "Unable to process your AI search right now."
        );
      } finally {
        setLocalSubmitting(false);
      }
      return;
    }

    // Standalone preview mode (no API callback provided)
    setSubmittedQuery(trimmed);
  };

  const handleRefineSubmit = async (event, presetText = null) => {
    event?.preventDefault();
    if (isBusy || typeof onRefine !== "function") return;

    const text = (presetText ?? refineMessage).trim();
    if (!text) {
      setLocalError("Please enter a follow-up refinement message.");
      refineInputRef.current?.focus();
      return;
    }

    if (text.length > maxLength) {
      setLocalError(
        `Refinement message must be ${maxLength} characters or fewer.`
      );
      return;
    }

    setLocalError("");
    try {
      setLocalSubmitting(true);
      await onRefine(text);
      setRefineMessage("");
    } catch (err) {
      setLocalError(
        err?.message || "Unable to refine your search right now."
      );
    } finally {
      setLocalSubmitting(false);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSubmit(event);
    }
  };

  const showLiveStatus =
    Boolean(onSubmit) && (hasActiveSession || summary || clarification);

  return (
    <section
      aria-labelledby="ai-search-heading"
      className={`rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/70 via-white to-slate-50/80 p-5 shadow-xs sm:p-6 ${className}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">
            <Sparkles size={13} />
            AI Property Search
          </span>

          <h2
            id="ai-search-heading"
            className="mt-2.5 text-lg font-bold tracking-tight text-slate-900 sm:text-xl"
          >
            Describe Your Ideal Property
          </h2>

          <p className="mt-1 text-sm text-slate-600">
            Search in plain English — powered by Gemini AI and verified against
            live approved listings.
          </p>
        </div>

        {hasActiveSession && (
          <button
            type="button"
            disabled={isBusy}
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
          >
            <RotateCcw size={13} />
            New Search
          </button>
        )}
      </div>

      {/* Main Search Form */}
      <form onSubmit={handleSubmit} noValidate className="mt-4">
        <div
          className={`rounded-2xl border bg-white p-2 shadow-xs transition ${
            activeError
              ? "border-red-300 ring-2 ring-red-100"
              : "border-slate-200 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-100"
          }`}
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="relative flex-1">
              <label
                htmlFor="ai-natural-language-search"
                className="sr-only"
              >
                Describe your property requirements in natural language
              </label>

              <textarea
                ref={inputRef}
                id="ai-natural-language-search"
                name="aiSearchQuery"
                rows={2}
                maxLength={maxLength}
                disabled={isBusy}
                value={query}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                aria-invalid={Boolean(activeError)}
                aria-describedby="ai-search-meta"
                placeholder="e.g., Find 2 BHK apartments in Noida under 80 lakhs with parking and gym..."
                className="block min-h-[92px] w-full resize-none rounded-xl bg-transparent px-3.5 py-2.5 pr-10 text-sm leading-6 text-slate-900 placeholder:text-slate-400 outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[68px] sm:text-[15px]"
              />

              {query && !isBusy && (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label="Clear AI search input"
                  className="absolute right-2.5 top-2.5 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <div className="flex shrink-0 items-center justify-end gap-2 px-1 pb-1 sm:px-0 sm:pb-0">
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {isBusy ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Searching...
                  </>
                ) : (
                  <>
                    <Search size={16} />
                    Search with AI
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Helper & Character Counter */}
        <div
          id="ai-search-meta"
          className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-xs"
        >
          <span className="text-slate-500">
            Press{" "}
            <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-sans text-[11px] font-medium text-slate-700">
              Enter
            </kbd>{" "}
            to search or pick an example below.
          </span>

          <span
            className={`font-medium tabular-nums ${
              nearLimit ? "text-amber-700" : "text-slate-500"
            }`}
          >
            {query.length} / {maxLength}
          </span>
        </div>

        {/* Error State */}
        {activeError && (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 sm:text-sm"
          >
            <AlertCircle size={16} className="shrink-0 text-red-600" />
            <span>{activeError}</span>
          </div>
        )}

        {/* Standalone preview acknowledgement (only when no onSubmit handler is wired) */}
        {!onSubmit && !activeError && submittedQuery && (
          <div
            role="status"
            aria-live="polite"
            className="mt-3 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900 sm:text-sm"
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <CheckCircle2
                size={17}
                className="mt-0.5 shrink-0 text-blue-700"
              />
              <div className="min-w-0">
                <p className="font-semibold">Query ready for AI parsing:</p>
                <p className="mt-0.5 break-words text-blue-800">
                  &ldquo;{submittedQuery}&rdquo;
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClear}
              className="shrink-0 text-xs font-semibold text-blue-800 hover:underline"
            >
              Reset
            </button>
          </div>
        )}
      </form>

      {/* Live AI Summary / Clarification & Conversational Refinement */}
      {showLiveStatus && (
        <div className="mt-4 space-y-3 rounded-xl border border-blue-200 bg-white p-4">
          {/* Conversation History (compact, bounded) */}
          {conversation.length > 0 && (
            <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
              {conversation.map((turn, idx) => (
                <div
                  key={idx}
                  className={`flex gap-2 text-xs sm:text-sm ${
                    turn.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-3.5 py-2 leading-5 ${
                      turn.role === "user"
                        ? "bg-blue-700 text-white"
                        : turn.isClarification
                        ? "border border-amber-200 bg-amber-50 text-amber-900"
                        : "border border-slate-200 bg-slate-50 text-slate-800"
                    }`}
                  >
                    {turn.role === "assistant" && (
                      <span className="mb-0.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide opacity-75">
                        <Sparkles size={11} />
                        PropNexa AI
                      </span>
                    )}
                    <p className="break-words">{turn.text}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!conversation.length && (clarification || summary) && (
            <div
              role="status"
              aria-live="polite"
              className={`rounded-xl px-3.5 py-2.5 text-xs sm:text-sm ${
                clarification
                  ? "border border-amber-200 bg-amber-50 text-amber-900"
                  : "border border-emerald-200 bg-emerald-50 text-emerald-900"
              }`}
            >
              {clarification || summary}
            </div>
          )}

          {/* Follow-Up Refinement Input */}
          {typeof onRefine === "function" && (
            <div className="border-t border-slate-100 pt-3">
              <form
                onSubmit={handleRefineSubmit}
                className="flex flex-col gap-2 sm:flex-row sm:items-center"
              >
                <div className="flex flex-1 items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 focus-within:border-blue-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-100">
                  <MessageSquare size={15} className="shrink-0 text-blue-600" />
                  <label htmlFor="ai-refine-input" className="sr-only">
                    Refine your search with a follow-up message
                  </label>
                  <input
                    ref={refineInputRef}
                    id="ai-refine-input"
                    name="aiRefineMessage"
                    type="text"
                    maxLength={maxLength}
                    disabled={isBusy}
                    value={refineMessage}
                    onChange={(e) => {
                      setRefineMessage(e.target.value);
                      if (localError) setLocalError("");
                    }}
                    placeholder="Refine search (e.g., Only furnished, increase budget to 1 crore, sort by lowest price)"
                    className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 outline-none sm:text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 sm:text-sm"
                >
                  {isBusy ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Send size={14} />
                  )}
                  Refine
                </button>
              </form>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {REFINEMENT_SUGGESTIONS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleRefineSubmit(null, chip)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 disabled:opacity-50"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Initial Suggested Prompts */}
      {!hasActiveSession && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Try an example
          </p>

          <div className="mt-2 flex flex-wrap gap-2">
            {AI_SEARCH_SUGGESTIONS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isBusy}
                onClick={() => handleSelectSuggestion(prompt)}
                className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-left text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export default AISearchBar;
