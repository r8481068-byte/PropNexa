import { useState } from "react";
import { Link } from "react-router-dom";
import { Users, MapPin, Building2, ArrowRight, Info } from "lucide-react";
import Container from "../components/common/Container";
import Button from "../components/common/Button";

const AgentServices = () => {
  const [stateFilter, setStateFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("");

  // No backend agent directory API or agent records exist in this codebase yet.
  // We intentionally display an honest empty state instead of inventing profiles.
  const agents = [];

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#252525]">
      <section className="border-b border-[#E9E5DE] bg-[#F7F5F0] py-16">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E9E5DE] bg-[#FFFFFF] px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#B59A70]">
                <Users size={13} />
                Agent Directory
              </span>
              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[#252525] sm:text-4xl">
                Agent Services Across India
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#777777]">
                Browse real estate agents by state and city once live agent
                directory records are connected to PropNexa.
              </p>
            </div>

            <Link to="/properties">
              <Button variant="outline">
                Browse Approved Properties
                <ArrowRight size={15} />
              </Button>
            </Link>
          </div>

          {/* Filter Bar */}
          <div className="mt-8 grid grid-cols-1 gap-3 rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] p-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex items-center gap-2 rounded-lg border border-[#E9E5DE] bg-[#F7F5F0] px-3.5 py-2.5">
              <MapPin size={16} className="shrink-0 text-[#B59A70]" />
              <select
                aria-label="Filter agents by state"
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
                className="w-full bg-transparent text-sm text-[#252525] outline-none"
              >
                <option value="">All Available States (0 live)</option>
              </select>
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-[#E9E5DE] bg-[#F7F5F0] px-3.5 py-2.5">
              <Building2 size={16} className="shrink-0 text-[#B59A70]" />
              <input
                type="text"
                aria-label="Filter agents by city"
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                placeholder="Filter by city"
                className="w-full bg-transparent text-sm text-[#252525] placeholder:text-[#777777] outline-none"
              />
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-[#E9E5DE] bg-[#F2EEE6] px-3.5 py-2.5 text-xs font-medium text-[#252525] sm:col-span-2 lg:col-span-1">
              <Info size={15} className="shrink-0 text-[#B59A70]" />
              <span>Agent directory coming soon</span>
            </div>
          </div>
        </Container>
      </section>

      <Container className="py-16">
        {agents.length === 0 && (
          <div className="mx-auto max-w-2xl rounded-xl border border-dashed border-[#E9E5DE] bg-[#F7F5F0] px-6 py-16 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] text-[#B59A70]">
              <Users size={28} />
            </div>
            <h2 className="mt-5 text-xl font-semibold text-[#252525]">
              No Live Agent Profiles Available Yet
            </h2>
            <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-[#777777]">
              PropNexa currently connects buyers directly with verified property
              owners. No separate agent listing API or agent profile dataset is
              configured in the backend, so no placeholder profiles are shown.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link to="/properties">
                <Button>
                  Explore Verified Properties
                  <ArrowRight size={15} />
                </Button>
              </Link>
              <Link to="/">
                <Button variant="outline">Back to Home</Button>
              </Link>
            </div>
          </div>
        )}
      </Container>
    </div>
  );
};

export default AgentServices;
