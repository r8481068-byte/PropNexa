import { useState, useRef, useEffect } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Building2,
  LogOut,
  Menu,
  X,
  ChevronDown,
  LayoutDashboard,
  ArrowRight,
  Users,
  ShieldCheck,
} from "lucide-react";

import Container from "../common/Container";
import PropNexaLogo from "../common/PropNexaLogo";
import { useAuth } from "../../context/AuthContext";

const Navbar = () => {
  const { user, isAuthenticated, logout, loading } = useAuth();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [agentOpen, setAgentOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [mobileAgentOpen, setMobileAgentOpen] = useState(false);
  const [mobileAccountOpen, setMobileAccountOpen] = useState(false);
  const [mobileAdminOpen, setMobileAdminOpen] = useState(false);

  const agentTimer = useRef(null);
  const accountTimer = useRef(null);
  const adminTimer = useRef(null);
  const hoverOpenedAt = useRef({ agent: 0, account: 0, admin: 0 });
  const navRef = useRef(null);

  const role = !loading && isAuthenticated ? user?.role : null;
  const isBuyer = role === "buyer";
  const isAdmin = role === "admin";
  const isOwner = role === "owner";

  useEffect(() => {
    const onOutside = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setAgentOpen(false);
        setAccountOpen(false);
        setAdminOpen(false);
      }
    };
    const onEsc = (e) => {
      if (e.key === "Escape") {
        setAgentOpen(false);
        setAccountOpen(false);
        setAdminOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEsc);
      clearTimeout(agentTimer.current);
      clearTimeout(accountTimer.current);
      clearTimeout(adminTimer.current);
    };
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      setAccountOpen(false);
      setAdminOpen(false);
      setMobileOpen(false);
      navigate("/login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const navLinkClass = ({ isActive }) =>
    `whitespace-nowrap rounded-lg px-2 py-1 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B59A70] ${
      isActive ? "text-[#B59A70]" : "text-[#252525] hover:text-[#B59A70]"
    }`;

  const openAgent = () => {
    clearTimeout(agentTimer.current);
    setAccountOpen(false);
    setAdminOpen(false);
    if (!agentOpen) hoverOpenedAt.current.agent = Date.now();
    setAgentOpen(true);
  };
  const closeAgent = () => {
    agentTimer.current = setTimeout(() => setAgentOpen(false), 140);
  };

  const openAccount = () => {
    clearTimeout(accountTimer.current);
    setAgentOpen(false);
    setAdminOpen(false);
    if (!accountOpen) hoverOpenedAt.current.account = Date.now();
    setAccountOpen(true);
  };
  const closeAccount = () => {
    accountTimer.current = setTimeout(() => setAccountOpen(false), 140);
  };

  const openAdmin = () => {
    clearTimeout(adminTimer.current);
    setAgentOpen(false);
    setAccountOpen(false);
    if (!adminOpen) hoverOpenedAt.current.admin = Date.now();
    setAdminOpen(true);
  };
  const closeAdmin = () => {
    adminTimer.current = setTimeout(() => setAdminOpen(false), 140);
  };

  return (
    <header
      ref={navRef}
      className="sticky top-0 z-50 border-b border-[#E9E5DE] bg-[#FFFFFF]/95 backdrop-blur-md"
    >
      <Container>
        <div className="flex items-center justify-between gap-4 py-3.5">
          {/* Unified PropNexa Master Logo */}
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="flex shrink-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B59A70]"
          >
            <PropNexaLogo tone="light" markSize={36} />
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-4 lg:flex xl:gap-6"
          >
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>

            <NavLink to="/about" className={navLinkClass}>
              About
            </NavLink>

            {/* Agent Service Dropdown (ALL roles: Guest, Buyer, Owner, Admin) */}
            <div
              className="relative"
              onMouseEnter={openAgent}
              onMouseLeave={closeAgent}
            >
              <button
                type="button"
                aria-expanded={agentOpen}
                aria-haspopup="menu"
                onClick={() => {
                  if (Date.now() - hoverOpenedAt.current.agent < 350) return;
                  setAgentOpen((prev) => !prev);
                }}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B59A70] ${
                  agentOpen
                    ? "text-[#B59A70]"
                    : "text-[#252525] hover:text-[#B59A70]"
                }`}
              >
                Agent Service
                <ChevronDown
                  size={15}
                  className={`transition-transform duration-200 ${
                    agentOpen ? "rotate-180 text-[#B59A70]" : ""
                  }`}
                />
              </button>

              {agentOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] shadow-lg shadow-[#252525]/8"
                >
                  <div className="p-4">
                    <div className="flex items-center gap-2 text-[#B59A70]">
                      <Users size={16} />
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#252525]">
                        Agent Services Across India
                      </p>
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-[#777777]">
                      No live agent directory records are currently connected
                      in this environment. State-wise agent filters will
                      populate automatically once agent profiles are
                      available.
                    </p>
                  </div>

                  <div className="border-t border-[#E9E5DE] bg-[#F7F5F0] px-4 py-3">
                    <Link
                      to="/agent-services"
                      role="menuitem"
                      onClick={() => setAgentOpen(false)}
                      className="inline-flex w-full items-center justify-between rounded-lg border border-[#B59A70] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#252525] transition hover:bg-[#B59A70] hover:text-white"
                    >
                      <span>See More Agent Services</span>
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Gallery Link (ALL roles: Guest, Buyer, Owner, Admin) */}
            <NavLink to="/gallery" className={navLinkClass}>
              Gallery
            </NavLink>

            {/* Admin Header: Home, About, Gallery, Admin dropdown ONLY */}
            {isAdmin && (
              <div
                className="relative"
                onMouseEnter={openAdmin}
                onMouseLeave={closeAdmin}
              >
                <button
                  type="button"
                  aria-expanded={adminOpen}
                  aria-haspopup="menu"
                  onClick={() => {
                    if (Date.now() - hoverOpenedAt.current.admin < 350) return;
                    setAdminOpen((prev) => !prev);
                  }}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B59A70] ${
                    adminOpen
                      ? "text-[#B59A70]"
                      : "text-[#252525] hover:text-[#B59A70]"
                  }`}
                >
                  <ShieldCheck size={16} className="shrink-0 text-[#B59A70]" />
                  <span>Admin</span>
                  <ChevronDown
                    size={15}
                    className={`transition-transform duration-200 ${
                      adminOpen ? "rotate-180 text-[#B59A70]" : ""
                    }`}
                  />
                </button>

                {adminOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] py-1.5 shadow-lg shadow-[#252525]/8"
                  >
                    <Link
                      to="/admin/dashboard"
                      role="menuitem"
                      onClick={() => setAdminOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#252525] transition hover:bg-[#F7F5F0] hover:text-[#B59A70]"
                    >
                      <LayoutDashboard size={15} className="text-[#B59A70]" />
                      Dashboard
                    </Link>
                    <div className="my-1 border-t border-[#E9E5DE]" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-medium text-red-700 transition hover:bg-red-50"
                    >
                      <LogOut size={15} />
                      Logout
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Account Dropdown (Guest: Login/Sign Up; Buyer: Dashboard/Logout; Owner: My Properties/Logout — hidden for Admin) */}
            {!isAdmin && (
              <div
                className="relative"
                onMouseEnter={openAccount}
                onMouseLeave={closeAccount}
              >
                <button
                  type="button"
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  onClick={() => {
                    if (Date.now() - hoverOpenedAt.current.account < 350) return;
                    setAccountOpen((prev) => !prev);
                  }}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B59A70] ${
                    accountOpen
                      ? "text-[#B59A70]"
                      : "text-[#252525] hover:text-[#B59A70]"
                  }`}
                >
                  Account
                  <ChevronDown
                    size={15}
                    className={`transition-transform duration-200 ${
                      accountOpen ? "rotate-180 text-[#B59A70]" : ""
                    }`}
                  />
                </button>

                {accountOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] py-1.5 shadow-lg shadow-[#252525]/8"
                  >
                    {isOwner ? (
                      <>
                        <Link
                          to="/owner/properties"
                          role="menuitem"
                          onClick={() => setAccountOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#252525] transition hover:bg-[#F7F5F0] hover:text-[#B59A70]"
                        >
                          <Building2
                            size={15}
                            className="text-[#B59A70]"
                          />
                          My Properties
                        </Link>
                        <div className="my-1 border-t border-[#E9E5DE]" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-medium text-red-700 transition hover:bg-red-50"
                        >
                          <LogOut size={15} />
                          Logout
                        </button>
                      </>
                    ) : isBuyer ? (
                      <>
                        <Link
                          to="/buyer/dashboard"
                          role="menuitem"
                          onClick={() => setAccountOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#252525] transition hover:bg-[#F7F5F0] hover:text-[#B59A70]"
                        >
                          <LayoutDashboard
                            size={15}
                            className="text-[#B59A70]"
                          />
                          Dashboard
                        </Link>
                        <div className="my-1 border-t border-[#E9E5DE]" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-medium text-red-700 transition hover:bg-red-50"
                        >
                          <LogOut size={15} />
                          Logout
                        </button>
                      </>
                    ) : (
                      <div className="py-0.5">
                        <Link
                          to="/login"
                          role="menuitem"
                          onClick={() => setAccountOpen(false)}
                          className="block px-4 py-2.5 text-sm font-medium text-[#252525] transition hover:bg-[#F7F5F0] hover:text-[#B59A70]"
                        >
                          Login
                        </Link>
                        <div className="my-1 border-t border-[#E9E5DE]" />
                        <Link
                          to="/register"
                          role="menuitem"
                          onClick={() => setAccountOpen(false)}
                          className="block px-4 py-2.5 text-sm font-medium text-[#252525] transition hover:bg-[#F7F5F0] hover:text-[#B59A70]"
                        >
                          Sign Up
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </nav>

          {/* Mobile / Tablet Menu Toggle */}
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            <button
              type="button"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex shrink-0 items-center justify-center rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] p-2 text-[#252525] hover:border-[#B59A70]"
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Drawer */}
        {mobileOpen && (
          <div className="space-y-1.5 border-t border-[#E9E5DE] py-4 lg:hidden">
            <NavLink
              to="/"
              end
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-medium text-[#252525] hover:bg-[#F7F5F0]"
            >
              Home
            </NavLink>
            <NavLink
              to="/about"
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-medium text-[#252525] hover:bg-[#F7F5F0]"
            >
              About
            </NavLink>

            {/* Mobile Agent Service Accordion (ALL roles: Guest, Buyer, Owner, Admin) */}
            <div>
              <button
                type="button"
                aria-expanded={mobileAgentOpen}
                onClick={() => setMobileAgentOpen((p) => !p)}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-[#252525] hover:bg-[#F7F5F0]"
              >
                <span>Agent Service</span>
                <ChevronDown
                  size={15}
                  className={`transition-transform ${
                    mobileAgentOpen ? "rotate-180 text-[#B59A70]" : ""
                  }`}
                />
              </button>
              {mobileAgentOpen && (
                <div className="mx-3 mb-2 space-y-2 rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] p-3 text-xs text-[#777777]">
                  <p>
                    No live agent directory records are currently connected.
                  </p>
                  <Link
                    to="/agent-services"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#B59A70]"
                  >
                    See More Agent Services
                    <ArrowRight size={13} />
                  </Link>
                </div>
              )}
            </div>

            {/* Mobile Gallery Link (ALL roles: Guest, Buyer, Owner, Admin) */}
            <NavLink
              to="/gallery"
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-medium text-[#252525] hover:bg-[#F7F5F0]"
            >
              Gallery
            </NavLink>

            {/* Mobile Admin Accordion (UNCHANGED) */}
            {isAdmin && (
              <div>
                <button
                  type="button"
                  aria-expanded={mobileAdminOpen}
                  onClick={() => setMobileAdminOpen((p) => !p)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-[#252525] hover:bg-[#F7F5F0]"
                >
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck size={16} className="text-[#B59A70]" />
                    Admin
                  </span>
                  <ChevronDown
                    size={15}
                    className={`transition-transform ${
                      mobileAdminOpen ? "rotate-180 text-[#B59A70]" : ""
                    }`}
                  />
                </button>
                {mobileAdminOpen && (
                  <div className="mx-3 mb-2 space-y-1 rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] p-2">
                    <Link
                      to="/admin/dashboard"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#FFFFFF]"
                    >
                      <LayoutDashboard size={15} className="text-[#B59A70]" />
                      Dashboard
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50"
                    >
                      <LogOut size={15} />
                      Logout
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Mobile Account Accordion (Guest: Login/Sign Up; Buyer: Dashboard/Logout; Owner: My Properties/Logout) */}
            {!isAdmin && (
              <div>
                <button
                  type="button"
                  aria-expanded={mobileAccountOpen}
                  onClick={() => setMobileAccountOpen((p) => !p)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-[#252525] hover:bg-[#F7F5F0]"
                >
                  <span>Account</span>
                  <ChevronDown
                    size={15}
                    className={`transition-transform ${
                      mobileAccountOpen ? "rotate-180 text-[#B59A70]" : ""
                    }`}
                  />
                </button>
                {mobileAccountOpen && (
                  <div className="mx-3 mb-2 space-y-1 rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] p-2">
                    {isOwner ? (
                      <>
                        <Link
                          to="/owner/properties"
                          onClick={() => setMobileOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#FFFFFF]"
                        >
                          <Building2
                            size={15}
                            className="text-[#B59A70]"
                          />
                          My Properties
                        </Link>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50"
                        >
                          <LogOut size={15} />
                          Logout
                        </button>
                      </>
                    ) : isBuyer ? (
                      <>
                        <Link
                          to="/buyer/dashboard"
                          onClick={() => setMobileOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#FFFFFF]"
                        >
                          <LayoutDashboard
                            size={15}
                            className="text-[#B59A70]"
                          />
                          Dashboard
                        </Link>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50"
                        >
                          <LogOut size={15} />
                          Logout
                        </button>
                      </>
                    ) : (
                      <div className="space-y-0.5 py-0.5">
                        <Link
                          to="/login"
                          onClick={() => setMobileOpen(false)}
                          className="block rounded-lg px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#FFFFFF] hover:text-[#B59A70]"
                        >
                          Login
                        </Link>
                        <Link
                          to="/register"
                          onClick={() => setMobileOpen(false)}
                          className="block rounded-lg px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#FFFFFF] hover:text-[#B59A70]"
                        >
                          Sign Up
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Container>
    </header>
  );
};

export default Navbar;
