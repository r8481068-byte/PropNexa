import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

const STORAGE_KEY = "propnexa_compare_items";
export const MAX_COMPARE = 4;

const CompareContext = createContext(null);

const readStoredItems = () => {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Deduplicate and enforce max cap safely
    const seen = new Set();
    const cleaned = [];
    for (const item of parsed) {
      if (!item || !item._id || seen.has(item._id)) continue;
      seen.add(item._id);
      cleaned.push({
        _id: String(item._id),
        title: String(item.title || "Property"),
        imageUrl: String(item.imageUrl || ""),
        city: String(item.city || ""),
        listingType: String(item.listingType || ""),
      });
      if (cleaned.length >= MAX_COMPARE) break;
    }
    return cleaned;
  } catch {
    return [];
  }
};

export const CompareProvider = ({ children }) => {
  const [selected, setSelected] = useState(readStoredItems);
  const [notice, setNotice] = useState({ type: "", text: "" });

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(selected));
    } catch {
      // Ignore storage quota errors
    }
  }, [selected]);

  useEffect(() => {
    if (!notice.text) return undefined;
    const timer = setTimeout(() => setNotice({ type: "", text: "" }), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  const isSelected = useCallback(
    (propertyId) => selected.some((item) => item._id === String(propertyId)),
    [selected]
  );

  const toggleCompare = useCallback((property) => {
    if (!property || !property._id) return;
    const id = String(property._id);

    setSelected((prev) => {
      if (prev.some((item) => item._id === id)) {
        setNotice({ type: "info", text: "Removed from comparison list." });
        return prev.filter((item) => item._id !== id);
      }

      if (prev.length >= MAX_COMPARE) {
        setNotice({
          type: "warning",
          text: `Maximum ${MAX_COMPARE} properties can be compared at once.`,
        });
        return prev;
      }

      setNotice({ type: "success", text: "Added to comparison list." });
      return [
        ...prev,
        {
          _id: id,
          title: String(property.title || "Property"),
          imageUrl: String(property.images?.[0]?.url || property.imageUrl || ""),
          city: String(property.city || ""),
          listingType: String(property.listingType || ""),
        },
      ];
    });
  }, []);

  const removeCompare = useCallback((propertyId) => {
    const id = String(propertyId);
    setSelected((prev) => prev.filter((item) => item._id !== id));
    setNotice({ type: "info", text: "Removed from comparison list." });
  }, []);

  const clearCompare = useCallback(() => {
    setSelected([]);
    setNotice({ type: "info", text: "Comparison list cleared." });
  }, []);

  const setCompareList = useCallback((properties) => {
    if (!Array.isArray(properties)) return;
    const seen = new Set();
    const cleaned = [];
    for (const p of properties) {
      if (!p || !p._id || seen.has(String(p._id))) continue;
      seen.add(String(p._id));
      cleaned.push({
        _id: String(p._id),
        title: String(p.title || "Property"),
        imageUrl: String(p.images?.[0]?.url || p.imageUrl || ""),
        city: String(p.city || ""),
        listingType: String(p.listingType || ""),
      });
      if (cleaned.length >= MAX_COMPARE) break;
    }
    setSelected(cleaned);
  }, []);

  const dismissNotice = useCallback(() => {
    setNotice({ type: "", text: "" });
  }, []);

  const value = useMemo(
    () => ({
      selected,
      count: selected.length,
      maxCompare: MAX_COMPARE,
      notice,
      isSelected,
      toggleCompare,
      removeCompare,
      clearCompare,
      setCompareList,
      dismissNotice,
    }),
    [
      selected,
      notice,
      isSelected,
      toggleCompare,
      removeCompare,
      clearCompare,
      setCompareList,
      dismissNotice,
    ]
  );

  return (
    <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
  );
};

export const useCompare = () => {
  const ctx = useContext(CompareContext);
  if (!ctx) {
    throw new Error("useCompare must be used inside CompareProvider");
  }
  return ctx;
};
