"use client";
import React, { useEffect, useState, useMemo, useCallback, createContext, useContext, useRef } from "react";
import {
  Routes,
  Route,
  NavLink,
  useNavigate,
  useParams,
  useLocation,
  Navigate,
} from "react-router-dom";
import {
  Activity,
  Users,
  FlaskConical,
  CalendarDays,
  FileText,
  LayoutDashboard,
  LogOut,
  Plus,
  Search,
  Bell,
  Download,
  ExternalLink,
  CheckCircle2,
  Clock3,
  Menu,
  X,
  Stethoscope,
  ShieldCheck,
  LockKeyhole,
  MessageCircle,
  Send,
  Sparkles,
  Bot,
  RotateCcw,
  MapPin,
  TrendingUp,
  CreditCard,
  DollarSign,
  IndianRupee,
  Printer,
  QrCode,
  Phone,
  UploadCloud,
  Check,
  Edit,
  Power,
  Trash2,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Star,
  Award,
  HeartPulse,
  Eye,
  Percent,
  Briefcase,
  FileCheck,
  Share2,
  User,
  Mail,
  Save,
} from "lucide-react";
import {
  LAB_INFO,
  TUBE_GUIDE,
  TEST_DEFAULTS,
  VERIFIED_REVIEWS,
  GALLERY_DATA,
  FAQ_DATA,
  SAAS_PLANS,
} from "./constants";

const API = (typeof process !== "undefined" && process.env?.NEXT_PUBLIC_API_URL) || "/api";
const PHONE_REGEX = /^\d{10}$/;
const ADDRESS_REGEX = /^\s*(\S+(?:\s+\S+){0,99})?\s*$/;
const countWords = (text) => (String(text || "").trim().match(/\S+/g) || []).length;
const sanitizePhone = (val) => String(val || "").replace(/\D/g, "").slice(0, 10);
const strictPhoneKeyDown = (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const allowed = ["Backspace", "Delete", "Tab", "Escape", "Enter", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"];
  if (allowed.includes(e.key)) return;
  if (!/^\d$/.test(e.key)) {
    e.preventDefault();
  }
};
const STATUS_LABELS = {
  REQUESTED: "Booking Received",
  CONFIRMED: "Confirmed",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  DRAFT: "Preparing",
  PROCESSING: "In Lab",
  SUBMITTED: "Under Review",
  VERIFIED: "Verified",
  PUBLISHED: "Ready",
};
const PAYMENT_LABELS = {
  PAID: "Paid",
  PENDING_COLLECTION: "Pay at Pickup",
  PENDING_PAYMENT: "Payment Pending",
  COD: "Cash on Pickup",
  ONLINE: "Online Payment",
};
const formatStatus = (s) => STATUS_LABELS[s] || s || "—";
const formatPayment = (s) => PAYMENT_LABELS[s] || s || "Pending";
const getQuickSlotValue = (daysAhead, hour, minute = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, minute, 0, 0);
  const tzOffset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 16);
};
const Ctx = createContext(null);
const useApp = () => useContext(Ctx);

// Lightweight in-memory Promise cache for public catalogue endpoints
let _cachedTestsPromise = null;
let _cachedPackagesPromise = null;
function fetchPublicTests() {
  if (!_cachedTestsPromise) {
    _cachedTestsPromise = fetch(API + "/public/tests")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => (Array.isArray(d) ? d : []))
      .catch(() => {
        _cachedTestsPromise = null;
        return [];
      });
  }
  return _cachedTestsPromise;
}
function fetchPublicPackages() {
  if (!_cachedPackagesPromise) {
    _cachedPackagesPromise = fetch(API + "/public/packages")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => (Array.isArray(d) ? d : []))
      .catch(() => {
        _cachedPackagesPromise = null;
        return [];
      });
  }
  return _cachedPackagesPromise;
}

// Authenticated invoice viewer/downloader (uses HttpOnly session cookie via credentials: "include")
async function openAuthenticatedInvoice(path) {
  try {
    let res = await fetch(API + path, {
      credentials: "include",
      headers: {
        Accept: path.includes("format=pdf") ? "application/pdf" : "text/html",
      },
    });
    if (res.status === 401) {
      const refreshed = await tryRefreshSession();
      if (refreshed) {
        res = await fetch(API + path, {
          credentials: "include",
          headers: {
            Accept: path.includes("format=pdf") ? "application/pdf" : "text/html",
          },
        });
      }
    }
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Unable to open invoice");
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) {
    alert(e.message || "Unable to open invoice");
  }
}

// Global React Error Boundary (prevents full white-screen crashes)
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error) {
    console.error("UI ErrorBoundary caught:", error);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, fontFamily: "system-ui, sans-serif", background: "#f8fafc" }}>
          <div style={{ maxWidth: 420, background: "#fff", borderRadius: 12, padding: 28, textAlign: "center", boxShadow: "0 4px 20px rgba(0,0,0,0.08)" }}>
            <h2 style={{ margin: "0 0 8px", color: "#0f2b46" }}>Something went wrong</h2>
            <p style={{ color: "#64748b", fontSize: 14, margin: "0 0 20px" }}>
              An unexpected display error occurred. Please reload the page to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{ background: "#087f8c", color: "#fff", border: "none", padding: "10px 20px", borderRadius: 8, fontWeight: 600, cursor: "pointer" }}
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

let _refreshInFlight = null;
async function tryRefreshSession() {
  if (!_refreshInFlight) {
    _refreshInFlight = fetch(API + "/auth/refresh", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    })
      .then((r) => r.ok)
      .catch(() => false)
      .finally(() => {
        _refreshInFlight = null;
      });
  }
  return _refreshInFlight;
}

const NO_REFRESH_PATHS = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
  "/auth/mfa/verify-login",
  "/auth/forgot-password",
  "/auth/reset-password",
]);

async function request(path, options = {}, _retried = false) {
  const res = await fetch(API + path, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...(options.headers || {}),
    },
  });
  if (res.status === 401 && !_retried && !NO_REFRESH_PATHS.has(path)) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return request(path, options, true);
    }
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

// ----------------------------------------------------
// Minimal Reusable Circular Loader
// ----------------------------------------------------
function CircularLoader({ fullScreen = false, size = 34, label = "" }) {
  return (
    <div
      className={fullScreen ? "lc-loader-screen" : "lc-loader-inline"}
      role="status"
      aria-label={label || "Loading"}
    >
      <span
        className="lc-spinner"
        style={size !== 34 ? { width: size, height: size } : undefined}
      />
      {label ? <span className="lc-loader-label">{label}</span> : null}
    </div>
  );
}

// ----------------------------------------------------
// Main App Component & Routing Shell
// ----------------------------------------------------
function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [menu, setMenu] = useState(false);
  const [saasModalOpen, setSaasModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  // Restore & verify session token on startup (tries refresh if access expired)
  useEffect(() => {
    localStorage.removeItem("labcare_token");
    localStorage.removeItem("labcare_user");
    let active = true;
    const protectedOnlyPaths = new Set([
      "/dashboard",
      "/patients",
      "/tests",
      "/appointments",
      "/reports",
    ]);

    request("/auth/me")
      .then((me) => {
        if (!active) return;
        if (me?.id) {
          setUser(me);
          setToken("cookie-session");
          if (location.pathname === "/login" || location.pathname === "/dashboard") {
            navigate("/", { replace: true });
          }
        } else {
          setUser(null);
          setToken(null);
          if (protectedOnlyPaths.has(location.pathname)) {
            navigate("/", { replace: true });
          }
        }
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
        setToken(null);
        if (protectedOnlyPaths.has(location.pathname)) {
          navigate("/", { replace: true });
        }
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateUser = useCallback((nextUser) => {
    setUser((prev) => ({ ...prev, ...nextUser }));
  }, []);

  const login = useCallback((data) => {
    setToken("cookie-session");
    setUser(data.user);
    navigate("/");
  }, [navigate]);

  const logout = useCallback(() => {
    fetch(API + "/auth/logout", {
      method: "POST",
      credentials: "include",
    }).catch(() => { });
    localStorage.removeItem("labcare_token");
    localStorage.removeItem("labcare_user");
    setToken(null);
    setUser(null);
    setNotifications([]);
  }, []);

  const openSaasModal = useCallback(() => setSaasModalOpen(true), []);
  const openProfileModal = useCallback(() => setProfileModalOpen(true), []);

  useEffect(() => {
    if (!token || user?.role !== "ADMIN") {
      setNotifications([]);
      return;
    }
    let active = true;
    let timerId = null;
    let delayMs = 15000;

    const scheduleNext = () => {
      if (!active) return;
      timerId = window.setTimeout(poll, delayMs);
    };

    const poll = () => {
      if (!active) return;
      if (document.hidden) {
        scheduleNext();
        return;
      }
      request("/notifications")
        .then((items) => {
          if (active) {
            setNotifications(Array.isArray(items) ? items : []);
            delayMs = 15000;
          }
        })
        .catch((error) => {
          console.error("Unable to load notifications:", error);
          delayMs = Math.min(delayMs * 2, 120000);
        })
        .finally(scheduleNext);
    };

    const onVisibilityChange = () => {
      if (!document.hidden && active) {
        if (timerId) window.clearTimeout(timerId);
        delayMs = 15000;
        poll();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    poll();
    return () => {
      active = false;
      if (timerId) window.clearTimeout(timerId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [token, user?.role]);

  async function openNotification(item) {
    try {
      if (!item.readAt) {
        await request(`/notifications/${item.id}/read`, { method: "PATCH" });
        setNotifications((current) =>
          current.map((n) =>
            n.id === item.id ? { ...n, readAt: new Date().toISOString() } : n,
          ),
        );
      }
      setNotificationsOpen(false);
      navigate("/appointments");
    } catch (e) {
      console.error(e);
    }
  }

  const unreadCount = notifications.filter((item) => !item.readAt).length;
  const isStaffWorkspace = Boolean(token && user?.role !== "PATIENT");

  const contextValue = useMemo(
    () => ({
      user,
      token,
      login,
      logout,
      updateUser,
      openSaasModal,
      openProfileModal,
    }),
    [user, token, login, logout, updateUser, openSaasModal, openProfileModal],
  );

  if (authChecking) {
    return <CircularLoader fullScreen />;
  }

  return (
    <Ctx.Provider value={contextValue}>
      {/* Floating WhatsApp Quick Connect Button (Public Marketing Pages Only) */}
      {!token && location.pathname !== "/login" && (
        <a
          href={`https://wa.me/${LAB_INFO.phoneClean}?text=Hello%20${encodeURIComponent(LAB_INFO.name)}%2C%20I%20want%20to%20book%20a%20blood%20test%20%2F%20health%20checkup.`}
          target="_blank"
          rel="noopener noreferrer"
          className="floating-whatsapp-btn"
          title="Chat with our diagnostic care team on WhatsApp"
        >
          <span className="floating-whatsapp-pulse">
            <MessageCircle size={20} />
          </span>
          <span>Book on WhatsApp</span>
        </a>
      )}

      {/* Floating Book Test Button (Public Marketing Pages Only) */}
      {!token && location.pathname !== "/login" && (
        <button
          className="floating-book-test"
          onClick={() => navigate("/book")}
          title="Book Home Collection or Lab Visit"
        >
          Book a Test →
        </button>
      )}

      {/* B2B SaaS Software Sales Pricing Modal */}
      {saasModalOpen && <SaasPricingModal close={() => setSaasModalOpen(false)} />}

      {/* Global Profile & Account Settings Modal */}
      {profileModalOpen && (
        <ProfileModal
          close={() => setProfileModalOpen(false)}
          user={user}
          onUpdate={updateUser}
        />
      )}

      <Routes>
        <Route path="/report/:token" element={<PublicReport />} />
        <Route path="/book" element={<PublicBooking />} />
        <Route path="/upload-prescription" element={<Navigate to="/book" replace />} />
        <Route path="/pricing" element={<SaasPricingPage />} />
        <Route path="/saas" element={<SaasPricingPage />} />
        <Route path="/tests-packages" element={<PublicInfoPage page="tests" />} />
        <Route path="/timeline" element={<PublicInfoPage page="timeline" />} />
        <Route path="/offers" element={<PublicInfoPage page="offers" />} />
        <Route path="/gallery" element={<PublicInfoPage page="gallery" />} />
        <Route path="/about" element={<PublicInfoPage page="about" />} />
        <Route path="/why-us" element={<PublicInfoPage page="why" />} />
        <Route path="/map" element={<PublicInfoPage page="map" />} />
        <Route path="/contact" element={<PublicInfoPage page="contact" />} />
        <Route path="/faq" element={<PublicInfoPage page="faq" />} />
        <Route path="/reviews" element={<PublicInfoPage page="reviews" />} />
        <Route path="/hours" element={<PublicInfoPage page="hours" />} />
        <Route path="/payments" element={<PublicInfoPage page="payments" />} />
        <Route path="/login" element={<Login onLogin={login} token={token} />} />
        <Route path="/dashboard" element={token ? <Navigate to="/" replace /> : <Navigate to="/login" replace />} />

        <Route
          path="*"
          element={
            token && user?.role === "PATIENT" ? (
              <PatientPortal />
            ) : token ? (
              <div className="shell">
                {menu && (
                  <div
                    style={{
                      position: "fixed",
                      inset: 0,
                      background: "rgba(15, 23, 42, 0.55)",
                      backdropFilter: "blur(2px)",
                      WebkitBackdropFilter: "blur(2px)",
                      zIndex: 90,
                    }}
                    onClick={() => setMenu(false)}
                  />
                )}
                <aside className={menu ? "sidebar open" : "sidebar"}>
                  <div className="brand">
                    <button
                      className="brandmark"
                      onClick={() => {
                        navigate("/");
                        setMenu(false);
                      }}
                      title="Go to dashboard"
                    >
                      <Activity />
                    </button>
                    <div>
                      <b>{LAB_INFO.name}</b>
                      <small>LAB WORKSPACE</small>
                    </div>
                    <button className="mobile-close" onClick={() => setMenu(false)}>
                      <X />
                    </button>
                  </div>

                  <div className="nav-caption">LAB OPERATIONS</div>
                  <NavLink end to="/" onClick={() => setMenu(false)}>
                    <LayoutDashboard />
                    Dashboard
                  </NavLink>
                  {user?.role === "ADMIN" && (
                    <>
                      <NavLink to="/patients" onClick={() => setMenu(false)}>
                        <Users />
                        Patients
                      </NavLink>
                      <NavLink to="/tests" onClick={() => setMenu(false)}>
                        <FlaskConical />
                        Tests & Packages
                      </NavLink>
                    </>
                  )}
                  <NavLink to="/appointments" onClick={() => setMenu(false)}>
                    <CalendarDays />
                    Appointments
                  </NavLink>
                  <NavLink to="/reports" onClick={() => setMenu(false)}>
                    <FileText />
                    Reports & Results
                  </NavLink>

                  <div className="side-bottom">
                    <div className="lab-tip">
                      <Stethoscope />
                      <b>Clinical Excellence</b>
                      <p>
                        Verify internal quality controls before authorizing diagnostic results.
                      </p>
                    </div>
                    <div className="userbox">
                      <div
                        className="avatar"
                        onClick={() => setProfileModalOpen(true)}
                        style={{ cursor: "pointer" }}
                        title="Click to edit profile"
                      >
                        {user?.name?.slice(0, 1) || "A"}
                      </div>
                      <div
                        style={{ minWidth: 0, flex: 1, cursor: "pointer", overflow: "hidden" }}
                        onClick={() => setProfileModalOpen(true)}
                        title="Click to edit profile & account details"
                      >
                        <b style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {user?.name || "Administrator"}
                        </b>
                        <span className={`user-role-badge ${user?.role === "ADMIN" ? "admin" : "tech"}`}>
                          {user?.role === "ADMIN" ? "Administrator" : "Lab Technician"}
                        </span>
                      </div>
                      <div className="userbox-actions">
                        <button
                          type="button"
                          onClick={() => setProfileModalOpen(true)}
                          title="Edit Profile Settings"
                        >
                          <Edit size={14} />
                        </button>
                        <button
                          type="button"
                          className="logout"
                          onClick={logout}
                          title="Sign out of workspace"
                        >
                          <LogOut size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                </aside>

                <main className="main">
                  <header className="topbar">
                    <button className="mobile-menu" onClick={() => setMenu(true)}>
                      <Menu />
                    </button>
                    <div className="crumb">
                      <span>{LAB_INFO.name}</span>
                      <span>/</span>
                      <b>
                        {location.pathname === "/" || location.pathname === "/dashboard"
                          ? "Command Centre"
                          : location.pathname === "/appointments"
                            ? "Appointments & Scheduling"
                            : location.pathname === "/reports"
                              ? "Reports & Results"
                              : location.pathname === "/tests"
                                ? "Tests & Health Packages"
                                : location.pathname === "/patients"
                                  ? "Patient Directory"
                                  : location.pathname.slice(1)}
                      </b>
                    </div>
                    <div className="topright">
                      <span className="live">
                        <i /> API connected
                      </span>
                      {user?.role === "ADMIN" && (
                        <>
                          <button
                            className="notification-btn"
                            onClick={() => setNotificationsOpen(!notificationsOpen)}
                            title="Notifications"
                            style={{ position: "relative" }}
                          >
                            <Bell size={18} />
                            {unreadCount > 0 && (
                              <span
                                style={{
                                  position: "absolute",
                                  top: -5,
                                  right: -5,
                                  minWidth: 17,
                                  height: 17,
                                  borderRadius: 20,
                                  background: "#dc5252",
                                  color: "white",
                                  fontSize: 10,
                                  display: "grid",
                                  placeItems: "center",
                                  padding: "0 4px",
                                }}
                              >
                                {unreadCount > 9 ? "9+" : unreadCount}
                              </span>
                            )}
                          </button>
                          {notificationsOpen && (
                            <div
                              className="notification-panel"
                              style={{
                                position: "absolute",
                                right: 24,
                                top: 68,
                                zIndex: 30,
                                width: 340,
                                maxWidth: "calc(100vw - 32px)",
                                maxHeight: 420,
                                overflowY: "auto",
                                background: "white",
                                border: "1px solid #e5eaf0",
                                borderRadius: 12,
                                boxShadow: "0 12px 32px rgba(20,35,55,.16)",
                                padding: 16,
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  marginBottom: 12,
                                }}
                              >
                                <h3 style={{ margin: 0 }}>Notifications</h3>
                                <span style={{ fontSize: 12, color: "#667085" }}>
                                  {unreadCount} unread
                                </span>
                              </div>
                              {notifications.length === 0 ? (
                                <p style={{ color: "#667085", fontSize: 13 }}>
                                  No notifications yet.
                                </p>
                              ) : (
                                notifications.map((item) => (
                                  <button
                                    key={item.id}
                                    onClick={() => openNotification(item)}
                                    style={{
                                      display: "block",
                                      width: "100%",
                                      textAlign: "left",
                                      border: 0,
                                      borderTop: "1px solid #edf0f4",
                                      background: item.readAt ? "white" : "#f2f8ff",
                                      padding: "12px 8px",
                                      cursor: "pointer",
                                      color: "#172b3a",
                                    }}
                                  >
                                    <b style={{ fontSize: 13 }}>{item.title}</b>
                                    <div style={{ fontSize: 12, marginTop: 4 }}>
                                      {item.message}
                                    </div>
                                    <small style={{ color: "#7b8794" }}>
                                      {new Date(item.createdAt).toLocaleString()}
                                    </small>
                                  </button>
                                ))
                              )}
                            </div>
                          )}
                        </>
                      )}
                      {/* Top-Right User Avatar Logo */}
                      <div style={{ position: "relative" }}>
                        <button
                          type="button"
                          onClick={() => setUserMenuOpen(!userMenuOpen)}
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: "50%",
                            background: "#087f8c",
                            color: "#ffffff",
                            border: "2px solid #ffffff",
                            boxShadow: "0 2px 8px rgba(8, 127, 140, 0.28)",
                            cursor: "pointer",
                            padding: 0,
                            display: "grid",
                            placeItems: "center",
                            fontSize: 14,
                            fontWeight: 750,
                            transition: "all 0.15s ease",
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.transform = "scale(1.06)";
                            e.currentTarget.style.boxShadow = "0 4px 12px rgba(8, 127, 140, 0.4)";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.transform = "scale(1)";
                            e.currentTarget.style.boxShadow = "0 2px 8px rgba(8, 127, 140, 0.28)";
                          }}
                          title={`Logged in as ${user?.name || "Administrator"} — Click for Profile`}
                        >
                          {(user?.name || "A").slice(0, 1).toUpperCase()}
                        </button>

                        {userMenuOpen && (
                          <>
                            <div
                              style={{ position: "fixed", inset: 0, zIndex: 998 }}
                              onClick={() => setUserMenuOpen(false)}
                            />
                            <div
                              style={{
                                position: "absolute",
                                right: 0,
                                top: "calc(100% + 8px)",
                                width: 240,
                                background: "#ffffff",
                                borderRadius: 14,
                                border: "1px solid #e2e8f0",
                                boxShadow: "0 12px 30px rgba(15, 23, 42, 0.16)",
                                zIndex: 999,
                                overflow: "hidden",
                                padding: "6px",
                              }}
                            >
                              <div style={{ padding: "10px 12px", borderBottom: "1px solid #f1f5f9" }}>
                                <b style={{ fontSize: 13, color: "#0f2b46", display: "block" }}>{user?.name}</b>
                                <span style={{ fontSize: 11, color: "#64748b", display: "block" }}>{user?.email}</span>
                                <span
                                  style={{
                                    display: "inline-block",
                                    marginTop: 6,
                                    fontSize: 10,
                                    fontWeight: 700,
                                    color: "#087f8c",
                                    background: "#e6f6f7",
                                    padding: "2px 8px",
                                    borderRadius: 10,
                                  }}
                                >
                                  {user?.role === "ADMIN" ? "Administrator" : "Lab Technician"}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setUserMenuOpen(false);
                                  setProfileModalOpen(true);
                                }}
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 10,
                                  width: "100%",
                                  padding: "10px 12px",
                                  borderRadius: 8,
                                  border: "none",
                                  background: "transparent",
                                  color: "#0f2b46",
                                  fontSize: 13,
                                  fontWeight: 600,
                                  cursor: "pointer",
                                  textAlign: "left",
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.background = "#f1f5f9")}
                                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                              >
                                <User size={15} color="#087f8c" />
                                My Profile &amp; Settings
                              </button>
                              <div style={{ height: 1, background: "#f1f5f9", margin: "4px 0" }} />
                              <button
                                type="button"
                                onClick={() => {
                                  setUserMenuOpen(false);
                                  logout();
                                }}
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 10,
                                  width: "100%",
                                  padding: "10px 12px",
                                  borderRadius: 8,
                                  border: "none",
                                  background: "transparent",
                                  color: "#dc2626",
                                  fontSize: 13,
                                  fontWeight: 600,
                                  cursor: "pointer",
                                  textAlign: "left",
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.background = "#fef2f2")}
                                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                              >
                                <LogOut size={15} color="#dc2626" />
                                Sign Out
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </header>

                  <div className="page">
                    <Routes>
                      <Route path="/" element={<Dashboard />} />
                      <Route path="/dashboard" element={<Dashboard />} />
                      <Route path="/patients" element={<Patients />} />
                      <Route path="/tests" element={<Tests />} />
                      <Route path="/appointments" element={<Appointments />} />
                      <Route path="/reports" element={<Reports />} />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                    <footer>
                      {LAB_INFO.fullName} · {LAB_INFO.regNo} · GSTIN: {LAB_INFO.gstin}
                    </footer>
                  </div>
                </main>
              </div>
            ) : (
              <HomePage />
            )
          }
        />
      </Routes>
    </Ctx.Provider>
  );
}

// ----------------------------------------------------
// Public Footer Component
// ----------------------------------------------------
function SiteFooter() {
  const { openSaasModal } = useApp() || {};
  return (
    <footer className="home-footer" id="contact">
      <div className="home-container">
        <div className="home-footer-grid">
          <div className="footer-brand">
            <a className="home-logo footer-logo" href="/">
              <span className="home-logo-icon">
                <Activity size={25} />
              </span>
              <span>
                <strong>{LAB_INFO.name}</strong>
                <small>DIAGNOSTIC & RESEARCH CENTRE</small>
              </span>
            </a>
            <p>
              Your trusted partner for gold-standard diagnostic care in Haryana.
              Certified home sample collection, fully automated clinical analyzers,
              and tamper-proof QR-verified digital reports.
            </p>
            <div className="footer-brand-tag">
              ✓ NABL ISO 15189:2012 Compliant · ICMR Approved
            </div>
          </div>

          <div className="footer-column">
            <h4>Quick Links</h4>
            <a href="/">Home</a>
            <a href="/tests-packages">Tests &amp; Packages</a>
            <a href="/offers">Health Packages &amp; Offers</a>
            <a href="/about">About Our Centre</a>
            <a href="/why-us">Why Doctors Trust Us</a>
            <a href="/reviews">Patient Reviews (4.9★)</a>
          </div>

          <div className="footer-column">
            <h4>Patient Services</h4>
            <a href="/book">Book Home Collection</a>
            <a href="/tests-packages">Diagnostic Tests Directory</a>
            <a href="/offers">Curated Health Packages</a>
            <a href="/login">Patient Report Portal</a>
            <a href="/hours">Centre Timings &amp; Cutoffs</a>
            <a href="/payments">Payment Methods &amp; GST Bill</a>
            <a href="/faq">Frequently Asked Questions</a>
          </div>

          <div className="footer-column footer-contact">
            <h4>Direct Assistance</h4>
            <p style={{ margin: "0 0 10px", fontSize: 13, color: "#cbd5e1" }}>
              {LAB_INFO.address}
            </p>
            <p style={{ margin: "0 0 6px" }}>
              <a href={`tel:${LAB_INFO.phoneClean}`} style={{ color: "#38bdf8", fontWeight: 700 }}>
                📞 {LAB_INFO.phone}
              </a>
            </p>
            <p style={{ margin: "0 0 14px" }}>
              <a
                href={`https://wa.me/${LAB_INFO.phoneClean}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "#4ade80", fontWeight: 700 }}
              >
                💬 Chat on WhatsApp
              </a>
            </p>
            <button
              onClick={openSaasModal}
              style={{
                background: "rgba(56, 189, 248, 0.15)",
                color: "#38bdf8",
                border: "1px solid #38bdf8",
                padding: "8px 14px",
                borderRadius: "8px",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              ⚡ For Lab Owners (Software Pricing)
            </button>
          </div>
        </div>

        <div className="home-footer-bottom">
          <span>
            © {new Date().getFullYear()} {LAB_INFO.fullName}. All rights reserved. GSTIN: {LAB_INFO.gstin}
          </span>
          <span>
            Reg No: {LAB_INFO.regNo} · Designed for Clinical Excellence
          </span>
        </div>
      </div>
    </footer>
  );
}

// ----------------------------------------------------
// Public Home Page (High-Converting & Commercial Grade)
// ----------------------------------------------------
function HomePage() {
  const navigate = useNavigate();
  const { user, token, openSaasModal } = useApp() || {};
  const [tests, setTests] = useState([]);
  const [packages, setPackages] = useState([]);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [loadingTests, setLoadingTests] = useState(true);
  const [loadingPackages, setLoadingPackages] = useState(true);
  const [showAllTests, setShowAllTests] = useState(false);

  const categories = [
    "All",
    "Hematology",
    "Biochemistry",
    "Diabetes",
    "Endocrinology",
    "Serology",
    "Clinical Pathology",
  ];

  useEffect(() => {
    // Load tests (cached)
    fetchPublicTests()
      .then((items) => setTests(items))
      .finally(() => setLoadingTests(false));

    // Load curated packages (cached)
    fetchPublicPackages()
      .then((pkgs) => setPackages(pkgs))
      .finally(() => setLoadingPackages(false));
  }, []);

  const filteredTests = tests.filter((test) => {
    const matchesQuery = `${test.name || ""} ${test.category || ""} ${test.code || ""}`
      .toLowerCase()
      .includes(query.toLowerCase());
    const matchesCategory =
      selectedCategory === "All" ||
      (test.category || "").toLowerCase() === selectedCategory.toLowerCase();
    return matchesQuery && matchesCategory;
  });

  return (
    <div className="public-home">
      {/* Top Trust Ribbon */}
      <div className="home-trust-ribbon">
        <div className="home-container home-trust-ribbon-inner">
          <div className="trust-badges-inline">
            <span className="trust-badge-item">
              <Award size={14} color="#38bdf8" /> NABL ISO 15189:2012 Standards
            </span>
            <span className="trust-badge-item">
              <ShieldCheck size={14} color="#4ade80" /> ICMR Approved
            </span>
            <span className="trust-badge-item">
              <Clock3 size={14} color="#facc15" /> Home Sample Collection from 6:30 AM
            </span>
          </div>
          <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <a href={`tel:${LAB_INFO.phoneClean}`} style={{ color: "#fff", fontWeight: 700 }}>
              📞 Helpline: {LAB_INFO.phone}
            </a>
            <button
              onClick={openSaasModal}
              style={{
                background: "transparent",
                border: "1px solid #38bdf8",
                color: "#38bdf8",
                borderRadius: 4,
                padding: "2px 8px",
                fontSize: 11,
                cursor: "pointer",
                fontWeight: 700,
              }}
            >
              Software for Labs ↗
            </button>
          </div>
        </div>
      </div>

      {/* Main Navigation */}
      <header className="home-header">
        <div className="home-container home-nav">
          <a className="home-logo" href="/">
            <span className="home-logo-icon">
              <Activity size={25} />
            </span>
            <span>
              <strong>{LAB_INFO.name}</strong>
              <small>DIAGNOSTIC &amp; RESEARCH CENTRE</small>
            </span>
          </a>

          <nav className="home-links">
            <a href="/" className="active">Home</a>
            <a href="/tests-packages">Tests Menu</a>
            <a href="/offers">Health Packages</a>
            <a href="/why-us">Why Choose Us</a>
            <a href="/about">About Us</a>
            <a href="/hours">Timings</a>
            <a href="/contact">Contact</a>
          </nav>

          <div className="home-nav-actions">
            {token && user?.role !== "PATIENT" ? (
              <button className="home-login" onClick={() => navigate("/")}>
                Staff Dashboard →
              </button>
            ) : token && user?.role === "PATIENT" ? (
              <button className="home-login" onClick={() => navigate("/")}>
                My Portal →
              </button>
            ) : (
              <button className="home-login" onClick={() => navigate("/login")}>
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="home-hero" id="home">
          <div className="home-container home-hero-grid">
            <div className="home-hero-copy">
              <div className="home-kicker">
                <span /> TRUSTED MEDICAL DIAGNOSTICS IN JIND
              </div>
              <h1>
                Accurate Healthcare Begins With <em>The Right Diagnosis.</em>
              </h1>
              <p>
                Experience hospital-grade pathology with certified home sample collection,
                fully automated Sysmex &amp; Beckman analyzers, and instant QR-verified reports
                delivered right to your WhatsApp.
              </p>

              <div className="home-hero-actions">
                <button className="home-primary" onClick={() => navigate("/book")}>
                  Book Home Collection <span>→</span>
                </button>
                <button className="home-outline" onClick={() => navigate("/tests-packages")}>
                  Explore Tests &amp; Packages <span>→</span>
                </button>
              </div>

              <div className="home-trust-row">
                <span>
                  <CheckCircle2 size={16} /> Free Home Pickup
                </span>
                <span>
                  <CheckCircle2 size={16} /> Same-Day Evening Reports
                </span>
                <span>
                  <CheckCircle2 size={16} /> Dr. Verified Accuracy
                </span>
              </div>
            </div>

            {/* Visual Diagnostics Art */}
            <div className="home-hero-art" aria-label="Diagnostic illustration">
              <div className="hero-orbit orbit-one" />
              <div className="hero-orbit orbit-two" />
              <div className="hero-cross cross-one">+</div>
              <div className="hero-cross cross-two">+</div>

              <div className="hero-med-card">
                <div className="hero-med-top">
                  <span className="hero-med-icon">
                    <FlaskConical size={23} />
                  </span>
                  <span className="hero-live-dot">● NABL CALIBRATED</span>
                </div>
                <div className="hero-report-title">Precision Clinical Testing</div>
                <div className="hero-report-sub">
                  Internal Quality Controls validated daily against CMC Vellore standards.
                </div>
                <div className="hero-chart">
                  <span /><span /><span /><span /><span /><span /><span /><span /><span /><span /><span /><span />
                </div>
                <div className="hero-med-footer">
                  <span>CONSULTANT PATHOLOGIST</span>
                  <strong>{LAB_INFO.pathologist}</strong>
                </div>
              </div>

              <div className="hero-float-card">
                <span>
                  <FileText size={18} />
                </span>
                <div>
                  <b>WhatsApp &amp; PDF Reports</b>
                  <small>QR Verified · PIN Protected</small>
                </div>
              </div>
              <div className="hero-float-badge">
                <Activity size={18} />
              </div>
            </div>
          </div>
          <div className="home-hero-wave" />
        </section>

        {/* Quick Service Strip */}
        <section className="home-quick-strip">
          <div className="home-container home-quick-grid">
            <button onClick={() => navigate("/book")}>
              <span>
                <CalendarDays />
              </span>
              <div>
                <b>Book Home Collection</b>
                <small>6:30 AM to 8:30 PM doorstep service</small>
              </div>
              <i>→</i>
            </button>
            <button onClick={() => navigate("/tests-packages")}>
              <span>
                <FlaskConical />
              </span>
              <div>
                <b>Test Directory</b>
                <small>75+ accredited blood &amp; urine tests</small>
              </div>
              <i>→</i>
            </button>
            <button onClick={() => navigate("/offers")}>
              <span>
                <HeartPulse />
              </span>
              <div>
                <b>Full Body Checkups</b>
                <small>Curated packages save up to 64%</small>
              </div>
              <i>→</i>
            </button>
            <button onClick={() => navigate("/login")}>
              <span>
                <FileCheck />
              </span>
              <div>
                <b>Download Reports</b>
                <small>Sign in to view &amp; print PDF</small>
              </div>
              <i>→</i>
            </button>
          </div>
        </section>


        {/* Popular Health Checkup Packages Section */}
        <section className="packages-section" id="packages">
          <div className="home-container">
            <div className="home-section-heading centered">
              <div>
                <div className="home-kicker">CURATED HEALTH PACKAGES</div>
                <h2>Preventive Health Checkups</h2>
                <p>
                  Comprehensive screening packages designed for every age group and lifestyle, offering maximum diagnostic value and massive savings.
                </p>
              </div>
            </div>

            {loadingPackages ? (
              <CircularLoader size={28} />
            ) : (
              <div className="packages-grid">
                {packages.map((pkg, idx) => (
                  <article
                    key={pkg.id}
                    className={`package-card ${idx === 3 || pkg.badge === "MOST POPULAR" ? "highlight" : ""}`}
                  >
                    <span className="package-badge">{pkg.badge || "RECOMMENDED"}</span>
                    <div className="package-header">
                      <h3>{pkg.name}</h3>
                      <p className="package-tagline">{pkg.tagline}</p>
                    </div>

                    <div className="package-price-row">
                      <span className="package-price-current">₹{pkg.price}</span>
                      {pkg.originalPrice && (
                        <span className="package-price-orig">₹{pkg.originalPrice}</span>
                      )}
                      {pkg.savingPercent && (
                        <span className="package-save-pill">Save {pkg.savingPercent}%</span>
                      )}
                    </div>

                    <div className="package-meta-row">
                      <span className="package-meta-item">
                        <Clock3 size={13} /> {pkg.turnaroundHours}h Report
                      </span>
                      <span className="package-meta-item">
                        <FlaskConical size={13} /> {pkg.sampleType}
                      </span>
                    </div>

                    <div className="package-tests-list">
                      <div className="package-tests-title">Includes Essential Tests:</div>
                      <div className="package-tests-tags">
                        {(pkg.testsIncluded || []).slice(0, 5).map((t, i) => (
                          <span key={i} className="package-test-pill">
                            ✓ {t}
                          </span>
                        ))}
                        {(pkg.testsIncluded || []).length > 5 && (
                          <span className="package-test-pill" style={{ color: "#087f8c", fontWeight: 700 }}>
                            +{(pkg.testsIncluded || []).length - 5} more parameters
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      className="package-book-btn"
                      onClick={() => navigate("/book", { state: { packageId: pkg.id } })}
                    >
                      Book This Package <span>→</span>
                    </button>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Test Catalogue & Live Explorer */}
        <section className="home-section home-tests" id="tests">
          <div className="home-container">
            <div className="home-section-heading">
              <div>
                <div className="home-kicker">DIAGNOSTIC TEST CATALOGUE</div>
                <h2>Explore 75+ Laboratory Tests</h2>
                <p>Search any blood test or profile with transparent, standardized rates.</p>
              </div>
              <button className="home-text-link" onClick={() => navigate("/book")}>
                Book a test online <span>→</span>
              </button>
            </div>

            {/* Search Input */}
            <div className="home-test-search">
              <Search size={18} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by test name (e.g. CBC, Sugar, Thyroid, LFT, Vitamin D)..."
              />
              <span>{filteredTests.length} tests found</span>
            </div>

            {/* Category Filter Bar */}
            <div className="category-filter-bar">
              {categories.map((cat) => (
                <button
                  key={cat}
                  className={`category-filter-btn ${selectedCategory === cat ? "active" : ""}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat === "All" ? "All Categories" : cat}
                </button>
              ))}
            </div>

            {loadingTests ? (
              <CircularLoader size={28} />
            ) : filteredTests.length ? (
              <div className="home-test-grid">
                {filteredTests
                  .slice(0, showAllTests ? filteredTests.length : 6)
                  .map((test) => (
                    <article className="home-test-card" key={test.id}>
                      <div className="home-test-icon">
                        <FlaskConical size={21} />
                      </div>
                      <div className="home-test-category">
                        {test.category || "LABORATORY TEST"} · {test.code}
                      </div>
                      <h3>{test.name}</h3>
                      <p>
                        {test.sampleType ? `Sample: ${test.sampleType}` : "Blood test"}
                        {test.turnaroundHours ? ` · ${test.turnaroundHours}h TAT` : ""}
                        {test.preparation ? ` · ${test.preparation}` : ""}
                      </p>
                      <div className="home-test-bottom">
                        <strong>₹{Number(test.price || 0).toFixed(2)}</strong>
                        <button onClick={() => navigate("/book")}>
                          Book now →
                        </button>
                      </div>
                    </article>
                  ))}
              </div>
            ) : (
              <div className="home-empty">
                {query
                  ? `No tests match "${query}". Try searching for CBC, Sugar, Thyroid, or Vitamin.`
                  : "Tests are being updated by laboratory administration."}
              </div>
            )}

            {filteredTests.length > 6 && (
              <div className="home-centered">
                <button
                  className="home-outline"
                  type="button"
                  onClick={() => setShowAllTests((c) => !c)}
                >
                  {showAllTests ? "Show fewer tests" : `View all ${filteredTests.length} tests & book`}
                </button>
              </div>
            )}
          </div>
        </section>

        {/* How It Works Section */}
        <section className="home-section" style={{ background: "#ffffff" }}>
          <div className="home-container">
            <div className="home-section-heading centered">
              <div>
                <div className="home-kicker">SIMPLE &amp; CONVENIENT</div>
                <h2>How Diagnostic Care Works</h2>
                <p>From sample collection to verified digital report in 4 straightforward steps.</p>
              </div>
            </div>

            <div className="home-benefit-grid">
              <article>
                <span style={{ background: "#e0f2fe", color: "#0284c7" }}>
                  <CalendarDays />
                </span>
                <h3>1. Book in 60 Seconds</h3>
                <p>
                  Select your required tests or health packages online. Choose free home collection or a centre visit.
                </p>
              </article>
              <article>
                <span style={{ background: "#fef3c7", color: "#d97706" }}>
                  <Stethoscope />
                </span>
                <h3>2. Certified Phlebotomy</h3>
                <p>
                  A trained technician arrives at your doorstep on time, using sterile, single-use vacuum collection tubes for a painless draw.
                </p>
              </article>
              <article>
                <span style={{ background: "#dcfce7", color: "#16a34a" }}>
                  <Activity />
                </span>
                <h3>3. Automated Testing</h3>
                <p>
                  Samples are processed on calibrated Sysmex and Beckman analyzers with dual-level internal quality control checks.
                </p>
              </article>
              <article>
                <span style={{ background: "#f3e8ff", color: "#9333ea" }}>
                  <FileText />
                </span>
                <h3>4. WhatsApp &amp; PDF Report</h3>
                <p>
                  Receive your verified digital PDF report directly on WhatsApp and in your Patient Portal, authenticated by our Consultant Pathologist.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Consultant Pathologist & Quality Assurance */}
        <section className="home-about-section" id="about">
          <div className="home-container home-about-grid">
            <div className="home-about-visual">
              <div className="about-visual-main">
                <div className="about-big-icon">
                  <Activity size={48} />
                </div>
                <div className="about-visual-caption">
                  <b>{LAB_INFO.pathologist}</b>
                  <span>{LAB_INFO.pathologistReg}</span>
                </div>
              </div>
              <div className="about-stamp">
                <ShieldCheck size={25} />
                <b>
                  NABL
                  <br />
                  Quality
                </b>
              </div>
            </div>
            <div className="home-about-copy">
              <div className="home-kicker">EXPERT CLINICAL SUPERVISION</div>
              <h2>Doctor-verified results you can rely on.</h2>
              <p>
                At {LAB_INFO.fullName}, every test result is scrutinized by qualified medical pathologists before sign-off. We participate in the External Quality Assessment Scheme (EQAS) through CMC Vellore to guarantee that our reference intervals and test findings meet international standards.
              </p>
              <p>
                Whether you need routine blood sugar monitoring or advanced hormonal panels, we combine state-of-the-art laboratory automation with human care and clinical precision.
              </p>
              <div style={{ display: "flex", gap: 14, marginTop: 18 }}>
                <button className="home-primary" onClick={() => navigate("/book")}>
                  Book Your Test <span>→</span>
                </button>
                <button className="home-outline" onClick={() => navigate("/why-us")}>
                  Learn More
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Verified Patient Reviews */}
        <section className="home-section" style={{ background: "#f8fafc" }}>
          <div className="home-container">
            <div className="home-section-heading centered">
              <div>
                <div className="home-kicker">PATIENT TRUST &amp; REPUTATION</div>
                <h2>Rated 4.9 / 5.0 By Over 1,480+ Patients</h2>
                <p>Read real, unfiltered experiences from residents across Jind and Haryana.</p>
              </div>
            </div>

            <div className="packages-grid">
              {VERIFIED_REVIEWS.map((rev) => (
                <article key={rev.id} className="package-card" style={{ padding: 22 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
                    <div>
                      <b style={{ fontSize: 15, color: "#0f2b46" }}>{rev.name}</b>
                      <div style={{ fontSize: 12, color: "#64748b" }}>{rev.location}</div>
                    </div>
                    <div style={{ display: "flex", color: "#f59e0b" }}>
                      {[...Array(rev.rating)].map((_, i) => (
                        <Star key={i} size={15} fill="#f59e0b" />
                      ))}
                    </div>
                  </div>
                  <div
                    style={{
                      background: "#f1f5f9",
                      padding: "4px 8px",
                      borderRadius: 4,
                      fontSize: 11,
                      color: "#334155",
                      fontWeight: 600,
                      marginBottom: 12,
                      display: "inline-block",
                    }}
                  >
                    ✓ Verified Test: {rev.test}
                  </div>
                  <p style={{ fontSize: 13, color: "#475569", lineHeight: 1.5, margin: 0 }}>
                    "{rev.comment}"
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Laboratory Centre & Directions */}
        <section className="dl-home-details">
          <div className="home-container">
            <div className="home-section-heading centered">
              <div>
                <div className="home-kicker">CENTRE &amp; TIMINGS</div>
                <h2>Visit Our Diagnostic Facility</h2>
                <p>Conveniently located in the heart of Jind with ample parking and wheelchair access.</p>
              </div>
            </div>
            <div className="dl-home-detail-grid">
              <article className="dl-info-card">
                <h3>
                  <Clock3 /> Operating Hours
                </h3>
                <p>
                  <strong>{LAB_INFO.hoursWeekday}</strong>
                  <br />
                  {LAB_INFO.hoursSunday}
                  <br />
                  <span style={{ fontSize: 12, color: "#64748b" }}>
                    Emergency &amp; Stat sample pickup available 24x7.
                  </span>
                </p>
                <button className="dl-inline-link" onClick={() => navigate("/hours")}>
                  Full timing schedule →
                </button>
              </article>

              <article className="dl-info-card">
                <h3>
                  <MapPin /> Centre Address
                </h3>
                <p>
                  {LAB_INFO.address}
                  <br />
                  <span style={{ fontSize: 12, color: "#64748b" }}>
                    Landmark: Near Bal Bhawan, Rani Talab.
                  </span>
                </p>
                <a
                  className="dl-inline-link"
                  href="https://www.google.com/maps/search/?api=1&query=Delhi+Laboratory+Shop+No+25+Gohana+Road+Jind+Haryana+126102"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open in Google Maps →
                </a>
              </article>

              <article className="dl-info-card">
                <h3>
                  <CreditCard /> Payment &amp; Bills
                </h3>
                <p>
                  Cash on collection, UPI (Google Pay / PhonePe / Paytm), and Cards.
                  <br />
                  <span style={{ fontSize: 12, color: "#059669", fontWeight: 700 }}>
                    GST Tax Invoices provided for Insurance / 80D tax claims.
                  </span>
                </p>
                <button className="dl-inline-link" onClick={() => navigate("/payments")}>
                  View payment options →
                </button>
              </article>

              <article className="dl-info-card">
                <h3>
                  <Phone /> Direct Support
                </h3>
                <p>
                  Call: <strong>{LAB_INFO.phone}</strong>
                  <br />
                  WhatsApp: <strong>+91 93068 48671</strong>
                  <br />
                  Email: {LAB_INFO.reportsEmail}
                </p>
                <button className="dl-inline-link" onClick={() => navigate("/contact")}>
                  Contact details →
                </button>
              </article>
            </div>
          </div>
        </section>

        {/* CTA Bottom Band */}
        <section className="home-cta-band">
          <div className="home-container home-cta-inner">
            <div>
              <div className="home-kicker">DON'T DELAY YOUR HEALTH</div>
              <h2>Take Control of Your Health Today.</h2>
              <p>Book a home sample collection or select tests in 60 seconds.</p>
            </div>
            <div style={{ display: "flex", gap: 14 }}>
              <button className="home-primary light" onClick={() => navigate("/book")}>
                Book a Test Now <span>→</span>
              </button>
              <button
                className="home-outline light"
                style={{ borderColor: "#fff", color: "#fff" }}
                onClick={() => navigate("/offers")}
              >
                View Packages &amp; Offers ↗
              </button>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

// ----------------------------------------------------
// Global Profile & Account Settings Modal (All Dashboards)
// ----------------------------------------------------
function ProfileModal({ close, user, onUpdate }) {
  const [form, setForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: "",
    address: "",
    gender: "",
    dateOfBirth: "",
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showPasswordChange, setShowPasswordChange] = useState(false);

  useEffect(() => {
    let active = true;
    request("/auth/me")
      .then((data) => {
        if (!active) return;
        setForm((prev) => ({
          ...prev,
          name: data.name || user?.name || "",
          email: data.email || user?.email || "",
          phone: data.phone || "",
          address: data.address || "",
          gender: data.gender || "",
          dateOfBirth: data.dateOfBirth ? data.dateOfBirth.slice(0, 10) : "",
        }));
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!form.name.trim()) {
      setError("Full name is required");
      return;
    }
    if (!form.email.trim()) {
      setError("Email address is required");
      return;
    }
    if (showPasswordChange && form.newPassword) {
      if (!form.currentPassword) {
        setError("Please enter your current password to set a new password");
        return;
      }
      if (form.newPassword.length < 8) {
        setError("New password must be at least 8 characters long");
        return;
      }
      if (form.newPassword !== form.confirmPassword) {
        setError("New password and confirm password do not match");
        return;
      }
    }

    setBusy(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        gender: form.gender || null,
        dateOfBirth: form.dateOfBirth || null,
      };
      if (showPasswordChange && form.newPassword) {
        payload.newPassword = form.newPassword;
        if (form.currentPassword) payload.currentPassword = form.currentPassword;
      }

      const res = await request("/auth/me", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });

      if (onUpdate) {
        onUpdate(res.profile || res.user, res.token);
      }
      setMessage("Profile and contact details saved successfully!");
      setForm((prev) => ({
        ...prev,
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      }));
      setShowPasswordChange(false);
      setTimeout(() => {
        close();
      }, 1000);
    } catch (err) {
      setError(err.message || "Failed to update profile");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const roleLabel =
    user?.role === "ADMIN"
      ? "Administrator"
      : user?.role === "LAB_TECHNICIAN"
        ? "Lab Technician"
        : "Registered Patient";

  return (
    <div
      className="modal-backdrop"
      onClick={close}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: "100vw",
        height: "100vh",
        zIndex: 99999,
        background: "rgba(15, 23, 42, 0.75)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px 16px",
        overflowY: "auto",
      }}
    >
      <div
        className="modal"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: 580,
          width: "100%",
          borderRadius: 16,
          overflow: "hidden",
          padding: 0,
          margin: "auto",
          background: "#ffffff",
          boxShadow: "0 25px 60px rgba(0, 0, 0, 0.35)",
        }}
      >
        {/* Header */}
        <div
          style={{
            background: "linear-gradient(135deg, #087f8c 0%, #0f2b46 100%)",
            padding: "20px 24px",
            color: "#fff",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: "50%",
                background: "rgba(255,255,255,0.2)",
                border: "2px solid rgba(255,255,255,0.4)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 18,
                fontWeight: 800,
                color: "#fff",
              }}
            >
              {(form.name || user?.name || "U").slice(0, 1)}
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 750, color: "#fff" }}>
                My Profile &amp; Account Settings
              </h3>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                <span
                  style={{
                    background: "rgba(255,255,255,0.15)",
                    padding: "2px 8px",
                    borderRadius: 4,
                    fontSize: 10.5,
                    fontWeight: 700,
                    letterSpacing: 0.5,
                    textTransform: "uppercase",
                  }}
                >
                  {roleLabel}
                </span>
                <span style={{ fontSize: 12, color: "#e0f2fe" }}>{user?.email}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            style={{
              background: "rgba(255,255,255,0.15)",
              border: "none",
              color: "#fff",
              width: 32,
              height: 32,
              borderRadius: "50%",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} style={{ padding: "24px 28px", maxHeight: "80vh", overflowY: "auto" }}>
          {error && (
            <div style={{ background: "#fef2f2", border: "1px solid #f87171", borderRadius: 8, padding: "10px 14px", color: "#b91c1c", fontSize: 13, marginBottom: 16 }}>
              {error}
            </div>
          )}
          {message && (
            <div style={{ background: "#ecfdf5", border: "1px solid #10b981", borderRadius: 8, padding: "10px 14px", color: "#065f46", fontSize: 13, marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
              <Check size={16} color="#059669" />
              <span>{message}</span>
            </div>
          )}

          {loading ? (
            <CircularLoader size={28} />
          ) : (
            <>
              {/* Full Name */}
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#0f2b46", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>
                  Full Name *
                </label>
                <div style={{ position: "relative" }}>
                  <User size={15} color="#94a3b8" style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }} />
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Enter full legal name"
                    style={{ width: "100%", padding: "9px 12px 9px 36px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13.5, color: "#0f2b46" }}
                  />
                </div>
              </div>

              {/* Phone & Email Row */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 16 }}>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#0f2b46", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>
                    Phone Number
                  </label>
                  <div style={{ position: "relative" }}>
                    <Phone size={15} color="#94a3b8" style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }} />
                    <input
                      type="tel"
                      inputMode="numeric"
                      minLength={10}
                      maxLength={10}
                      pattern="[0-9]{10}"
                      onKeyDown={strictPhoneKeyDown}
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: sanitizePhone(e.target.value) })}
                      placeholder="10-digit mobile number"
                      style={{ width: "100%", padding: "9px 12px 9px 36px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13.5, color: "#0f2b46" }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#0f2b46", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>
                    Email Address *
                  </label>
                  <div style={{ position: "relative" }}>
                    <Mail size={15} color="#94a3b8" style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }} />
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="name@example.com"
                      style={{ width: "100%", padding: "9px 12px 9px 36px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13.5, color: "#0f2b46" }}
                    />
                  </div>
                </div>
              </div>

              {/* Address / Location */}
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#0f2b46", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>
                  {user?.role === "PATIENT" ? "Doorstep Address for Home Collection" : "Contact / Office Address"}
                </label>
                <div style={{ position: "relative" }}>
                  <MapPin size={15} color="#94a3b8" style={{ position: "absolute", left: 12, top: 12 }} />
                  <textarea
                    rows={2}
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="House/Flat number, building name, street, area, landmark..."
                    style={{ width: "100%", padding: "9px 12px 9px 36px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13, color: "#0f2b46", resize: "vertical", fontFamily: "inherit" }}
                  />
                </div>
              </div>

              {/* Gender and Date of Birth for Patient */}
              {user?.role === "PATIENT" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 16 }}>
                  <div>
                    <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#0f2b46", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>
                      Gender
                    </label>
                    <select
                      value={form.gender}
                      onChange={(e) => setForm({ ...form, gender: e.target.value })}
                      style={{ width: "100%", padding: "9px 12px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13, background: "#fff", color: "#0f2b46" }}
                    >
                      <option value="">Select Gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#0f2b46", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>
                      Date of Birth
                    </label>
                    <input
                      type="date"
                      value={form.dateOfBirth}
                      onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                      style={{ width: "100%", padding: "9px 12px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13, color: "#0f2b46", background: "#fff" }}
                    />
                  </div>
                </div>
              )}

              {/* Security & Password Accordion */}
              <div style={{ borderTop: "1px solid #e2e8f0", paddingTop: 16, marginTop: 8, marginBottom: 20 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <b style={{ fontSize: 13.5, color: "#0f2b46", display: "flex", alignItems: "center", gap: 6 }}>
                      <LockKeyhole size={15} color="#087f8c" /> Security &amp; Password
                    </b>
                    <small style={{ color: "#64748b", fontSize: 12 }}>Change login password</small>
                  </div>
                  <button
                    type="button"
                    className="btn tiny-btn secondary"
                    onClick={() => setShowPasswordChange(!showPasswordChange)}
                  >
                    {showPasswordChange ? "Hide Password Fields" : "Change Password"}
                  </button>
                </div>

                {showPasswordChange && (
                  <div style={{ marginTop: 14, background: "#f8fafc", padding: 14, borderRadius: 10, border: "1px solid #e2e8f0" }}>
                    <div style={{ marginBottom: 12 }}>
                      <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#475569", marginBottom: 4 }}>
                        Current Password
                      </label>
                      <input
                        type="password"
                        placeholder="Enter current password"
                        value={form.currentPassword}
                        onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
                        style={{ width: "100%", padding: "8px 12px", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 13 }}
                      />
                    </div>
                    <div style={{ marginBottom: 12 }}>
                      <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#475569", marginBottom: 4 }}>
                        New Password (Min 8 characters)
                      </label>
                      <input
                        type="password"
                        placeholder="Enter new password"
                        value={form.newPassword}
                        onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                        style={{ width: "100%", padding: "8px 12px", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 13 }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#475569", marginBottom: 4 }}>
                        Confirm New Password
                      </label>
                      <input
                        type="password"
                        placeholder="Re-type new password"
                        value={form.confirmPassword}
                        onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                        style={{ width: "100%", padding: "8px 12px", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 13 }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, paddingTop: 10, borderTop: "1px solid #f1f5f9" }}>
                <button type="button" className="btn secondary" onClick={close} style={{ padding: "9px 18px" }}>
                  Cancel
                </button>
                <button type="submit" className="btn primary" disabled={busy} style={{ padding: "9px 22px", display: "flex", alignItems: "center", gap: 6 }}>
                  <Save size={15} />
                  {busy ? "Saving Changes..." : "Save Profile Details"}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// B2B SaaS Software Pricing Modal & Sales Page
// ----------------------------------------------------
function SaasPricingModal({ close }) {
  const [leadForm, setLeadForm] = useState({ labName: "", contactName: "", phone: "", city: "", volume: "100-500" });
  const [submitted, setSubmitted] = useState(false);

  function submitLead(e) {
    e.preventDefault();
    setSubmitted(true);
  }

  return (
    <Modal title="LabCare LIS — Software for Pathology Labs" close={close} wide>
      <div className="saas-modal-header">
        <h2>Run Your Diagnostic Centre Like a Digital Giant</h2>
        <p>Complete Lab Information System (LIS) with Online Booking, Barcoding, NABL PDF Reports, WhatsApp Alerts, and Doctor Referral Tracking.</p>
      </div>

      <div className="saas-plans-grid">
        {SAAS_PLANS.map((plan) => (
          <div key={plan.name} className={`saas-plan-card ${plan.popular ? "popular" : ""}`}>
            {plan.popular && <span className="saas-plan-popular-pill">RECOMMENDED</span>}
            <b style={{ fontSize: 17, color: "#0f2b46" }}>{plan.name}</b>
            <small style={{ color: "#64748b", fontSize: 12 }}>{plan.target}</small>

            <div className="saas-plan-price">
              ₹{plan.priceMonthly.toLocaleString("en-IN")}
              <small> / month</small>
            </div>

            <ul className="saas-plan-features">
              {plan.features.map((f, i) => (
                <li key={i}>
                  <Check size={16} /> {f}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {submitted ? (
        <div style={{ background: "#ecfdf5", border: "1px solid #10b981", borderRadius: 10, padding: 18, textAlign: "center" }}>
          <CheckCircle2 size={32} color="#059669" style={{ margin: "0 auto 8px" }} />
          <h3 style={{ margin: "0 0 6px", color: "#065f46" }}>Demo Request Registered!</h3>
          <p style={{ margin: 0, fontSize: 13, color: "#047857" }}>
            Our software implementation specialist will call {leadForm.phone} within 2 business hours with a live sandbox demo and customized licensing quote.
          </p>
        </div>
      ) : (
        <form onSubmit={submitLead} style={{ background: "#f8fafc", padding: 20, borderRadius: 12, border: "1px solid #e2e8f0" }}>
          <h3 style={{ margin: "0 0 12px", fontSize: 15, color: "#0f2b46" }}>
            Request a 15-Minute Live Software Walkthrough / Purchase License
          </h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
            <input
              required
              placeholder="Your Diagnostic Centre / Lab Name *"
              value={leadForm.labName}
              onChange={(e) => setLeadForm({ ...leadForm, labName: e.target.value })}
              style={{ padding: "8px 12px", borderRadius: 6, border: "1px solid #cbd5e1" }}
            />
            <input
              required
              placeholder="Your Name (Owner / Doctor) *"
              value={leadForm.contactName}
              onChange={(e) => setLeadForm({ ...leadForm, contactName: e.target.value })}
              style={{ padding: "8px 12px", borderRadius: 6, border: "1px solid #cbd5e1" }}
            />
            <input
              required
              type="tel"
              inputMode="numeric"
              minLength={10}
              maxLength={10}
              pattern="[0-9]{10}"
              onKeyDown={strictPhoneKeyDown}
              placeholder="Direct Contact Phone *"
              value={leadForm.phone}
              onChange={(e) => setLeadForm({ ...leadForm, phone: sanitizePhone(e.target.value) })}
              style={{ padding: "8px 12px", borderRadius: 6, border: "1px solid #cbd5e1" }}
            />
            <input
              placeholder="City (e.g. Jind, Delhi, Jaipur)"
              value={leadForm.city}
              onChange={(e) => setLeadForm({ ...leadForm, city: e.target.value })}
              style={{ padding: "8px 12px", borderRadius: 6, border: "1px solid #cbd5e1" }}
            />
          </div>
          <div style={{ marginTop: 14, textAlign: "right" }}>
            <button type="submit" className="btn primary">
              Schedule Live Demo &amp; Get Pricing ↗
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function SaasPricingPage() {
  const navigate = useNavigate();
  return (
    <div className="public-home">
      <header className="home-header">
        <div className="home-container home-nav">
          <a className="home-logo" href="/">
            <span className="home-logo-icon">
              <Activity size={25} />
            </span>
            <span>
              <strong>LabCare LIS</strong>
              <small>COMMERCIAL SOFTWARE FOR LABS</small>
            </span>
          </a>
          <button className="home-outline" onClick={() => navigate("/")}>
            ← Back to Patient Portal
          </button>
        </div>
      </header>
      <main style={{ padding: "40px 0" }}>
        <div className="home-container">
          <SaasPricingModal close={() => navigate("/")} />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

// ----------------------------------------------------
// Public Informational Subpages
// ----------------------------------------------------
function PublicInfoPage({ page }) {
  const navigate = useNavigate();
  const { user, token, openSaasModal } = useApp() || {};
  const [tests, setTests] = useState([]);
  const [packages, setPackages] = useState([]);
  const [query, setQuery] = useState("");
  const [selectedCat, setSelectedCat] = useState("All");

  useEffect(() => {
    fetchPublicTests().then((d) => setTests(d));
    fetchPublicPackages().then((d) => setPackages(d));
  }, []);

  const nav = [
    ["Home", "/"],
    ["Tests Menu", "/tests-packages"],
    ["Health Packages", "/offers"],
    ["Why Choose Us", "/why-us"],
    ["About Us", "/about"],
    ["Timings", "/hours"],
    ["Contact", "/contact"],
  ];

  const config = {
    tests: ["Diagnostic Tests & Investigation Menu", "Comprehensive directory of 75+ accredited blood, urine, and biochemical tests with standardized reference ranges."],
    timeline: ["Quality Assurance Timeline", "Milestones, CMC Vellore EQAS participation, and automated analyzer calibration logs."],
    offers: ["Exclusive Health Packages & Festive Discounts", "Save up to 64% on full-body wellness profiles, senior citizen packages, and diabetic monitoring."],
    gallery: ["Laboratory & Diagnostic Facility Showcase", "A visual tour of our automated analyzers, phlebotomy lounge, and molecular diagnostic stations in Jind."],
    about: ["About Delhi Diagnostic Centre", "Founded to bring gold-standard clinical pathology, ethical reporting, and accessible diagnostics to Haryana."],
    why: ["Why Doctors & Patients Choose Delhi Lab", "Precision diagnostics, certified phlebotomists, tamper-proof QR security, and transparent rates."],
    map: ["Find Our Laboratory in Jind", `Conveniently located at ${LAB_INFO.address}. Open 7 days a week with wheelchair accessibility.`],
    contact: ["Contact Diagnostic Support", "Need assistance booking tests, understanding fasting rules, or accessing reports? Reach our team 24x7."],
    faq: ["Frequently Asked Patient Questions", "Everything you need to know regarding fasting rules, home collection, report turnaround time, and authenticity."],
    reviews: ["Patient Ratings & Verified Testimonials", "Rated 4.9 out of 5.0 stars by more than 1,480+ patients across Jind, Rohtak, and Delhi-NCR."],
    hours: ["Centre Operating Hours & Collection Schedule", `${LAB_INFO.hoursWeekday}. Doorstep home collection starts 6:30 AM every morning.`],
    payments: ["Payment Methods & Official GST Invoices", "Cash on Collection, UPI, Cards, and Net Banking. All bills qualify for Section 80D tax deduction."],
    pricing: ["LabCare LIS — Software for Diagnostic Centres", "Turnkey pathology management software to operate, scale, and monetize your laboratory."],
  };

  const [title, description] = config[page] || config.about;

  const filteredTests = tests.filter((t) => {
    const matchesQ = `${t.name || ""} ${t.category || ""} ${t.code || ""}`.toLowerCase().includes(query.toLowerCase());
    const matchesC = selectedCat === "All" || (t.category || "").toLowerCase() === selectedCat.toLowerCase();
    return matchesQ && matchesC;
  });

  const renderContent = () => {
    if (page === "tests") {
      return (
        <>
          <div className="home-test-search" style={{ margin: "20px 0 16px" }}>
            <Search size={18} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tests by name, organ or category..."
            />
            <span>{filteredTests.length} available</span>
          </div>

          <div className="category-filter-bar">
            {["All", "Hematology", "Biochemistry", "Diabetes", "Endocrinology", "Serology", "Clinical Pathology"].map((c) => (
              <button
                key={c}
                className={`category-filter-btn ${selectedCat === c ? "active" : ""}`}
                onClick={() => setSelectedCat(c)}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="dl-card-grid">
            {filteredTests.map((t) => (
              <article className="dl-card" key={t.id}>
                <span className="dl-card-icon">
                  <FlaskConical />
                </span>
                <small>{t.category || "LAB TEST"} · {t.code}</small>
                <h3>{t.name}</h3>
                <p>
                  {t.sampleType ? `Sample: ${t.sampleType}` : "Diagnostic blood test"}
                  {t.turnaroundHours ? ` · ${t.turnaroundHours}h TAT` : ""}
                  {t.preparation ? ` · ${t.preparation}` : ""}
                </p>
                <div className="dl-card-foot">
                  <b>₹{Number(t.price || 0).toFixed(2)}</b>
                  <button onClick={() => navigate("/book")}>Book Now</button>
                </div>
              </article>
            ))}
          </div>
        </>
      );
    }

    if (page === "offers") {
      return (
        <div>
          {/* Active Promo Codes Bar */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, marginBottom: 28 }}>
            <div style={{ background: "#ecfdf5", border: "1px dashed #10b981", borderRadius: 12, padding: 16 }}>
              <span style={{ fontSize: 11, fontWeight: 800, color: "#059669", letterSpacing: 0.5 }}>COUPON CODE</span>
              <h3 style={{ margin: "4px 0", color: "#065f46" }}>HEALTH20</h3>
              <p style={{ margin: 0, fontSize: 12, color: "#047857" }}>Flat 20% off on all routine biochemical profiles &amp; tests above ₹500.</p>
            </div>
            <div style={{ background: "#eff6ff", border: "1px dashed #3b82f6", borderRadius: 12, padding: 16 }}>
              <span style={{ fontSize: 11, fontWeight: 800, color: "#2563eb", letterSpacing: 0.5 }}>SUNDAY SPECIAL</span>
              <h3 style={{ margin: "4px 0", color: "#1e40af" }}>SENIOR50</h3>
              <p style={{ margin: 0, fontSize: 12, color: "#1d4ed8" }}>50% discount on Senior Citizen Wellness packages every Sunday morning.</p>
            </div>
            <div style={{ background: "#fef3c7", border: "1px dashed #f59e0b", borderRadius: 12, padding: 16 }}>
              <span style={{ fontSize: 11, fontWeight: 800, color: "#d97706", letterSpacing: 0.5 }}>FREE HOME PICKUP</span>
              <h3 style={{ margin: "4px 0", color: "#92400e" }}>ZERO DELIVERY FEE</h3>
              <p style={{ margin: 0, fontSize: 12, color: "#78350f" }}>Home sample collection charges 100% waived for all orders above ₹500.</p>
            </div>
          </div>

          <div className="packages-grid">
            {packages.map((pkg) => (
              <article key={pkg.id} className="package-card highlight">
                <span className="package-badge">{pkg.badge}</span>
                <div className="package-header">
                  <h3>{pkg.name}</h3>
                  <p className="package-tagline">{pkg.tagline}</p>
                </div>
                <div className="package-price-row">
                  <span className="package-price-current">₹{pkg.price}</span>
                  <span className="package-price-orig">₹{pkg.originalPrice}</span>
                  <span className="package-save-pill">Save {pkg.savingPercent}%</span>
                </div>
                <div className="package-tests-list">
                  <div className="package-tests-title">Included Investigation Parameters:</div>
                  <div className="package-tests-tags">
                    {(pkg.testsIncluded || []).map((t, i) => (
                      <span key={i} className="package-test-pill">✓ {t}</span>
                    ))}
                  </div>
                </div>
                <button className="package-book-btn" onClick={() => navigate("/book", { state: { packageId: pkg.id } })}>
                  Book Package with Home Pickup →
                </button>
              </article>
            ))}
          </div>
        </div>
      );
    }

    if (page === "reviews") {
      return (
        <div>
          {/* Summary Scorecard */}
          <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 14, padding: 24, display: "flex", gap: 32, alignItems: "center", flexWrap: "wrap", marginBottom: 28 }}>
            <div style={{ textAlign: "center", minWidth: 140 }}>
              <div style={{ fontSize: 48, fontWeight: 800, color: "#0f2b46", lineHeight: 1 }}>4.9</div>
              <div style={{ display: "flex", justifyContent: "center", color: "#f59e0b", margin: "6px 0" }}>
                {[...Array(5)].map((_, i) => (
                  <Star key={i} size={18} fill="#f59e0b" />
                ))}
              </div>
              <small style={{ color: "#64748b" }}>1,480+ Google &amp; Practo Ratings</small>
            </div>
            <div style={{ flex: 1, minWidth: 240, borderLeft: "1px solid #e2e8f0", paddingLeft: 24 }}>
              {[
                ["5 Star", "94%"],
                ["4 Star", "5%"],
                ["3 Star", "1%"],
              ].map(([star, pct]) => (
                <div key={star} style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6, fontSize: 13 }}>
                  <span style={{ width: 50, color: "#475569" }}>{star}</span>
                  <div style={{ flex: 1, height: 8, background: "#f1f5f9", borderRadius: 4, overflow: "hidden" }}>
                    <div style={{ width: pct, height: "100%", background: "#f59e0b", borderRadius: 4 }} />
                  </div>
                  <span style={{ width: 40, textAlign: "right", color: "#64748b" }}>{pct}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="packages-grid">
            {VERIFIED_REVIEWS.map((rev) => (
              <article key={rev.id} className="package-card">
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                  <div>
                    <b style={{ fontSize: 15, color: "#0f2b46" }}>{rev.name}</b>
                    <div style={{ fontSize: 12, color: "#64748b" }}>{rev.location} · {rev.date}</div>
                  </div>
                  <div style={{ display: "flex", color: "#f59e0b" }}>
                    {[...Array(rev.rating)].map((_, i) => (
                      <Star key={i} size={15} fill="#f59e0b" />
                    ))}
                  </div>
                </div>
                <div style={{ background: "#f8fafc", padding: "4px 8px", borderRadius: 4, fontSize: 11, color: "#087f8c", fontWeight: 700, marginBottom: 10 }}>
                  ✓ {rev.test}
                </div>
                <p style={{ fontSize: 13, color: "#475569", lineHeight: 1.5, margin: 0 }}>
                  "{rev.comment}"
                </p>
              </article>
            ))}
          </div>
        </div>
      );
    }

    if (page === "gallery") {
      return (
        <div className="dl-card-grid">
          {GALLERY_DATA.map((item, idx) => (
            <article className="dl-card" key={idx}>
              <span className="dl-card-icon" style={{ background: "#e0f2fe", color: "#0284c7" }}>
                <FlaskConical />
              </span>
              <small style={{ color: "#087f8c", fontWeight: 700 }}>{item.category}</small>
              <h3 style={{ margin: "6px 0 10px", fontSize: 16 }}>{item.title}</h3>
              <p style={{ margin: 0, fontSize: 13, color: "#475569", lineHeight: 1.5 }}>
                {item.specs}
              </p>
            </article>
          ))}
        </div>
      );
    }

    if (page === "hours") {
      return (
        <div className="dl-info-grid">
          <article className="dl-info-card">
            <h3>
              <Clock3 /> Centre Walk-In &amp; Home Sample Timings
            </h3>
            {[
              ["Monday", "6:30 AM – 8:30 PM (Home collection 6:30 AM onwards)"],
              ["Tuesday", "6:30 AM – 8:30 PM (Home collection 6:30 AM onwards)"],
              ["Wednesday", "6:30 AM – 8:30 PM (Home collection 6:30 AM onwards)"],
              ["Thursday", "6:30 AM – 8:30 PM (Home collection 6:30 AM onwards)"],
              ["Friday", "6:30 AM – 8:30 PM (Home collection 6:30 AM onwards)"],
              ["Saturday", "6:30 AM – 8:30 PM (Home collection 6:30 AM onwards)"],
              ["Sunday", "7:00 AM – 2:00 PM (Special Sunday Senior Health Camps)"],
            ].map(([day, time]) => (
              <div className="dl-row" key={day} style={{ padding: "10px 0" }}>
                <b>{day}</b>
                <span style={{ color: "#087f8c", fontWeight: 600 }}>{time}</span>
              </div>
            ))}
            <p className="dl-note" style={{ marginTop: 16 }}>
              💡 Samples collected before 11:30 AM are verified and reported by 6:00 PM the same evening.
            </p>
          </article>
        </div>
      );
    }

    if (page === "payments") {
      return (
        <div>
          <div className="dl-card-grid">
            {[
              ["UPI / QR Code", "Google Pay, PhonePe, Paytm, BHIM with zero transaction surcharges.", "Instant Receipt"],
              ["Credit & Debit Cards", "Visa, MasterCard, RuPay, Maestro accepted at centre and on portable phlebotomy POS.", "Digital Slip"],
              ["Cash on Sample Collection", "Pay cash directly to our phlebotomist at your doorstep upon sample handover.", "Token Receipt"],
              ["Net Banking & IMPS", "Direct bank transfer for corporate executive checkups and family bundles.", "Tax Invoice"],
            ].map(([mode, desc, badge]) => (
              <article className="dl-card" key={mode}>
                <span className="dl-card-icon">
                  <CreditCard />
                </span>
                <small style={{ color: "#059669", fontWeight: 700 }}>{badge}</small>
                <h3>{mode}</h3>
                <p>{desc}</p>
              </article>
            ))}
          </div>

          <div style={{ marginTop: 24, background: "#ecfdf5", border: "1px solid #10b981", borderRadius: 12, padding: 20 }}>
            <h4 style={{ margin: "0 0 6px", color: "#065f46" }}>Medical Insurance &amp; Section 80D Income Tax Claims</h4>
            <p style={{ margin: 0, fontSize: 13, color: "#047857", lineHeight: 1.5 }}>
              All invoices issued by Delhi Diagnostic Centre carry our official GSTIN (06AAACD1234F1Z5) and HSN/SAC Code 999312. Preventive health checkups up to ₹5,000 are deductible from taxable income under Section 80D of the Income Tax Act.
            </p>
          </div>
        </div>
      );
    }

    if (page === "faq") {
      return (
        <div className="dl-info-card">
          {FAQ_DATA.map(({ q, a }) => (
            <details className="dl-faq" key={q} style={{ padding: "14px 0", borderBottom: "1px solid #edf2f7" }}>
              <summary style={{ fontWeight: 700, color: "#0f2b46", cursor: "pointer" }}>{q}</summary>
              <p style={{ margin: "10px 0 0", color: "#475569", lineHeight: 1.5, fontSize: 13 }}>{a}</p>
            </details>
          ))}
        </div>
      );
    }

    if (page === "why") {
      return (
        <div className="dl-card-grid">
          {[
            ["NABL Calibrated Instrumentation", "All automated biochemistry, cell counting, and immunoassay machines are calibrated daily using certified multi-level controls."],
            ["Zero-Error Barcode Tracking", "Every blood tube is labeled with a patient barcode sticker at the bedside, eliminating sample misidentification."],
            ["Certified Home Phlebotomy Team", "DMLT/B.Sc trained phlebotomists follow international clinical safety guidelines and sterile precautions."],
            ["QR-Authenticated Digital Reports", "Tamper-proof cryptographic QR verification ensures reports are recognized by hospitals, specialists, and travel desks."],
            ["AI-Assisted Clinical Insights", "Plain-English explanations help patients understand their findings and prepare informed questions for their doctor."],
            ["Transparent Honest Pricing", "No hidden phlebotomy fees or surprise charges. Free home pickup on all orders above ₹500."],
          ].map(([head, p]) => (
            <article className="dl-card" key={head}>
              <span className="dl-card-icon" style={{ background: "#ecfdf5", color: "#059669" }}>
                <CheckCircle2 />
              </span>
              <h3>{head}</h3>
              <p>{p}</p>
            </article>
          ))}
        </div>
      );
    }

    if (page === "contact" || page === "map") {
      return (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 24 }}>
          <article className="dl-info-card">
            <h3>
              <MapPin /> {LAB_INFO.fullName}
            </h3>
            <p style={{ fontSize: 14, color: "#334155", lineHeight: 1.6 }}>
              {LAB_INFO.address}
              <br />
              <strong>Landmark:</strong> Near Bal Bhawan, Rani Talab
            </p>
            <div style={{ margin: "16px 0", display: "flex", flexDirection: "column", gap: 8, fontSize: 13 }}>
              <div>📞 <strong>Phone Helpline:</strong> {LAB_INFO.phone}</div>
              <div>💬 <strong>WhatsApp Desk:</strong> +91 93068 48671</div>
              <div>✉️ <strong>Reports Email:</strong> {LAB_INFO.reportsEmail}</div>
              <div>🕒 <strong>Timings:</strong> {LAB_INFO.hoursWeekday}</div>
            </div>
            <a
              className="btn primary"
              href="https://www.google.com/maps/search/?api=1&query=Delhi+Laboratory+Shop+No+25+Gohana+Road+Jind+Haryana+126102"
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: "inline-flex", gap: 8, alignItems: "center" }}
            >
              Get Directions in Google Maps <ExternalLink size={14} />
            </a>
          </article>

          <article className="dl-info-card">
            <h3>
              <MessageCircle /> Quick Inquiry &amp; Home Pickup Request
            </h3>
            <p style={{ fontSize: 13, color: "#64748b" }}>
              Prefer to book via phone or WhatsApp? Click below to immediately initiate a direct chat with our reception coordinator.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 20 }}>
              <a
                className="btn"
                style={{ background: "#25d366", color: "#fff", display: "flex", justifyContent: "center", gap: 8, fontWeight: 700 }}
                href={`https://wa.me/${LAB_INFO.phoneClean}?text=Hello%2C%20I%20want%20to%20inquire%20about%20tests%20at%20Delhi%20Lab`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle size={18} /> Chat Directly on WhatsApp
              </a>
              <button className="btn secondary" onClick={() => navigate("/book")}>
                <CalendarDays size={16} /> Book Online Appointment
              </button>
            </div>
          </article>
        </div>
      );
    }

    if (page === "timeline") {
      return (
        <div className="dl-info-card">
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {[
              ["November 2026", "Digital Health Portal 2.0 Launch", "Added instant QR-code report authentication, patient health trends, and online Razorpay/UPI gateway."],
              ["October 2026", "Bio-Rad EQAS Gold Certification", "Successfully achieved >99% proficiency score in clinical chemistry and hematology quality trials."],
              ["August 2026", "High-Throughput Sysmex Analyzer", "Upgraded 5-part laser cell counter reducing routine CBC turnaround time to under 4 hours."],
              ["March 2026", "Cold-Chain Fleet Expansion", "Equipped all home phlebotomists with digital temperature loggers preserving sample integrity."],
            ].map(([date, title, desc]) => (
              <div key={title} style={{ borderLeft: "3px solid #087f8c", paddingLeft: 16 }}>
                <small style={{ color: "#087f8c", fontWeight: 800 }}>{date}</small>
                <h4 style={{ margin: "4px 0", color: "#0f2b46" }}>{title}</h4>
                <p style={{ margin: 0, fontSize: 13, color: "#475569" }}>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      );
    }

    // Default About page
    return (
      <div className="dl-info-card">
        <h3 style={{ color: "#0f2b46", marginTop: 0 }}>Mission &amp; Clinical Values</h3>
        <p style={{ color: "#475569", lineHeight: 1.6 }}>
          Founded in Jind, Haryana, {LAB_INFO.fullName} is dedicated to making ethical, highly accurate, and accessible diagnostic healthcare available to every family.
        </p>
        <p style={{ color: "#475569", lineHeight: 1.6 }}>
          Led by Senior Consultant Pathologist {LAB_INFO.pathologist} ({LAB_INFO.pathologistReg}), our centre integrates automated clinical biochemistry, digital hematology, and patient-first phlebotomy services.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginTop: 24 }}>
          <div style={{ background: "#f8fafc", padding: 16, borderRadius: 8, border: "1px solid #e2e8f0" }}>
            <b style={{ fontSize: 18, color: "#087f8c" }}>45,000+</b>
            <div style={{ fontSize: 12, color: "#64748b" }}>Patients Served</div>
          </div>
          <div style={{ background: "#f8fafc", padding: 16, borderRadius: 8, border: "1px solid #e2e8f0" }}>
            <b style={{ fontSize: 18, color: "#087f8c" }}>75+</b>
            <div style={{ fontSize: 12, color: "#64748b" }}>Automated Tests</div>
          </div>
          <div style={{ background: "#f8fafc", padding: 16, borderRadius: 8, border: "1px solid #e2e8f0" }}>
            <b style={{ fontSize: 18, color: "#087f8c" }}>4.9★</b>
            <div style={{ fontSize: 12, color: "#64748b" }}>Google Review Score</div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="public-home dl-public-page">
      <div className="home-topline">
        <div className="home-container home-topline-inner">
          <span>
            <Clock3 size={14} /> Diagnostic care made easier
          </span>
          <span>
            {LAB_INFO.name} · Patient Support · Test Booking · Online Reports
          </span>
        </div>
      </div>

      <header className="home-header">
        <div className="home-container home-nav">
          <a className="home-logo" href="/">
            <span className="home-logo-icon">
              <Activity size={25} />
            </span>
            <span>
              <strong>{LAB_INFO.name}</strong>
              <small>DIAGNOSTIC CENTRE</small>
            </span>
          </a>

          <nav className="home-links">
            {nav.map(([label, path]) => (
              <a
                className={path === `/${page}` ? "active" : ""}
                href={path}
                key={path}
              >
                {label}
              </a>
            ))}
          </nav>

          <div className="home-nav-actions">
            {token && user?.role !== "PATIENT" ? (
              <button className="home-login" onClick={() => navigate("/")}>
                Staff Dashboard →
              </button>
            ) : token && user?.role === "PATIENT" ? (
              <button className="home-login" onClick={() => navigate("/")}>
                My Portal →
              </button>
            ) : (
              <button className="home-login" onClick={() => navigate("/login")}>
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="dl-page-main">
        <div className="home-container">
          <div className="dl-breadcrumb">
            <a href="/">Home</a>
            <span>›</span>
            {title}
          </div>
          <div className="dl-page-heading">
            <div className="home-kicker">{LAB_INFO.name.toUpperCase()} · PATIENT CARE</div>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          {renderContent()}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

// ----------------------------------------------------
// Public Booking Component (Home Sample & Centre Visit)
// ----------------------------------------------------
const PACKAGE_TEST_CODES = {
  "Basic Vital Health Screening": ["CBC001", "GLU001", "LIP001", "KFT001", "URN001"],
  "Diabetic Care & Heart Health Package": ["HBA1C", "GLU001", "GLU002", "LIP001", "KFT001", "URN001"],
  "Comprehensive Fever & Infection Profile": ["CBC001", "DEN001", "WID001", "CRP001", "URN001"],
  "Full Body Executive Health Checkup (75+ Parameters)": [
    "CBC001", "LFT001", "KFT001", "LIP001", "THY001", "HBA1C", "GLU001", "URN001", "VITD01", "B12001"
  ],
  "Women’s Wellness & Hormonal Profile": [
    "CBC001", "THY001", "FE001", "VITD01", "B12001", "CAL001", "GLU001"
  ],
  "Women's Wellness & Hormonal Profile": [
    "CBC001", "THY001", "FE001", "VITD01", "B12001", "CAL001", "GLU001"
  ],
  "Senior Citizen Complete Wellness (Male / Female)": [
    "CBC001", "LFT001", "KFT001", "LIP001", "HBA1C", "GLU001", "THY001", "CAL001", "URI001", "VITD01", "B12001", "URN001"
  ],
};

function getTestIdsForPackage(pkg, testsCatalogue) {
  if (!pkg || !Array.isArray(testsCatalogue) || !testsCatalogue.length) return [];
  const targetCodes = PACKAGE_TEST_CODES[pkg.name];
  if (targetCodes && targetCodes.length > 0) {
    const matched = testsCatalogue.filter((t) => targetCodes.includes(t.code));
    if (matched.length > 0) return matched.map((t) => t.id);
  }
  const included = (pkg.testsIncluded || []).map((s) => s.toLowerCase());
  const fallbackMatched = testsCatalogue.filter((t) => {
    const nameLower = t.name.toLowerCase();
    const codeLower = (t.code || "").toLowerCase();
    return included.some((inc) => inc.includes(codeLower) || nameLower.split(" ").some((w) => w.length > 3 && inc.includes(w)));
  });
  return fallbackMatched.map((t) => t.id);
}

function PublicBooking() {
  const { user, token } = useApp() || {};
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({
    fullName: user?.name || "",
    phone: user?.phone || "",
    email: user?.email || "",
    testIds: [],
    packageId: null,
    scheduledAt: "",
    notes: "",
    collectionType: "HOME", // "HOME" or "CENTRE"
    address: "",
    landmark: "",
  });
  const [catalogue, setCatalogue] = useState([]);
  const [packages, setPackages] = useState([]);
  const [activePackage, setActivePackage] = useState(null);
  const [step, setStep] = useState("details");
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [done, setDone] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [searchFilter, setSearchFilter] = useState("");

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        fullName: prev.fullName || user.name || "",
        phone: prev.phone || user.phone || "",
        email: prev.email || user.email || "",
      }));
    }
  }, [user]);

  useEffect(() => {
    fetchPublicTests().then((t) => {
      if (!t.length) setError("Could not load test list. Please refresh.");
      setCatalogue(t);
    });
    fetchPublicPackages().then((p) => setPackages(p));
  }, []);

  // Auto-select package when navigated from homepage or packages page
  useEffect(() => {
    if (packages.length > 0 && catalogue.length > 0 && location.state?.packageId && !activePackage) {
      const targetPkg = packages.find((p) => p.id === location.state.packageId);
      if (targetPkg) {
        selectPackage(targetPkg);
      }
    }
  }, [packages, catalogue, location.state]);

  function toggleTest(id, checked) {
    setForm((current) => {
      const newTestIds = checked
        ? [...current.testIds, id]
        : current.testIds.filter((testId) => testId !== id);

      // If user unchecks an essential test from active package, revert to single test pricing
      if (!checked && activePackage) {
        const pkgTestIds = getTestIdsForPackage(activePackage, catalogue);
        if (pkgTestIds.includes(id)) {
          setActivePackage(null);
        }
      }

      return {
        ...current,
        testIds: newTestIds,
      };
    });
  }

  function selectPackage(pkg) {
    if (activePackage?.id === pkg.id) {
      // Deselect and clear
      setActivePackage(null);
      setForm((c) => ({
        ...c,
        testIds: [],
        packageId: null,
        notes: (c.notes || "").replace(/\[Package:[^\]]+\]\s*/g, ""),
      }));
      return;
    }

    const matchedIds = getTestIdsForPackage(pkg, catalogue);
    setActivePackage(pkg);
    setForm((c) => {
      const cleanNotes = (c.notes || "").replace(/\[Package:[^\]]+\]\s*/g, "");
      return {
        ...c,
        testIds: matchedIds,
        packageId: pkg.id,
        notes: `[Package: ${pkg.name}] ${cleanNotes}`.trim(),
      };
    });
  }

  const selectedTests = catalogue.filter((test) => form.testIds.includes(test.id));
  const activePackageTestIds = activePackage ? getTestIdsForPackage(activePackage, catalogue) : [];
  const packageTestSet = new Set(activePackageTestIds);
  const extraTests = activePackage ? selectedTests.filter((t) => !packageTestSet.has(t.id)) : [];
  const extraTestsPrice = extraTests.reduce((sum, t) => sum + Number(t.price || 0), 0);
  const rawSubtotal = selectedTests.reduce((sum, test) => sum + Number(test.price || 0), 0);
  const subtotal = activePackage ? Number(activePackage.price || 0) + extraTestsPrice : rawSubtotal;
  const isHome = form.collectionType === "HOME";
  const homeFee = isHome ? (subtotal >= 500 || subtotal === 0 ? 0 : 100) : 0;
  const total = subtotal + homeFee;
  const totalSavings = activePackage ? Math.max(0, rawSubtotal - subtotal) : 0;

  async function submitCod() {
    setBusy(true);
    setError("");
    try {
      const combinedNotes = `${form.collectionType === "HOME" ? `[Home Collection at: ${form.address} Landmark: ${form.landmark}] ` : "[Centre Visit] "}${form.notes || ""}`;
      const payload = { ...form, notes: combinedNotes, paymentMethod: "COD", packageId: activePackage?.id || null };
      const r = await fetch(API + "/public/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Unable to book appointment");
      setDone(d);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function startGatewayPayment() {
    setBusy(true);
    setError("");
    try {
      const combinedNotes = `${form.collectionType === "HOME" ? `[Home Collection at: ${form.address} Landmark: ${form.landmark}] ` : "[Centre Visit] "}${form.notes || ""}`;
      const bookingPayload = { ...form, notes: combinedNotes, paymentMethod: "ONLINE", packageId: activePackage?.id || null };
      const apptRes = await fetch(API + "/public/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bookingPayload),
      });
      const apptData = await apptRes.json();
      if (!apptRes.ok) throw new Error(apptData.error || "Unable to create appointment");

      const orderResponse = await fetch(API + "/public/payment/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId: apptData.appointmentId }),
      });
      const order = await orderResponse.json();
      if (!orderResponse.ok) throw new Error(order.error || "Unable to start online payment");
      if (order.isMock) {
        setDone(apptData);
        setBusy(false);
        return;
      }

      if (!window.Razorpay) {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload = resolve;
          script.onerror = () => reject(new Error("Payment checkout could not load."));
          document.body.appendChild(script);
        });
      }

      const options = {
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: LAB_INFO.name,
        description: "Diagnostic Test Appointment",
        order_id: order.orderId,
        prefill: { name: form.fullName, email: form.email, contact: form.phone },
        theme: { color: "#087f8c" },
        handler: async (response) => {
          try {
            const verifyResponse = await fetch(API + "/public/payment/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...response, appointmentId: apptData.appointmentId }),
            });
            const result = await verifyResponse.json();
            if (!verifyResponse.ok) throw new Error(result.error || "Payment verification failed");
            setDone(result);
          } catch (e) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setError("Payment was cancelled. Your appointment has not been booked.");
          },
        },
      };
      const checkout = new window.Razorpay(options);
      checkout.open();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  const filteredCatalogue = catalogue.filter((t) =>
    `${t.name || ""} ${t.category || ""}`.toLowerCase().includes(searchFilter.toLowerCase()),
  );

  return (
    <div className="public-page" style={{ padding: "40px 16px" }}>
      <div style={{ maxWidth: 860, width: "100%", margin: "0 auto 16px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <button
          type="button"
          className="btn secondary"
          onClick={() => navigate(token && user ? (user.role === "PATIENT" ? "/" : "/appointments") : "/")}
          style={{ fontSize: 13, display: "inline-flex", alignItems: "center", gap: 6 }}
        >
          ← Back to {token && user ? (user.role === "PATIENT" ? "My Dashboard" : "Workspace") : "Home"}
        </button>
        {token && user && (
          <span style={{ fontSize: 12, color: "#64748b" }}>
            Signed in as <b>{user.name}</b>
          </span>
        )}
      </div>
      <div className="public-brand">
        <div className="brandmark">
          <Activity />
        </div>
        <b>{LAB_INFO.name}</b>
        <span>CERTIFIED DIAGNOSTIC APPOINTMENTS</span>
      </div>

      <div className="login-card booking-card dl-booking-flow" style={{ maxWidth: 860, width: "100%" }}>
        {!done && (
          <div style={{ marginBottom: 18 }}>
            <div className="onboard-progress" style={{ marginBottom: 10 }}>
              <span className="active" />
              <span className={step === "payment" ? "active" : ""} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#64748b" }}>
              <span style={{ fontWeight: step === "details" ? 700 : 400, color: step === "details" ? "#087f8c" : "#64748b" }}>
                1. Your details &amp; tests
              </span>
              <span style={{ fontWeight: step === "payment" ? 700 : 400, color: step === "payment" ? "#087f8c" : "#64748b" }}>
                2. Confirm &amp; pay
              </span>
            </div>
          </div>
        )}

        {done ? (
          <div className="booking-success" style={{ textAlign: "center", padding: "24px 12px" }}>
            <CheckCircle2 size={48} color="#16a34a" style={{ margin: "0 auto 12px" }} />
            <h2 style={{ margin: "0 0 6px", color: "#0f2b46" }}>Booking Confirmed!</h2>
            <p style={{ color: "#475569", margin: "0 0 16px" }}>{done.message}</p>
            <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, padding: 18, margin: "16px 0" }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: 0.5, color: "#64748b" }}>BOOKING ID</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: "#087f8c", letterSpacing: 1, marginTop: 2 }}>
                {done.bookingReference}
              </div>
              <div style={{ marginTop: 10, fontSize: 13, color: "#334155" }}>
                Payment: <strong>{formatPayment(done.paymentMethod)}</strong> ·{" "}
                <strong style={{ color: done.paymentStatus === "PAID" ? "#059669" : "#d97706" }}>
                  {formatPayment(done.paymentStatus)}
                </strong>
              </div>
            </div>

            <div style={{ textAlign: "left", background: "#f0fdfa", border: "1px solid #99f6e4", borderRadius: 12, padding: "14px 18px", margin: "14px 0 20px", fontSize: 13, color: "#0f2b46", display: "grid", gap: 6 }}>
              <b style={{ color: "#0f766e", marginBottom: 2 }}>What happens next?</b>
              <span>1. Our team calls you briefly to confirm your slot.</span>
              <span>2. Sample is collected safely at your chosen time.</span>
              <span>3. Your PDF report arrives directly in your dashboard &amp; phone.</span>
            </div>

            <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              {done.appointmentId && token && (
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => openAuthenticatedInvoice(`/appointments/${done.appointmentId}/invoice`)}
                  style={{ display: "inline-flex", gap: 6, alignItems: "center" }}
                >
                  <Printer size={15} /> Download Invoice
                </button>
              )}
              <button className="btn primary" onClick={() => navigate("/")}>
                Back to {token ? "Dashboard" : "Home"}
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (step === "details") {
                if (!form.fullName || !form.phone || !form.scheduledAt) {
                  setError("Please fill all required personal & date details");
                  return;
                }
                if (!form.testIds.length) {
                  setError("Please select at least one test or health package");
                  return;
                }
                setError("");
                setStep("payment");
              } else {
                paymentMethod === "COD" ? submitCod() : startGatewayPayment();
              }
            }}
          >
            {error && <div className="error" style={{ marginBottom: 16 }}>{error}</div>}

            {step === "details" ? (
              <>
                {/* Collection Method Toggle */}
                <div style={{ marginBottom: 20 }}>
                  <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
                    Sample Collection Preference *
                  </label>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <button
                      type="button"
                      className={`btn ${form.collectionType === "HOME" ? "primary" : "secondary"}`}
                      style={{ padding: "12px", justifyContent: "center" }}
                      onClick={() => setForm({ ...form, collectionType: "HOME" })}
                    >
                      🏠 Home Sample Collection
                    </button>
                    <button
                      type="button"
                      className={`btn ${form.collectionType === "CENTRE" ? "primary" : "secondary"}`}
                      style={{ padding: "12px", justifyContent: "center" }}
                      onClick={() => setForm({ ...form, collectionType: "CENTRE" })}
                    >
                      🏥 Centre Walk-In (Jind)
                    </button>
                  </div>
                </div>

                <div className="form-grid">
                  <Field label="Full Patient Name *">
                    <input
                      required
                      placeholder="e.g. Ramesh Kumar"
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    />
                  </Field>

                  <Field label="Contact Phone Number *">
                    <input
                      required
                      type="tel"
                      inputMode="numeric"
                      minLength={10}
                      maxLength={10}
                      pattern="[0-9]{10}"
                      onKeyDown={strictPhoneKeyDown}
                      placeholder="10-digit mobile number"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: sanitizePhone(e.target.value) })}
                    />
                  </Field>

                  <Field label="Email Address (For PDF Reports)">
                    <input
                      type="email"
                      placeholder="patient@gmail.com"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                  </Field>

                  <Field label="Preferred Date & Time Slot *">
                    <input
                      required
                      type="datetime-local"
                      value={form.scheduledAt}
                      onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                    />
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                      {[
                        { label: "Tomorrow 7:00 AM", val: getQuickSlotValue(1, 7, 0) },
                        { label: "Tomorrow 9:00 AM", val: getQuickSlotValue(1, 9, 0) },
                        { label: "Tomorrow 11:00 AM", val: getQuickSlotValue(1, 11, 0) },
                        { label: "Tomorrow 4:00 PM", val: getQuickSlotValue(1, 16, 0) },
                      ].map((slot) => (
                        <button
                          key={slot.label}
                          type="button"
                          onClick={() => setForm({ ...form, scheduledAt: slot.val })}
                          style={{
                            border: form.scheduledAt === slot.val ? "1px solid #087f8c" : "1px solid #cbd5e1",
                            background: form.scheduledAt === slot.val ? "#f0fdfa" : "#f8fafc",
                            color: form.scheduledAt === slot.val ? "#0f766e" : "#475569",
                            borderRadius: 999,
                            padding: "4px 10px",
                            fontSize: 11.5,
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          {slot.label}
                        </button>
                      ))}
                    </div>
                  </Field>

                  {form.collectionType === "HOME" && (
                    <>
                      <Field label="Home Address (Street, House No, Sector) *">
                        <input
                          required
                          placeholder="e.g. H.No 45, Model Town, Jind"
                          value={form.address}
                          onChange={(e) => setForm({ ...form, address: e.target.value })}
                        />
                      </Field>
                      <Field label="Nearby Landmark">
                        <input
                          placeholder="e.g. Near Shiv Mandir / Bal Bhawan"
                          value={form.landmark}
                          onChange={(e) => setForm({ ...form, landmark: e.target.value })}
                        />
                      </Field>
                    </>
                  )}
                </div>

                {/* Popular Packages Quick Select */}
                {packages.length > 0 && (
                  <div style={{ marginTop: 24, marginBottom: 16 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <b style={{ fontSize: 14, color: "#0f2b46" }}>⚡ Select Health Package (Auto-Selects All Included Tests)</b>
                      <small style={{ color: "#087f8c", fontWeight: 700 }}>
                        {activePackage ? `✓ ${activePackage.name} Selected` : "Save up to 64%"}
                      </small>
                    </div>
                    <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 10 }}>
                      {packages.map((pkg) => {
                        const isSelected = activePackage?.id === pkg.id;
                        const pkgTestCount = getTestIdsForPackage(pkg, catalogue).length;
                        return (
                          <button
                            key={pkg.id}
                            type="button"
                            onClick={() => selectPackage(pkg)}
                            style={{
                              background: isSelected ? "#087f8c" : "#f8fafc",
                              color: isSelected ? "#ffffff" : "#0f2b46",
                              border: isSelected ? "2px solid #065f6b" : "1px solid #cbd5e1",
                              borderRadius: 10,
                              padding: "10px 14px",
                              textAlign: "left",
                              cursor: "pointer",
                              flexShrink: 0,
                              transition: "all 0.15s ease",
                              minWidth: 220,
                              boxShadow: isSelected ? "0 4px 12px rgba(8, 127, 140, 0.25)" : "none",
                            }}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                              <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: 0.5, color: isSelected ? "#e6fffa" : "#087f8c" }}>
                                {pkg.badge || "PACKAGE"}
                              </span>
                              {isSelected ? (
                                <span style={{ fontSize: 11, fontWeight: 800, background: "#ffffff", color: "#087f8c", padding: "1px 6px", borderRadius: 4 }}>
                                  ✓ ALL SELECTED
                                </span>
                              ) : (
                                <span style={{ fontSize: 11, color: "#64748b" }}>Click to select</span>
                              )}
                            </div>
                            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>{pkg.name}</div>
                            <div style={{ fontSize: 12, color: isSelected ? "#e6fffa" : "#475569" }}>
                              <strong style={{ fontSize: 14, color: isSelected ? "#ffffff" : "#087f8c" }}>₹{pkg.price}</strong>
                              {" · "}
                              <span>{pkgTestCount > 0 ? `${pkgTestCount} Tests Included` : "Full Panel"}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Test Selection Catalogue */}
                <div style={{ marginTop: 20 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <b style={{ fontSize: 14, color: "#0f2b46" }}>Select Tests / Investigations *</b>
                    <input
                      placeholder="Filter test list..."
                      value={searchFilter}
                      onChange={(e) => setSearchFilter(e.target.value)}
                      style={{ padding: "4px 10px", fontSize: 12, borderRadius: 6, border: "1px solid #cbd5e1" }}
                    />
                  </div>

                  <div className="test-selection" style={{ maxHeight: 270, overflowY: "auto" }}>
                    {filteredCatalogue.map((t) => {
                      const isChecked = form.testIds.includes(t.id);
                      const isPartOfActivePackage = activePackage && packageTestSet.has(t.id);
                      return (
                        <label
                          key={t.id}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                            padding: "9px 12px",
                            borderBottom: "1px solid #f1f5f9",
                            background: isPartOfActivePackage ? "#f0fdf4" : isChecked ? "#f8fafc" : "#ffffff",
                            cursor: "pointer",
                            transition: "background 0.15s",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => toggleTest(t.id, e.target.checked)}
                          />
                          <span className="test-info" style={{ flex: 1 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              <b style={{ color: isPartOfActivePackage ? "#166534" : "#0f2b46" }}>{t.name}</b>
                              {isPartOfActivePackage && (
                                <span style={{ fontSize: 10, fontWeight: 800, background: "#dcfce7", color: "#15803d", padding: "1px 6px", borderRadius: 4 }}>
                                  ✓ INCLUDED IN PACKAGE
                                </span>
                              )}
                            </div>
                            <small style={{ color: "#64748b" }}>{t.category} · {t.sampleType}</small>
                          </span>
                          <span className="test-price" style={{ textAlign: "right" }}>
                            {isPartOfActivePackage ? (
                              <div>
                                <span style={{ fontWeight: 800, color: "#16a34a", fontSize: 12 }}>FREE IN PKG</span>
                                <div style={{ fontSize: 11, textDecoration: "line-through", color: "#94a3b8" }}>
                                  ₹{Number(t.price).toFixed(2)}
                                </div>
                              </div>
                            ) : (
                              <strong style={{ fontWeight: 700, color: isChecked ? "#087f8c" : "#475569" }}>
                                ₹{Number(t.price).toFixed(2)}
                              </strong>
                            )}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Summary Pill Bar */}
                <div style={{ marginTop: 20, background: "#f8fafc", padding: 16, borderRadius: 12, border: "1px solid #e2e8f0" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <span style={{ fontSize: 13, color: "#475569" }}>Selection Type:</span>
                    <strong style={{ color: activePackage ? "#087f8c" : "#334155" }}>
                      {activePackage ? `Health Package (${activePackage.name})` : "Individual Single Test Selection"}
                    </strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <span style={{ fontSize: 13, color: "#475569" }}>Tests Selected:</span>
                    <strong>{selectedTests.length} tests</strong>
                  </div>

                  {activePackage ? (
                    <>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, fontSize: 13, color: "#64748b" }}>
                        <span>If Booked as Single Tests:</span>
                        <s style={{ color: "#94a3b8" }}>₹{rawSubtotal.toFixed(2)}</s>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, fontSize: 13, color: "#087f8c" }}>
                        <span>Package Offer Price:</span>
                        <strong>₹{Number(activePackage.price).toFixed(2)}</strong>
                      </div>
                      {extraTests.length > 0 && (
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, fontSize: 13, color: "#334155" }}>
                          <span>Add-on Tests ({extraTests.length}):</span>
                          <strong>+₹{extraTestsPrice.toFixed(2)}</strong>
                        </div>
                      )}
                      {totalSavings > 0 && (
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, background: "#ecfdf5", border: "1px solid #a7f3d0", padding: "8px 12px", borderRadius: 8, color: "#065f46" }}>
                          <span style={{ fontWeight: 700 }}>🎉 Package Profit / Savings:</span>
                          <strong style={{ fontSize: 14 }}>Save ₹{totalSavings.toFixed(2)} ({Math.round((totalSavings / rawSubtotal) * 100)}% Discount)</strong>
                        </div>
                      )}
                    </>
                  ) : (
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                      <span style={{ fontSize: 13, color: "#475569" }}>Single Tests Total:</span>
                      <strong>₹{subtotal.toFixed(2)}</strong>
                    </div>
                  )}

                  {isHome && (
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, color: homeFee === 0 ? "#059669" : "#334155" }}>
                      <span style={{ fontSize: 13 }}>Home Collection:</span>
                      <strong>{homeFee === 0 ? "FREE (Orders > ₹500)" : "₹100.00"}</strong>
                    </div>
                  )}

                  <div style={{ display: "flex", justifyContent: "space-between", borderTop: "2px solid #cbd5e1", paddingTop: 10, marginTop: 6, fontSize: 17 }}>
                    <b>Final Amount to Pay:</b>
                    <b style={{ color: "#087f8c", fontSize: 20 }}>₹{total.toFixed(2)}</b>
                  </div>
                </div>

                <div className="form-actions" style={{ marginTop: 20 }}>
                  <button type="submit" className="btn primary full">
                    Continue to Payment Options →
                  </button>
                </div>
              </>
            ) : (
              <>
                <div style={{ background: "#f8fafc", padding: 18, borderRadius: 10, marginBottom: 20 }}>
                  <h3 style={{ margin: "0 0 10px", color: "#0f2b46" }}>Booking Overview</h3>
                  <div style={{ fontSize: 13, display: "grid", gap: 6 }}>
                    <div>Patient: <strong>{form.fullName}</strong> ({form.phone})</div>
                    <div>Schedule: <strong>{new Date(form.scheduledAt).toLocaleString()}</strong></div>
                    <div>Service: <strong>{isHome ? `Home Sample Collection (${form.address})` : "Lab Visit (Jind)"}</strong></div>
                    <div>Tests: <strong>{selectedTests.map((t) => t.name).join(", ")}</strong></div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: "#087f8c", marginTop: 6 }}>
                      Total Amount Due: ₹{total.toFixed(2)}
                    </div>
                  </div>
                </div>

                <label style={{ display: "block", fontSize: 14, fontWeight: 700, marginBottom: 10 }}>
                  Choose Payment Method
                </label>
                <div style={{ display: "grid", gap: 10, marginBottom: 20 }}>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: 14,
                      border: `2px solid ${paymentMethod === "UPI" ? "#087f8c" : "#e2e8f0"}`,
                      borderRadius: 10,
                      cursor: "pointer",
                      background: paymentMethod === "UPI" ? "#f0fdfa" : "#fff",
                    }}
                  >
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === "UPI"}
                      onChange={() => setPaymentMethod("UPI")}
                    />
                    <div>
                      <b>Online Payment (UPI, Google Pay, Cards, Net Banking)</b>
                      <div style={{ fontSize: 12, color: "#64748b" }}>Instant verification via secure Razorpay checkout</div>
                    </div>
                  </label>

                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: 14,
                      border: `2px solid ${paymentMethod === "COD" ? "#087f8c" : "#e2e8f0"}`,
                      borderRadius: 10,
                      cursor: "pointer",
                      background: paymentMethod === "COD" ? "#f0fdfa" : "#fff",
                    }}
                  >
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === "COD"}
                      onChange={() => setPaymentMethod("COD")}
                    />
                    <div>
                      <b>{isHome ? "Cash on Sample Collection (COD)" : "Pay at Centre Counter (Cash / UPI / Card)"}</b>
                      <div style={{ fontSize: 12, color: "#64748b" }}>
                        {isHome ? "Pay cash directly to our phlebotomist at your doorstep" : "Pay at the reception counter upon arrival for your lab test"}
                      </div>
                    </div>
                  </label>
                </div>

                <div className="form-actions">
                  <button type="button" className="btn secondary" onClick={() => setStep("details")}>
                    ← Back to Details
                  </button>
                  <button type="submit" className="btn primary" disabled={busy}>
                    {busy
                      ? "Processing..."
                      : paymentMethod === "COD"
                        ? isHome
                          ? "Confirm Booking (Cash on Pickup)"
                          : "Confirm Lab Visit Appointment"
                        : "Pay Now with Razorpay"}
                  </button>
                </div>
              </>
            )}
          </form>
        )}
      </div>
    </div>
  );
}

// ----------------------------------------------------
// Public QR Report Verification & AI Explainer
// ----------------------------------------------------
function PublicReport() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { user, token: authToken } = useApp() || {};
  const [pin, setPin] = useState("");
  const [access, setAccess] = useState("");
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [ai, setAi] = useState("");
  const [busy, setBusy] = useState(false);

  async function verify(e) {
    e.preventDefault();
    setError("");
    try {
      // Single round-trip verify + signed session token (avoids double bcrypt check)
      const r = await fetch(API + "/public/reports/" + encodeURIComponent(token) + "/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Verification failed");
      if (d.accessToken) setAccess(d.accessToken);
      setReport(d);
      if (d.aiExplanation) setAi(d.aiExplanation);
    } catch (e) {
      setError(e.message);
    }
  }

  async function explain() {
    setBusy(true);
    setError("");
    try {
      const r = await fetch(API + "/public/reports/" + token + "/ai", {
        method: "POST",
        headers: { Authorization: "Bearer " + access },
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setAi(d.explanation);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function pdf() {
    const r = await fetch(API + "/public/reports/" + token + "/pdf", {
      headers: { Authorization: "Bearer " + access },
    });
    if (!r.ok) {
      setError("Could not download report PDF");
      return;
    }
    const b = await r.blob();
    const u = URL.createObjectURL(b);
    const a = document.createElement("a");
    a.href = u;
    a.download = `DelhiLab-${report.reportNumber}.pdf`;
    a.click();
    URL.revokeObjectURL(u);
  }

  return (
    <div className="public-page" style={{ padding: "40px 16px" }}>
      <div style={{ maxWidth: 860, width: "100%", margin: "0 auto 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <button
          type="button"
          className="btn secondary"
          onClick={() => navigate(authToken && user ? (user.role === "PATIENT" ? "/" : "/appointments") : "/")}
          style={{ fontSize: 13, display: "inline-flex", alignItems: "center", gap: 6 }}
        >
          ← Back to {authToken && user ? (user.role === "PATIENT" ? "My Dashboard" : "Workspace") : "Home"}
        </button>
        {authToken && user && (
          <span style={{ fontSize: 12, color: "#64748b" }}>
            Signed in as <b>{user.name}</b>
          </span>
        )}
      </div>
      <div className="public-brand">
        <div className="brandmark">
          <Activity />
        </div>
        <b>{LAB_INFO.name}</b>
        <span>VERIFIED MEDICAL REPORT AUTHENTICATION</span>
      </div>

      {!report ? (
        <form className="login-card pin-card" onSubmit={verify} style={{ maxWidth: 440 }}>
          <div className="brandmark big" style={{ margin: "0 auto 12px" }}>
            <LockKeyhole />
          </div>
          <h1>Authenticate Report</h1>
          <p>
            Enter the 6-digit report access PIN provided on your physical bill or WhatsApp notification to unlock this digital record.
          </p>
          <label>
            6-Digit Patient Access PIN
            <input
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength="6"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="e.g. 123456"
              required
            />
          </label>
          {error && <div className="error">{error}</div>}
          <button className="btn primary full">Unlock &amp; View Report</button>
        </form>
      ) : (
        <div className="public-report" style={{ maxWidth: 860, margin: "0 auto" }}>
          {/* Header Banner */}
          <div className="report-head" style={{ borderBottom: "2px solid #087f8c", paddingBottom: 16 }}>
            <div>
              <div className="eyebrow">AUTHENTICATED CLINICAL DIAGNOSTIC REPORT</div>
              <h1 style={{ margin: "4px 0" }}>{report.patient.fullName}</h1>
              <p style={{ color: "#64748b", margin: 0 }}>
                UHID: <strong>{report.patient.patientCode}</strong> · Report No: <strong>{report.reportNumber}</strong>
                <br />
                Published At: {new Date(report.publishedAt).toLocaleString("en-IN")}
              </p>
            </div>
            <button className="btn primary" onClick={pdf} style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
              <Download size={16} /> Download Official PDF Report
            </button>
          </div>

          {/* Test Results Table */}
          <div className="table-scroll" style={{ margin: "24px 0" }}>
            <table>
              <thead>
                <tr>
                  <th>INVESTIGATION</th>
                  <th>RESULT VALUE</th>
                  <th>UNIT</th>
                  <th>BIOLOGICAL REF. RANGE</th>
                  <th>FLAG</th>
                </tr>
              </thead>
              <tbody>
                {report.tests.map((t, idx) => (
                  <tr key={idx}>
                    <td>
                      <b>{t.name}</b>
                      {t.technicianNote && <div className="muted">{t.technicianNote}</div>}
                    </td>
                    <td>
                      <b style={{ color: t.flag === "HIGH" || t.flag === "CRITICAL" ? "#c5221f" : t.flag === "LOW" ? "#d97706" : "#0f2b46" }}>
                        {t.resultValue || "—"} {t.flag === "HIGH" ? "▲" : t.flag === "LOW" ? "▼" : ""}
                      </b>
                    </td>
                    <td>{t.unit || "—"}</td>
                    <td>{t.referenceRange || "Standard"}</td>
                    <td>
                      <span className={`pill ${t.flag?.toLowerCase() || "good"}`}>
                        {t.flag || "NORMAL"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* AI Clinical Explainer Box */}
          <div style={{ background: "#f0fdfa", border: "1px solid #99f6e4", borderRadius: 12, padding: 20, margin: "24px 0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#0f766e", fontWeight: 700 }}>
                <Sparkles size={18} /> AI Clinical Report Explanation
              </div>
              {!ai && (
                <button className="btn tiny-btn secondary" onClick={explain} disabled={busy}>
                  {busy ? "Analyzing..." : "Generate AI Summary"}
                </button>
              )}
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "#134e4a", lineHeight: 1.6 }}>
              {ai || "Click the button above to generate a plain-English, educational summary of your test parameters."}
            </p>
          </div>

          <div style={{ textAlign: "center", color: "#64748b", fontSize: 12, borderTop: "1px solid #e2e8f0", paddingTop: 16 }}>
            {LAB_INFO.fullName} · {LAB_INFO.regNo} · Certified under Information Technology Act 2000.
          </div>
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------
// Patient Portal Component (Trends & Invoices)
// ----------------------------------------------------
function PatientPortal() {
  const navigate = useNavigate();
  const { user, logout, openProfileModal } = useApp();
  const [profile, setProfile] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [reports, setReports] = useState([]);
  const [catalogue, setCatalogue] = useState([]);
  const [packages, setPackages] = useState([]);
  const [selectedTestIds, setSelectedTestIds] = useState([]);
  const [scheduledAt, setScheduledAt] = useState("");
  const [collectionType, setCollectionType] = useState("HOME"); // "HOME" or "CENTRE"
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [searchTest, setSearchTest] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [patientMenuOpen, setPatientMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "reports" | "appointments" | "packages" | "assistant"
  const [reportSearch, setReportSearch] = useState("");
  const [apptFilter, setApptFilter] = useState("ALL");
  const [portalLoading, setPortalLoading] = useState(true);

  // AI Chat states
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const chatEndRef = useRef(null);

  async function load() {
    try {
      const [p, a, r, tests, pkgs] = await Promise.all([
        request("/patient/me"),
        request("/patient/appointments"),
        request("/patient/reports"),
        fetchPublicTests(),
        fetchPublicPackages(),
      ]);
      setProfile(p);
      setAppointments(Array.isArray(a) ? a : []);
      setReports(Array.isArray(r) ? r : []);
      setCatalogue(Array.isArray(tests) ? tests : []);
      setPackages(Array.isArray(pkgs) ? pkgs : []);
    } catch (e) {
      setError(e.message);
    } finally {
      setPortalLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [user?.name, user?.email]);

  useEffect(() => {
    if (bookModalOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [bookModalOpen]);

  function openBookingModal(preselectPkg = null) {
    setError("");
    setMessage("");
    if (!scheduledAt) {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      d.setHours(8, 30, 0, 0);
      const tzOffset = d.getTimezoneOffset() * 60000;
      setScheduledAt(new Date(d.getTime() - tzOffset).toISOString().slice(0, 16));
    }
    if (preselectPkg && preselectPkg.id) {
      const pkgTestIds = getTestIdsForPackage(preselectPkg, catalogue);
      if (pkgTestIds.length) {
        setSelectedTestIds(pkgTestIds);
        setNotes(`[Package: ${preselectPkg.name}]`);
      }
    }
    setBookModalOpen(true);
  }

  useEffect(() => {
    if (activeTab === "assistant" && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatMessages, chatBusy, activeTab]);

  function togglePackage(pkg) {
    const pkgTestIds = getTestIdsForPackage(pkg, catalogue);
    if (!pkgTestIds.length) return;
    const allSelected = pkgTestIds.every((id) => selectedTestIds.includes(id));
    if (allSelected) {
      setSelectedTestIds((prev) => prev.filter((id) => !pkgTestIds.includes(id)));
    } else {
      setSelectedTestIds((prev) => Array.from(new Set([...prev, ...pkgTestIds])));
    }
  }

  async function book(e) {
    if (e) e.preventDefault();
    setError("");
    setMessage("");

    if (!selectedTestIds.length) {
      setError("Please select at least one test or health package.");
      return;
    }
    if (!scheduledAt) {
      setError("Please select a preferred appointment date and time.");
      return;
    }

    setBookingBusy(true);
    try {
      const typeLabel = collectionType === "HOME" ? "[Home Sample Pickup]" : "[Centre Walk-In Visit]";
      const fullNotes = `${typeLabel} ${notes.trim()}`.trim();
      await request("/patient/appointments", {
        method: "POST",
        body: JSON.stringify({ scheduledAt, notes: fullNotes, testIds: selectedTestIds }),
      });
      setNotes("");
      setSelectedTestIds([]);
      setBookModalOpen(false);
      setMessage("Appointment scheduled successfully! Our diagnostic team will contact you shortly.");
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBookingBusy(false);
    }
  }

  async function sendChat(e) {
    e?.preventDefault();
    const text = chatInput.trim();
    if (!text || chatBusy) return;

    const nextMessages = [...chatMessages, { role: "user", content: text }];
    setChatMessages(nextMessages);
    setChatInput("");
    setChatBusy(true);

    try {
      const result = await request("/patient/ai-chat", {
        method: "POST",
        body: JSON.stringify({ message: text, history: chatMessages.slice(-6) }),
      });
      setChatMessages((c) => [...c, { role: "assistant", content: result.reply }]);
    } catch (err) {
      setChatMessages((c) => [
        ...c,
        { role: "assistant", content: "Thank you for asking. For exact interpretation of your lab tests, please consult your physician." },
      ]);
    } finally {
      setChatBusy(false);
    }
  }

  async function downloadReport(id, number) {
    try {
      let resp = await fetch(API + "/patient/reports/" + id + "/pdf", {
        credentials: "include",
      });
      if (resp.status === 401 && (await tryRefreshSession())) {
        resp = await fetch(API + "/patient/reports/" + id + "/pdf", {
          credentials: "include",
        });
      }
      if (!resp.ok) throw new Error("Could not download report PDF");
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `DelhiLab-${number}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e.message);
    }
  }

  // Extract health trend metrics from reports
  const allTestsExtracted = reports.flatMap((r) => r.tests || []);
  const fastingSugarTests = allTestsExtracted.filter(
    (t) =>
      t.test?.name?.toLowerCase().includes("glucose") ||
      t.test?.name?.toLowerCase().includes("sugar"),
  );
  const hba1cTests = allTestsExtracted.filter((t) =>
    t.test?.name?.toLowerCase().includes("hba1c"),
  );

  // Smart dashboard summaries
  const upcomingAppointments = appointments
    .filter((a) => a.status === "REQUESTED" || a.status === "CONFIRMED")
    .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));
  const nextAppointment = upcomingAppointments[0] || null;
  const pendingDuesPaise = appointments
    .filter((a) => a.status !== "CANCELLED" && a.paymentStatus !== "PAID")
    .reduce((sum, a) => sum + (a.paymentAmountPaise || 0), 0);

  const filteredReports = reports.filter((r) => {
    const q = reportSearch.trim().toLowerCase();
    if (!q) return true;
    const names = (r.tests || []).map((x) => x.test?.name || "").join(" ").toLowerCase();
    return `${r.reportNumber || ""} ${names}`.toLowerCase().includes(q);
  });

  const filteredAppointments = appointments.filter((a) => {
    if (apptFilter === "ALL") return true;
    if (apptFilter === "UPCOMING") return a.status === "REQUESTED" || a.status === "CONFIRMED";
    return a.status === apptFilter;
  });

  // Greeting by time of day
  const hourNow = new Date().getHours();
  const greetingLabel =
    hourNow < 12 ? "Good morning" : hourNow < 17 ? "Good afternoon" : "Good evening";
  const firstName = (profile?.fullName || user?.name || "Patient").split(" ")[0];

  // Computed values for booking modal
  const selectedTests = catalogue.filter((t) => selectedTestIds.includes(t.id));
  const totalAmountPaise = selectedTests.reduce((sum, t) => sum + (t.pricePaise || 0), 0);
  const categories = ["ALL", ...Array.from(new Set(catalogue.map((t) => t.category).filter(Boolean)))];
  const filteredCatalogue = catalogue.filter((t) => {
    const matchesCat = categoryFilter === "ALL" || t.category === categoryFilter;
    const matchesSearch = `${t.name || ""} ${t.code || ""} ${t.category || ""}`
      .toLowerCase()
      .includes(searchTest.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const tabItems = [
    { id: "overview", label: "Overview", icon: LayoutDashboard, badge: null },
    { id: "reports", label: "My Reports", icon: FileText, badge: reports.length || null },
    { id: "appointments", label: "Appointments & Bills", icon: CalendarDays, badge: upcomingAppointments.length || null },
    { id: "packages", label: "Health Packages", icon: HeartPulse, badge: packages.length || null },
    { id: "assistant", label: "AI Assistant", icon: Sparkles, badge: null },
  ];

  const isHomeAppt = (a) =>
    a?.collectionType === "HOME" || /home/i.test(a?.notes || "");

  if (portalLoading) {
    return <CircularLoader fullScreen />;
  }

  return (
    <div className="patient-portal-page">
      {/* Sticky Top Patient Header Bar */}
      <header className="patient-nav-header">
        <div className="pd-brand" onClick={() => setActiveTab("overview")}>
          <div className="brandmark" style={{ width: 38, height: 38, borderRadius: 11 }}>
            <Activity size={20} />
          </div>
          <div>
            <b>{LAB_INFO.name}</b>
            <span>Patient Health Portal</span>
          </div>
        </div>

        <div className="pd-header-actions">
          <button
            type="button"
            className="btn secondary pd-hide-mobile"
            onClick={() => navigate("/")}
            style={{ padding: "8px 14px", fontSize: 13 }}
          >
            Lab Home
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={() => openBookingModal()}
            style={{ padding: "8px 16px", fontSize: 13, display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <Plus size={15} /> Book a Test
          </button>

          {/* Top-Right User Avatar Menu */}
          <div style={{ position: "relative" }}>
            <button
              type="button"
              className="pd-avatar-btn"
              onClick={() => setPatientMenuOpen(!patientMenuOpen)}
              title={`Logged in as ${profile?.fullName || user?.name || "Patient"}`}
            >
              {(profile?.fullName || user?.name || "P").slice(0, 1).toUpperCase()}
            </button>

            {patientMenuOpen && (
              <>
                <div
                  style={{ position: "fixed", inset: 0, zIndex: 998 }}
                  onClick={() => setPatientMenuOpen(false)}
                />
                <div className="pd-avatar-menu">
                  <div className="pd-avatar-menu-head">
                    <b>{profile?.fullName || user?.name}</b>
                    <span>{user?.email}</span>
                    <small>UHID: {profile?.patientCode || "—"} · {profile?.phone || "No phone"}</small>
                  </div>
                  <button
                    type="button"
                    className="pd-avatar-menu-item"
                    onClick={() => {
                      setPatientMenuOpen(false);
                      openProfileModal();
                    }}
                  >
                    <User size={15} color="#087f8c" />
                    My Profile &amp; Settings
                  </button>
                  <button
                    type="button"
                    className="pd-avatar-menu-item"
                    onClick={() => {
                      setPatientMenuOpen(false);
                      setActiveTab("appointments");
                    }}
                  >
                    <Printer size={15} color="#2563eb" />
                    Invoices &amp; Receipts
                  </button>
                  <div className="pd-menu-divider" />
                  <button
                    type="button"
                    className="pd-avatar-menu-item danger"
                    onClick={() => {
                      setPatientMenuOpen(false);
                      logout();
                    }}
                  >
                    <LogOut size={15} />
                    Sign Out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="patient-portal-container">
        {/* Welcome Hero Banner */}
        <section className="patient-welcome-banner pd-hero">
          <div className="pd-hero-copy">
            <div className="pd-hero-eyebrow">
              <ShieldCheck size={14} /> NABL ISO 15189 Certified Patient Workspace
            </div>
            <h1>
              {greetingLabel}, {firstName} 👋
            </h1>
            <p>
              Track doorstep sample pickups, download QR-verified pathology reports, and get instant AI preparation help — all in one place.
            </p>
            <div className="patient-welcome-meta">
              <span className="patient-meta-pill">UHID: {profile?.patientCode || "PAT-1001"}</span>
              <span className="patient-meta-pill">
                <Phone size={12} /> {profile?.phone || "Add phone in Profile"}
              </span>
              <span className="patient-meta-pill">
                <Mail size={12} /> {user?.email || "—"}
              </span>
            </div>
          </div>

          <div className="pd-hero-actions">
            <button
              type="button"
              className="pd-hero-btn-primary"
              onClick={() => openBookingModal()}
            >
              <CalendarDays size={16} /> Book Home Collection
            </button>
            <button
              type="button"
              className="pd-hero-btn-ghost"
              onClick={() => setActiveTab("assistant")}
            >
              <Sparkles size={16} /> Ask AI Assistant
            </button>
          </div>
        </section>

        {error && <div className="error" style={{ marginBottom: 16 }}>{error}</div>}
        {message && (
          <div className="pd-toast-success">
            <CheckCircle2 size={17} />
            <span>{message}</span>
            <button type="button" onClick={() => setMessage("")} aria-label="Dismiss">
              <X size={15} />
            </button>
          </div>
        )}

        {/* 4 Clickable KPI Stat Cards */}
        <div className="pd-stat-grid">
          <button type="button" className="patient-stat-card pd-stat-btn" onClick={() => setActiveTab("reports")}>
            <div className="icon-box green">
              <FileCheck size={22} />
            </div>
            <div className="pd-stat-body">
              <span className="pd-stat-label">Reports Ready</span>
              <strong>{reports.length}</strong>
              <small>Verified PDF downloads</small>
            </div>
            <ChevronRight size={16} className="pd-stat-arrow" />
          </button>

          <button type="button" className="patient-stat-card pd-stat-btn" onClick={() => { setApptFilter("UPCOMING"); setActiveTab("appointments"); }}>
            <div className="icon-box blue">
              <Clock3 size={22} />
            </div>
            <div className="pd-stat-body">
              <span className="pd-stat-label">Upcoming Visits</span>
              <strong>{upcomingAppointments.length}</strong>
              <small>{nextAppointment ? "Next pickup scheduled" : "No pending visits"}</small>
            </div>
            <ChevronRight size={16} className="pd-stat-arrow" />
          </button>

          <button type="button" className="patient-stat-card pd-stat-btn" onClick={() => { setApptFilter("ALL"); setActiveTab("appointments"); }}>
            <div className="icon-box purple">
              <CalendarDays size={22} />
            </div>
            <div className="pd-stat-body">
              <span className="pd-stat-label">Total Bookings</span>
              <strong>{appointments.length}</strong>
              <small>Home &amp; lab visits</small>
            </div>
            <ChevronRight size={16} className="pd-stat-arrow" />
          </button>

          <button type="button" className="patient-stat-card pd-stat-btn" onClick={() => setActiveTab("appointments")}>
            <div className={`icon-box ${pendingDuesPaise > 0 ? "amber" : "green"}`}>
              <IndianRupee size={22} />
            </div>
            <div className="pd-stat-body">
              <span className="pd-stat-label">Pending Dues</span>
              <strong>₹{(pendingDuesPaise / 100).toFixed(0)}</strong>
              <small>{pendingDuesPaise > 0 ? "Pay at pickup or lab" : "All bills cleared ✓"}</small>
            </div>
            <ChevronRight size={16} className="pd-stat-arrow" />
          </button>
        </div>

        {/* Organized Tab Bar */}
        <nav className="pd-tabs" aria-label="Patient dashboard sections">
          {tabItems.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`pd-tab ${isActive ? "active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={16} />
                <span>{tab.label}</span>
                {tab.badge ? <em className="pd-tab-badge">{tab.badge}</em> : null}
              </button>
            );
          })}
        </nav>

        {/* ================= OVERVIEW TAB ================= */}
        {activeTab === "overview" && (
          <div className="pd-overview-grid">
            {/* Left Main Column */}
            <div className="pd-col-main">
              {/* Next Appointment Spotlight */}
              <div className="pd-card">
                <div className="pd-card-head">
                  <div>
                    <h3>Upcoming Appointment</h3>
                    <p>Your next scheduled diagnostic collection or lab visit.</p>
                  </div>
                  <button
                    type="button"
                    className="pd-link-btn"
                    onClick={() => setActiveTab("appointments")}
                  >
                    View all →
                  </button>
                </div>

                {nextAppointment ? (
                  <div className="pd-next-appt">
                    <div className="pd-next-appt-top">
                      <div>
                        <span className={`type-badge ${isHomeAppt(nextAppointment) ? "home" : "centre"}`}>
                          {isHomeAppt(nextAppointment) ? "🏠 Home Sample Pickup" : "🏥 Centre Walk-In"}
                        </span>
                        <span className={`status-pill ${nextAppointment.status.toLowerCase()}`} style={{ marginLeft: 8 }}>
                          {formatStatus(nextAppointment.status)}
                        </span>
                      </div>
                      <strong className="pd-price-tag">
                        ₹{((nextAppointment.paymentAmountPaise || 0) / 100).toFixed(0)}
                      </strong>
                    </div>

                    <div className="pd-next-appt-date">
                      <CalendarDays size={16} color="#087f8c" />
                      <span>
                        {new Date(nextAppointment.scheduledAt).toLocaleString("en-IN", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    <div className="pd-next-appt-tests">
                      {nextAppointment.requestedTests?.length
                        ? nextAppointment.requestedTests.map((i) => i.test?.name).join(" · ")
                        : "Diagnostic Consultation"}
                    </div>

                    <div className="pd-next-appt-actions">
                      <button
                        type="button"
                        className="btn tiny-btn secondary"
                        onClick={() =>
                          openAuthenticatedInvoice(
                            `/patient/appointments/${nextAppointment.id}/invoice?format=pdf`,
                          )
                        }
                      >
                        <Printer size={13} /> Tax Invoice
                      </button>
                      <span className={`status-pill ${nextAppointment.paymentStatus === "PAID" ? "good" : "warning"}`}>
                        {formatPayment(nextAppointment.paymentStatus)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="pd-empty-soft">
                    <div className="pd-empty-icon">
                      <CalendarDays size={24} />
                    </div>
                    <div>
                      <b>No upcoming appointment scheduled</b>
                      <p>Book a fasting blood test or full-body checkup with doorstep pickup starting 6:30 AM.</p>
                    </div>
                    <button type="button" className="btn primary" onClick={() => openBookingModal()}>
                      Book Now
                    </button>
                  </div>
                )}
              </div>

              {/* Recent Reports Card */}
              <div className="pd-card">
                <div className="pd-card-head">
                  <div>
                    <h3>Recent Diagnostic Reports</h3>
                    <p>QR-authenticated clinical reports signed by our pathologist.</p>
                  </div>
                  <button
                    type="button"
                    className="pd-link-btn"
                    onClick={() => setActiveTab("reports")}
                  >
                    All reports →
                  </button>
                </div>

                {reports.length > 0 ? (
                  <div className="pd-report-list">
                    {reports.slice(0, 3).map((r) => (
                      <div key={r.id} className="pd-report-item">
                        <div className="pd-report-icon">
                          <FileText size={18} />
                        </div>
                        <div className="pd-report-info">
                          <div className="pd-report-title">
                            <span className="uhid-pill">{r.reportNumber}</span>
                            <small>
                              {new Date(r.publishedAt || r.createdAt).toLocaleDateString("en-IN", {
                                dateStyle: "medium",
                              })}
                            </small>
                          </div>
                          <b>{(r.tests || []).map((x) => x.test?.name).join(", ") || "Lab Report"}</b>
                        </div>
                        <button
                          type="button"
                          className="btn tiny-btn primary"
                          onClick={() => downloadReport(r.id, r.reportNumber)}
                        >
                          <Download size={13} /> PDF
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="pd-empty-soft">
                    <div className="pd-empty-icon muted">
                      <FileText size={24} />
                    </div>
                    <div>
                      <b>No published reports yet</b>
                      <p>Your verified PDF reports will show up right here once processed.</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Health Trends Visualizer */}
              {(fastingSugarTests.length > 0 || hba1cTests.length > 0) && (
                <div className="pd-card health-trends-panel" style={{ margin: 0 }}>
                  <div className="pd-card-head" style={{ marginBottom: 14 }}>
                    <div>
                      <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <TrendingUp size={18} color="#087f8c" /> Health Trends Snapshot
                      </h3>
                      <p>Recurring lab indicators across your recent reports.</p>
                    </div>
                  </div>
                  {[...fastingSugarTests.slice(0, 2), ...hba1cTests.slice(0, 1)].map((t, i) => (
                    <div key={i} className="trend-metric-card">
                      <div className="trend-metric-row">
                        <b style={{ color: "#0f2b46", fontSize: 13.5 }}>{t.test?.name}</b>
                        <span className={`status-pill ${t.flag === "HIGH" ? "danger" : "good"}`}>
                          {t.resultValue} {t.unit} ({t.flag || "NORMAL"})
                        </span>
                      </div>
                      <div className="trend-bar-track">
                        <div
                          className={`trend-bar-fill ${t.flag === "HIGH" ? "high" : "normal"}`}
                          style={{ width: `${Math.min(100, Math.max(8, (Number(t.resultValue) / 200) * 100))}%` }}
                        />
                      </div>
                      <small style={{ color: "#64748b", fontSize: 11.5 }}>
                        Reference Range: {t.referenceRange || "70.0 - 99.0 mg/dL"}
                      </small>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right Sidebar Column */}
            <div className="pd-col-side">
              {/* Quick Actions */}
              <div className="pd-card">
                <div className="pd-card-head" style={{ marginBottom: 12 }}>
                  <div>
                    <h3>Quick Actions</h3>
                    <p>Frequently used shortcuts</p>
                  </div>
                </div>
                <div className="pd-quick-grid">
                  <button type="button" className="pd-quick-tile" onClick={() => openBookingModal()}>
                    <span className="pd-q-icon teal"><CalendarDays size={18} /></span>
                    <b>Book Test</b>
                    <small>Home pickup</small>
                  </button>
                  <button type="button" className="pd-quick-tile" onClick={() => setActiveTab("reports")}>
                    <span className="pd-q-icon green"><Download size={18} /></span>
                    <b>Reports</b>
                    <small>{reports.length} ready</small>
                  </button>
                  <button type="button" className="pd-quick-tile" onClick={() => setActiveTab("packages")}>
                    <span className="pd-q-icon blue"><HeartPulse size={18} /></span>
                    <b>Packages</b>
                    <small>Save up to 64%</small>
                  </button>
                  <button type="button" className="pd-quick-tile" onClick={() => setActiveTab("assistant")}>
                    <span className="pd-q-icon purple"><Bot size={18} /></span>
                    <b>AI Help</b>
                    <small>Prep &amp; Q&amp;A</small>
                  </button>
                  <button type="button" className="pd-quick-tile" onClick={() => openProfileModal()}>
                    <span className="pd-q-icon slate"><User size={18} /></span>
                    <b>Profile</b>
                    <small>Edit details</small>
                  </button>
                  <a
                    className="pd-quick-tile"
                    href={`https://wa.me/${LAB_INFO.phoneClean}?text=Hello%20${encodeURIComponent(LAB_INFO.name)}%2C%20I%20need%20help%20with%20my%20booking%20or%20report.`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span className="pd-q-icon emerald"><MessageCircle size={18} /></span>
                    <b>WhatsApp</b>
                    <small>24x7 support</small>
                  </a>
                </div>
              </div>

              {/* Popular Health Packages Preview */}
              {packages.length > 0 && (
                <div className="pd-card">
                  <div className="pd-card-head" style={{ marginBottom: 12 }}>
                    <div>
                      <h3>Popular Checkups</h3>
                      <p>Preventive panels at discounted rates</p>
                    </div>
                    <button type="button" className="pd-link-btn" onClick={() => setActiveTab("packages")}>
                      See all →
                    </button>
                  </div>
                  <div className="pd-mini-pkg-list">
                    {packages.slice(0, 3).map((pkg) => {
                      const count = getTestIdsForPackage(pkg, catalogue).length;
                      return (
                        <div key={pkg.id} className="pd-mini-pkg">
                          <div>
                            <span className="pd-pkg-chip">{pkg.badge || "CHECKUP"}</span>
                            <b>{pkg.name}</b>
                            <small>{count > 0 ? `${count} tests included` : "Comprehensive panel"}</small>
                          </div>
                          <div className="pd-mini-pkg-right">
                            <strong>₹{pkg.price}</strong>
                            <button
                              type="button"
                              className="btn tiny-btn primary"
                              onClick={() => openBookingModal(pkg)}
                            >
                              Book
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Lab Support Strip */}
              <div className="pd-support-card">
                <div className="pd-support-icon">
                  <Award size={20} />
                </div>
                <div>
                  <b>Need help understanding a report?</b>
                  <p>{LAB_INFO.phone} · {LAB_INFO.hoursWeekday}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= REPORTS TAB ================= */}
        {activeTab === "reports" && (
          <div className="pd-card">
            <div className="pd-card-head pd-wrap-head">
              <div>
                <h3>My Published Diagnostic Reports</h3>
                <p>Official NABL-style PDF reports signed with cryptographic QR verification.</p>
              </div>
              <div className="pd-search-wrap">
                <Search size={15} />
                <input
                  placeholder="Search by report no. or test..."
                  value={reportSearch}
                  onChange={(e) => setReportSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: "20%" }}>REPORT NO</th>
                    <th style={{ width: "44%" }}>INVESTIGATIONS &amp; PROFILES</th>
                    <th style={{ width: "16%" }}>PUBLISHED</th>
                    <th style={{ width: "20%", textAlign: "right" }}>DOWNLOAD</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredReports.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <span className="uhid-pill">{r.reportNumber}</span>
                      </td>
                      <td style={{ maxWidth: 320, whiteSpace: "normal" }}>
                        <b style={{ color: "#0f2b46", fontSize: 13.5 }}>
                          {(r.tests || []).map((x) => x.test?.name).join(", ")}
                        </b>
                      </td>
                      <td style={{ color: "#64748b", fontSize: 13 }}>
                        {new Date(r.publishedAt || r.createdAt).toLocaleDateString("en-IN", { dateStyle: "medium" })}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          type="button"
                          className="btn tiny-btn primary"
                          onClick={() => downloadReport(r.id, r.reportNumber)}
                        >
                          <Download size={13} /> Official PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!filteredReports.length && (
                <div className="empty" style={{ padding: "40px 16px" }}>
                  <FileText size={32} color="#cbd5e1" style={{ margin: "0 auto 8px", display: "block" }} />
                  <b>{reportSearch ? "No matching reports found." : "No published reports found yet."}</b>
                  <p style={{ margin: "4px 0 0", color: "#94a3b8", fontSize: 12.5 }}>
                    {reportSearch
                      ? "Try searching with a different keyword or report number."
                      : "Once your specimens are verified by our pathologist, downloadable PDFs will appear here."}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= APPOINTMENTS & BILLS TAB ================= */}
        {activeTab === "appointments" && (
          <div className="pd-card">
            <div className="pd-card-head pd-wrap-head">
              <div>
                <h3>My Appointments &amp; Tax Invoices</h3>
                <p>Track home collections, walk-in visits, and download GST receipts (Section 80D eligible).</p>
              </div>
              <button type="button" className="btn primary" onClick={() => openBookingModal()}>
                <Plus size={14} /> Book Appointment
              </button>
            </div>

            <div className="pd-filter-pills">
              {[
                { id: "ALL", label: `All (${appointments.length})` },
                { id: "UPCOMING", label: `Upcoming (${upcomingAppointments.length})` },
                { id: "COMPLETED", label: `Completed (${appointments.filter((a) => a.status === "COMPLETED").length})` },
                { id: "CANCELLED", label: `Cancelled (${appointments.filter((a) => a.status === "CANCELLED").length})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`pd-filter-pill ${apptFilter === f.id ? "active" : ""}`}
                  onClick={() => setApptFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: "22%" }}>DATE &amp; TYPE</th>
                    <th style={{ width: "14%" }}>STATUS</th>
                    <th style={{ width: "34%" }}>TESTS / REMARKS</th>
                    <th style={{ width: "15%" }}>PAYMENT</th>
                    <th style={{ width: "15%", textAlign: "right" }}>INVOICE</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAppointments.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <div style={{ fontWeight: 650, color: "#0f2b46", fontSize: 13 }}>
                          {new Date(a.scheduledAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                        </div>
                        <div style={{ marginTop: 4 }}>
                          {isHomeAppt(a) ? (
                            <span className="type-badge home">🏠 Home Pickup</span>
                          ) : (
                            <span className="type-badge centre">🏥 Centre Visit</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className={`status-pill ${a.status.toLowerCase()}`}>{formatStatus(a.status)}</span>
                      </td>
                      <td style={{ maxWidth: 260, whiteSpace: "normal" }}>
                        <div style={{ fontWeight: 600, color: "#0f2b46", fontSize: 13 }}>
                          {a.requestedTests?.length
                            ? a.requestedTests.map((i) => i.test?.name).join(", ")
                            : "Diagnostic Consultation"}
                        </div>
                        {a.notes ? (
                          <div style={{ color: "#64748b", fontSize: 11.5, marginTop: 3 }}>
                            {a.notes}
                          </div>
                        ) : null}
                      </td>
                      <td>
                        <div style={{ fontWeight: 800, color: "#0f2b46", fontSize: 13.5 }}>
                          ₹{((a.paymentAmountPaise || 0) / 100).toFixed(2)}
                        </div>
                        <span className={`status-pill ${a.paymentStatus === "PAID" ? "good" : "warning"}`} style={{ marginTop: 4 }}>
                          {formatPayment(a.paymentStatus)}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          type="button"
                          className="btn tiny-btn secondary"
                          onClick={() => openAuthenticatedInvoice(`/patient/appointments/${a.id}/invoice?format=pdf`)}
                        >
                          <Printer size={12} /> Receipt
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!filteredAppointments.length && (
                <div className="empty" style={{ padding: "40px 16px" }}>
                  <CalendarDays size={32} color="#cbd5e1" style={{ margin: "0 auto 8px", display: "block" }} />
                  <b>No appointments in this view.</b>
                  <p style={{ margin: "4px 0 12px", color: "#94a3b8", fontSize: 12.5 }}>
                    Book your routine blood test or preventive checkup in under 60 seconds.
                  </p>
                  <button type="button" className="btn primary" onClick={() => openBookingModal()}>
                    Book Your First Test →
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= HEALTH PACKAGES TAB ================= */}
        {activeTab === "packages" && (
          <div className="pd-card">
            <div className="pd-card-head">
              <div>
                <h3>Curated Preventive Health Packages</h3>
                <p>Full-body screenings designed by our pathologist with FREE doorstep pickup above ₹500.</p>
              </div>
            </div>
            <div className="pd-pkg-grid">
              {packages.map((pkg) => {
                const count = getTestIdsForPackage(pkg, catalogue).length;
                return (
                  <div key={pkg.id} className="pd-pkg-card">
                    <div className="pd-pkg-card-top">
                      <span className="pd-pkg-chip">{pkg.badge || "HEALTH PACKAGE"}</span>
                      <span className="pd-pkg-count">{count > 0 ? `${count} tests` : "Full panel"}</span>
                    </div>
                    <h4>{pkg.name}</h4>
                    <p>{pkg.tagline || pkg.description || "Comprehensive preventive screening panel."}</p>
                    <div className="pd-pkg-card-footer">
                      <div>
                        <strong>₹{pkg.price}</strong>
                        <small>All inclusive</small>
                      </div>
                      <button
                        type="button"
                        className="btn primary"
                        onClick={() => openBookingModal(pkg)}
                      >
                        Book Now →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            {!packages.length && (
              <div className="empty" style={{ padding: "36px 16px" }}>
                <b>Packages are loading or unavailable right now.</b>
              </div>
            )}
          </div>
        )}

        {/* ================= AI ASSISTANT TAB ================= */}
        {activeTab === "assistant" && (
          <div className="pd-card pd-chat-card">
            <div className="pd-card-head" style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div className="pd-q-icon purple" style={{ width: 44, height: 44, borderRadius: 12 }}>
                  <Bot size={22} />
                </div>
                <div>
                  <h3>LabCare AI Health Assistant</h3>
                  <p>Instant help with fasting rules, test preparation, and report terms.</p>
                </div>
              </div>
              {chatMessages.length > 0 && (
                <button
                  type="button"
                  className="btn tiny-btn secondary"
                  onClick={() => setChatMessages([])}
                >
                  <RotateCcw size={13} /> Clear Chat
                </button>
              )}
            </div>

            <div className="pd-prompt-chips">
              {[
                "Do I need to fast before a CBC test?",
                "What does elevated fasting blood sugar mean?",
                "How to prepare for a thyroid profile?",
                "How long does it take for lipid profile reports?",
              ].map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="pd-prompt-chip"
                  onClick={() => setChatInput(q)}
                >
                  💡 {q}
                </button>
              ))}
            </div>

            <div className="pd-chat-box">
              {chatMessages.length === 0 ? (
                <div className="pd-chat-empty">
                  <Sparkles size={26} color="#7c3aed" />
                  <b>Hello {firstName}! How can I help today?</b>
                  <p>Ask any question about test preparation, fasting hours, or sample types. For diagnosis, always consult your doctor.</p>
                </div>
              ) : (
                chatMessages.map((m, i) => (
                  <div key={i} className={`pd-chat-bubble ${m.role}`}>
                    {m.content}
                  </div>
                ))
              )}
              {chatBusy && <div className="pd-chat-typing">Assistant is thinking...</div>}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={sendChat} className="pd-chat-form">
              <input
                placeholder="Ask about fasting, test preparation, or report parameters..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
              />
              <button className="btn primary" disabled={chatBusy || !chatInput.trim()}>
                <Send size={15} /> Send
              </button>
            </form>
            <small className="pd-chat-disclaimer">
              Note: AI responses are for general educational guidance only and do not replace professional medical advice.
            </small>
          </div>
        )}
      </div>

      {/* Interactive In-Portal Diagnostic Service Booking Modal */}
      {bookModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setBookModalOpen(false)}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: "100vw",
            height: "100vh",
            zIndex: 99999,
            background: "rgba(15, 23, 42, 0.75)",
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px 16px",
            overflowY: "auto",
          }}
        >
          <div
            className="modal wide"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: 780,
              width: "100%",
              borderRadius: 18,
              overflow: "hidden",
              padding: 0,
              maxHeight: "90vh",
              display: "flex",
              flexDirection: "column",
              background: "#ffffff",
              boxShadow: "0 25px 60px rgba(0, 0, 0, 0.4)",
              position: "relative",
              margin: "auto",
            }}
          >
            {/* Modal Header */}
            <div style={{ background: "linear-gradient(135deg, #087f8c 0%, #0f2b46 100%)", padding: "20px 24px", color: "#fff", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 750, color: "#fff", display: "flex", alignItems: "center", gap: 8 }}>
                  <CalendarDays size={20} /> Schedule Diagnostic Service
                </h3>
                <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#e0f2fe" }}>
                  Select tests or preventive packages for certified NABL accredited laboratory processing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookModalOpen(false)}
                style={{ background: "rgba(255,255,255,0.15)", border: "none", color: "#fff", width: 32, height: 32, borderRadius: "50%", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <form onSubmit={book} style={{ padding: "22px 26px", overflowY: "auto", flex: 1 }}>
              {/* Collection Preference */}
              <div style={{ marginBottom: 18 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#0f2b46", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
                  1. Choose Sample Collection Preference
                </label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <button
                    type="button"
                    onClick={() => setCollectionType("HOME")}
                    style={{
                      padding: "12px 14px",
                      borderRadius: 10,
                      border: collectionType === "HOME" ? "2px solid #087f8c" : "1px solid #cbd5e1",
                      background: collectionType === "HOME" ? "#f0fdfa" : "#fff",
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: collectionType === "HOME" ? "#087f8c" : "#1e293b", display: "flex", alignItems: "center", gap: 6 }}>
                      🏠 Home Sample Pickup
                    </div>
                    <div style={{ fontSize: 11.5, color: "#64748b", marginTop: 4 }}>
                      Trained phlebotomist collects blood/urine at your doorstep
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCollectionType("CENTRE")}
                    style={{
                      padding: "12px 14px",
                      borderRadius: 10,
                      border: collectionType === "CENTRE" ? "2px solid #087f8c" : "1px solid #cbd5e1",
                      background: collectionType === "CENTRE" ? "#f0fdfa" : "#fff",
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: collectionType === "CENTRE" ? "#087f8c" : "#1e293b", display: "flex", alignItems: "center", gap: 6 }}>
                      🏥 Centre Walk-In Visit
                    </div>
                    <div style={{ fontSize: 11.5, color: "#64748b", marginTop: 4 }}>
                      Visit {LAB_INFO.name} diagnostic lab directly
                    </div>
                  </button>
                </div>
              </div>

              {/* Preferred Date & Time */}
              <div style={{ marginBottom: 18 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#0f2b46", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
                  2. Select Preferred Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  required
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13.5, color: "#0f2b46", background: "#f8fafc" }}
                />
              </div>

              {/* Curated Health Packages Quick Selector */}
              {packages.length > 0 && (
                <div style={{ marginBottom: 18 }}>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#0f2b46", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
                    3. Quick-Add Preventive Health Packages
                  </label>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 10 }}>
                    {packages.map((pkg) => {
                      const pkgTestIds = getTestIdsForPackage(pkg, catalogue);
                      const isSelected = pkgTestIds.length > 0 && pkgTestIds.every((id) => selectedTestIds.includes(id));
                      return (
                        <div
                          key={pkg.id}
                          onClick={() => togglePackage(pkg)}
                          style={{
                            padding: "10px 12px",
                            borderRadius: 10,
                            border: isSelected ? "2px solid #087f8c" : "1px solid #e2e8f0",
                            background: isSelected ? "#f0fdfa" : "#ffffff",
                            cursor: "pointer",
                            transition: "all 0.15s ease",
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 4 }}>
                            <span style={{ fontSize: 9.5, fontWeight: 800, background: "#ecfeff", color: "#087f8c", padding: "2px 6px", borderRadius: 4, textTransform: "uppercase" }}>
                              {pkg.badge || "PACKAGE"}
                            </span>
                            <span style={{ fontSize: 13, fontWeight: 800, color: "#087f8c" }}>
                              ₹{pkg.price}
                            </span>
                          </div>
                          <div style={{ fontWeight: 700, fontSize: 12.5, color: "#0f2b46", marginTop: 4, lineHeight: 1.25 }}>
                            {pkg.name}
                          </div>
                          <div style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>
                            {pkg.testsIncluded?.length || pkgTestIds.length} tests included
                          </div>
                          <button
                            type="button"
                            className={`btn tiny-btn ${isSelected ? "primary" : "secondary"}`}
                            style={{ marginTop: 6, width: "100%", justifyContent: "center", fontSize: 11, padding: "3px 8px" }}
                          >
                            {isSelected ? "✓ Included" : "+ Add Package"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Individual Tests Directory */}
              <div style={{ marginBottom: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: "#0f2b46", textTransform: "uppercase", letterSpacing: 0.5, margin: 0 }}>
                    4. Select Individual Tests ({selectedTestIds.length} Selected)
                  </label>
                  {selectedTestIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedTestIds([])}
                      style={{ background: "none", border: "none", color: "#ef4444", fontSize: 12, fontWeight: 650, cursor: "pointer", padding: 0 }}
                    >
                      Clear Selection
                    </button>
                  )}
                </div>

                <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                  <div style={{ position: "relative", flex: 1 }}>
                    <Search size={14} color="#94a3b8" style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)" }} />
                    <input
                      type="text"
                      placeholder="Search test name, code or organ profile..."
                      value={searchTest}
                      onChange={(e) => setSearchTest(e.target.value)}
                      style={{ width: "100%", padding: "7px 10px 7px 32px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 12.5 }}
                    />
                  </div>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    style={{ padding: "7px 10px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 12, background: "#fff", color: "#0f2b46" }}
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c === "ALL" ? "All Categories" : c}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ maxHeight: 180, overflowY: "auto", border: "1px solid #e2e8f0", borderRadius: 8, padding: 6, display: "flex", flexDirection: "column", gap: 4, background: "#f8fafc" }}>
                  {filteredCatalogue.slice(0, 40).map((t) => {
                    const isSelected = selectedTestIds.includes(t.id);
                    return (
                      <div
                        key={t.id}
                        onClick={() => {
                          if (isSelected) {
                            setSelectedTestIds((prev) => prev.filter((id) => id !== t.id));
                          } else {
                            setSelectedTestIds((prev) => [...prev, t.id]);
                          }
                        }}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "8px 10px",
                          borderRadius: 6,
                          background: isSelected ? "#087f8c14" : "#ffffff",
                          border: isSelected ? "1px solid #087f8c" : "1px solid #e2e8f0",
                          cursor: "pointer",
                          transition: "all 0.1s ease",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => { }}
                            style={{ cursor: "pointer", width: 15, height: 15 }}
                          />
                          <div>
                            <div style={{ fontWeight: 650, fontSize: 12.5, color: "#0f2b46" }}>
                              {t.name}
                            </div>
                            <div style={{ fontSize: 11, color: "#64748b" }}>
                              {t.category || "Diagnostic"} · {t.sampleType || "Blood"} · {t.turnaroundHours ? `${t.turnaroundHours}h TAT` : "Fast TAT"}
                            </div>
                          </div>
                        </div>
                        <div style={{ fontWeight: 750, color: "#087f8c", fontSize: 13 }}>
                          ₹{((t.pricePaise || 0) / 100).toFixed(0)}
                        </div>
                      </div>
                    );
                  })}
                  {!filteredCatalogue.length && (
                    <div style={{ textAlign: "center", padding: "16px", color: "#94a3b8", fontSize: 12.5 }}>
                      No tests match your search criteria.
                    </div>
                  )}
                </div>
              </div>

              {/* Address / Special Instructions */}
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#0f2b46", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
                  5. {collectionType === "HOME" ? "Sample Pickup Address & Landmark" : "Special Instructions / Notes (Optional)"}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    collectionType === "HOME"
                      ? "Enter complete doorstep address, floor/flat number, landmark, or specific fasting notes..."
                      : "Special notes, fasting details, or assistance required (optional)..."
                  }
                  style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13, resize: "vertical", fontFamily: "inherit" }}
                />
              </div>

              {/* Total Summary & Confirm Footer */}
              <div style={{ background: "#f1f5f9", padding: "16px 20px", borderRadius: 12, display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <div>
                  <span style={{ fontSize: 11.5, color: "#64748b", textTransform: "uppercase", fontWeight: 700, letterSpacing: 0.5, display: "block" }}>
                    Total Estimated Amount
                  </span>
                  <strong style={{ fontSize: 22, color: "#0f2b46" }}>
                    ₹{(totalAmountPaise / 100).toFixed(2)}
                  </strong>
                  <span style={{ fontSize: 11.5, color: "#059669", display: "block", marginTop: 2, fontWeight: 600 }}>
                    ● Pay via Cash or UPI during sample collection
                  </span>
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  <button type="button" className="btn secondary" onClick={() => setBookModalOpen(false)} style={{ padding: "10px 16px" }}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn primary"
                    disabled={bookingBusy || !selectedTestIds.length}
                    style={{ padding: "10px 22px", fontWeight: 700 }}
                  >
                    {bookingBusy ? "Scheduling..." : "Confirm Booking →"}
                  </button>
                </div>
              </div>

              {/* Alternative Link */}
              <div style={{ textAlign: "center", fontSize: 12, color: "#64748b" }}>
                Need credit card or netbanking advance payment?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setBookModalOpen(false);
                    navigate("/book");
                  }}
                  style={{ background: "none", border: "none", color: "#087f8c", fontWeight: 700, cursor: "pointer", textDecoration: "underline", padding: 0 }}
                >
                  Open Full Online Booking Portal →
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------
// Staff Dashboard Component (Commercial Executive Analytics)
// ----------------------------------------------------
function Dashboard() {
  const { user } = useApp();
  const isAdmin = user?.role === "ADMIN";
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    request("/dashboard")
      .then(setD)
      .catch((e) => setErr(e.message));
  }, []);

  const todayRev = ((d?.todayRevenuePaise || 0) / 100).toLocaleString("en-IN");
  const monthRev = ((d?.monthRevenuePaise || 0) / 100).toLocaleString("en-IN");
  const totalRev = ((d?.totalRevenuePaise || 0) / 100).toLocaleString("en-IN");

  const stats = isAdmin
    ? [
      {
        label: "Today's Revenue",
        value: `₹${todayRev}`,
        icon: IndianRupee,
        accent: "emerald",
        context: "Live Sync · Direct Collections",
        trend: "Today's Gross",
      },
      {
        label: "Monthly Collection",
        value: `₹${monthRev}`,
        icon: TrendingUp,
        accent: "teal",
        context: "Gross Month-to-Date",
        trend: "Cumulative MTD",
      },
      {
        label: "Registered Patients",
        value: d?.patients ?? 0,
        icon: Users,
        accent: "blue",
        context: "Verified Patient Records",
        trend: "Active Directory",
      },
      {
        label: "Reports Pending",
        value: d?.reportsPending ?? 0,
        icon: Clock3,
        accent: "amber",
        context: "Requires Lab Signoff",
        trend: "Action Required",
      },
    ]
    : [
      {
        label: "Assigned Reports",
        value: d?.tests ?? 0,
        icon: FileText,
        accent: "blue",
        context: "Assigned Pathology Tests",
        trend: "My Queue",
      },
      {
        label: "Pending Verification",
        value: d?.reportsPending ?? 0,
        icon: Clock3,
        accent: "amber",
        context: "Awaiting Clinical Review",
        trend: "Urgent",
      },
      {
        label: "Appointments Today",
        value: d?.appointmentsToday ?? 0,
        icon: CalendarDays,
        accent: "purple",
        context: "Scheduled Sample Pickups",
        trend: "Today",
      },
      {
        label: "Assigned Patients",
        value: d?.patients ?? 0,
        icon: Users,
        accent: "teal",
        context: "Patient Caseload",
        trend: "Active",
      },
    ];

  const maxRev = Math.max(...(d?.revenueTrend || []).map((t) => t.revenue || 0), 1000);

  return (
    <>
      <PageTitle
        eyebrow="EXECUTIVE COMMAND CENTRE"
        title={`Welcome, ${user?.name || "Administrator"} 👋`}
        desc="Daily financial metrics, diagnostic appointments, and laboratory quality pipeline."
        action={
          isAdmin && (
            <div style={{ display: "flex", gap: 10 }}>
              <NavLink className="btn primary" to="/appointments">
                <CalendarDays size={16} /> Schedule Appointment
              </NavLink>
              <NavLink className="btn secondary" to="/reports">
                <Plus size={16} /> New Report
              </NavLink>
            </div>
          )
        }
      />

      {err && <div className="error">{err}</div>}

      {/* KPI Cards */}
      <div className="stat-grid">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div className={`stat stat-${s.accent}`} key={s.label}>
              <div className="stat-head">
                <span className="stat-label">{s.label}</span>
                <span className={`stat-icon-wrap ${s.accent}`}>
                  <Icon size={18} />
                </span>
              </div>
              <strong className="stat-value">{s.value}</strong>
              <div className="stat-footer">
                <span className="stat-context">{s.context}</span>
                <span className={`stat-trend-tag ${s.accent}`}>{s.trend}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 7-Day Revenue Trend Chart (Admin Only) */}
      {isAdmin && d?.revenueTrend && (
        <div className="rev-chart-wrap">
          <div className="rev-chart-head">
            <div>
              <div className="chart-eyebrow">DAILY FINANCIAL METRICS</div>
              <h3 className="chart-title">7-Day Revenue Trends</h3>
              <p className="chart-desc">Daily collection breakdown across routine &amp; package tests.</p>
            </div>
            <div className="chart-total-pill">
              <span className="total-label">7-Day Gross</span>
              <strong className="total-val">₹{totalRev}</strong>
            </div>
          </div>

          <div className="rev-chart-bars-wrap">
            <div className="rev-chart-bars">
              {d.revenueTrend.map((item, idx) => {
                const pct = item.revenue > 0 ? Math.min(100, Math.max(14, Math.round((item.revenue / maxRev) * 88))) : 6;
                return (
                  <div key={idx} className="rev-bar-col" title={`${item.day}: ₹${item.revenue.toLocaleString("en-IN")}`}>
                    <span className={`rev-bar-amt ${item.revenue > 0 ? "positive" : "zero"}`}>
                      ₹{item.revenue.toLocaleString("en-IN")}
                    </span>
                    <div className="rev-bar-track">
                      <div
                        className={`rev-bar-fill ${item.revenue > 0 ? "active" : "dormant"}`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span className="rev-bar-label">{item.day}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Quick Access Tiles */}
      <div className="quick-grid">
        <NavLink to="/appointments" className="quick-tile">
          <div className="quick-icon-wrap blue">
            <CalendarDays size={22} />
          </div>
          <div className="quick-info">
            <div className="quick-title-row">
              <b>Appointments</b>
              <span className="quick-badge blue">{d?.appointmentsToday || 0} Today</span>
            </div>
            <p>Review home bookings, mark as paid &amp; print invoices</p>
          </div>
          <span className="quick-arrow">→</span>
        </NavLink>

        <NavLink to="/reports" className="quick-tile">
          <div className="quick-icon-wrap amber">
            <FileText size={22} />
          </div>
          <div className="quick-info">
            <div className="quick-title-row">
              <b>Reports &amp; Results</b>
              <span className="quick-badge amber">{d?.reportsPending || 0} Pending</span>
            </div>
            <p>Enter results, verify flags &amp; publish clinical PDFs</p>
          </div>
          <span className="quick-arrow">→</span>
        </NavLink>

        {isAdmin && (
          <NavLink to="/tests" className="quick-tile">
            <div className="quick-icon-wrap emerald">
              <FlaskConical size={22} />
            </div>
            <div className="quick-info">
              <div className="quick-title-row">
                <b>Tests &amp; Packages</b>
                <span className="quick-badge emerald">{d?.tests || 25} Active</span>
              </div>
              <p>Update test rates, tube types &amp; turnaround times</p>
            </div>
            <span className="quick-arrow">→</span>
          </NavLink>
        )}
      </div>

      {/* Recent Patients Table */}
      {isAdmin && (
        <>
          <div className="panel-head" style={{ marginTop: 28 }}>
            <div>
              <h2>Recent Patient Registrations</h2>
              <p>Latest patient records registered at Delhi Diagnostic Centre.</p>
            </div>
            <NavLink to="/patients" className="link">
              View all patients ↗
            </NavLink>
          </div>
          <div className="panel">
            <PatientTable rows={d?.recentPatients || []} compact />
          </div>
        </>
      )}
    </>
  );
}

// ----------------------------------------------------
// Staff Operations: Patient Directory & Management
// ----------------------------------------------------
function PatientTable({ rows, compact = false }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th style={{ width: compact ? "28%" : "20%" }}>UHID / CODE</th>
            <th style={{ width: compact ? "32%" : "22%" }}>PATIENT NAME</th>
            <th style={{ width: compact ? "25%" : "18%" }}>PHONE</th>
            <th style={{ width: compact ? "15%" : "12%" }}>GENDER</th>
            {!compact && <th style={{ width: "16%" }}>ADDRESS</th>}
            {!compact && <th style={{ width: "12%" }}>REGISTERED</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <td>
                <span className="uhid-pill">{p.patientCode}</span>
              </td>
              <td>
                <b style={{ color: "#0f2b46", fontSize: 13.5 }}>{p.fullName}</b>
              </td>
              <td>
                <span style={{ color: "#475569", fontWeight: 500 }}>{p.phone}</span>
              </td>
              <td>
                <span className="pill">{p.gender || "—"}</span>
              </td>
              {!compact && <td style={{ color: "#64748b" }}>{p.address || "—"}</td>}
              {!compact && <td style={{ color: "#64748b" }}>{new Date(p.createdAt).toLocaleDateString("en-IN")}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <div className="empty">No patient records found.</div>}
    </div>
  );
}

function Patients() {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState("");
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ fullName: "", phone: "", gender: "Male", dateOfBirth: "", email: "", address: "" });
  const [error, setError] = useState("");

  async function load() {
    try {
      const data = await request(`/patients?q=${encodeURIComponent(q)}`);
      setRows(data);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, [q]);

  async function save(e) {
    e.preventDefault();
    try {
      await request("/patients", { method: "POST", body: JSON.stringify(form) });
      setShow(false);
      setForm({ fullName: "", phone: "", gender: "Male", dateOfBirth: "", email: "", address: "" });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <>
      <PageTitle
        eyebrow="PATIENT DATABASE"
        title="Patients"
        desc="Search and register patients. Patient ID (UHID) is automatically generated."
        action={
          <button className="btn primary" onClick={() => setShow(true)}>
            <Plus size={16} /> Register Patient
          </button>
        }
      />
      {error && <div className="error">{error}</div>}

      <div className="search-bar" style={{ maxWidth: 480, marginBottom: 18 }}>
        <Search size={17} />
        <input
          placeholder="Search by patient name, phone number, or UHID code..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {q && (
          <button
            type="button"
            onClick={() => setQ("")}
            style={{
              background: "none",
              border: "none",
              color: "#94a3b8",
              cursor: "pointer",
              padding: 4,
              display: "flex",
              alignItems: "center",
            }}
            title="Clear search"
          >
            <X size={15} />
          </button>
        )}
      </div>

      <div className="panel">
        <PatientTable rows={rows} />
      </div>

      {show && (
        <Modal title="Register New Patient" close={() => setShow(false)}>
          <form className="form-grid" onSubmit={save}>
            <Field label="Full Name *">
              <input
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="e.g. Ramesh Kumar"
              />
            </Field>
            <Field label="Phone Number *">
              <input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="10-digit phone"
              />
            </Field>
            <Field label="Gender">
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </Field>
            <Field label="Date of Birth">
              <input
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
              />
            </Field>
            <Field label="Email Address">
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="patient@gmail.com"
              />
            </Field>
            <Field label="Address">
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Colony, Jind"
              />
            </Field>
            <div className="form-actions">
              <button type="button" className="btn secondary" onClick={() => setShow(false)}>
                Cancel
              </button>
              <button className="btn primary">Register Patient</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

// ----------------------------------------------------
// Active Tests Selector Component for Package Modals
function TestSelector({ activeTests, selectedTests, onToggle, onSelectGroup }) {
  const [filter, setFilter] = useState("");
  const selectedList = Array.isArray(selectedTests)
    ? selectedTests
    : typeof selectedTests === "string"
      ? selectedTests.split(",").map((s) => s.trim()).filter(Boolean)
      : [];

  const isSelected = (t) =>
    selectedList.includes(t.code) || selectedList.includes(t.name);

  const filtered = activeTests.filter(
    (t) =>
      !filter ||
      `${t.code} ${t.name} ${t.category}`.toLowerCase().includes(filter.toLowerCase())
  );

  const totalValue = activeTests
    .filter(isSelected)
    .reduce((sum, t) => sum + (Number(t.price) || 0), 0);

  return (
    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <b style={{ fontSize: 13, color: "#0f172a" }}>Select Included Tests ({selectedList.length} selected)</b>
          {totalValue > 0 && (
            <span style={{ fontSize: 11, background: "#ecfdf5", color: "#065f46", padding: "2px 8px", borderRadius: 12, fontWeight: 700 }}>
              Individual Total: ₹{totalValue.toFixed(2)}
            </span>
          )}
        </div>
        <input
          placeholder="Filter active tests..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          style={{ padding: "4px 8px", fontSize: 11, borderRadius: 6, border: "1px solid #cbd5e1", maxWidth: 160 }}
        />
      </div>

      {/* Recommended Quick Presets */}
      <div style={{ display: "flex", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>
        <button
          type="button"
          onClick={() => onSelectGroup(["Complete Hemogram (CBC)", "Fasting Blood Sugar (FBS)", "Lipid Profile", "Liver Function Test (LFT)", "Kidney Function Test (KFT)"])}
          style={{ fontSize: 10, padding: "3px 8px", borderRadius: 4, border: "1px solid #93c5fd", background: "#eff6ff", color: "#1d4ed8", cursor: "pointer", fontWeight: 700 }}
        >
          + Basic Routine Profile
        </button>
        <button
          type="button"
          onClick={() => onSelectGroup(activeTests.map((t) => t.name))}
          style={{ fontSize: 10, padding: "3px 8px", borderRadius: 4, border: "1px solid #cbd5e1", background: "#fff", color: "#334155", cursor: "pointer", fontWeight: 600 }}
        >
          Select All ({activeTests.length})
        </button>
        {selectedList.length > 0 && (
          <button
            type="button"
            onClick={() => onSelectGroup([])}
            style={{ fontSize: 10, padding: "3px 8px", borderRadius: 4, border: "1px solid #fecdd3", background: "#fff1f2", color: "#be123c", cursor: "pointer", fontWeight: 600 }}
          >
            Clear All
          </button>
        )}
      </div>

      {/* Active Tests Chips Grid */}
      <div style={{ maxHeight: 200, overflowY: "auto", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 6, paddingRight: 4 }}>
        {filtered.length === 0 ? (
          <div style={{ gridColumn: "1 / -1", textAlign: "center", color: "#94a3b8", fontSize: 12, padding: 12 }}>
            No active tests found matching "{filter}".
          </div>
        ) : (
          filtered.map((t) => {
            const active = isSelected(t);
            return (
              <div
                key={t.id}
                onClick={() => onToggle(t.name)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "6px 10px",
                  borderRadius: 8,
                  border: active ? "1.5px solid #087f8c" : "1px solid #e2e8f0",
                  background: active ? "#e6fffa" : "#ffffff",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                  userSelect: "none",
                }}
              >
                <div
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: 4,
                    border: active ? "1.5px solid #087f8c" : "1.5px solid #cbd5e1",
                    background: active ? "#087f8c" : "#ffffff",
                    display: "grid",
                    placeItems: "center",
                    color: "#fff",
                    fontSize: 10,
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {active && "✓"}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: active ? 700 : 500, color: active ? "#064e3b" : "#1e293b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {t.name}
                  </div>
                  <div style={{ fontSize: 10, color: "#64748b", display: "flex", justifyContent: "space-between" }}>
                    <span>{t.category}</span>
                    <b style={{ color: "#0f766e" }}>₹{Number(t.price).toFixed(0)}</b>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// Staff Operations: Tests & Packages Management
// ----------------------------------------------------
function Tests() {
  const [rows, setRows] = useState([]);
  const [packages, setPackages] = useState([]);
  const [activeTab, setActiveTab] = useState("tests"); // "tests" or "packages"
  const [statusFilter, setStatusFilter] = useState("ALL"); // "ALL", "ACTIVE", "INACTIVE"
  const [searchQuery, setSearchQuery] = useState("");
  const [show, setShow] = useState(false);
  const [showPkg, setShowPkg] = useState(false);
  const [editingTest, setEditingTest] = useState(null);
  const [editingPkg, setEditingPkg] = useState(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    code: "",
    name: "",
    category: "Biochemistry",
    price: "",
    sampleType: "Blood (SST Gold)",
    preparation: "",
    turnaroundHours: 12,
  });

  const [pkgForm, setPkgForm] = useState({
    name: "",
    price: "",
    originalPrice: "",
    tagline: "",
    badge: "RECOMMENDED",
    turnaroundHours: 12,
    sampleType: "Blood + Urine",
    fasting: "10-12 hours overnight fasting recommended",
    testsIncluded: [],
  });

  async function load() {
    try {
      const [t, p] = await Promise.all([
        request("/tests?all=true"),
        request("/packages"),
      ]);
      setRows(Array.isArray(t) ? t : []);
      setPackages(Array.isArray(p) ? p : []);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const activeTests = rows.filter((t) => t.active);

  function toggleTestInAddPkg(testName) {
    const list = Array.isArray(pkgForm.testsIncluded)
      ? [...pkgForm.testsIncluded]
      : (pkgForm.testsIncluded || "").split(",").map((s) => s.trim()).filter(Boolean);
    const idx = list.indexOf(testName);
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(testName);
    }
    setPkgForm({ ...pkgForm, testsIncluded: list });
  }

  function setAddPkgGroup(items) {
    const names = items.map((item) => {
      const match = activeTests.find((t) => t.code === item || t.name === item);
      return match ? match.name : item;
    });
    setPkgForm({ ...pkgForm, testsIncluded: names });
  }

  function toggleTestInEditPkg(testName) {
    if (!editingPkg) return;
    const list = Array.isArray(editingPkg.testsIncluded)
      ? [...editingPkg.testsIncluded]
      : (editingPkg.testsIncluded || "").split(",").map((s) => s.trim()).filter(Boolean);
    const idx = list.indexOf(testName);
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(testName);
    }
    setEditingPkg({ ...editingPkg, testsIncluded: list });
  }

  function setEditPkgGroup(items) {
    if (!editingPkg) return;
    const names = items.map((item) => {
      const match = activeTests.find((t) => t.code === item || t.name === item);
      return match ? match.name : item;
    });
    setEditingPkg({ ...editingPkg, testsIncluded: names });
  }

  async function toggleTestActive(test) {
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const updated = await request(`/tests/${test.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !test.active }),
      });
      setMsg(`Test "${test.name}" is now ${updated.active ? "ACTIVE" : "DEACTIVATED"}.`);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function togglePkgActive(pkg) {
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const updated = await request(`/packages/${pkg.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !pkg.active }),
      });
      setMsg(`Package "${pkg.name}" is now ${updated.active ? "ACTIVE" : "DEACTIVATED"}.`);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveTest(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await request("/tests", { method: "POST", body: JSON.stringify(form) });
      setShow(false);
      setForm({
        code: "",
        name: "",
        category: "Biochemistry",
        price: "",
        sampleType: "Blood (SST Gold)",
        preparation: "",
        turnaroundHours: 12,
      });
      setMsg(`Test "${form.name}" added to catalogue.`);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function updateTestSubmit(e) {
    e.preventDefault();
    if (!editingTest) return;
    setBusy(true);
    setError("");
    try {
      await request(`/tests/${editingTest.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editingTest.name,
          category: editingTest.category,
          price: editingTest.price,
          sampleType: editingTest.sampleType,
          turnaroundHours: Number(editingTest.turnaroundHours) || 12,
          preparation: editingTest.preparation || "",
        }),
      });
      setMsg(`Test "${editingTest.name}" updated successfully.`);
      setEditingTest(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function savePkg(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const testsArr = Array.isArray(pkgForm.testsIncluded)
        ? pkgForm.testsIncluded
        : (pkgForm.testsIncluded || "").split(",").map((s) => s.trim()).filter(Boolean);

      const orig = pkgForm.originalPrice ? Number(pkgForm.originalPrice) : Math.round(Number(pkgForm.price) * 1.8);
      const disc = orig > Number(pkgForm.price) ? Math.round(((orig - Number(pkgForm.price)) / orig) * 100) : 40;

      const description = JSON.stringify({
        tagline: pkgForm.tagline || "Curated preventive pathology profile",
        badge: pkgForm.badge || "RECOMMENDED",
        originalPrice: orig,
        savingPercent: disc,
        turnaroundHours: Number(pkgForm.turnaroundHours) || 12,
        sampleType: pkgForm.sampleType || "Blood + Urine",
        fasting: pkgForm.fasting || "10-12 hours fasting required",
        testsIncluded: testsArr,
      });

      await request("/packages", {
        method: "POST",
        body: JSON.stringify({ name: pkgForm.name, price: pkgForm.price, description }),
      });
      setShowPkg(false);
      setPkgForm({
        name: "",
        price: "",
        originalPrice: "",
        tagline: "",
        badge: "RECOMMENDED",
        turnaroundHours: 12,
        sampleType: "Blood + Urine",
        fasting: "10-12 hours overnight fasting recommended",
        testsIncluded: [],
      });
      setMsg(`Health package "${pkgForm.name}" created successfully.`);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function updatePkgSubmit(e) {
    e.preventDefault();
    if (!editingPkg) return;
    setBusy(true);
    setError("");
    try {
      const testsArr = Array.isArray(editingPkg.testsIncluded)
        ? editingPkg.testsIncluded
        : (editingPkg.testsIncluded || "").split(",").map((s) => s.trim()).filter(Boolean);

      await request(`/packages/${editingPkg.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editingPkg.name,
          price: editingPkg.price,
          originalPrice: editingPkg.originalPrice,
          savingPercent: editingPkg.savingPercent,
          tagline: editingPkg.tagline,
          badge: editingPkg.badge,
          turnaroundHours: Number(editingPkg.turnaroundHours) || 12,
          sampleType: editingPkg.sampleType,
          fasting: editingPkg.fasting,
          testsIncluded: testsArr,
        }),
      });
      setMsg(`Package "${editingPkg.name}" updated successfully.`);
      setEditingPkg(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  // Filtered views
  const filteredTests = rows.filter((t) => {
    const matchesQuery =
      !searchQuery ||
      `${t.code} ${t.name} ${t.category} ${t.sampleType}`.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "ACTIVE" && t.active) ||
      (statusFilter === "INACTIVE" && !t.active);
    return matchesQuery && matchesStatus;
  });

  const filteredPackages = packages.filter((p) => {
    const matchesQuery =
      !searchQuery ||
      `${p.name} ${p.tagline || ""} ${p.badge || ""}`.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "ACTIVE" && p.active) ||
      (statusFilter === "INACTIVE" && !p.active);
    return matchesQuery && matchesStatus;
  });

  return (
    <>
      <PageTitle
        eyebrow="DIAGNOSTIC REPERTOIRE"
        title="Tests & Health Packages"
        desc="Manage active laboratory tests, price list, tube colors, and curated preventive packages."
        action={
          <div style={{ display: "flex", gap: 10 }}>
            <button className="btn primary" onClick={() => setShow(true)}>
              <Plus size={16} /> Add Test
            </button>
            <button
              className="btn secondary"
              onClick={() => {
                setPkgForm({
                  name: "",
                  price: "",
                  originalPrice: "",
                  tagline: "",
                  badge: "RECOMMENDED",
                  turnaroundHours: 12,
                  sampleType: "Blood + Urine",
                  fasting: "10-12 hours overnight fasting recommended",
                  testsIncluded: [],
                });
                setShowPkg(true);
              }}
            >
              <Plus size={16} /> Add Package
            </button>
          </div>
        }
      />

      {msg && (
        <div style={{ background: "#ecfdf5", border: "1px solid #10b981", borderRadius: 8, padding: "10px 14px", color: "#065f46", fontSize: 13, marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
          <Check size={16} color="#059669" />
          <span>{msg}</span>
        </div>
      )}
      {error && <div className="error">{error}</div>}

      {/* Tabs & Filter Toolbar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            className={`btn ${activeTab === "tests" ? "primary" : "secondary"}`}
            onClick={() => setActiveTab("tests")}
          >
            Individual Tests ({rows.length})
          </button>
          <button
            className={`btn ${activeTab === "packages" ? "primary" : "secondary"}`}
            onClick={() => setActiveTab("packages")}
          >
            Curated Packages ({packages.length})
          </button>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <div className="search-bar" style={{ maxWidth: 260, margin: 0, padding: "0 10px" }}>
            <Search size={15} />
            <input
              placeholder="Search tests or packages..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ padding: "8px 0" }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", padding: 2, display: "flex", alignItems: "center" }}
                title="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 12, background: "#fff", color: "#334155" }}
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>
        </div>
      </div>

      {activeTab === "tests" ? (
        <div className="panel">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>CODE</th>
                  <th>NAME</th>
                  <th>CATEGORY</th>
                  <th>SAMPLE / TUBE</th>
                  <th>PRICE (INR)</th>
                  <th>TAT</th>
                  <th>STATUS</th>
                  <th style={{ textAlign: "right" }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filteredTests.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center", padding: 30, color: "#94a3b8" }}>
                      No tests found matching the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredTests.map((t) => (
                    <tr key={t.id} style={{ opacity: t.active ? 1 : 0.65 }}>
                      <td>
                        <b style={{ color: "#087f8c" }}>{t.code}</b>
                      </td>
                      <td>
                        <strong>{t.name}</strong>
                      </td>
                      <td>{t.category}</td>
                      <td>
                        <span className="tube-pill tube-gold">{t.sampleType}</span>
                      </td>
                      <td>
                        <strong style={{ color: "#0f172a" }}>₹{Number(t.price).toFixed(2)}</strong>
                      </td>
                      <td>{t.turnaroundHours || 12}h</td>
                      <td>
                        <span className={`pill ${t.active ? "good" : "muted"}`}>
                          {t.active ? "ACTIVE" : "INACTIVE"}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: 6, justifyContent: "flex-end" }}>
                          <button
                            className="btn-action edit"
                            onClick={() => setEditingTest({ ...t })}
                            title="Edit Test Details"
                          >
                            <Edit size={12} /> Edit
                          </button>
                          <button
                            className={`btn-action ${t.active ? "deactivate" : "activate"}`}
                            onClick={() => toggleTestActive(t)}
                            disabled={busy}
                            title={t.active ? "Deactivate test (hide from patients)" : "Activate test (show to patients)"}
                          >
                            <Power size={12} /> {t.active ? "Deactivate" : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="panel">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>PACKAGE NAME & BADGE</th>
                  <th>OFFER PRICE</th>
                  <th>SAVINGS / VALUE</th>
                  <th>INCLUDED TESTS</th>
                  <th>TAT & FASTING</th>
                  <th>STATUS</th>
                  <th style={{ textAlign: "right" }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filteredPackages.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", padding: 30, color: "#94a3b8" }}>
                      No packages found matching the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredPackages.map((p) => {
                    const testsList = Array.isArray(p.testsIncluded) ? p.testsIncluded : [];
                    return (
                      <tr key={p.id} style={{ opacity: p.active ? 1 : 0.65 }}>
                        <td>
                          <div>
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              <strong>{p.name}</strong>
                              {p.badge && (
                                <span style={{ background: "#fef3c7", color: "#92400e", fontSize: 10, fontWeight: 800, padding: "2px 6px", borderRadius: 4 }}>
                                  {p.badge}
                                </span>
                              )}
                            </div>
                            <small style={{ color: "#64748b", display: "block", marginTop: 2 }}>
                              {p.tagline || "Comprehensive wellness profile"}
                            </small>
                          </div>
                        </td>
                        <td>
                          <strong style={{ color: "#087f8c", fontSize: 14 }}>₹{Number(p.price).toFixed(2)}</strong>
                        </td>
                        <td>
                          <div>
                            {p.originalPrice && Number(p.originalPrice) > Number(p.price) ? (
                              <>
                                <span style={{ textDecoration: "line-through", color: "#94a3b8", fontSize: 12 }}>
                                  ₹{Number(p.originalPrice).toFixed(2)}
                                </span>
                                <span style={{ marginLeft: 6, color: "#16a34a", fontWeight: 700, fontSize: 11 }}>
                                  Save {p.savingPercent || Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100)}%
                                </span>
                              </>
                            ) : (
                              <span style={{ color: "#64748b", fontSize: 12 }}>Standard rate</span>
                            )}
                          </div>
                        </td>
                        <td style={{ maxWidth: 220 }}>
                          <small style={{ color: "#334155", display: "block" }}>
                            {testsList.length > 0 ? (
                              <>
                                <b>{testsList.length} Tests: </b>
                                {testsList.slice(0, 3).join(", ")}
                                {testsList.length > 3 && ` +${testsList.length - 3} more`}
                              </>
                            ) : (
                              <span style={{ color: "#94a3b8" }}>Standard Profile</span>
                            )}
                          </small>
                        </td>
                        <td>
                          <small style={{ color: "#64748b", display: "block" }}>
                            {p.turnaroundHours || 12}h TAT · {p.sampleType || "Blood + Urine"}
                          </small>
                        </td>
                        <td>
                          <span className={`pill ${p.active ? "good" : "muted"}`}>
                            {p.active ? "ACTIVE" : "INACTIVE"}
                          </span>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: 6, justifyContent: "flex-end" }}>
                            <button
                              className="btn-action edit"
                              onClick={() => setEditingPkg({ ...p })}
                              title="Edit Package Details"
                            >
                              <Edit size={12} /> Edit
                            </button>
                            <button
                              className={`btn-action ${p.active ? "deactivate" : "activate"}`}
                              onClick={() => togglePkgActive(p)}
                              disabled={busy}
                              title={p.active ? "Deactivate package (hide from patients)" : "Activate package (show to patients)"}
                            >
                              <Power size={12} /> {p.active ? "Deactivate" : "Activate"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Test Modal */}
      {show && (
        <Modal title="Add Test to Catalogue" close={() => setShow(false)}>
          <form className="form-grid" onSubmit={saveTest}>
            <Field label="Test Code (e.g. CBC002) *">
              <input
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              />
            </Field>
            <Field label="Test Name *">
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <Field label="Category *">
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option value="Hematology">Hematology</option>
                <option value="Biochemistry">Biochemistry</option>
                <option value="Diabetes">Diabetes</option>
                <option value="Endocrinology">Endocrinology</option>
                <option value="Serology">Serology</option>
                <option value="Clinical Pathology">Clinical Pathology</option>
                <option value="Preventive Care">Preventive Care</option>
              </select>
            </Field>
            <Field label="Price (INR) *">
              <input
                required
                type="number"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </Field>
            <Field label="Sample Type & Tube Color *">
              <select
                value={form.sampleType}
                onChange={(e) => setForm({ ...form, sampleType: e.target.value })}
              >
                <option value="Blood (EDTA Purple)">Blood (EDTA Purple)</option>
                <option value="Blood (SST Gold)">Blood (SST Gold)</option>
                <option value="Blood (Fluoride Grey)">Blood (Fluoride Grey)</option>
                <option value="Blood (Citrate Blue)">Blood (Citrate Blue)</option>
                <option value="Urine (Sterile Container)">Urine (Sterile Container)</option>
              </select>
            </Field>
            <Field label="Turnaround Hours">
              <input
                type="number"
                value={form.turnaroundHours}
                onChange={(e) => setForm({ ...form, turnaroundHours: e.target.value })}
              />
            </Field>
            <div className="full-field">
              <Field label="Patient Preparation / Fasting">
                <input
                  value={form.preparation}
                  onChange={(e) => setForm({ ...form, preparation: e.target.value })}
                  placeholder="e.g. 10-12 hours overnight fasting required"
                />
              </Field>
            </div>
            <div className="form-actions">
              <button type="button" className="btn secondary" onClick={() => setShow(false)}>
                Cancel
              </button>
              <button className="btn primary" disabled={busy}>
                {busy ? "Saving..." : "Add Test"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Edit Test Modal */}
      {editingTest && (
        <Modal title={`Edit Test: ${editingTest.name}`} close={() => setEditingTest(null)}>
          <form className="form-grid" onSubmit={updateTestSubmit}>
            <Field label="Test Code">
              <input value={editingTest.code} disabled style={{ background: "#f8fafc" }} />
            </Field>
            <Field label="Test Name *">
              <input
                required
                value={editingTest.name}
                onChange={(e) => setEditingTest({ ...editingTest, name: e.target.value })}
              />
            </Field>
            <Field label="Category *">
              <select
                value={editingTest.category}
                onChange={(e) => setEditingTest({ ...editingTest, category: e.target.value })}
              >
                <option value="Hematology">Hematology</option>
                <option value="Biochemistry">Biochemistry</option>
                <option value="Diabetes">Diabetes</option>
                <option value="Endocrinology">Endocrinology</option>
                <option value="Serology">Serology</option>
                <option value="Clinical Pathology">Clinical Pathology</option>
                <option value="Preventive Care">Preventive Care</option>
              </select>
            </Field>
            <Field label="Price (INR) *">
              <input
                required
                type="number"
                step="0.01"
                value={editingTest.price}
                onChange={(e) => setEditingTest({ ...editingTest, price: e.target.value })}
              />
            </Field>
            <Field label="Sample Type & Tube Color *">
              <select
                value={editingTest.sampleType}
                onChange={(e) => setEditingTest({ ...editingTest, sampleType: e.target.value })}
              >
                <option value="Blood (EDTA Purple)">Blood (EDTA Purple)</option>
                <option value="Blood (SST Gold)">Blood (SST Gold)</option>
                <option value="Blood (Fluoride Grey)">Blood (Fluoride Grey)</option>
                <option value="Blood (Citrate Blue)">Blood (Citrate Blue)</option>
                <option value="Urine (Sterile Container)">Urine (Sterile Container)</option>
              </select>
            </Field>
            <Field label="Turnaround Hours">
              <input
                type="number"
                value={editingTest.turnaroundHours || 12}
                onChange={(e) => setEditingTest({ ...editingTest, turnaroundHours: e.target.value })}
              />
            </Field>
            <div className="full-field">
              <Field label="Patient Preparation / Fasting">
                <input
                  value={editingTest.preparation || ""}
                  onChange={(e) => setEditingTest({ ...editingTest, preparation: e.target.value })}
                  placeholder="e.g. 10-12 hours overnight fasting"
                />
              </Field>
            </div>
            <div className="form-actions">
              <button type="button" className="btn secondary" onClick={() => setEditingTest(null)}>
                Cancel
              </button>
              <button className="btn primary" disabled={busy}>
                {busy ? "Saving Changes..." : "Save Test Changes"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Add Package Modal */}
      {showPkg && (
        <Modal title="Create Health Package" close={() => setShowPkg(false)}>
          <form className="form-grid" onSubmit={savePkg}>
            <Field label="Package Name *">
              <input
                required
                value={pkgForm.name}
                onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })}
                placeholder="e.g. Executive Full Body Checkup"
              />
            </Field>
            <Field label="Offer Price (INR) *">
              <input
                type="number"
                value={pkgForm.price}
                onChange={(e) => setPkgForm({ ...pkgForm, price: e.target.value })}
                placeholder="1499"
              />
            </Field>
            <Field label="Original / MRP Price (INR)">
              <input
                required
                type="number"
                value={pkgForm.originalPrice}
                onChange={(e) => setPkgForm({ ...pkgForm, originalPrice: e.target.value })}
                placeholder="e.g. 2999"
              />
            </Field>
            <Field label="Badge (e.g. MOST POPULAR)">
              <input

                value={pkgForm.badge}
                onChange={(e) => setPkgForm({ ...pkgForm, badge: e.target.value })}
                placeholder="MOST POPULAR"
              />
            </Field>
            <div className="full-field">
              <Field label="Promotional Tagline">
                <input
                  value={pkgForm.tagline}
                  onChange={(e) => setPkgForm({ ...pkgForm, tagline: e.target.value })}
                  placeholder="e.g. 75+ parameters for complete annual wellness"
                />
              </Field>
            </div>
            <Field label="Sample Type">
              <input
                required
                value={pkgForm.sampleType}
                onChange={(e) => setPkgForm({ ...pkgForm, sampleType: e.target.value })}
              />
            </Field>
            <Field label="Turnaround Hours">
              <input
                type="number"
                value={pkgForm.turnaroundHours}
                onChange={(e) => setPkgForm({ ...pkgForm, turnaroundHours: e.target.value })}
              />
            </Field>
            <div className="full-field">
              <Field label="Fasting Advice">
                <input
                  value={pkgForm.fasting}
                  onChange={(e) => setPkgForm({ ...pkgForm, fasting: e.target.value })}
                />
              </Field>
            </div>

            {/* Active Tests Selector Component */}
            <div className="full-field">
              <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#526979", marginBottom: 6 }}>
                Included Tests (Click to select from active laboratory tests) *
              </label>
              <TestSelector
                activeTests={activeTests}
                selectedTests={pkgForm.testsIncluded}
                onToggle={toggleTestInAddPkg}
                onSelectGroup={setAddPkgGroup}
              />
            </div>

            <div className="form-actions">
              <button type="button" className="btn secondary" onClick={() => setShowPkg(false)}>
                Cancel
              </button>
              <button className="btn primary" disabled={busy}>
                {busy ? "Saving..." : "Save Package"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Edit Package Modal */}
      {editingPkg && (
        <Modal title={`Edit Package: ${editingPkg.name}`} close={() => setEditingPkg(null)}>
          <form className="form-grid" onSubmit={updatePkgSubmit}>
            <Field label="Package Name *">
              <input
                required
                value={editingPkg.name}
                onChange={(e) => setEditingPkg({ ...editingPkg, name: e.target.value })}
              />
            </Field>
            <Field label="Offer Price (INR) *">
              <input
                required
                type="number"
                step="0.01"
                value={editingPkg.price}
                onChange={(e) => setEditingPkg({ ...editingPkg, price: e.target.value })}
              />
            </Field>
            <Field label="Original / MRP Price (INR)">
              <input
                type="number"
                step="0.01"
                value={editingPkg.originalPrice || ""}
                onChange={(e) => setEditingPkg({ ...editingPkg, originalPrice: e.target.value })}
                placeholder="e.g. 2999"
              />
            </Field>
            <Field label="Badge (e.g. MOST POPULAR)">
              <input
                value={editingPkg.badge || ""}
                onChange={(e) => setEditingPkg({ ...editingPkg, badge: e.target.value })}
              />
            </Field>
            <div className="full-field">
              <Field label="Promotional Tagline">
                <input
                  value={editingPkg.tagline || ""}
                  onChange={(e) => setEditingPkg({ ...editingPkg, tagline: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Sample Type">
              <input
                value={editingPkg.sampleType || "Blood + Urine"}
                onChange={(e) => setEditingPkg({ ...editingPkg, sampleType: e.target.value })}
              />
            </Field>
            <Field label="Turnaround Hours">
              <input
                type="number"
                value={editingPkg.turnaroundHours || 12}
                onChange={(e) => setEditingPkg({ ...editingPkg, turnaroundHours: e.target.value })}
              />
            </Field>
            <div className="full-field">
              <Field label="Fasting Advice">
                <input
                  value={editingPkg.fasting || ""}
                  onChange={(e) => setEditingPkg({ ...editingPkg, fasting: e.target.value })}
                />
              </Field>
            </div>

            {/* Active Tests Selector Component */}
            <div className="full-field">
              <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#526979", marginBottom: 6 }}>
                Included Tests (Click to select from active laboratory tests) *
              </label>
              <TestSelector
                activeTests={activeTests}
                selectedTests={editingPkg.testsIncluded}
                onToggle={toggleTestInEditPkg}
                onSelectGroup={setEditPkgGroup}
              />
            </div>

            <div className="form-actions">
              <button type="button" className="btn secondary" onClick={() => setEditingPkg(null)}>
                Cancel
              </button>
              <button className="btn primary" disabled={busy}>
                {busy ? "Saving Changes..." : "Save Package Changes"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

// ----------------------------------------------------
// Staff Operations: Appointments & Invoicing
// ----------------------------------------------------
function Appointments() {
  const { user } = useApp();
  const isAdmin = user?.role === "ADMIN";
  const [rows, setRows] = useState([]);
  const [patients, setPatients] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [tests, setTests] = useState([]);
  const [show, setShow] = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [q, setQ] = useState("");
  const [form, setForm] = useState({ patientId: "", scheduledAt: "", notes: "", testIds: [] });
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  async function load() {
    try {
      const [a, p, t, allTests] = await Promise.all([
        request("/appointments"),
        isAdmin ? request("/patients") : Promise.resolve([]),
        isAdmin ? request("/technicians") : Promise.resolve([]),
        request("/tests"),
      ]);
      setRows(a);
      setPatients(p);
      setTechnicians(t);
      setTests(allTests);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function update(id, changes) {
    try {
      await request("/appointments/" + id, { method: "PATCH", body: JSON.stringify(changes) });
      setMsg("Appointment updated successfully!");
      setTimeout(() => setMsg(""), 3000);
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function markPaid(id) {
    await update(id, { paymentStatus: "PAID", paymentMethod: "CASH_COLLECTED" });
  }

  async function convertToReport(id) {
    try {
      const res = await request(`/appointments/${id}/create-report`, { method: "POST" });
      setMsg(`Created Report ${res.report.reportNumber}! Report PIN: ${res.accessPin}`);
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function save(e) {
    e.preventDefault();
    try {
      await request("/appointments", { method: "POST", body: JSON.stringify(form) });
      setShow(false);
      setForm({ patientId: "", scheduledAt: "", notes: "", testIds: [] });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  const filtered = rows.filter((r) => {
    if (statusFilter === "UNPAID" && r.paymentStatus === "PAID") return false;
    if (statusFilter !== "ALL" && statusFilter !== "UNPAID" && r.status !== statusFilter) return false;
    if (q.trim()) {
      const query = q.toLowerCase();
      const matchesName = r.patient?.fullName?.toLowerCase().includes(query);
      const matchesPhone = r.patient?.phone?.includes(query);
      const matchesCode = r.patient?.patientCode?.toLowerCase().includes(query);
      const matchesTests = r.requestedTests?.some((i) => i.test?.name?.toLowerCase().includes(query));
      if (!matchesName && !matchesPhone && !matchesCode && !matchesTests) return false;
    }
    return true;
  });

  const unpaidCount = rows.filter((r) => r.paymentStatus !== "PAID").length;
  const requestedCount = rows.filter((r) => r.status === "REQUESTED").length;
  const confirmedCount = rows.filter((r) => r.status === "CONFIRMED").length;
  const completedCount = rows.filter((r) => r.status === "COMPLETED").length;

  return (
    <>
      <PageTitle
        eyebrow="APPOINTMENTS & BILLING"
        title={isAdmin ? "Appointments & Scheduling" : "My Assigned Appointments"}
        desc="Review test bookings, manage home pickups and centre walk-ins, mark payments collected, and convert directly to lab reports."
        action={
          isAdmin && (
            <button className="btn primary" onClick={() => setShow(true)}>
              <Plus size={16} /> New Appointment
            </button>
          )
        }
      />
      {error && <div className="error">{error}</div>}
      {msg && (
        <div style={{ background: "#ecfdf5", border: "1px solid #10b981", borderRadius: 8, padding: "10px 14px", color: "#065f46", fontSize: 13, marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
          <Check size={16} color="#059669" />
          <span>{msg}</span>
        </div>
      )}

      {/* Toolbar: Search + Filter Tabs */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 14, marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {[
            { id: "ALL", label: `All (${rows.length})` },
            { id: "UNPAID", label: `Unpaid (${unpaidCount})` },
            { id: "REQUESTED", label: `Requested (${requestedCount})` },
            { id: "CONFIRMED", label: `Confirmed (${confirmedCount})` },
            { id: "COMPLETED", label: `Completed (${completedCount})` },
            { id: "CANCELLED", label: "Cancelled" },
          ].map((f) => (
            <button
              key={f.id}
              className={`btn tiny-btn ${statusFilter === f.id ? "primary" : "secondary"}`}
              onClick={() => setStatusFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="search-bar" style={{ maxWidth: 320, margin: 0, padding: "0 10px" }}>
          <Search size={15} />
          <input
            placeholder="Search by patient, phone, UHID..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            style={{ padding: "8px 0" }}
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", padding: 2, display: "flex", alignItems: "center" }}
              title="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="panel">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th style={{ width: "20%" }}>PATIENT</th>
                <th style={{ width: "18%" }}>SCHEDULE &amp; TYPE</th>
                <th style={{ width: "22%" }}>TESTS / REMARKS</th>
                <th style={{ width: "14%" }}>PAYMENT</th>
                <th style={{ width: "14%" }}>ASSIGNED TECH</th>
                <th style={{ width: "12%" }}>STATUS &amp; ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id}>
                  <td>
                    <div style={{ fontWeight: 750, color: "#0f2b46", fontSize: 13.5 }}>{a.patient.fullName}</div>
                    <div style={{ color: "#64748b", fontSize: 12 }}>{a.patient.phone}</div>
                    <div style={{ marginTop: 4 }}>
                      <span className="uhid-pill">{a.patient.patientCode}</span>
                    </div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 650, color: "#1e293b", fontSize: 12.5 }}>
                      {new Date(a.scheduledAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                    </div>
                    <div style={{ marginTop: 4 }}>
                      {(a.collectionType === "HOME" || a.notes?.includes("Home")) ? (
                        <span className="type-badge home">🏠 Home Sample</span>
                      ) : (
                        <span className="type-badge centre">🏥 Centre Visit</span>
                      )}
                    </div>
                    {a.address && (
                      <div className="addr-snippet" title={a.address}>
                        📍 {a.address.slice(0, 28)}{a.address.length > 28 ? "..." : ""}
                      </div>
                    )}
                  </td>
                  <td style={{ maxWidth: 220, whiteSpace: "normal" }}>
                    <div style={{ fontWeight: 600, color: "#0f2b46", fontSize: 12.5, lineHeight: 1.4 }}>
                      {a.requestedTests?.length
                        ? a.requestedTests.map((i) => i.test.name).join(", ")
                        : "Diagnostic consultation"}
                    </div>
                    {a.notes ? (
                      <div style={{ fontStyle: "italic", color: "#64748b", fontSize: 11.5, marginTop: 4 }}>
                        "{a.notes}"
                      </div>
                    ) : null}
                  </td>
                  <td>
                    <div style={{ fontWeight: 800, color: "#0f2b46", fontSize: 14 }}>
                      ₹{((a.paymentAmountPaise || 0) / 100).toFixed(2)}
                    </div>
                    <div style={{ marginTop: 4 }}>
                      <span className={`status-pill ${a.paymentStatus === "PAID" ? "good" : "warning"}`}>
                        {a.paymentStatus === "PAID" ? "PAID" : "PENDING"}
                      </span>
                    </div>
                    {a.paymentStatus !== "PAID" && (
                      <button
                        className="btn-mark-paid"
                        onClick={() => markPaid(a.id)}
                        title="Mark Payment as Collected"
                      >
                        ✓ Mark as Paid
                      </button>
                    )}
                  </td>
                  <td>
                    {isAdmin ? (
                      <select
                        className="custom-select"
                        value={a.assignedTechnicianId || ""}
                        onChange={(e) => update(a.id, { assignedTechnicianId: e.target.value || null })}
                        style={{ width: "100%", maxWidth: 140 }}
                      >
                        <option value="">Unassigned</option>
                        {technicians.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>
                        {a.assignedTechnician?.name || user?.name}
                      </span>
                    )}
                  </td>
                  <td>
                    <div className="table-actions" style={{ flexDirection: "column", alignItems: "flex-start", gap: 6 }}>
                      <select
                        className={`status-select ${a.status.toLowerCase()}`}
                        value={a.status}
                        onChange={(e) => update(a.id, { status: e.target.value })}
                        style={{ width: "100%" }}
                      >
                        {["REQUESTED", "CONFIRMED", "COMPLETED", "CANCELLED"].map((x) => (
                          <option key={x} value={x}>{x}</option>
                        ))}
                      </select>
                      <div style={{ display: "flex", gap: 6, width: "100%" }}>
                        <button
                          type="button"
                          className="btn tiny-btn secondary"
                          onClick={() => openAuthenticatedInvoice(`/appointments/${a.id}/invoice`)}
                          title="Open Official Tax Invoice"
                          style={{ flex: 1 }}
                        >
                          <Printer size={12} /> Bill
                        </button>
                        {a.status !== "COMPLETED" && (
                          <button
                            className="btn tiny-btn primary"
                            onClick={() => convertToReport(a.id)}
                            title="1-Click Create Report from this Appointment"
                            style={{ flex: 1 }}
                          >
                            <Plus size={12} /> Report
                          </button>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && (
            <div className="empty">
              No appointments found matching the current filter.
            </div>
          )}
        </div>
      </div>

      {show && (
        <Modal title="Create New Appointment" close={() => setShow(false)}>
          <form className="form-grid" onSubmit={save}>
            <Field label="Patient *">
              <select
                required
                value={form.patientId}
                onChange={(e) => setForm({ ...form, patientId: e.target.value })}
              >
                <option value="">Select patient</option>
                {patients.map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.fullName} · {p.phone} ({p.patientCode})
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Date & Time *">
              <input
                required
                type="datetime-local"
                value={form.scheduledAt}
                onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
              />
            </Field>

            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
                Select Laboratory Tests
              </label>
              <div style={{ maxHeight: 160, overflowY: "auto", border: "1px solid #e2e8f0", padding: 8, borderRadius: 6 }}>
                {tests.map((t) => (
                  <label key={t.id} style={{ display: "flex", gap: 8, fontSize: 13, padding: "3px 0" }}>
                    <input
                      type="checkbox"
                      checked={form.testIds.includes(t.id)}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          testIds: e.target.checked
                            ? [...form.testIds, t.id]
                            : form.testIds.filter((id) => id !== t.id),
                        })
                      }
                    />
                    <span>{t.name} (₹{t.price})</span>
                  </label>
                ))}
              </div>
            </div>

            <Field label="Clinical Notes / Address">
              <input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Home collection details or clinical history"
              />
            </Field>

            <div className="form-actions">
              <button type="button" className="btn secondary" onClick={() => setShow(false)}>
                Cancel
              </button>
              <button className="btn primary">Create Booking</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

// ----------------------------------------------------
// Staff Operations: Reports, Result Entry & Barcodes
// ----------------------------------------------------
function Reports() {
  const { user } = useApp();
  const isAdmin = user?.role === "ADMIN";
  const [rows, setRows] = useState([]);
  const [patients, setPatients] = useState([]);
  const [tests, setTests] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [show, setShow] = useState(false);
  const [editing, setEditing] = useState(null);
  const [barcodeModalReport, setBarcodeModalReport] = useState(null);
  const [publishedData, setPublishedData] = useState(null);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    patientId: "",
    testIds: [],
    accessPin: "123456",
    assignedTechnicianId: "",
  });

  async function load() {
    try {
      const [r, p, t, tech] = await Promise.all([
        request("/reports"),
        request("/patients"),
        request("/tests"),
        isAdmin ? request("/technicians") : Promise.resolve([]),
      ]);
      setRows(r);
      setPatients(p);
      setTests(t);
      setTechnicians(tech);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function create(e) {
    e.preventDefault();
    try {
      const payload = { ...form };
      if (!isAdmin) delete payload.assignedTechnicianId;
      const r = await request("/reports", { method: "POST", body: JSON.stringify(payload) });
      setShow(false);
      setEditing(r);
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function verify(id) {
    try {
      await request(`/reports/${id}/verify`, { method: "POST" });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function publish(id) {
    try {
      const p = await request(`/reports/${id}/publish`, { method: "POST" });
      setPublishedData(p);
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function download(r) {
    try {
      let resp = await fetch(API + `/reports/${r.id}/pdf`, {
        credentials: "include",
      });
      if (resp.status === 401 && (await tryRefreshSession())) {
        resp = await fetch(API + `/reports/${r.id}/pdf`, {
          credentials: "include",
        });
      }
      if (!resp.ok) throw new Error("Download failed");
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${r.reportNumber}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e.message);
    }
  }

  function shareWhatsApp(r) {
    const shareTok = r.shareToken || r.qrTokenHash || "";
    const link = shareTok ? `${window.location.origin}/report/${shareTok}` : window.location.origin;
    const text = `Hello ${r.patient.fullName}, your diagnostic report from ${LAB_INFO.name} is published. Access: ${link} (PIN required).`;
    window.open(`https://wa.me/${r.patient.phone?.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`, "_blank");
  }

  const filtered = rows.filter((r) => {
    if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
    if (q.trim()) {
      const query = q.toLowerCase();
      const matchesNo = r.reportNumber?.toLowerCase().includes(query);
      const matchesPatient = r.patient?.fullName?.toLowerCase().includes(query) || r.patient?.phone?.includes(query);
      const matchesTests = r.tests?.some((t) => t.test?.name?.toLowerCase().includes(query));
      if (!matchesNo && !matchesPatient && !matchesTests) return false;
    }
    return true;
  });

  const draftCount = rows.filter((r) => r.status === "DRAFT").length;
  const procCount = rows.filter((r) => r.status === "PROCESSING").length;
  const subCount = rows.filter((r) => r.status === "SUBMITTED").length;
  const verCount = rows.filter((r) => r.status === "VERIFIED").length;
  const pubCount = rows.filter((r) => r.status === "PUBLISHED").length;

  return (
    <>
      <PageTitle
        eyebrow="CLINICAL DIAGNOSTICS"
        title={isAdmin ? "Reports & Verification" : "Assigned Lab Reports"}
        desc="Enter investigation findings, auto-validate reference intervals, and publish NABL-standard PDF reports with cryptographic QR verification."
        action={
          <button className="btn primary" onClick={() => setShow(true)}>
            <Plus size={16} /> Create Lab Report
          </button>
        }
      />
      {error && <div className="error">{error}</div>}

      {/* Toolbar: Search + Filter Tabs */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 14, marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {[
            { id: "ALL", label: `All (${rows.length})` },
            { id: "DRAFT", label: `Drafts (${draftCount})` },
            { id: "PROCESSING", label: `In-Lab (${procCount})` },
            { id: "SUBMITTED", label: `Submitted (${subCount})` },
            { id: "VERIFIED", label: `Verified (${verCount})` },
            { id: "PUBLISHED", label: `Published (${pubCount})` },
          ].map((f) => (
            <button
              key={f.id}
              className={`btn tiny-btn ${statusFilter === f.id ? "primary" : "secondary"}`}
              onClick={() => setStatusFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="search-bar" style={{ maxWidth: 320, margin: 0, padding: "0 10px" }}>
          <Search size={15} />
          <input
            placeholder="Search report no, patient, test..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            style={{ padding: "8px 0" }}
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", padding: 2, display: "flex", alignItems: "center" }}
              title="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="panel">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th style={{ width: "16%" }}>REPORT NO</th>
                <th style={{ width: "20%" }}>PATIENT</th>
                <th style={{ width: "24%" }}>TESTS / PROFILE</th>
                <th style={{ width: "14%" }}>PATHOLOGIST / TECH</th>
                <th style={{ width: "11%" }}>STATUS</th>
                <th style={{ width: "15%" }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td>
                    <span className="uhid-pill">{r.reportNumber}</span>
                    <div style={{ color: "#64748b", fontSize: 11, marginTop: 4 }}>
                      {new Date(r.createdAt).toLocaleDateString("en-IN")}
                    </div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 750, color: "#0f2b46", fontSize: 13.5 }}>{r.patient.fullName}</div>
                    <div style={{ color: "#64748b", fontSize: 12 }}>{r.patient.phone}</div>
                  </td>
                  <td style={{ maxWidth: 240, whiteSpace: "normal" }}>
                    <div style={{ fontWeight: 600, color: "#0f2b46", fontSize: 12.5, lineHeight: 1.4 }}>
                      {r.tests.map((x) => x.test.name).join(", ")}
                    </div>
                  </td>
                  <td>
                    <span style={{ fontSize: 12.5, fontWeight: 600, color: "#334155" }}>
                      {r.assignedTechnician?.name || "Unassigned"}
                    </span>
                  </td>
                  <td>
                    <span className={`status-pill ${r.status.toLowerCase()}`}>{r.status}</span>
                  </td>
                  <td>
                    <div className="table-actions">
                      {["DRAFT", "PROCESSING"].includes(r.status) && (
                        <button
                          className="btn tiny-btn primary"
                          onClick={() => setEditing(r)}
                          title="Enter Clinical Results & Findings"
                        >
                          <Edit size={12} /> Results
                        </button>
                      )}

                      {isAdmin && ["SUBMITTED", "PROCESSING", "DRAFT"].includes(r.status) && (
                        <button
                          className="btn tiny-btn secondary"
                          onClick={() => verify(r.id)}
                          title="Verify Findings as Pathologist"
                        >
                          <CheckCircle2 size={12} /> Verify
                        </button>
                      )}

                      {isAdmin && r.status === "VERIFIED" && (
                        <button
                          className="btn tiny-btn primary"
                          onClick={() => publish(r.id)}
                          title="Publish Signed Report PDF + QR"
                        >
                          <Sparkles size={12} /> Publish
                        </button>
                      )}

                      <button
                        className="btn tiny-btn secondary"
                        onClick={() => setBarcodeModalReport(r)}
                        title="Preview / Print Specimen Tube Barcodes"
                      >
                        <QrCode size={12} /> Barcode
                      </button>

                      <button
                        className="btn tiny-btn secondary"
                        onClick={() => download(r)}
                        title="Download Clinical PDF Report"
                      >
                        <Download size={12} /> PDF
                      </button>

                      {r.status === "PUBLISHED" && (
                        <button
                          className="btn tiny-btn secondary"
                          style={{ color: "#059669", borderColor: "#a7f3d0" }}
                          onClick={() => shareWhatsApp(r)}
                          title="Send Link via WhatsApp"
                        >
                          <Share2 size={12} /> WhatsApp
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && <div className="empty">No diagnostic reports found matching the filter.</div>}
        </div>
      </div>

      {/* Result Entry Editor Modal */}
      {editing && (
        <ResultEditor
          report={editing}
          isAdmin={isAdmin}
          close={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
          onSubmitted={() => {
            setEditing(null);
            load();
          }}
        />
      )}

      {/* Barcode Tube Sticker Preview Modal */}
      {barcodeModalReport && (
        <Modal title={`Specimen Tube Barcodes · ${barcodeModalReport.reportNumber}`} close={() => setBarcodeModalReport(null)}>
          <div style={{ textAlign: "center", marginBottom: 20 }}>
            <p style={{ color: "#64748b", margin: 0, fontSize: 13 }}>
              Print specimen barcode stickers to label phlebotomy collection tubes (BD Vacutainer®).
            </p>
          </div>

          <div style={{ display: "grid", gap: 16 }}>
            {barcodeModalReport.tests.map((t, idx) => {
              const guide = TUBE_GUIDE[t.test.sampleType] || {
                color: "#475569",
                bg: "#f1f5f9",
                border: "#cbd5e1",
                tube: "Universal Tube",
              };
              return (
                <div
                  key={idx}
                  style={{
                    background: guide.bg,
                    border: `1.5px solid ${guide.border}`,
                    borderRadius: 10,
                    padding: 16,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div>
                    <span
                      style={{
                        background: guide.color,
                        color: "#fff",
                        fontSize: 10,
                        fontWeight: 800,
                        padding: "2px 8px",
                        borderRadius: 4,
                        textTransform: "uppercase",
                      }}
                    >
                      {guide.tube}
                    </span>
                    <h4 style={{ margin: "6px 0 2px", color: "#0f2b46" }}>{t.test.name}</h4>
                    <div style={{ fontSize: 12, color: "#475569" }}>
                      Patient: <strong>{barcodeModalReport.patient.fullName}</strong> ({barcodeModalReport.patient.patientCode})
                    </div>
                  </div>

                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontFamily: "monospace", fontSize: 16, fontWeight: 800, color: "#0f2b46", letterSpacing: 2 }}>
                      ||| | | |||| | ||
                    </div>
                    <small style={{ fontSize: 11, color: "#64748b" }}>
                      {barcodeModalReport.reportNumber}-{t.test.code}
                    </small>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="form-actions" style={{ marginTop: 24 }}>
            <button className="btn secondary" onClick={() => setBarcodeModalReport(null)}>
              Close
            </button>
            <button className="btn primary" onClick={() => window.print()}>
              <Printer size={15} /> Print Tube Stickers
            </button>
          </div>
        </Modal>
      )}

      {/* Published QR Info Modal */}
      {publishedData && (
        <Modal title="Report Published Successfully!" close={() => setPublishedData(null)}>
          <div style={{ textAlign: "center", padding: 16 }}>
            <CheckCircle2 size={48} color="#16a34a" style={{ margin: "0 auto 12px" }} />
            <h3 style={{ margin: "0 0 6px", color: "#0f2b46" }}>
              Report {publishedData.report.reportNumber} is Live!
            </h3>
            <p style={{ color: "#64748b", fontSize: 13 }}>
              {publishedData.instructions}
            </p>

            {publishedData.qrDataUrl && (
              <img
                src={publishedData.qrDataUrl}
                alt="Report Verification QR Code"
                style={{ width: 180, height: 180, margin: "14px auto", borderRadius: 8, border: "1px solid #e2e8f0" }}
              />
            )}

            <div style={{ background: "#f8fafc", padding: 12, borderRadius: 8, margin: "14px 0", fontSize: 13 }}>
              Public Verification URL:
              <br />
              <a href={publishedData.patientUrl} target="_blank" rel="noopener noreferrer" style={{ color: "#087f8c", fontWeight: 700 }}>
                {publishedData.patientUrl}
              </a>
            </div>

            <button className="btn primary full" onClick={() => setPublishedData(null)}>
              Done
            </button>
          </div>
        </Modal>
      )}

      {/* Create Report Form Modal */}
      {show && (
        <Modal title="Create Diagnostic Report" close={() => setShow(false)}>
          <form className="form-grid" onSubmit={create}>
            <Field label="Patient *">
              <select
                required
                value={form.patientId}
                onChange={(e) => setForm({ ...form, patientId: e.target.value })}
              >
                <option value="">Select patient</option>
                {patients.map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.fullName} · {p.phone} ({p.patientCode})
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Assign Lab Technician">
              <select
                value={form.assignedTechnicianId}
                onChange={(e) => setForm({ ...form, assignedTechnicianId: e.target.value })}
              >
                <option value="">Auto-assign earliest available</option>
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Field>

            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
                Select Tests to Include in Report *
              </label>
              <div style={{ maxHeight: 180, overflowY: "auto", border: "1px solid #e2e8f0", padding: 8, borderRadius: 6 }}>
                {tests.map((t) => (
                  <label key={t.id} style={{ display: "flex", gap: 8, fontSize: 13, padding: "3px 0" }}>
                    <input
                      type="checkbox"
                      checked={form.testIds.includes(t.id)}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          testIds: e.target.checked
                            ? [...form.testIds, t.id]
                            : form.testIds.filter((id) => id !== t.id),
                        })
                      }
                    />
                    <span>{t.name} ({t.category})</span>
                  </label>
                ))}
              </div>
            </div>

            <Field label="6-Digit Report Access PIN *">
              <input
                required
                maxLength={6}
                value={form.accessPin}
                onChange={(e) => setForm({ ...form, accessPin: e.target.value })}
              />
            </Field>

            <div className="form-actions">
              <button type="button" className="btn secondary" onClick={() => setShow(false)}>
                Cancel
              </button>
              <button className="btn primary">Create Report</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

// ----------------------------------------------------
// Smart Result Editor (Auto-Fill Ranges & Flags)
// ----------------------------------------------------
function ResultEditor({ report, isAdmin, close, onSaved, onSubmitted }) {
  const [items, setItems] = useState(
    report.tests.map((t) => {
      const def = TEST_DEFAULTS[t.test?.code] || {};
      return {
        ...t,
        resultValue: t.resultValue || "",
        unit: t.unit || def.unit || "",
        referenceRange: t.referenceRange || def.range || "",
        flag: t.flag || "NORMAL",
        technicianNote: t.technicianNote || "",
      };
    }),
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function handleValueChange(index, val) {
    setItems((curr) =>
      curr.map((item, i) => {
        if (i !== index) return item;
        const num = parseFloat(val);
        let flag = item.flag;
        const def = TEST_DEFAULTS[item.test?.code];
        if (def && !isNaN(num)) {
          if (def.normalHigh && num > def.normalHigh) flag = "HIGH";
          else if (def.normalLow && num < def.normalLow) flag = "LOW";
          else flag = "NORMAL";
        }
        return { ...item, resultValue: val, flag };
      }),
    );
  }

  async function save() {
    setBusy(true);
    setError("");
    try {
      await request("/reports/" + report.id + "/results", {
        method: "PATCH",
        body: JSON.stringify({
          results: items.map((t) => ({
            id: t.id,
            resultValue: t.resultValue,
            unit: t.unit,
            referenceRange: t.referenceRange,
            flag: t.flag,
            technicianNote: t.technicianNote,
          })),
        }),
      });
      onSaved();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!(await save())) return;
    try {
      await request(`/reports/${report.id}/submit`, { method: "POST" });
      onSubmitted();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <Modal title={`Enter Test Results · ${report.reportNumber}`} close={close} wide>
      <div style={{ marginBottom: 14, fontSize: 13, color: "#64748b" }}>
        Patient: <strong>{report.patient.fullName}</strong> ({report.patient.patientCode}) · Standard reference ranges and units are auto-populated.
      </div>

      <div className="result-list" style={{ maxHeight: "60vh", overflowY: "auto" }}>
        {items.map((t, i) => (
          <div className="result-row" key={t.id} style={{ background: "#f8fafc", padding: 14, borderRadius: 10, marginBottom: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <b style={{ color: "#0f2b46", fontSize: 15 }}>{t.test?.name}</b>
              <span style={{ fontSize: 11, color: "#087f8c", fontWeight: 700 }}>
                {t.test?.sampleType}
              </span>
            </div>

            <div className="result-inputs" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 10 }}>
              <Field label="Observed Value *">
                <input
                  required
                  placeholder="e.g. 14.2"
                  value={t.resultValue}
                  onChange={(e) => handleValueChange(i, e.target.value)}
                  style={{
                    fontWeight: 700,
                    color: t.flag === "HIGH" ? "#c5221f" : t.flag === "LOW" ? "#d97706" : "#0f2b46",
                  }}
                />
              </Field>

              <Field label="Unit">
                <input
                  placeholder="mg/dL, %, g/dL"
                  value={t.unit}
                  onChange={(e) =>
                    setItems(items.map((x, j) => (i === j ? { ...x, unit: e.target.value } : x)))
                  }
                />
              </Field>

              <Field label="Reference Interval">
                <input
                  placeholder="e.g. 70.0 - 99.0"
                  value={t.referenceRange}
                  onChange={(e) =>
                    setItems(items.map((x, j) => (i === j ? { ...x, referenceRange: e.target.value } : x)))
                  }
                />
              </Field>

              <Field label="Status Flag">
                <select
                  value={t.flag}
                  onChange={(e) =>
                    setItems(items.map((x, j) => (i === j ? { ...x, flag: e.target.value } : x)))
                  }
                  style={{
                    color: t.flag === "HIGH" ? "#c5221f" : t.flag === "LOW" ? "#d97706" : "#059669",
                    fontWeight: 700,
                  }}
                >
                  <option value="NORMAL">Normal</option>
                  <option value="LOW">Low (Below Range)</option>
                  <option value="HIGH">High (Above Range)</option>
                  <option value="CRITICAL">Critical Alert</option>
                </select>
              </Field>
            </div>

            <div style={{ marginTop: 8 }}>
              <input
                placeholder="Technician comment / clinical observation (Optional)"
                value={t.technicianNote}
                onChange={(e) =>
                  setItems(items.map((x, j) => (i === j ? { ...x, technicianNote: e.target.value } : x)))
                }
                style={{ width: "100%", fontSize: 12, padding: "6px 10px", borderRadius: 6, border: "1px solid #cbd5e1" }}
              />
            </div>
          </div>
        ))}
      </div>

      {error && <div className="error">{error}</div>}

      <div className="form-actions" style={{ marginTop: 20 }}>
        <button type="button" className="btn secondary" onClick={close}>
          Cancel
        </button>
        <button type="button" className="btn secondary" onClick={save} disabled={busy}>
          {busy ? "Saving..." : "Save Draft"}
        </button>
        {!isAdmin && (
          <button type="button" className="btn primary" onClick={submit} disabled={busy}>
            Submit for Pathologist Verification →
          </button>
        )}
      </div>
    </Modal>
  );
}

// ----------------------------------------------------
// Authentication Login & Registration Component
// ----------------------------------------------------
function Login({ onLogin, token }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState("login"); // "login" | "register" | "google_register" | "mfa" | "forgot" | "reset"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState("Male");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [age, setAge] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Jind");
  const [landmark, setLandmark] = useState("");
  const [onboardStep, setOnboardStep] = useState(1); // 1: Personal | 2: Contact | 3: Review
  const [googleSignupTicket, setGoogleSignupTicket] = useState("");
  const [googleProfile, setGoogleProfile] = useState(null);
  const [mfaTicket, setMfaTicket] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleConfig, setGoogleConfig] = useState({ googleEnabled: false, googleClientId: null });
  const [googleConfigLoading, setGoogleConfigLoading] = useState(true);
  const googleBtnRef = useRef(null);

  const isRegister = mode === "register";
  const isGoogleRegister = mode === "google_register";

  useEffect(() => {
    if (token) navigate("/");
  }, [token, navigate]);

  useEffect(() => {
    let active = true;
    const loadConfig = async (retries = 1) => {
      let retrying = false;
      try {
        const r = await fetch(API + "/auth/config");
        if (!r.ok) throw new Error("config fetch failed");
        const d = await r.json();
        if (active && d) setGoogleConfig(d);
      } catch {
        if (retries > 0 && active) {
          retrying = true;
          setTimeout(() => loadConfig(retries - 1), 600);
        }
      } finally {
        if (active && !retrying) setGoogleConfigLoading(false);
      }
    };
    loadConfig();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!googleConfig.googleEnabled || !googleConfig.googleClientId) return;
    if (mode !== "login" && mode !== "register") return;
    if (!googleBtnRef.current) return;

    const initGoogleButton = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return;
      const containerWidth = googleBtnRef.current.clientWidth || 320;
      const btnWidth = Math.max(220, Math.min(360, containerWidth));
      window.google.accounts.id.initialize({
        client_id: googleConfig.googleClientId,
        callback: async (response) => {
          setBusy(true);
          setError("");
          setInfo("");
          try {
            const data = await request("/auth/google", {
              method: "POST",
              body: JSON.stringify({ credential: response.credential }),
            });
            if (data.registrationRequired && data.googleSignupTicket) {
              setGoogleSignupTicket(data.googleSignupTicket);
              setGoogleProfile(data.profile || null);
              setEmail(data.profile?.email || "");
              setName(data.profile?.name || "");
              setOnboardStep(1);
              setInfo("");
              setError("");
              setMode("google_register");
              return;
            }
            if (data.mfaRequired && data.mfaTicket) {
              setMfaTicket(data.mfaTicket);
              setInfo(data.message || "Enter your 6-digit authenticator code.");
              setMode("mfa");
              return;
            }
            onLogin(data);
          } catch (err) {
            setError(err.message || "Google sign-in failed");
          } finally {
            setBusy(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: "outline",
        size: "large",
        shape: "rectangular",
        width: btnWidth,
        text: isRegister ? "signup_with" : "continue_with",
        logo_alignment: "left",
      });
    };

    const handleScriptError = () => {
      setError("Could not load Google Sign-In script. Check your internet connection or ad-blocker.");
    };

    if (window.google?.accounts?.id) {
      initGoogleButton();
      return;
    }

    const existingScript = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existingScript) {
      existingScript.addEventListener("load", initGoogleButton);
      existingScript.addEventListener("error", handleScriptError);
      return () => {
        existingScript.removeEventListener("load", initGoogleButton);
        existingScript.removeEventListener("error", handleScriptError);
      };
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initGoogleButton;
    script.onerror = handleScriptError;
    document.head.appendChild(script);
  }, [googleConfig, mode, isRegister, onLogin]);

  function handleDobChange(value) {
    setDateOfBirth(value);
    if (!value) {
      setAge("");
      return;
    }
    const dob = new Date(value);
    if (Number.isNaN(dob.getTime())) return;
    const today = new Date();
    let years = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) years -= 1;
    setAge(years >= 0 && years <= 125 ? String(years) : "");
  }

  function advanceOnboardStep() {
    setError("");
    if (onboardStep === 1) {
      if (name.trim().length < 2) {
        setError("Please enter your full name.");
        return;
      }
      if (!dateOfBirth && !String(age).trim()) {
        setError("Please enter your Date of Birth or Age.");
        return;
      }
      if (age !== "" && (Number.isNaN(Number(age)) || Number(age) < 0 || Number(age) > 125)) {
        setError("Please enter a valid age between 0 and 125.");
        return;
      }
      setOnboardStep(2);
      return;
    }
    if (onboardStep === 2) {
      if (!PHONE_REGEX.test(phone.trim())) {
        setError("Phone number must be exactly 10 digits.");
        return;
      }
      if (!address.trim()) {
        setError("Please enter your address.");
        return;
      }
      if (!ADDRESS_REGEX.test(address)) {
        setError("Address must not exceed 100 words.");
        return;
      }
      setOnboardStep(3);
    }
  }

  const fullFormattedAddress = [
    address.trim(),
    landmark.trim() ? `Near ${landmark.trim()}` : "",
    city.trim(),
  ]
    .filter(Boolean)
    .join(", ");

  async function submit(e) {
    e.preventDefault();
    if (mode === "google_register" && onboardStep < 3) {
      advanceOnboardStep();
      return;
    }
    setBusy(true);
    setError("");
    setInfo("");
    try {
      if (mode === "google_register") {
        const data = await request("/auth/google/complete", {
          method: "POST",
          body: JSON.stringify({
            googleSignupTicket,
            fullName: name.trim(),
            phone: phone.trim(),
            gender,
            dateOfBirth: dateOfBirth || null,
            age: !dateOfBirth && age !== "" ? Number(age) : null,
            address: fullFormattedAddress,
          }),
        });
        setGoogleSignupTicket("");
        setGoogleProfile(null);
        setOnboardStep(1);
        onLogin(data);
        return;
      }
      if (mode === "mfa") {
        const data = await request("/auth/mfa/verify-login", {
          method: "POST",
          body: JSON.stringify({ mfaTicket, totpCode }),
        });
        onLogin(data);
        return;
      }
      if (mode === "forgot") {
        const data = await request("/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email }),
        });
        setInfo(data.message || "Reset code sent if the account exists.");
        setMode("reset");
        return;
      }
      if (mode === "reset") {
        const data = await request("/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({ email, code: resetCode, newPassword }),
        });
        setInfo(data.message || "Password updated. Please sign in.");
        setResetCode("");
        setNewPassword("");
        setPassword("");
        setMode("login");
        return;
      }
      if (isRegister) {
        if (!PHONE_REGEX.test(phone.trim())) {
          setError("Phone number must be exactly 10 digits.");
          setBusy(false);
          return;
        }
        if (address.trim() && !ADDRESS_REGEX.test(address)) {
          setError("Address must not exceed 100 words.");
          setBusy(false);
          return;
        }
      }
      const endpoint = isRegister ? "/auth/register" : "/auth/login";
      const payload = isRegister
        ? { email, password, name, phone, gender, address }
        : { email, password };
      const data = await request(endpoint, { method: "POST", body: JSON.stringify(payload) });
      if (data.mfaRequired && data.mfaTicket) {
        setMfaTicket(data.mfaTicket);
        setInfo(data.message || "Enter your 6-digit authenticator code.");
        setMode("mfa");
        return;
      }
      onLogin(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (isGoogleRegister) {
    return (
      <div className="login-screen" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20 }}>
        <div className="login-card onboard-card">
          <div className="onboard-progress" aria-label={`Step ${onboardStep} of 3`}>
            {[1, 2, 3].map((n) => (
              <span key={n} className={onboardStep >= n ? "active" : ""} />
            ))}
          </div>

          <h1 className="onboard-title">
            {onboardStep === 1
              ? "Your details"
              : onboardStep === 2
                ? "Contact & address"
                : "Confirm"}
          </h1>

          <form onSubmit={submit}>
            {onboardStep === 1 && (
              <div className="onboard-fields">
                <label className="onboard-field">
                  <span>Full name</span>
                  <input
                    required
                    placeholder="Your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>

                <div className="onboard-row-2">
                  <label className="onboard-field">
                    <span>Date of birth</span>
                    <input
                      type="date"
                      max={new Date().toISOString().split("T")[0]}
                      value={dateOfBirth}
                      onChange={(e) => handleDobChange(e.target.value)}
                    />
                  </label>
                  <label className="onboard-field">
                    <span>Age</span>
                    <input
                      type="number"
                      min={0}
                      max={125}
                      placeholder="Years"
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                    />
                  </label>
                </div>

                <div className="onboard-field">
                  <span>Gender</span>
                  <div className="onboard-gender-grid">
                    {["Male", "Female", "Other"].map((g) => (
                      <button
                        key={g}
                        type="button"
                        className={`onboard-gender-btn ${gender === g ? "active" : ""}`}
                        onClick={() => setGender(g)}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {onboardStep === 2 && (
              <div className="onboard-fields">
                <label className="onboard-field">
                  <span>Phone</span>
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    minLength={10}
                    maxLength={10}
                    pattern="[0-9]{10}"
                    onKeyDown={strictPhoneKeyDown}
                    placeholder="10-digit number"
                    value={phone}
                    onChange={(e) => setPhone(sanitizePhone(e.target.value))}
                  />
                </label>

                <label className="onboard-field">
                  <span style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>Address</span>
                    <small style={{ color: countWords(address) > 100 ? "#dc2626" : "#94a3b8", fontWeight: 400 }}>
                      {countWords(address)}/100 words
                    </small>
                  </span>
                  <textarea
                    required
                    rows={3}
                    placeholder="House no, street"
                    value={address}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (ADDRESS_REGEX.test(val) || val.length < address.length) {
                        setAddress(val);
                      }
                    }}
                    style={{
                      width: "100%",
                      border: "1px solid #e2e8f0",
                      borderRadius: 10,
                      padding: "10px 13px",
                      fontSize: 14,
                      fontWeight: 300,
                      color: "#0f172a",
                      resize: "vertical",
                      fontFamily: "inherit",
                      outline: "none",
                    }}
                  />
                </label>

                <div className="onboard-row-2">
                  <label className="onboard-field">
                    <span>City</span>
                    <input
                      placeholder="City"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </label>
                  <label className="onboard-field">
                    <span>Landmark</span>
                    <input
                      placeholder="Optional"
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                    />
                  </label>
                </div>
              </div>
            )}

            {onboardStep === 3 && (
              <div className="onboard-review">
                <div className="onboard-review-row">
                  <span>Name</span>
                  <strong>{name}</strong>
                </div>
                <div className="onboard-review-row">
                  <span>Age / Gender</span>
                  <strong>
                    {age !== "" ? `${age} yrs` : "—"} · {gender}
                  </strong>
                </div>
                {dateOfBirth && (
                  <div className="onboard-review-row">
                    <span>DOB</span>
                    <strong>
                      {new Date(dateOfBirth).toLocaleDateString("en-IN", { dateStyle: "medium" })}
                    </strong>
                  </div>
                )}
                <div className="onboard-review-row">
                  <span>Phone</span>
                  <strong>{phone}</strong>
                </div>
                <div className="onboard-review-row">
                  <span>Address</span>
                  <strong>{fullFormattedAddress || "—"}</strong>
                </div>
                <div className="onboard-review-edits">
                  <button type="button" onClick={() => { setError(""); setOnboardStep(1); }}>
                    Edit details
                  </button>
                  <button type="button" onClick={() => { setError(""); setOnboardStep(2); }}>
                    Edit contact
                  </button>
                </div>
              </div>
            )}

            {error && <div className="error" style={{ marginTop: 14 }}>{error}</div>}

            <div className="onboard-actions">
              {onboardStep > 1 ? (
                <button
                  type="button"
                  className="onboard-btn-back"
                  onClick={() => { setError(""); setOnboardStep((s) => Math.max(1, s - 1)); }}
                  disabled={busy}
                >
                  Back
                </button>
              ) : (
                <button
                  type="button"
                  className="onboard-btn-back"
                  onClick={() => {
                    setError("");
                    setInfo("");
                    setGoogleSignupTicket("");
                    setGoogleProfile(null);
                    setOnboardStep(1);
                    setMode("login");
                  }}
                  disabled={busy}
                >
                  Cancel
                </button>
              )}

              <button
                type="submit"
                className="onboard-btn-next"
                disabled={
                  busy ||
                  (onboardStep === 2 &&
                    (!PHONE_REGEX.test(phone) || !address.trim() || !ADDRESS_REGEX.test(address)))
                }
              >
                {busy ? "Saving..." : onboardStep < 3 ? "Next" : "Continue"}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="login-screen" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20 }}>
      <div className="login-card" style={{ maxWidth: 440, width: "100%" }}>
        <div className="brandmark big" style={{ margin: "0 auto 12px" }}>
          <Activity />
        </div>
        <h1>
          {isRegister || isGoogleRegister
            ? isGoogleRegister
              ? "Complete Patient Registration"
              : "Create Patient Account"
            : mode === "mfa"
              ? "Two-Factor Verification"
              : mode === "forgot"
                ? "Forgot Password"
                : mode === "reset"
                  ? "Reset Your Password"
                  : "Sign In to Your Account"}
        </h1>
        <p>
          {isGoogleRegister
            ? "Your Google email is verified! Fill in your patient details once to create your UHID and sign in."
            : isRegister
              ? "Access your diagnostic reports, manage family bookings and download official medical tax receipts."
              : mode === "mfa"
                ? "Enter the 6-digit code from your authenticator app to finish signing in."
                : mode === "forgot"
                  ? "Enter your account email to receive a 6-digit password reset code."
                  : mode === "reset"
                    ? "Enter the 6-digit code sent to your email and choose a new password."
                    : "Patients, laboratory staff and pathologists login here."}
        </p>

        {(mode === "login" || mode === "register") && (
          <div style={{ marginTop: 8, marginBottom: 4 }}>
            {googleConfigLoading ? (
              <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: 44 }}>
                <span className="lc-spinner" style={{ width: 22, height: 22, borderWidth: 2 }} />
              </div>
            ) : googleConfig.googleEnabled ? (
              <div ref={googleBtnRef} style={{ display: "flex", justifyContent: "center", width: "100%", minHeight: 44 }} />
            ) : (
              <div
                style={{
                  textAlign: "center",
                  fontSize: 12,
                  color: "#64748b",
                  background: "#f8fafc",
                  border: "1px dashed #cbd5e1",
                  borderRadius: 8,
                  padding: "10px 12px",
                }}
              >
                Google Sign-In is temporarily unavailable. Please continue with your email below.
              </div>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "14px 0 12px", color: "#94a3b8", fontSize: 11.5, fontWeight: 600 }}>
              <span style={{ flex: 1, height: 1, background: "#e2e8f0" }} />
              <span>OR CONTINUE WITH EMAIL</span>
              <span style={{ flex: 1, height: 1, background: "#e2e8f0" }} />
            </div>
          </div>
        )}

        <form onSubmit={submit}>
          {isGoogleRegister && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                background: "#ecfdf5",
                border: "1px solid #a7f3d0",
                borderRadius: 10,
                padding: "10px 12px",
                marginBottom: 14,
              }}
            >
              {googleProfile?.picture ? (
                <img
                  src={googleProfile.picture}
                  alt=""
                  referrerPolicy="no-referrer"
                  style={{ width: 34, height: 34, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }}
                />
              ) : (
                <CheckCircle2 size={20} color="#059669" style={{ flexShrink: 0 }} />
              )}
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#047857", textTransform: "uppercase", letterSpacing: 0.4 }}>
                  Google Email Verified
                </div>
                <div style={{ fontSize: 13, fontWeight: 650, color: "#065f46", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {googleProfile?.email || email}
                </div>
              </div>
            </div>
          )}

          {(isRegister || isGoogleRegister) && (
            <>
              <Field label="Full Name *">
                <input
                  required
                  placeholder="e.g. Ramesh Kumar"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <Field label="Phone Number *">
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  minLength={10}
                  maxLength={10}
                  pattern="[0-9]{10}"
                  onKeyDown={strictPhoneKeyDown}
                  placeholder="10-digit mobile number"
                  value={phone}
                  onChange={(e) => setPhone(sanitizePhone(e.target.value))}
                />
              </Field>
              <Field label="Gender *">
                <select value={gender} onChange={(e) => setGender(e.target.value)}>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </Field>
              {isGoogleRegister && (
                <Field label="Date of Birth">
                  <input
                    type="date"
                    max={new Date().toISOString().split("T")[0]}
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                  />
                </Field>
              )}
              <Field label={`Home Address (${countWords(address)}/100 words)`}>
                <input
                  placeholder="House No, Colony, City"
                  value={address}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (ADDRESS_REGEX.test(val) || val.length < address.length) {
                      setAddress(val);
                    }
                  }}
                />
              </Field>
            </>
          )}

          {mode !== "mfa" && !isGoogleRegister && (
            <Field label="Email Address *">
              <input
                required
                type="email"
                placeholder="name@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
          )}

          {(mode === "login" || mode === "register") && (
            <Field label={isRegister ? "Password * (Min 8 chars, letter + number)" : "Password *"}>
              <input
                required
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
          )}

          {mode === "mfa" && (
            <Field label="6-Digit Authenticator Code *">
              <input
                required
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
              />
            </Field>
          )}

          {mode === "reset" && (
            <>
              <Field label="6-Digit Reset Code *">
                <input
                  required
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                />
              </Field>
              <Field label="New Password * (Min 8 chars, letter + number)">
                <input
                  required
                  type="password"
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </Field>
            </>
          )}

          {info && (
            <div style={{ background: "#f0f9ff", border: "1px solid #bae6fd", color: "#0c4a6e", padding: "8px 12px", borderRadius: 8, fontSize: 12.5, marginBottom: 10 }}>
              {info}
            </div>
          )}
          {error && <div className="error">{error}</div>}

          <button className="btn primary full" disabled={busy}>
            {busy
              ? "Please wait..."
              : isGoogleRegister
                ? "Complete Registration & Sign In"
                : mode === "register"
                  ? "Create My Account"
                  : mode === "mfa"
                    ? "Verify Code & Sign In"
                    : mode === "forgot"
                      ? "Send Reset Code"
                      : mode === "reset"
                        ? "Reset Password"
                        : "Sign In"}
          </button>
        </form>

        <div style={{ textAlign: "center", marginTop: 18, fontSize: 13, display: "flex", flexDirection: "column", gap: 8 }}>
          {mode === "login" && (
            <>
              <button
                type="button"
                onClick={() => { setError(""); setInfo(""); setMode("forgot"); }}
                style={{ background: "none", border: 0, color: "#64748b", fontWeight: 600, cursor: "pointer", fontSize: 12.5 }}
              >
                Forgot password?
              </button>
              <span>
                New patient?{" "}
                <button
                  type="button"
                  onClick={() => { setError(""); setInfo(""); setMode("register"); }}
                  style={{ background: "none", border: 0, color: "#087f8c", fontWeight: 700, cursor: "pointer" }}
                >
                  Create an account
                </button>
              </span>
            </>
          )}
          {mode !== "login" && (
            <button
              type="button"
              onClick={() => {
                setError("");
                setInfo("");
                setGoogleSignupTicket("");
                setGoogleProfile(null);
                setMode("login");
              }}
              style={{ background: "none", border: 0, color: "#087f8c", fontWeight: 700, cursor: "pointer" }}
            >
              {isGoogleRegister ? "← Use a different account" : "← Back to Sign In"}
            </button>
          )}
        </div>

        <div style={{ marginTop: 20, paddingTop: 14, borderTop: "1px solid #edf2f7", fontSize: 12, color: "#94a3b8", textAlign: "center" }}>
          <button
            type="button"
            onClick={() => navigate("/")}
            style={{ background: "none", border: 0, color: "#64748b", fontWeight: 500, cursor: "pointer", fontSize: 12.5 }}
          >
            ← Back to Home
          </button>
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// UI Helpers: PageTitle, Modal, Field
// ----------------------------------------------------
function PageTitle({ eyebrow, title, desc, action }) {
  return (
    <div className="page-title">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
      {action && <div className="page-actions">{action}</div>}
    </div>
  );
}

function Modal({ title, close, children, wide = false }) {
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && close) close();
      }}
    >
      <div className={wide ? "modal wide" : "modal"}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button onClick={close} title="Close modal" type="button">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export default function AppWithBoundary() {
  return (
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
