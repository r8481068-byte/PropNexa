import { useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Building2,
  Search,
  Scale,
  LayoutDashboard,
  Heart,
  Mail,
  Calendar,
  SlidersHorizontal,
  MessageCircle,
  Bell,
  Clock,
  Menu,
  X,
  PlusSquare,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  Plus,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import PropNexaLogo from "../common/PropNexaLogo";

const BUYER_NAV = [
  { label: "Properties", to: "/properties", icon: Search },
  { label: "Compare", to: "/compare", icon: Scale },
  { label: "Dashboard", to: "/buyer/dashboard", icon: LayoutDashboard },
  { label: "Favorites", to: "/buyer/favorites", icon: Heart },
  { label: "Inquiries", to: "/buyer/inquiries", icon: Mail },
  { label: "Visits", to: "/my-appointments", icon: Calendar },
  { label: "Preferences", to: "/buyer/preferences", icon: SlidersHorizontal },
  { label: "Chat", to: "/chat", icon: MessageCircle, badgeKey: "chat" },
  { label: "Notifications", to: "/notifications", icon: Bell, badgeKey: "notif" },
  { label: "Settings", to: "/buyer/settings", icon: Settings },
];

const OWNER_NAV = [
  { label: "Properties", to: "/properties", icon: Search },
  { label: "Dashboard", to: "/owner/dashboard", icon: LayoutDashboard, end: true },
  { label: "My Properties", to: "/owner/properties", icon: Building2 },
  { label: "Add Properties", to: "/owner/add-property", icon: PlusSquare },
  { label: "Compare Properties", to: "/compare", icon: Scale },
  { label: "Favorites", to: "/owner/favorites", icon: Heart },
  { label: "Inquiries", to: "/owner/inquiries", icon: Mail },
  { label: "Availability Management", to: "/owner/availability", icon: Clock },
  { label: "Appointments", to: "/owner/appointments", icon: Calendar },
  { label: "Chat", to: "/chat", icon: MessageCircle, badgeKey: "chat" },
  { label: "Notifications", to: "/notifications", icon: Bell, badgeKey: "notif" },
  { label: "Settings", to: "/owner/settings", icon: Settings },
];

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "O";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const RoleDashboardShell = ({ role = "buyer", children }) => {
  const { user, logout } = useAuth();
  const { unreadMessages, unreadNotifications } = useSocket();
  const navigate = useNavigate();
  const location = useLocation();
  const hideOwnerHeaderActions =
    location.pathname === "/owner/properties" ||
    location.pathname === "/owner/settings";

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const isOwner = role === "owner";
  const items = isOwner ? OWNER_NAV : BUYER_NAV;

  const handleLogout = async () => {
    try {
      await logout();
      setDrawerOpen(false);
      navigate("/login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const renderBadge = (badgeKey, compact = false) => {
    const val =
      badgeKey === "chat"
        ? unreadMessages
        : badgeKey === "notif"
          ? unreadNotifications
          : 0;
    if (!val || val <= 0) return null;
    if (compact) {
      return (
        <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#B59A70]" />
      );
    }
    return (
      <span className="ml-auto rounded-full bg-[#B59A70] px-2 py-0.5 text-[10px] font-bold text-white">
        {val > 99 ? "99+" : val}
      </span>
    );
  };

  const buildSidebarContent = (isDesktopCompact = false) => (
    <div className="flex h-full flex-col bg-[#F7F5F0] text-[#777777]">
      {/* Brand header */}
      <div
        className={`flex items-center border-b border-[#E9E5DE] py-4 ${
          isDesktopCompact ? "justify-center px-2" : "justify-between px-5"
        }`}
      >
        <Link to="/" className="flex items-center overflow-hidden">
          <PropNexaLogo
            tone="light"
            markSize={32}
            markOnly={isDesktopCompact}
            wordmarkClassName="text-lg"
          />
        </Link>

        {isOwner && !isDesktopCompact && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
            className="hidden rounded-lg p-1.5 text-[#777777] transition hover:bg-[#F2EEE6] hover:text-[#252525] lg:inline-flex"
          >
            <PanelLeftClose size={16} />
          </button>
        )}

        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close sidebar"
          className="rounded-lg p-1 text-[#777777] hover:bg-[#F2EEE6] lg:hidden"
        >
          <X size={18} />
        </button>
      </div>

      {/* Expand button when Owner desktop sidebar is collapsed */}
      {isOwner && isDesktopCompact && (
        <div className="hidden justify-center border-b border-[#E9E5DE] py-2 lg:flex">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="rounded-lg p-1.5 text-[#777777] transition hover:bg-[#F2EEE6] hover:text-[#252525]"
          >
            <PanelLeftOpen size={16} />
          </button>
        </div>
      )}

      {/* Nav links */}
      <nav
        aria-label={`${role} sidebar`}
        className="flex-1 space-y-1 overflow-y-auto px-3 py-4 pb-6"
      >
        {items.map(({ label, to, icon: Icon, end, badgeKey }) => (
          <NavLink
            key={`${role}-${to}`}
            to={to}
            end={end}
            title={isDesktopCompact ? label : undefined}
            onClick={() => setDrawerOpen(false)}
            className={({ isActive }) =>
              `relative flex items-center rounded-lg border-l-2 py-2.5 text-sm font-medium transition-all ${
                isDesktopCompact
                  ? "justify-center px-2"
                  : "gap-3 px-3.5"
              } ${
                isActive
                  ? "border-[#B59A70] bg-[#FFFFFF] text-[#252525] shadow-2xs"
                  : "border-transparent text-[#777777] hover:bg-[#F2EEE6] hover:text-[#252525]"
              }`
            }
          >
            <Icon size={17} className="shrink-0 text-[#B59A70]" />
            {!isDesktopCompact && <span className="truncate">{label}</span>}
            {renderBadge(badgeKey, isDesktopCompact)}
          </NavLink>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="lux-shell flex min-h-[calc(100vh-68px)] bg-[#FFFFFF]">
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-[#E9E5DE] transition-all duration-200 lg:block ${
          isOwner && collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        <div className="sticky top-[68px] h-[calc(100vh-68px)]">
          {buildSidebarContent(isOwner && collapsed)}
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[#252525]/35 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-10 w-64 border-r border-[#E9E5DE] shadow-xl">
            {buildSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="min-w-0 flex-1 bg-[#FFFFFF]">
        {/* Mobile menu strip (Buyer stays identical; Owner adds compact identity + Add action) */}
        {!isOwner ? (
          <div className="flex items-center gap-2 border-b border-[#E9E5DE] bg-[#F7F5F0] px-4 py-2.5 lg:hidden">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open dashboard menu"
              className="inline-flex items-center gap-2 rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#252525] hover:border-[#B59A70]"
            >
              <Menu size={15} className="text-[#B59A70]" />
              <span className="capitalize">{role} Menu</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E5DE] bg-[#F7F5F0]/80 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open owner menu"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-semibold text-[#252525] hover:border-[#B59A70] lg:hidden"
              >
                <Menu size={15} className="text-[#B59A70]" />
                <span>Menu</span>
              </button>

              <Link
                to="/owner/settings"
                className="flex min-w-0 items-center gap-2.5 rounded-lg transition hover:opacity-90"
              >
                {user?.profileImage?.url ? (
                  <img
                    src={user.profileImage.url}
                    alt={user?.name || "Owner"}
                    className="h-9 w-9 shrink-0 rounded-full border border-[#E9E5DE] object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E9E5DE] bg-[#F2EEE6] text-xs font-bold text-[#252525]">
                    {getInitials(user?.name)}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#252525]">
                    {user?.name || "Property Owner"}
                  </p>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#B59A70]">
                    Owner Workspace
                  </p>
                </div>
              </Link>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {!hideOwnerHeaderActions && (
                <>
                  <Link
                    to="/owner/add-property"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#252525] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#B59A70]"
                  >
                    <Plus size={14} />
                    <span className="hidden sm:inline">Add Property</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    title="Logout"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#252525] transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <LogOut size={14} />
                    <span className="hidden sm:inline">Logout</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {children}
      </div>
    </div>
  );
};

export default RoleDashboardShell;
