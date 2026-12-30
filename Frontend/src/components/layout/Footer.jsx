import { Link } from "react-router-dom";
import {
  ChevronRight,
  Crown,
  Eye,
  Heart,
  Link2,
  Phone,
  Rocket,
  ShieldCheck,
  Users,
} from "lucide-react";
import Container from "../common/Container";
import PropNexaLogo from "../common/PropNexaLogo";
import footerVillaBg from "../../assets/luxury-hero.jpg";

const QUICK_LINKS = [
  { label: "Home", to: "/" },
  { label: "About", to: "/about" },
  { label: "Properties", to: "/properties" },
  { label: "Compare", to: "/compare" },
  { label: "Agent Services", to: "/agent-services" },
  { label: "Login", to: "/login" },
  { label: "Sign Up", to: "/register" },
];

// Clean crisp brand SVG marks matching reference order & colors
const FacebookIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
    <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
  </svg>
);

const XIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor" aria-hidden="true">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const YouTubeIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
  </svg>
);

const LinkedInIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="currentColor" aria-hidden="true">
    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
  </svg>
);

const InstagramIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="h-5 w-5"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="2" y="2" width="20" height="20" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);

// Reuses existing configured official platform URLs (no fake PropNexa handles invented)
// Exact reference order: Facebook, X, YouTube, LinkedIn, Instagram
const SOCIAL_CHANNELS = [
  {
    name: "Facebook",
    href: "https://www.facebook.com",
    Icon: FacebookIcon,
    bgClass: "bg-[#1877F2] text-white border-[#1877F2]/40",
  },
  {
    name: "X (Twitter)",
    href: "https://x.com",
    Icon: XIcon,
    bgClass: "bg-[#111111] text-white border-white/30",
  },
  {
    name: "YouTube",
    href: "https://www.youtube.com",
    Icon: YouTubeIcon,
    bgClass: "bg-[#FF0000] text-white border-[#FF0000]/40",
  },
  {
    name: "LinkedIn",
    href: "https://www.linkedin.com",
    Icon: LinkedInIcon,
    bgClass: "bg-[#0A66C2] text-white border-[#0A66C2]/40",
  },
  {
    name: "Instagram",
    href: "https://www.instagram.com",
    Icon: InstagramIcon,
    bgClass:
      "bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white border-white/25",
  },
];

// Subtle decorative city skyline silhouette (bottom-left accent)
const SkylineSilhouette = () => (
  <svg
    viewBox="0 0 360 110"
    className="pointer-events-none h-24 w-72 select-none opacity-35 sm:h-28 sm:w-80"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="skylineGold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#E2BE68" stopOpacity="0.65" />
        <stop offset="100%" stopColor="#2A2418" stopOpacity="0.1" />
      </linearGradient>
    </defs>
    <path
      d="M0 110V86h18v12h12V72h22v38h10V58h14V44h16v66h8V68h20v42h8V38h10V22h8V10h6v12h8v16h10v72h10V54h18v56h12V46h22v64h14V64h18v46h16V78h20v32h18V88h22v22H0z"
      fill="url(#skylineGold)"
    />
  </svg>
);

function Footer() {
  return (
    <footer className="relative overflow-hidden bg-[#0E0D0B] text-white">
      {/* Right-side Modern Luxury Villa Background Image */}
      <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-full md:block md:w-[58%] lg:w-[46%]">
        <img
          src={footerVillaBg}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover object-center opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E0D0B] via-[#0E0D0B]/70 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0E0D0B]/95 via-transparent to-[#0E0D0B]/40" />
      </div>

      {/* Top-Left Curved Golden Swoosh */}
      <svg
        viewBox="0 0 600 90"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 h-14 w-[480px] max-w-full sm:h-16"
      >
        <defs>
          <linearGradient id="footerTopGold" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#E9CB7A" stopOpacity="0.95" />
            <stop offset="65%" stopColor="#B59A70" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#B59A70" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 0 H300 C210 18 120 44 0 38 Z"
          fill="url(#footerTopGold)"
          opacity="0.9"
        />
        <path
          d="M0 40 C150 54 310 42 520 4"
          stroke="url(#footerTopGold)"
          strokeWidth="1.5"
          fill="none"
        />
      </svg>

      {/* Bottom-Left City Skyline Decorative Silhouette */}
      <div className="pointer-events-none absolute bottom-12 left-0 hidden sm:block">
        <SkylineSilhouette />
      </div>

      {/* Bottom-Right Curved Golden Ribbon */}
      <svg
        viewBox="0 0 700 120"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute bottom-10 right-0 h-16 w-[560px] max-w-full sm:h-24"
      >
        <defs>
          <linearGradient id="footerBottomGold" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#B59A70" stopOpacity="0" />
            <stop offset="45%" stopColor="#B59A70" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#F0D284" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        <path
          d="M120 120 C320 100 500 58 700 4 V120 Z"
          fill="url(#footerBottomGold)"
          opacity="0.88"
        />
        <path
          d="M60 116 C280 96 480 62 700 32"
          stroke="#F0D284"
          strokeWidth="1.4"
          opacity="0.55"
          fill="none"
        />
      </svg>

      {/* Main Four-Section Footer Body */}
      <Container className="relative z-10 pb-12 pt-14 sm:pb-14 sm:pt-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-[1.12fr_1.05fr_0.82fr_1.15fr] lg:gap-0">
          {/* Section 1: PropNexa Branding (Unified Master Logo) */}
          <div className="space-y-4 lg:pr-8">
            <Link to="/" className="group inline-flex flex-col items-start">
              <PropNexaLogo
                tone="dark"
                layout="stacked"
                markSize={44}
                showTagline
                wordmarkClassName="text-3xl"
              />
            </Link>

            <div className="h-[2px] w-16 bg-gradient-to-r from-[#E2BE68] to-transparent" />

            <p className="max-w-xs text-sm leading-relaxed text-white/75">
              Discover, evaluate, compare, and schedule verified properties
              through intelligent search and real-time communication.
            </p>

            <div className="pt-1">
              <a
                href="tel:8102718380"
                className="group inline-flex items-center gap-2.5 rounded-full border border-[#E2BE68]/80 bg-[#1A1711]/90 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition duration-200 hover:border-[#F0D284] hover:bg-[#E2BE68] hover:text-[#16130E]"
              >
                <Phone size={15} className="shrink-0 text-[#E2BE68] transition group-hover:text-[#16130E]" />
                <span>Contact Us: 8102718380</span>
              </a>
            </div>
          </div>

          {/* Section 2: Our Vision & Our Mission */}
          <div className="space-y-6 lg:border-l lg:border-[#E2BE68]/45 lg:px-8">
            <div>
              <h3 className="inline-flex items-center gap-2.5 font-display text-lg font-bold text-[#E2BE68]">
                <Eye size={19} className="shrink-0" />
                <span>Our Vision</span>
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-white/80">
                &ldquo;To make property discovery smarter, simpler and more
                transparent for everyone.&rdquo;
              </p>
            </div>

            <div className="h-px w-24 bg-[#E2BE68]/45" />

            <div>
              <h3 className="inline-flex items-center gap-2.5 font-display text-lg font-bold text-[#E2BE68]">
                <Rocket size={19} className="shrink-0" />
                <span>Our Mission</span>
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-white/80">
                &ldquo;To connect property seekers and property owners through a
                reliable, user-friendly and technology-driven real estate
                platform.&rdquo;
              </p>
            </div>
          </div>

          {/* Section 3: Quick Links */}
          <div className="lg:border-l lg:border-[#E2BE68]/45 lg:px-8">
            <h3 className="inline-flex items-center gap-2 font-display text-lg font-bold text-[#E2BE68]">
              <Link2 size={18} className="shrink-0" />
              <span>Quick Links</span>
            </h3>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm lg:grid-cols-1">
              {QUICK_LINKS.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="group inline-flex items-center gap-1.5 text-white/80 transition-colors hover:text-[#E2BE68]"
                  >
                    <ChevronRight
                      size={15}
                      className="shrink-0 text-[#E2BE68] transition-transform duration-200 group-hover:translate-x-0.5"
                    />
                    <span>{link.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Section 4: Connect With Us (Newsletter section completely removed) */}
          <div className="flex flex-col justify-center lg:border-l lg:border-[#E2BE68]/45 lg:pl-8">
            <h3 className="inline-flex items-center gap-2.5 font-display text-lg font-bold text-[#E2BE68]">
              <Users size={19} className="shrink-0" />
              <span>Connect With Us</span>
            </h3>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/80">
              Follow the latest in architecture and real estate across official
              social platforms.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {SOCIAL_CHANNELS.map(({ name, href, Icon, bgClass }) => (
                <a
                  key={name}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Follow PropNexa on ${name}`}
                  title={name}
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border shadow-sm transition duration-200 hover:-translate-y-0.5 hover:scale-105 hover:shadow-[0_0_16px_rgba(226,190,104,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2BE68] ${bgClass}`}
                >
                  <Icon />
                </a>
              ))}
            </div>
          </div>
        </div>
      </Container>

      {/* Bottom Copyright Bar */}
      <div className="relative z-10 border-t border-[#E2BE68]/70 bg-[#0A0908]/95">
        <Container className="flex flex-col items-center justify-between gap-3 py-4 text-xs text-white/80 md:flex-row">
          <p className="whitespace-nowrap">
            © 2026 PropNexa. All rights reserved.
          </p>

          <div className="flex items-center gap-2 md:border-l md:border-[#E2BE68]/45 md:pl-6">
            <span className="italic text-[#E2BE68]">
              Luxury Minimalist Real Estate Experience
            </span>
            <Crown size={15} className="shrink-0 text-[#E2BE68]" />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-white/85">
              <ShieldCheck size={15} className="shrink-0 text-[#E2BE68]" />
              <span>Secure &amp; Trusted Platform</span>
            </span>
            <span
              aria-hidden="true"
              className="hidden h-3.5 w-px bg-[#E2BE68]/50 sm:inline-block"
            />
            <span className="inline-flex items-center gap-1.5 text-white/85">
              <span>Made with</span>
              <Heart
                size={13}
                className="shrink-0 fill-[#E2BE68] text-[#E2BE68]"
                aria-label="love"
              />
              <span>in India</span>
            </span>
          </div>
        </Container>
      </div>
    </footer>
  );
}

export default Footer;
