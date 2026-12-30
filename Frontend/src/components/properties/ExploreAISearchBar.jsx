import { useRef, useState } from "react";
import {
  Sparkles,
  Search,
  X,
  Loader2,
  AlertCircle,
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

// Page-specific horizontal AI Property Search panel matching the Explore Properties reference.
// Leaves shared Frontend/src/components/buyer/AISearchBar.jsx untouched for Home page.
const ExploreAISearchBar = ({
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

  const isBusy = externalLoading || localSubmitting;
  const activeError = externalError || localError;
  const remaining = maxLength - query.length;
  const nearLimit = remaining <= 40;

  const handleChange = (event) => {
    setQuery(event.target.value);
    if (localError) setLocalError("");
  };

  const handleSelectSuggestion = (prompt) => {
    if (isBusy) return;
    setQuery(prompt);
    setLocalError("");
    inputRef.current?.focus();
  };

  const handleClear = () => {
    if (isBusy) return;
    setQuery("");
    setRefineMessage("");
    setLocalError("");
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
      inputRef.current?.focus();
      return;
    }

    if (trimmed.length < 3) {
      setLocalError(
        "Please enter a slightly more detailed search (at least 3 characters)."
      );
      inputRef.current?.focus();
      return;
    }

    if (trimmed.length > maxLength) {
      setLocalError(`Search query must be ${maxLength} characters or fewer.`);
      return;
    }

    setLocalError("");

    if (typeof onSubmit === "function") {
      try {
        setLocalSubmitting(true);
        await onSubmit(trimmed);
      } catch (err) {
        setLocalError(
          err?.message || "Unable to process your AI search right now."
        );
      } finally {
        setLocalSubmitting(false);
      }
    }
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
      aria-labelledby="explore-ai-search-heading"
      className={`rounded-2xl border border-[#E9E5DE] bg-[#F7F5F0]/98 p-4 shadow-xl shadow-[#252525]/12 backdrop-blur-md sm:px-6 sm:py-5 ${className}`}
    >
      {/* Compact Horizontal Row Matching Reference Screenshot */}
      <form onSubmit={handleSubmit} noValidate>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-4">
          {/* Left Identity Label */}
          <div className="flex shrink-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] text-[#B59A70] shadow-2xs">
              <Sparkles size={19} />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold leading-tight text-[#252525]">
                AI Property Search
              </p>
              <h2
                id="explore-ai-search-heading"
                className="text-xs font-medium text-[#777777]"
              >
                Describe Your Ideal Property
              </h2>
            </div>
          </div>

          {/* Center Natural-Language Input */}
          <div
            className={`relative flex flex-1 items-center rounded-xl border bg-[#FFFFFF] px-3.5 py-2.5 shadow-2xs transition ${
              activeError
                ? "border-red-400 ring-2 ring-red-100"
                : "border-[#E9E5DE] focus-within:border-[#B59A70] focus-within:ring-2 focus-within:ring-[#B59A70]/15"
            }`}
          >
            <label
              htmlFor="explore-ai-natural-language-search"
              className="sr-only"
            >
              Describe your property requirements in natural language
            </label>
            <input
              ref={inputRef}
              id="explore-ai-natural-language-search"
              name="aiSearchQuery"
              type="text"
              maxLength={maxLength}
              disabled={isBusy}
              value={query}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              aria-invalid={Boolean(activeError)}
              aria-describedby="explore-ai-search-meta"
              placeholder="e.g., Find 2 BHK apartments in Noida under 80 lakhs with parking and gym..."
              className="w-full min-w-0 bg-transparent pr-7 text-sm text-[#252525] placeholder:text-[#777777] outline-none disabled:opacity-60"
            />
            {query && !isBusy && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear AI search input"
                className="absolute right-2.5 rounded-md p-1 text-[#777777] hover:bg-[#F2EEE6] hover:text-[#252525]"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Right Submit Button */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex h-[42px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#B59A70] px-5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#9F845B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B59A70] disabled:opacity-60 lg:w-auto"
            >
              {isBusy ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Searching...
                </>
              ) : (
                <>
                  <Search size={15} />
                  Search with AI
                </>
              )}
            </button>

            {hasActiveSession && (
              <button
                type="button"
                disabled={isBusy}
                onClick={handleClear}
                aria-label="Reset AI search"
                title="New Search"
                className="inline-flex h-[42px] items-center justify-center gap-1 rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#252525] transition hover:border-[#B59A70]"
              >
                <RotateCcw size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Example Prompts + Counter Row */}
        <div
          id="explore-ai-search-meta"
          className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[#E9E5DE]/80 pt-3"
        >
          {!hasActiveSession ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#252525]">
                Try an example:
              </span>
              {AI_SEARCH_SUGGESTIONS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleSelectSuggestion(prompt)}
                  className="rounded-full border border-[#E9E5DE] bg-[#FFFFFF] px-3 py-1 text-[11px] font-medium text-[#252525] transition hover:border-[#B59A70] hover:bg-[#F2EEE6] disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-xs text-[#777777]">
              Press{" "}
              <kbd className="rounded border border-[#E9E5DE] bg-[#FFFFFF] px-1.5 py-0.5 font-sans text-[11px] text-[#252525]">
                Enter
              </kbd>{" "}
              to search or refine below.
            </span>
          )}

          <div className="ml-auto flex items-center gap-3 text-[11px] text-[#777777]">
            <span className="hidden sm:inline">
              Press <strong className="font-medium text-[#252525]">Enter</strong> to search
            </span>
            <span
              className={`font-semibold tabular-nums ${
                nearLimit ? "text-amber-700" : "text-[#777777]"
              }`}
            >
              {query.length} / {maxLength}
            </span>
          </div>
        </div>

        {/* Inline Error */}
        {activeError && (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700"
          >
            <AlertCircle size={15} className="shrink-0" />
            <span>{activeError}</span>
          </div>
        )}
      </form>

      {/* Live AI Summary / Clarification & Refinement */}
      {showLiveStatus && (
        <div className="mt-3 space-y-3 rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] p-3.5">
          {conversation.length > 0 && (
            <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
              {conversation.map((turn, idx) => (
                <div
                  key={idx}
                  className={`flex gap-2 text-xs ${
                    turn.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-3 py-2 leading-5 ${
                      turn.role === "user"
                        ? "bg-[#B59A70] text-white"
                        : turn.isClarification
                        ? "border border-amber-200 bg-amber-50 text-amber-900"
                        : "border border-[#E9E5DE] bg-[#F7F5F0] text-[#252525]"
                    }`}
                  >
                    {turn.role === "assistant" && (
                      <span className="mb-0.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide opacity-75">
                        <Sparkles size={10} />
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
              className={`rounded-lg px-3 py-2 text-xs ${
                clarification
                  ? "border border-amber-200 bg-amber-50 text-amber-900"
                  : "border border-emerald-200 bg-emerald-50 text-emerald-900"
              }`}
            >
              {clarification || summary}
            </div>
          )}

          {typeof onRefine === "function" && (
            <div className="border-t border-[#E9E5DE] pt-2.5">
              <form
                onSubmit={handleRefineSubmit}
                className="flex flex-col gap-2 sm:flex-row sm:items-center"
              >
                <div className="flex flex-1 items-center gap-2 rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] px-3 py-2 focus-within:border-[#B59A70] focus-within:bg-[#FFFFFF]">
                  <MessageSquare size={14} className="shrink-0 text-[#B59A70]" />
                  <label htmlFor="explore-ai-refine-input" className="sr-only">
                    Refine your search with a follow-up message
                  </label>
                  <input
                    ref={refineInputRef}
                    id="explore-ai-refine-input"
                    name="aiRefineMessage"
                    type="text"
                    maxLength={maxLength}
                    disabled={isBusy}
                    value={refineMessage}
                    onChange={(e) => {
                      setRefineMessage(e.target.value);
                      if (localError) setLocalError("");
                    }}
                    placeholder="Refine search (e.g., Only furnished, sort by lowest price)"
                    className="w-full min-w-0 bg-transparent text-xs text-[#252525] placeholder:text-[#777777] outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#252525] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#3A3A3A] disabled:opacity-60"
                >
                  {isBusy ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Send size={13} />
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
                    className="rounded-full border border-[#E9E5DE] bg-[#F7F5F0] px-2.5 py-0.5 text-[11px] font-medium text-[#252525] transition hover:border-[#B59A70] hover:bg-[#F2EEE6]"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export default ExploreAISearchBar;
