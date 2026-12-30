import { Link } from "react-router-dom";
import { ShieldCheck, Sparkles, Calendar, MessageCircle, ArrowRight } from "lucide-react";
import Container from "../components/common/Container";
import Button from "../components/common/Button";

const PILLARS = [
  {
    Icon: Sparkles,
    title: "AI-Assisted Discovery",
    text: "Search verified listings using plain-English requirements and smart preference matching.",
  },
  {
    Icon: ShieldCheck,
    title: "Verified Moderation",
    text: "Admin-reviewed property listings with transparent statuses and safe owner profiles.",
  },
  {
    Icon: MessageCircle,
    title: "Real-Time Communication",
    text: "Direct buyer–owner chat and instant notifications powered by Socket.IO.",
  },
  {
    Icon: Calendar,
    title: "Visit Scheduling",
    text: "Conflict-safe property visit bookings synced with owner availability calendars.",
  },
];

const About = () => {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#252525]">
      <section className="border-b border-[#E9E5DE] bg-[#F7F5F0] py-20">
        <Container className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#E9E5DE] bg-[#FFFFFF] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#B59A70]">
            About PropNexa
          </span>
          <h1 className="mt-6 text-3xl font-semibold tracking-tight text-[#252525] sm:text-5xl">
            Intelligent Real Estate,{" "}
            <span className="text-[#B59A70]">Elevated.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#777777]">
            PropNexa is an AI-powered real estate platform crafted to make
            discovering, comparing, communicating about, and visiting homes
            transparent and effortless.
          </p>
        </Container>
      </section>

      <Container className="py-16">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] p-8">
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-[#B59A70]">
              Our Vision
            </h2>
            <p className="mt-3 text-lg font-medium leading-relaxed text-[#252525]">
              &ldquo;To make property discovery smarter, simpler and more
              transparent for everyone.&rdquo;
            </p>
          </div>

          <div className="rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] p-8">
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-[#B59A70]">
              Our Mission
            </h2>
            <p className="mt-3 text-lg font-medium leading-relaxed text-[#252525]">
              &ldquo;To connect property seekers and property owners through a
              reliable, user-friendly and technology-driven real estate
              platform.&rdquo;
            </p>
          </div>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map(({ Icon, title, text }) => (
            <div
              key={title}
              className="rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] p-6 transition hover:border-[#B59A70] hover:shadow-sm"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] text-[#B59A70]">
                <Icon size={20} />
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#252525]">
                {title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#777777]">
                {text}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-center gap-4">
          <Link to="/properties">
            <Button>
              Explore Properties
              <ArrowRight size={16} />
            </Button>
          </Link>
          <Link to="/register">
            <Button variant="outline">Create Free Account</Button>
          </Link>
        </div>
      </Container>
    </div>
  );
};

export default About;
