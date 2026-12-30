import { useState } from "react";
import { ChevronDown } from "lucide-react";

const FilterSection = ({ title, icon: Icon = null, defaultOpen = true, badge = null, children }) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-[#E9E5DE] py-4 first:pt-0 last:border-b-0 last:pb-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B59A70] rounded-lg py-0.5"
      >
        <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#252525]">
          {Icon && <Icon size={14} className="shrink-0 text-[#B59A70]" aria-hidden="true" />}
          <span>{title}</span>
          {badge ? (
            <span className="rounded-full bg-[#F2EEE6] px-2 py-0.5 text-[10px] font-semibold tracking-normal text-[#252525]">
              {badge}
            </span>
          ) : null}
        </span>
        <ChevronDown
          size={15}
          className={`shrink-0 text-[#777777] transition-transform duration-200 ${
            open ? "rotate-180 text-[#B59A70]" : ""
          }`}
        />
      </button>

      {open && <div className="mt-3.5 space-y-3.5">{children}</div>}
    </div>
  );
};

export default FilterSection;
