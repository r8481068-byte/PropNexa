
import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Building2,
  LogOut,
  UserCircle,
  Menu,
  X,
  LayoutDashboard,
  MessageCircle,
  Bell,
} from "lucide-react";

import Container from "../common/Container";
import Button from "../common/Button";
import NotificationBell from "../notifications/NotificationBell";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import { useCompare } from "../../context/CompareContext";
import { getDashboardPath } from "../buyer/propertyFormatters";

const Navbar = () => {
  const { user, isAuthenticated, logout, loading } = useAuth();
  const { unreadMessages, unreadNotifications } = useSocket();
  const { count: compareCount } = useCompare();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardPath = getDashboardPath(user?.role);

  const handleLogout = async () => {
    try {
      await logout();
      setMobileOpen(false);
      navigate("/login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const navLinkClass = ({ isActive }) =>
    `whitespace-nowrap text-sm font-semibold transition ${
      isActive ? "text-blue-700" : "text-slate-600 hover:text-slate-900"
    }`;

  return (
    <nav className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <Container>
        <div className="flex items-center justify-between gap-4 py-4">
          {/* Logo */}
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="flex shrink-0 items-center gap-2"
          >
            <Building2 className="text-blue-700" size={28} />
            <span className="text-2xl font-bold text-slate-900">
              Prop<span className="text-blue-700">Nexa</span>
            </span>
          </Link>

          {/* Desktop navigation links */}
          <div className="hidden items-center gap-5 lg:flex xl:gap-7">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/properties" className={navLinkClass}>
              Properties
            </NavLink>
            <NavLink to="/compare" className={navLinkClass}>
              <span className="inline-flex items-center gap-1.5">
                Compare
                {compareCount > 0 && (
                  <span className="rounded-full bg-blue-700 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                    {compareCount}
                  </span>
                )}
              </span>
            </NavLink>
            {isAuthenticated && (
              <NavLink to={dashboardPath} className={navLinkClass}>
                Dashboard
              </NavLink>
            )}
            {isAuthenticated && user?.role === "buyer" && (
              <>
                <NavLink to="/buyer/favorites" className={navLinkClass}>
                  Favorites
                </NavLink>
                <NavLink to="/buyer/inquiries" className={navLinkClass}>
                  Inquiries
                </NavLink>
                <NavLink to="/my-appointments" className={navLinkClass}>
                  Visits
                </NavLink>
                <NavLink to="/buyer/preferences" className={navLinkClass}>
                  Preferences
                </NavLink>
              </>
            )}
            {isAuthenticated && user?.role === "owner" && (
              <>
                <NavLink to="/owner/appointments" className={navLinkClass}>
                  Appointments
                </NavLink>
                <NavLink to="/owner/availability" className={navLinkClass}>
                  Availability
                </NavLink>
              </>
            )}
          </div>

          {/* Desktop authentication section */}
          <div className="hidden min-w-0 shrink-0 items-center gap-3 lg:flex">
            {!loading && (
              <>
                {isAuthenticated ? (
                  <>
                    <Link
                      to="/chat"
                      aria-label="Messages"
                      title="Messages"
                      className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 hover:text-blue-700"
                    >
                      <MessageCircle size={18} />
                      {unreadMessages > 0 && (
                        <span className="absolute -right-1 -top-1 flex min-w-[18px] items-center justify-center rounded-full bg-blue-700 px-1 text-[10px] font-bold leading-[18px] text-white shadow-xs">
                          {unreadMessages > 99 ? "99+" : unreadMessages}
                        </span>
                      )}
                    </Link>

                    <NotificationBell />

                    <div className="flex min-w-0 items-center gap-2 pr-1">
                      <UserCircle
                        size={20}
                        className="shrink-0 text-blue-700"
                      />

                      <div className="min-w-0 max-w-[160px] leading-tight xl:max-w-[200px]">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {user?.name}
                        </p>
                        <p className="truncate text-xs capitalize text-slate-500">
                          {user?.role}
                        </p>
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      onClick={handleLogout}
                      className="shrink-0 whitespace-nowrap"
                    >
                      <span className="flex items-center gap-2 text-sm">
                        <LogOut size={15} />
                        Logout
                      </span>
                    </Button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="shrink-0">
                      <Button variant="outline" className="whitespace-nowrap text-sm">
                        Login
                      </Button>
                    </Link>

                    <Link to="/register" className="shrink-0">
                      <Button className="whitespace-nowrap text-sm">
                        Register
                      </Button>
                    </Link>
                  </>
                )}
              </>
            )}
          </div>

          {/* Mobile actions + menu toggle */}
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            {!loading && isAuthenticated && (
              <>
                <Link
                  to="/chat"
                  aria-label="Messages"
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                >
                  <MessageCircle size={18} />
                  {unreadMessages > 0 && (
                    <span className="absolute -right-1 -top-1 flex min-w-[17px] items-center justify-center rounded-full bg-blue-700 px-1 text-[10px] font-bold leading-[17px] text-white">
                      {unreadMessages > 99 ? "99+" : unreadMessages}
                    </span>
                  )}
                </Link>
                <NotificationBell />
              </>
            )}

            <button
              type="button"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100"
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile / tablet navigation drawer */}
        {mobileOpen && (
          <div className="space-y-3 border-t border-slate-100 py-4 lg:hidden">
            <div className="flex flex-col gap-2">
              <NavLink
                to="/"
                end
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                Home
              </NavLink>
              <NavLink
                to="/properties"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                Properties
              </NavLink>
              <NavLink
                to="/compare"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                Compare{compareCount > 0 ? ` (${compareCount})` : ""}
              </NavLink>
              {isAuthenticated && (
                <>
                  <NavLink
                    to={dashboardPath}
                    onClick={() => setMobileOpen(false)}
                    className={navLinkClass}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <LayoutDashboard size={15} />
                      Dashboard
                    </span>
                  </NavLink>
                  <NavLink
                    to="/chat"
                    onClick={() => setMobileOpen(false)}
                    className={navLinkClass}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <MessageCircle size={15} />
                      Messages{unreadMessages > 0 ? ` (${unreadMessages})` : ""}
                    </span>
                  </NavLink>
                  <NavLink
                    to="/notifications"
                    onClick={() => setMobileOpen(false)}
                    className={navLinkClass}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Bell size={15} />
                      Notifications
                      {unreadNotifications > 0 ? ` (${unreadNotifications})` : ""}
                    </span>
                  </NavLink>
                </>
              )}
              {isAuthenticated && user?.role === "buyer" && (
                <>
                  <NavLink
                    to="/buyer/favorites"
                    onClick={() => setMobileOpen(false)}
                    className={navLinkClass}
                  >
                    Favorites
                  </NavLink>
                  <NavLink
                    to="/buyer/inquiries"
                    onClick={() => setMobileOpen(false)}
                    className={navLinkClass}
                  >
                    Inquiries
                  </NavLink>
                  <NavLink
                    to="/my-appointments"
                    onClick={() => setMobileOpen(false)}
                    className={navLinkClass}
                  >
                    My Appointments
                  </NavLink>
                  <NavLink
                    to="/buyer/preferences"
                    onClick={() => setMobileOpen(false)}
                    className={navLinkClass}
                  >
                    Preferences
                  </NavLink>
                </>
              )}
              {isAuthenticated && user?.role === "owner" && (
                <>
                  <NavLink
                    to="/owner/appointments"
                    onClick={() => setMobileOpen(false)}
                    className={navLinkClass}
                  >
                    Appointments
                  </NavLink>
                  <NavLink
                    to="/owner/availability"
                    onClick={() => setMobileOpen(false)}
                    className={navLinkClass}
                  >
                    Availability
                  </NavLink>
                </>
              )}
            </div>

            {!loading && (
              <div className="border-t border-slate-100 pt-3">
                {isAuthenticated ? (
                  <div className="space-y-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <UserCircle
                        size={20}
                        className="shrink-0 text-blue-700"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {user?.name}
                        </p>
                        <p className="text-xs capitalize text-slate-500">
                          {user?.role}
                        </p>
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      onClick={handleLogout}
                      className="w-full text-sm"
                    >
                      <LogOut size={15} />
                      Logout
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Link
                      to="/login"
                      onClick={() => setMobileOpen(false)}
                      className="flex-1"
                    >
                      <Button variant="outline" className="w-full text-sm">
                        Login
                      </Button>
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMobileOpen(false)}
                      className="flex-1"
                    >
                      <Button className="w-full text-sm">Register</Button>
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Container>
    </nav>
  );
};

export default Navbar;
