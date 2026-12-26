
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  MapPin,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

import api from "../services/api";
import Button from "../components/common/Button";
import Container from "../components/common/Container";

function Home() {
  const navigate = useNavigate();
  const [serverStatus, setServerStatus] = useState("Checking...");
  const [cityQuery, setCityQuery] = useState("");

  useEffect(() => {
    const checkBackend = async () => {
      try {
        const response = await api.get("/health");

        if (response.data.success) {
          setServerStatus("Connected");
        }
      } catch (error) {
        console.error("Backend connection failed:", error);
        setServerStatus("Disconnected");
      }
    };

    checkBackend();
  }, []);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const trimmed = cityQuery.trim();
    if (trimmed) {
      navigate(`/properties?city=${encodeURIComponent(trimmed)}`);
    } else {
      navigate("/properties");
    }
  };

  return (
    <>
      <section
        id="home"
        className="bg-gradient-to-b from-blue-50 to-slate-50 py-24 md:py-32"
      >
        <Container className="text-center">

          <div className="mx-auto inline-flex items-center gap-2 rounded-full bg-blue-100 px-4 py-2 text-sm text-blue-700">
            <ShieldCheck size={17} />
            AI-Powered Real Estate Platform
          </div>

          <h1 className="mt-8 text-4xl font-bold leading-tight text-slate-900 md:text-6xl">
            Find Your Perfect
            <span className="text-blue-700"> Property</span>
            <br />
            With PropNexa
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-500">
            Discover, compare and explore properties with intelligent
            search and AI-powered recommendations.
          </p>

          <form
            onSubmit={handleSearchSubmit}
            className="mx-auto mt-10 flex max-w-3xl flex-col gap-3 rounded-2xl bg-white p-3 shadow-lg md:flex-row"
          >

            <div className="flex flex-1 items-center gap-3 px-3">
              <MapPin className="text-blue-700" />

              <input
                type="text"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder="Enter city or location"
                aria-label="Enter city or location"
                className="w-full py-3 outline-none"
              />
            </div>

            <Button type="submit">
              <Search size={19} />
              Search Properties
            </Button>

          </form>

          <button
            type="button"
            onClick={() => navigate("/properties")}
            className="mt-8 inline-flex items-center gap-2 font-semibold text-blue-700 hover:underline"
          >
            Explore Properties
            <ArrowRight size={18} />
          </button>

        </Container>
      </section>

      <section className="py-8">
        <Container>
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5">

            <div>
              <h2 className="font-semibold text-slate-800">
                Backend Connection
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                PropNexa API server status
              </p>
            </div>

            <span
              className={`rounded-full px-4 py-2 text-sm font-semibold ${
                serverStatus === "Connected"
                  ? "bg-green-100 text-green-700"
                  : serverStatus === "Disconnected"
                  ? "bg-red-100 text-red-700"
                  : "bg-yellow-100 text-yellow-700"
              }`}
            >
              {serverStatus}
            </span>

          </div>
        </Container>
      </section>
    </>
  );
}

export default Home;
