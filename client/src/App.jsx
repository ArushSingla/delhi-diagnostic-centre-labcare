"use client";
import React, { useEffect, useState, useMemo, useCallback, createContext, useContext, useRef } from "react";
import {
  Routes,
  Route,
  Link,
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

  const login = useCallback((data, redirectTo = null) => {
    setToken("cookie-session");
    setUser(data.user);
    let target = redirectTo;
    if (!target) {
      try {
        target = sessionStorage.getItem("labcare_post_login_redirect") || null;
        if (target) sessionStorage.removeItem("labcare_post_login_redirect");
      } catch { /* ignore */ }
    } else {
      try {
        sessionStorage.removeItem("labcare_post_login_redirect");
      } catch { /* ignore */ }
    }
    navigate(target && target.startsWith("/") ? target : "/");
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
        <Route path="/home" element={<HomePage />} />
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

                  <div className="nav-caption">LAB MEMBER PORTAL</div>
                  <NavLink end to="/" onClick={() => setMenu(false)}>
                    <LayoutDashboard />
                    Dashboard
                  </NavLink>
                  <NavLink to="/patients" onClick={() => setMenu(false)}>
                    <Users />
                    Patients
                  </NavLink>
                  <NavLink to="/tests" onClick={() => setMenu(false)}>
                    <FlaskConical />
                    Tests & Packages
                  </NavLink>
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
                          {user?.role === "ADMIN" ? "Admin · Lab Member" : "Lab Member"}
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
                                  {user?.role === "ADMIN" ? "Admin · Lab Member" : "Lab Member"}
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
            <a href="/reviews">Patient Reviews</a>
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
// ----------------------------------------------------
// Hero Photo Slider (5-second auto-advance)
// ----------------------------------------------------
// Hero Photo Slider
// ----------------------------------------------------
const LP_SLIDES = [
  { src: 'https://images.unsplash.com/photo-1582719471384-894fbb16e074?w=800&q=80', alt: 'Blood sample collection' },
  { src: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=800&q=80', alt: 'Laboratory testing' },
  { src: 'https://images.unsplash.com/photo-1530026186672-2cd00ffc50fe?w=800&q=80', alt: 'Medical lab equipment' },
  { src: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=800&q=80', alt: 'Doctor reviewing report' },
];

function HeroPhotoSlider() {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setIdx((c) => (c + 1) % LP_SLIDES.length), 5000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="lp-photo-slider">
      {LP_SLIDES.map((s, i) => (
        <img key={i} src={s.src} alt={s.alt} className={i === idx ? 'lp-slide active' : 'lp-slide'} />
      ))}
      <div className="lp-slide-dots">
        {LP_SLIDES.map((_, i) => (
          <button key={i} className={i === idx ? 'lp-dot active' : 'lp-dot'} onClick={() => setIdx(i)} aria-label={`Slide ${i + 1}`} />
        ))}
      </div>
    </div>
  );
}

// ----------------------------------------------------
// Shared Minimal Header & Rich Footer (lp-*)
// ----------------------------------------------------
function GoogleMapsLogo({ size = 24 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="3 1 18 22"
      aria-hidden="true"
      style={{ flexShrink: 0, display: "inline-block", verticalAlign: "middle" }}
    >
      <path fill="#1A73E8" d="M12 2C8.13 2 5 5.13 5 9c0 1.74.5 3.37 1.41 4.84.95 1.54 2.2 2.86 3.16 4.4.47.75.81 1.45 1.17 2.26.26.55.47 1.5 1.26 1.5s1-.95 1.26-1.5c.36-.81.7-1.51 1.17-2.26.96-1.53 2.21-2.85 3.16-4.4C18.5 12.37 19 10.74 19 9c0-3.87-3.13-7-7-7z" />
      <path fill="#EA4335" d="M12 2C8.13 2 5 5.13 5 9c0 1.16.29 2.26.8 3.24l6.2-6.24V2z" />
      <path fill="#4285F4" d="M12 2v4l6.2 6.24C18.71 11.26 19 10.16 19 9c0-3.87-3.13-7-7-7z" />
      <path fill="#FBBC04" d="M5.8 12.24c.18.35.39.69.61 1.03L12 18.85V12l-6.2.24z" />
      <path fill="#34A853" d="M12 12v6.85l5.59-5.58c.22-.34.43-.68.61-1.03L12 12z" />
      <circle fill="#FFFFFF" cx="12" cy="9" r="2.75" />
    </svg>
  );
}

function LpHeader({ active = "" }) {
  const navigate = useNavigate();
  const { token, user } = useApp() || {};
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const navItems = [
    ["Home", token ? "/home" : "/", "home"],
    ["Tests", "/tests-packages", "tests"],
    ["Packages", "/offers", "offers"],
    ["Reports", "/login", "login"],
    ["Why Choose Us", "/why-us", "why"],
    ["Visit us", "/contact", "contact"],
  ];

  return (
    <header className="lp-header">
      <div className="lp-container lp-header-inner">
        <Link to={token ? "/home" : "/"} className="lp-logo">
          <span className="lp-logo-mark"><Activity size={20} /></span>
          <span className="lp-logo-name">{LAB_INFO.name}</span>
        </Link>

        <nav className="lp-nav" aria-label="Main navigation">
          {navItems.map(([label, href, key]) => (
            <Link
              key={href}
              to={href}
              className={active === key || (active === "map" && key === "contact") ? "active" : ""}
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="lp-header-actions">
          <button className="lp-btn-primary" onClick={() => navigate("/book")}>Book a test</button>
          <button className="lp-btn-ghost" onClick={() => navigate(token ? "/" : "/login")}>
            {token ? (user?.role === "PATIENT" ? "My portal" : "Dashboard") : "Sign in"}
          </button>
        </div>

        <button
          className="lp-mobile-menu-btn"
          onClick={() => setMobileNavOpen((v) => !v)}
          aria-label="Open menu"
        >
          <Menu size={22} />
        </button>
      </div>

      {mobileNavOpen && (
        <div className="lp-mobile-nav">
          {navItems.map(([label, href]) => (
            <Link key={href} to={href} onClick={() => setMobileNavOpen(false)}>{label}</Link>
          ))}
          <button
            className="lp-btn-ghost"
            onClick={() => {
              navigate(token ? "/" : "/login");
              setMobileNavOpen(false);
            }}
          >
            {token ? (user?.role === "PATIENT" ? "My portal" : "Dashboard") : "Sign in"}
          </button>
          <button className="lp-btn-primary" onClick={() => { navigate("/book"); setMobileNavOpen(false); }}>
            Book a test
          </button>
        </div>
      )}
    </header>
  );
}

function LpFooter() {
  return (
    <footer className="lp-footer">
      <div className="lp-container">
        <div className="lp-footer-grid">
          <div className="lp-footer-col lp-footer-brand-col">
            <Link to="/home" className="lp-footer-brand">
              <span className="lp-logo-mark lp-logo-mark-sm"><Activity size={16} /></span>
              <span className="lp-footer-brand-title">{LAB_INFO.name}</span>
            </Link>
            <p className="lp-footer-desc">
              NABL ISO 15189 compliant diagnostic laboratory in Jind offering doorstep sample collection and QR-verified digital reports.
            </p>
            <div className="lp-footer-contact-pills">
              <a href={`tel:${LAB_INFO.phoneClean}`}>📞 {LAB_INFO.phone}</a>
              <a
                href={`https://wa.me/${LAB_INFO.phoneClean}?text=Hello%20${encodeURIComponent(LAB_INFO.name)}%2C%20I%20want%20to%20book%20a%20test.`}
                target="_blank"
                rel="noopener noreferrer"
              >
                💬 WhatsApp
              </a>
            </div>
          </div>

          <div className="lp-footer-col">
            <h4>Patient Services</h4>
            <Link to="/home">Home</Link>
            <Link to="/tests-packages">Tests Menu</Link>
            <Link to="/offers">Health Packages</Link>
            <Link to="/book">Book Home Collection</Link>
            <Link to="/login">Download Reports</Link>
          </div>

          <div className="lp-footer-col">
            <h4>Information</h4>
            <Link to="/about">About Us</Link>
            <Link to="/why-us">Why Choose Us</Link>
            <Link to="/hours">Timings &amp; Hours</Link>
            <Link to="/faq">FAQs</Link>
          </div>

          <div className="lp-footer-col">
            <h4>Visit Us</h4>
            <p className="lp-footer-addr">{LAB_INFO.address}</p>
            <p className="lp-footer-hours">{LAB_INFO.hoursWeekday}</p>
            <p className="lp-footer-hours">{LAB_INFO.hoursSunday}</p>
            <a
              href="https://www.google.com/maps/search/?api=1&query=Delhi+Laboratory+Shop+No+25+Gohana+Road+Jind+Haryana+126102"
              target="_blank"
              rel="noopener noreferrer"
              className="lp-footer-map-link lp-gmaps-inline"
            >
              <GoogleMapsLogo size={22} />
              <span>Get directions →</span>
            </a>
          </div>
        </div>

        <div className="lp-footer-bottom">
          <span>© {new Date().getFullYear()} {LAB_INFO.fullName}. All rights reserved.</span>
          <div className="lp-footer-legal">
            <Link to="/contact">Privacy</Link>
            <Link to="/contact">Terms</Link>
            <span>Reg. {LAB_INFO.regNo} · GSTIN {LAB_INFO.gstin}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

function usePkgPerPage() {
  const [perPage, setPerPage] = useState(4);
  useEffect(() => {
    const update = () => setPerPage(window.innerWidth <= 768 ? 1 : 4);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return perPage;
}

function PkgMobileHeaderNav({ safePkgPage, totalPkgPages, setPkgPage }) {
  if (totalPkgPages <= 1) return null;
  return (
    <div className="lp-pkg-mobile-nav" aria-label="Health packages navigation">
      <button
        type="button"
        className="lp-page-btn"
        onClick={(e) => updatePkgPageWithoutJump(setPkgPage, (p) => Math.max(1, p - 1), e)}
        disabled={safePkgPage === 1}
        aria-label="Previous package"
      >
        ←
      </button>
      <span className="lp-pkg-mobile-count">
        {safePkgPage}/{totalPkgPages}
      </span>
      <button
        type="button"
        className="lp-page-btn"
        onClick={(e) => updatePkgPageWithoutJump(setPkgPage, (p) => Math.min(totalPkgPages, p + 1), e)}
        disabled={safePkgPage === totalPkgPages}
        aria-label="Next package"
      >
        Next →
      </button>
    </div>
  );
}

function updatePkgPageWithoutJump(setPkgPage, nextOrUpdater, event) {
  const paginationEl = event?.currentTarget?.closest(".lp-pagination");
  const prevTop = paginationEl ? paginationEl.getBoundingClientRect().top : null;
  setPkgPage(nextOrUpdater);
  if (paginationEl && prevTop !== null) {
    requestAnimationFrame(() => {
      const nextTop = paginationEl.getBoundingClientRect().top;
      const diff = nextTop - prevTop;
      if (Math.abs(diff) > 2) {
        window.scrollBy(0, diff);
      }
    });
  }
}

// ----------------------------------------------------
// Public Home Page
// ----------------------------------------------------
function HomePage() {
  const navigate = useNavigate();
  const { user, token } = useApp() || {};
  const [tests, setTests] = useState([]);
  const [packages, setPackages] = useState([]);
  const [query, setQuery] = useState("");
  const [loadingTests, setLoadingTests] = useState(true);
  const [loadingPackages, setLoadingPackages] = useState(true);
  const [showAllTests, setShowAllTests] = useState(false);
  const [pkgPage, setPkgPage] = useState(1);

  const PKG_PER_PAGE = usePkgPerPage();

  useEffect(() => {
    fetchPublicTests().then(setTests).finally(() => setLoadingTests(false));
    fetchPublicPackages().then(setPackages).finally(() => setLoadingPackages(false));
  }, []);

  const filteredTests = tests.filter((t) =>
    `${t.name || ""} ${t.category || ""} ${t.code || ""}`.toLowerCase().includes(query.toLowerCase())
  );

  const visibleTests = showAllTests ? filteredTests : filteredTests.slice(0, 6);
  const totalPkgPages = Math.max(1, Math.ceil(packages.length / PKG_PER_PAGE));
  const safePkgPage = Math.min(pkgPage, totalPkgPages);
  const pkgStart = (safePkgPage - 1) * PKG_PER_PAGE;
  const visiblePackages = packages.slice(pkgStart, pkgStart + PKG_PER_PAGE);

  return (
    <div className="lp-root">

      {/* ── Header ── */}
      <LpHeader active="home" />

      <main>

        {/* ── Hero ── */}
        <section className="lp-hero">
          <div className="lp-container lp-hero-inner">
            <div className="lp-hero-text">
              <p className="lp-hero-location">Jind, Haryana</p>
              <h1 className="lp-hero-title">
                Blood tests in Jind,<br />
                <span>with home sample collection.</span>
              </h1>
              <p className="lp-hero-sub">
                Book online or by phone. A trained phlebotomist collects your sample at home. Results are shared on WhatsApp and available to download after secure login.
              </p>
              <p className="lp-hero-note">
                All results should be reviewed with your doctor before making any health decisions.
              </p>
              <div className="lp-hero-actions">
                <button className="lp-btn-primary lp-btn-lg" onClick={() => navigate("/book")}>
                  Book a test
                </button>
                <button className="lp-btn-outline lp-btn-lg" onClick={() => navigate("/login")}>
                  Download report
                </button>
              </div>
              <p className="lp-hero-phone">
                Or call us: <a href={`tel:${LAB_INFO.phoneClean}`}>{LAB_INFO.phone}</a>
              </p>
            </div>
            <div className="lp-hero-right">
              <HeroPhotoSlider />
              <div className="lp-info-strip">
                <div className="lp-info-strip-item">
                  <Clock3 size={15} />
                  <div>
                    <strong>Mon–Sat</strong>
                    <span>6:30 AM – 8:30 PM</span>
                  </div>
                </div>
                <div className="lp-info-strip-divider" />
                <div className="lp-info-strip-item">
                  <MapPin size={15} />
                  <div>
                    <strong>Gohana Road</strong>
                    <span>Jind, Haryana</span>
                  </div>
                </div>
                <div className="lp-info-strip-divider" />
                <div className="lp-info-strip-item">
                  <Phone size={15} />
                  <div>
                    <strong>Call us</strong>
                    <a href={`tel:${LAB_INFO.phoneClean}`} style={{ color: "#0f5c63", fontWeight: 600, textDecoration: "none", fontSize: 13 }}>{LAB_INFO.phone}</a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Quick links ── */}
        <section className="lp-quicklinks">
          <div className="lp-container lp-quicklinks-grid">
            <button className="lp-ql" onClick={() => navigate("/book")}>
              <CalendarDays size={20} />
              <span>Book home collection</span>
            </button>
            <button className="lp-ql" onClick={() => navigate("/tests-packages")}>
              <FlaskConical size={20} />
              <span>Browse tests</span>
            </button>
            <button className="lp-ql" onClick={() => navigate("/offers")}>
              <HeartPulse size={20} />
              <span>Health packages</span>
            </button>
            <button className="lp-ql" onClick={() => navigate("/login")}>
              <FileText size={20} />
              <span>Download report</span>
            </button>
          </div>
        </section>

        {/* ── Our pathologist ── */}
        <section className="lp-section lp-section-alt" id="pathologist">
          <div className="lp-container lp-narrow">
            <h2 className="lp-section-heading">Our pathologist</h2>
            <div className="lp-path-card">
              <div className="lp-path-photo" aria-label={LAB_INFO.pathologist}>
                {LAB_INFO.pathologistPhoto ? (
                  <img src={LAB_INFO.pathologistPhoto} alt={LAB_INFO.pathologist} />
                ) : (
                  <div className="lp-path-photo-placeholder">
                    <Stethoscope size={38} aria-hidden="true" />
                    <span>Doctor Photo</span>
                  </div>
                )}
              </div>
              <div className="lp-path-info">
                <strong>{LAB_INFO.pathologist}</strong>
                {LAB_INFO.pathologistReg && <span>{LAB_INFO.pathologistReg}</span>}
                <p>All reports are reviewed and authorised by our consultant pathologist before they are released to patients.</p>
              </div>
            </div>
          </div>
        </section>

        {/* ── Health packages ── */}
        <section className="lp-section" id="packages">
          <div className="lp-container">
            <div className="lp-pkg-header-row">
              <div className="lp-pkg-inner">
                <div className="lp-pkg-inner-head">
                  <h2 className="lp-section-heading lp-pkg-heading">Health Packages</h2>
                </div>
              </div>
              <PkgMobileHeaderNav
                safePkgPage={safePkgPage}
                totalPkgPages={totalPkgPages}
                setPkgPage={setPkgPage}
              />
            </div>
            {loadingPackages ? (
              <CircularLoader size={26} />
            ) : packages.length === 0 ? (
              <p className="lp-empty">Packages will be listed here once added by the lab.</p>
            ) : (
              <>
                <div className="lp-pkg-grid">
                  {visiblePackages.map((pkg) => (
                    <article key={pkg.id} className="lp-pkg-card">
                      <div className="lp-pkg-top">
                        <h3>{pkg.name}</h3>
                        <span className="lp-pkg-price">₹{pkg.price}</span>
                      </div>
                      {(pkg.testsIncluded || []).length > 0 && (
                        <ul className="lp-pkg-tests">
                          {(pkg.testsIncluded || []).map((t, i) => (
                            <li key={i}>{t}</li>
                          ))}
                        </ul>
                      )}
                      {pkg.turnaroundHours && (
                        <p className="lp-pkg-meta">Report in approx. {pkg.turnaroundHours} hours · {pkg.sampleType || "Blood"}</p>
                      )}
                      <button
                        className="lp-btn-primary lp-pkg-btn"
                        onClick={() => navigate("/book", { state: { packageId: pkg.id } })}
                      >
                        Book this package
                      </button>
                    </article>
                  ))}
                </div>
                {totalPkgPages > 1 && (
                  <div className="lp-pagination" aria-label="Health packages pagination">
                    <span className="lp-page-info">
                      Showing {pkgStart + 1}–{Math.min(pkgStart + PKG_PER_PAGE, packages.length)} of {packages.length}
                    </span>
                    <div className="lp-page-controls">
                      <button
                        type="button"
                        className="lp-page-btn"
                        onClick={(e) => updatePkgPageWithoutJump(setPkgPage, (p) => Math.max(1, p - 1), e)}
                        disabled={safePkgPage === 1}
                      >
                        ← Prev
                      </button>
                      {Array.from({ length: totalPkgPages }, (_, i) => i + 1).map((n) => (
                        <button
                          key={n}
                          type="button"
                          className={`lp-page-btn num ${n === safePkgPage ? "active" : ""}`}
                          onClick={(e) => updatePkgPageWithoutJump(setPkgPage, n, e)}
                        >
                          {n}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="lp-page-btn"
                        onClick={(e) => updatePkgPageWithoutJump(setPkgPage, (p) => Math.min(totalPkgPages, p + 1), e)}
                        disabled={safePkgPage === totalPkgPages}
                      >
                        Next →
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* ── Test search ── */}
        <section className="lp-section lp-section-alt" id="tests">
          <div className="lp-container">
            <div className="lp-pkg-inner lp-tests-inner">
              <div className="lp-pkg-inner-head">
                <h2 className="lp-section-heading lp-pkg-heading lp-tests-heading">Find a Test</h2>
              </div>
            </div>
            <div className="lp-search-wrap">
              <label htmlFor="test-search" className="lp-search-label">Search tests</label>
              <div className="lp-search-box lp-tests-search-box">
                <Search size={18} aria-hidden="true" />
                <input
                  id="test-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g. CBC, blood sugar, thyroid, vitamin D"
                  autoComplete="off"
                />
              </div>
            </div>

            {loadingTests ? (
              <CircularLoader size={26} />
            ) : filteredTests.length === 0 ? (
              <p className="lp-empty">
                {query ? `No tests found for "${query}".` : "Tests will appear here once added by the lab."}
              </p>
            ) : (
              <>
                <div className={`lp-tests-table-card ${showAllTests ? "is-expanded" : ""}`}>
                  <table className="lp-test-table">
                    <thead>
                      <tr>
                        <th scope="col">Test name</th>
                        <th scope="col">Sample</th>
                        <th scope="col">Fasting</th>
                        <th scope="col">Report time</th>
                        <th scope="col">Price</th>
                        <th scope="col"><span className="lp-sr-only">Book</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleTests.map((test) => (
                        <tr key={test.id}>
                          <td>
                            <strong>{test.name}</strong>
                            {test.category && <span className="lp-test-cat">{test.category}</span>}
                          </td>
                          <td>{test.sampleType || "Blood"}</td>
                          <td>{test.preparation || "—"}</td>
                          <td>{test.turnaroundHours ? `${test.turnaroundHours}h` : "—"}</td>
                          <td><strong>₹{Number(test.price || 0).toFixed(0)}</strong></td>
                          <td>
                            <button
                              className="lp-btn-table"
                              onClick={() => navigate("/book")}
                            >
                              Book
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {filteredTests.length > 6 && (
                  <div className="lp-section-more-row">
                    <button
                      type="button"
                      className="lp-btn-outline lp-show-more"
                      onClick={() => setShowAllTests((v) => !v)}
                    >
                      {showAllTests ? "Show fewer" : `Show all ${filteredTests.length} tests`}
                    </button>
                    {showAllTests && (
                      <span className="lp-slide-hint">Scroll inside the table to view all ↓</span>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* ── Before your test ── */}
        <section className="lp-section" id="before-test">
          <div className="lp-container lp-narrow">
            <h2 className="lp-section-heading">Before your test</h2>
            <div className="lp-prepare-grid">
              <div className="lp-prepare-card">
                <h3>Fasting</h3>
                <p>Some tests such as fasting blood sugar and lipid profile require 8–12 hours without food. You may drink plain water. Check the specific test instructions or ask our staff when you book.</p>
              </div>
              <div className="lp-prepare-card">
                <h3>Water</h3>
                <p>Drinking water before your test is generally fine and helps with sample collection. Avoid tea, coffee, juice, or milk unless your doctor has told you otherwise.</p>
              </div>
              <div className="lp-prepare-card">
                <h3>Medicines</h3>
                <p>Do not stop any prescribed medication before a test without speaking to your doctor first. Tell the phlebotomist about any medicines you are taking.</p>
              </div>
              <div className="lp-prepare-card">
                <h3>Home collection</h3>
                <p>Book a time slot online or by phone. A trained phlebotomist will come to your home with sterile, single-use equipment. The visit takes about 10–15 minutes.</p>
              </div>
            </div>
          </div>
        </section>

        {/* ── Visit and contact ── */}
        <section className="lp-section lp-section-alt" id="visit">
          <div className="lp-container">
            <h2 className="lp-section-heading">Visit and contact</h2>
            <div className="lp-contact-grid">
              <div className="lp-contact-block">
                <h3>Address</h3>
                <address>
                  {LAB_INFO.address}
                </address>
                <a
                  className="lp-link lp-gmaps-inline"
                  href="https://www.google.com/maps/search/?api=1&query=Delhi+Diagnostic+Centre+Gohana+Road+Jind+Haryana"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <GoogleMapsLogo size={22} />
                  <span>Open in Google Maps →</span>
                </a>
              </div>
              <div className="lp-contact-block">
                <h3>Hours</h3>
                <p>{LAB_INFO.hoursWeekday}</p>
                <p>{LAB_INFO.hoursSunday}</p>
              </div>
              <div className="lp-contact-block">
                <h3>Phone and WhatsApp</h3>
                <p><a href={`tel:${LAB_INFO.phoneClean}`} className="lp-contact-phone">{LAB_INFO.phone}</a></p>
                <a
                  className="lp-link"
                  href={`https://wa.me/${LAB_INFO.phoneClean}?text=Hello%2C%20I%20want%20to%20book%20a%20test.`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Chat on WhatsApp →
                </a>
              </div>
              <div className="lp-contact-block">
                <h3>Payment</h3>
                <p>Cash, UPI (Google Pay, PhonePe, Paytm), debit and credit cards accepted. GST invoice provided on request.</p>
              </div>
            </div>
          </div>
        </section>

      </main>

      {/* ── Footer ── */}
      <LpFooter />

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
      ? "Admin · Lab Member"
      : user?.role === "LAB_TECHNICIAN"
        ? "Lab Member"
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
// Offers page — stacked card deck with Prev / Next only
// ----------------------------------------------------
function OffersPackageDeck({ packages, navigate }) {
  const [idx, setIdx] = useState(0);
  const safeIdx = Math.min(idx, Math.max(0, packages.length - 1));
  if (!packages.length) return null;
  const pkg = packages[safeIdx];
  return (
    <div className="opd-wrap">
      <div className="opd-stack">
        {packages.map((p, i) => {
          const diff = i - safeIdx;
          const isActive = i === safeIdx;
          const isBehind1 = diff === -1;
          const isBehind2 = diff <= -2;
          const isAhead = diff > 0;
          return (
            <article
              key={p.id}
              className="opd-card"
              aria-hidden={!isActive}
              style={{
                transform: isActive
                  ? "translateY(0) scale(1)"
                  : isBehind1
                  ? "translateY(8px) scale(0.97)"
                  : isBehind2
                  ? "translateY(14px) scale(0.94)"
                  : "translateY(-8px) scale(0.97)",
                opacity: isActive ? 1 : isAhead ? 0 : 0.7,
                zIndex: isActive ? 10 : isBehind1 ? 8 : 6,
                pointerEvents: isActive ? "auto" : "none",
              }}
            >
              <div className="opd-top">
                <h3>{p.name}</h3>
                <span className="opd-price">₹{p.price}</span>
              </div>
              {(p.testsIncluded || []).length > 0 && (
                <ul className="opd-tests">
                  {(p.testsIncluded || []).map((t, i) => <li key={i}>{t}</li>)}
                </ul>
              )}
              {p.turnaroundHours && (
                <p className="opd-meta">Report in approx. {p.turnaroundHours}h · {p.sampleType || "Blood"}</p>
              )}
              <button
                className="lp-btn-primary opd-book-btn"
                onClick={() => navigate("/book", { state: { packageId: p.id } })}
              >
                Book this package
              </button>
            </article>
          );
        })}
      </div>
      {packages.length > 1 && (
        <div className="opd-nav">
          <button
            className="opd-btn"
            onClick={() => setIdx((i) => Math.max(0, i - 1))}
            disabled={safeIdx === 0}
          >
            ← Prev
          </button>
          <span className="opd-count">{safeIdx + 1} / {packages.length}</span>
          <button
            className="opd-btn"
            onClick={() => setIdx((i) => Math.min(packages.length - 1, i + 1))}
            disabled={safeIdx >= packages.length - 1}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------
// Public Informational Subpages
// ----------------------------------------------------
function PublicInfoPage({ page }) {
  const navigate = useNavigate();
  const [tests, setTests] = useState([]);
  const [packages, setPackages] = useState([]);
  const [loadingTests, setLoadingTests] = useState(true);
  const [loadingPackages, setLoadingPackages] = useState(true);
  const [query, setQuery] = useState("");
  const [selectedCat, setSelectedCat] = useState("All");
  const [showAllTests, setShowAllTests] = useState(false);
  const [pkgPage, setPkgPage] = useState(1);

  const PKG_PER_PAGE = usePkgPerPage();

  useEffect(() => {
    fetchPublicTests().then(setTests).finally(() => setLoadingTests(false));
    fetchPublicPackages().then(setPackages).finally(() => setLoadingPackages(false));
  }, []);

  const [fbName, setFbName] = useState("");
  const [fbTest, setFbTest] = useState("");
  const [fbRating, setFbRating] = useState(5);
  const [fbComment, setFbComment] = useState("");
  const [fbDone, setFbDone] = useState(false);
  const [userFeedbacks, setUserFeedbacks] = useState(() => {
    try {
      const saved = localStorage.getItem("labcare_patient_feedbacks");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  function submitFeedback(e) {
    e.preventDefault();
    if (!fbName.trim() || !fbComment.trim()) return;
    const entry = {
      id: `fb-${Date.now()}`,
      name: fbName.trim(),
      location: "Jind",
      date: new Date().toLocaleDateString("en-IN", { month: "short", year: "numeric" }),
      rating: fbRating,
      test: fbTest.trim() || "Diagnostic Service",
      comment: fbComment.trim(),
    };
    const next = [entry, ...userFeedbacks];
    setUserFeedbacks(next);
    try {
      localStorage.setItem("labcare_patient_feedbacks", JSON.stringify(next));
    } catch { /* ignore storage errors */ }
    setFbName("");
    setFbTest("");
    setFbRating(5);
    setFbComment("");
    setFbDone(true);
    setTimeout(() => setFbDone(false), 4000);
  }

  useEffect(() => {
    setPkgPage(1);
  }, [page]);

  const config = {
    tests: ["Tests & Prices", "", "lp-tests-inner", "lp-tests-heading"],
    timeline: ["Quality Timeline", "Milestones, EQAS proficiency participation, and automated analyzer calibration logs.", "lp-info-inner", "lp-info-heading"],
    offers: ["Health Packages", "", "", ""],
    gallery: ["Our Facility", "A look at our automated analyzers, phlebotomy lounge, and diagnostic stations in Jind.", "lp-info-inner", "lp-info-heading"],
    about: ["About Us", "Ethical clinical pathology, transparent rates, and accurate reporting for families across Jind and Haryana.", "lp-info-inner", "lp-info-heading"],
    why: ["Why Choose Us", "Calibrated instrumentation, certified phlebotomists, QR-verified digital reports, and honest pricing.", "lp-info-inner", "lp-info-heading"],
    map: ["Visit & Contact", `Conveniently located at ${LAB_INFO.address}. Open 7 days a week with easy access.`, "lp-contact-inner", "lp-contact-heading"],
    contact: ["Visit & Contact", "Need help booking a test, fasting instructions, or accessing a report? Reach our desk anytime.", "lp-contact-inner", "lp-contact-heading"],
    faq: ["Patient FAQs", "Quick answers on fasting rules, home collection, report turnaround time, and QR verification.", "lp-info-inner", "lp-info-heading"],
    reviews: ["Patient Reviews", "Read verified patient feedback or share your experience with our lab.", "lp-info-inner", "lp-info-heading"],
    hours: ["Timings & Hours", `${LAB_INFO.hoursWeekday}. Doorstep home collection starts 6:30 AM every morning.`, "lp-info-inner", "lp-info-heading"],
    payments: ["Payments & GST Bills", "Cash, UPI, Cards, and Net Banking. Official invoices qualify for Section 80D deduction.", "lp-info-inner", "lp-info-heading"],
    pricing: ["LabCare LIS", "Turnkey pathology management software to operate and scale your diagnostic centre.", "lp-info-inner", "lp-info-heading"],
  };

  const [title, description, innerTone, headingTone] = config[page] || config.about;

  const filteredTests = tests.filter((t) => {
    const matchesQ = `${t.name || ""} ${t.category || ""} ${t.code || ""}`.toLowerCase().includes(query.toLowerCase());
    const matchesC = selectedCat === "All" || (t.category || "").toLowerCase() === selectedCat.toLowerCase();
    return matchesQ && matchesC;
  });

  const visibleTests = showAllTests ? filteredTests : filteredTests.slice(0, 6);
  const totalPkgPages = Math.max(1, Math.ceil(packages.length / PKG_PER_PAGE));
  const safePkgPage = Math.min(pkgPage, totalPkgPages);
  const pkgStart = (safePkgPage - 1) * PKG_PER_PAGE;
  const visiblePackages = packages.slice(pkgStart, pkgStart + PKG_PER_PAGE);

  const renderContent = () => {
    if (page === "tests") {
      return (
        <>
          <div className="lp-search-wrap lp-sub-search-wrap">
            <label htmlFor="sub-test-search" className="lp-search-label">Search tests</label>
            <div className="lp-search-box lp-tests-search-box lp-sub-search-box">
              <Search size={18} aria-hidden="true" />
              <input
                id="sub-test-search"
                type="search"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setShowAllTests(false); }}
                placeholder="e.g. CBC, blood sugar, thyroid, vitamin D"
                autoComplete="off"
              />
              <span className="lp-search-count">{filteredTests.length} tests</span>
            </div>
          </div>

          <div className="lp-cat-pills" role="tablist" aria-label="Filter tests by category">
            {["All", "Hematology", "Biochemistry", "Diabetes", "Endocrinology", "Serology", "Clinical Pathology"].map((c) => (
              <button
                key={c}
                type="button"
                role="tab"
                aria-selected={selectedCat === c}
                className={`lp-cat-pill ${selectedCat === c ? "active" : ""}`}
                onClick={() => { setSelectedCat(c); setShowAllTests(false); }}
              >
                {c}
              </button>
            ))}
          </div>

          {loadingTests ? (
            <CircularLoader size={26} />
          ) : filteredTests.length === 0 ? (
            <p className="lp-empty">
              {query ? `No tests found for "${query}".` : "No tests available in this category."}
            </p>
          ) : (
            <>
              <div className={`lp-tests-table-card ${showAllTests ? "is-expanded" : ""}`}>
                <table className="lp-test-table">
                  <thead>
                    <tr>
                      <th scope="col">Test name</th>
                      <th scope="col">Sample</th>
                      <th scope="col">Fasting</th>
                      <th scope="col">Report time</th>
                      <th scope="col">Price</th>
                      <th scope="col"><span className="lp-sr-only">Book</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleTests.map((test) => (
                      <tr key={test.id}>
                        <td>
                          <strong>{test.name}</strong>
                          {test.category && <span className="lp-test-cat">{test.category}</span>}
                        </td>
                        <td>{test.sampleType || "Blood"}</td>
                        <td>{test.preparation || "—"}</td>
                        <td>{test.turnaroundHours ? `${test.turnaroundHours}h` : "—"}</td>
                        <td><strong>₹{Number(test.price || 0).toFixed(0)}</strong></td>
                        <td>
                          <button
                            className="lp-btn-table"
                            onClick={() => navigate("/book")}
                          >
                            Book
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {filteredTests.length > 6 && (
                <div className="lp-section-more-row">
                  <button
                    type="button"
                    className="lp-btn-outline lp-show-more"
                    onClick={() => setShowAllTests((v) => !v)}
                  >
                    {showAllTests ? "Show fewer" : `Show all ${filteredTests.length} tests`}
                  </button>
                  {showAllTests && (
                    <span className="lp-slide-hint">Scroll inside the table to view all ↓</span>
                  )}
                </div>
              )}
            </>
          )}
        </>
      );
    }

    if (page === "offers") {
      return (
<<<<<<< HEAD
        <>
          {loadingPackages ? (
            <CircularLoader size={26} />
          ) : packages.length === 0 ? (
            <p className="lp-empty">Packages will be listed here once added by the lab.</p>
          ) : (
            <>
              <div className="lp-pkg-grid">
                {visiblePackages.map((pkg) => (
                  <article key={pkg.id} className="lp-pkg-card">
                    <div className="lp-pkg-top">
                      <h3>{pkg.name}</h3>
                      <span className="lp-pkg-price">₹{pkg.price}</span>
                    </div>
                    {pkg.originalPrice && Number(pkg.originalPrice) > Number(pkg.price) && (
                      <div className="lp-pkg-saving-row">
                        <span className="lp-pkg-mrp">₹{pkg.originalPrice}</span>
                        {pkg.savingPercent && <span className="lp-pkg-save-pill">Save {pkg.savingPercent}%</span>}
                      </div>
                    )}
                    {(pkg.testsIncluded || []).length > 0 && (
                      <ul className="lp-pkg-tests">
                        {(pkg.testsIncluded || []).map((t, i) => (
                          <li key={i}>{t}</li>
                        ))}
                      </ul>
                    )}
                    {pkg.turnaroundHours && (
                      <p className="lp-pkg-meta">Report in approx. {pkg.turnaroundHours} hours · {pkg.sampleType || "Blood"}</p>
                    )}
                    <button
                      className="lp-btn-primary lp-pkg-btn"
                      onClick={() => navigate("/book", { state: { packageId: pkg.id } })}
                    >
                      Book this package
                    </button>
                  </article>
                ))}
              </div>
              {totalPkgPages > 1 && (
                <div className="lp-pagination" aria-label="Health packages pagination">
                  <span className="lp-page-info">
                    Showing {pkgStart + 1}–{Math.min(pkgStart + PKG_PER_PAGE, packages.length)} of {packages.length}
                  </span>
                  <div className="lp-page-controls">
                    <button
                      type="button"
                      className="lp-page-btn"
                      onClick={(e) => updatePkgPageWithoutJump(setPkgPage, (p) => Math.max(1, p - 1), e)}
                      disabled={safePkgPage === 1}
                    >
                      ← Prev
                    </button>
                    {Array.from({ length: totalPkgPages }, (_, i) => i + 1).map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={`lp-page-btn num ${n === safePkgPage ? "active" : ""}`}
                        onClick={(e) => updatePkgPageWithoutJump(setPkgPage, n, e)}
                      >
                        {n}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="lp-page-btn"
                      onClick={(e) => updatePkgPageWithoutJump(setPkgPage, (p) => Math.min(totalPkgPages, p + 1), e)}
                      disabled={safePkgPage === totalPkgPages}
                    >
                      Next →
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
=======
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

          <OffersPackageDeck packages={packages} navigate={navigate} />
        </div>
>>>>>>> b3de46f (mobile)
      );
    }

    if (page === "reviews") {
      const allReviews = [...userFeedbacks, ...VERIFIED_REVIEWS];
      return (
        <div>
          {allReviews.length === 0 ? (
            <div className="lp-info-card-clean" style={{ textAlign: "center", padding: "36px 24px" }}>
              <p style={{ margin: "0 0 14px", color: "#475569", fontSize: 15 }}>
                No patient reviews yet. Be the first to share your experience with us.
              </p>
              <Link to="/why-us" className="lp-btn-primary">
                Share Feedback
              </Link>
            </div>
          ) : (
            <div className="lp-pkg-grid">
              {allReviews.map((rev) => (
                <article key={rev.id} className="lp-pkg-card">
                  <div className="lp-pkg-top">
                    <div>
                      <h3 style={{ fontSize: 15 }}>{rev.name}</h3>
                      <span className="lp-test-cat">{rev.location} · {rev.date}</span>
                    </div>
                    <div style={{ display: "flex", color: "#f59e0b" }}>
                      {[...Array(rev.rating)].map((_, i) => (
                        <Star key={i} size={14} fill="#f59e0b" color="#f59e0b" />
                      ))}
                    </div>
                  </div>
                  <span className="lp-pkg-save-pill" style={{ alignSelf: "flex-start" }}>{rev.test}</span>
                  <p className="lp-pkg-meta" style={{ fontSize: 13.5, lineHeight: 1.55, color: "#334155" }}>
                    "{rev.comment}"
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (page === "gallery") {
      return (
        <div className="lp-pkg-grid">
          {GALLERY_DATA.map((item, idx) => (
            <article className="lp-pkg-card" key={idx}>
              <span className="lp-promo-kicker" style={{ color: "#0f5c63" }}>{item.category}</span>
              <h3 style={{ margin: 0, fontSize: 17, color: "#17232b" }}>{item.title}</h3>
              <p className="lp-pkg-meta" style={{ fontSize: 13.5, lineHeight: 1.55, color: "#334155" }}>
                {item.specs}
              </p>
            </article>
          ))}
        </div>
      );
    }

    if (page === "hours") {
      return (
        <div className="lp-info-card-clean">
          <h3 className="lp-card-title-row">
            <Clock3 size={20} /> Centre Walk-In &amp; Home Sample Timings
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
            <div className="dl-row" key={day} style={{ padding: "11px 0" }}>
              <b>{day}</b>
              <span style={{ color: "#0f5c63", fontWeight: 600 }}>{time}</span>
            </div>
          ))}
          <p className="lp-pkg-meta" style={{ marginTop: 16 }}>
            Samples collected before 11:30 AM are verified and reported by 6:00 PM the same evening.
          </p>
        </div>
      );
    }

    if (page === "payments") {
      return (
        <div>
          <div className="lp-pkg-grid">
            {[
              ["UPI / QR Code", "Google Pay, PhonePe, Paytm, BHIM with zero transaction surcharges.", "Instant Receipt"],
              ["Credit & Debit Cards", "Visa, MasterCard, RuPay, Maestro accepted at centre and on portable POS.", "Digital Slip"],
              ["Cash on Sample Collection", "Pay cash directly to our phlebotomist upon sample handover.", "Token Receipt"],
              ["Net Banking & IMPS", "Direct bank transfer for corporate checkups and family bundles.", "Tax Invoice"],
            ].map(([mode, desc, badge]) => (
              <article className="lp-pkg-card" key={mode}>
                <span className="lp-pkg-save-pill" style={{ alignSelf: "flex-start" }}>{badge}</span>
                <h3 style={{ margin: 0, fontSize: 17, color: "#17232b" }}>{mode}</h3>
                <p className="lp-pkg-meta" style={{ fontSize: 13.5, lineHeight: 1.55, color: "#334155" }}>{desc}</p>
              </article>
            ))}
          </div>
          <div className="lp-info-card-clean" style={{ marginTop: 22, background: "#ecfdf5" }}>
            <h4 style={{ margin: "0 0 6px", color: "#065f46" }}>Medical Insurance &amp; Section 80D Income Tax Claims</h4>
            <p style={{ margin: 0, fontSize: 13.5, color: "#047857", lineHeight: 1.55 }}>
              All invoices carry our official GSTIN ({LAB_INFO.gstin}) and HSN/SAC Code 999312. Preventive health checkups up to ₹5,000 are deductible under Section 80D.
            </p>
          </div>
        </div>
      );
    }

    if (page === "faq") {
      return (
        <div className="lp-info-card-clean">
          {FAQ_DATA.map(({ q, a }) => (
            <details className="dl-faq" key={q} style={{ padding: "14px 0", borderBottom: "1px solid #e2e8f0" }}>
              <summary style={{ fontWeight: 700, color: "#0f2b46", cursor: "pointer" }}>{q}</summary>
              <p style={{ margin: "10px 0 0", color: "#475569", lineHeight: 1.55, fontSize: 13.5 }}>{a}</p>
            </details>
          ))}
        </div>
      );
    }

    if (page === "why") {
      const allReviews = [...userFeedbacks, ...VERIFIED_REVIEWS];
      return (
        <>
          <div className="lp-why-list">
            {[
              ["NABL Calibrated Instrumentation", "All automated biochemistry, cell counting, and immunoassay machines are calibrated daily using certified multi-level controls."],
              ["Zero-Error Barcode Tracking", "Every blood tube is labeled with a patient barcode sticker at the bedside, eliminating sample misidentification."],
              ["Certified Home Phlebotomy Team", "DMLT/B.Sc trained phlebotomists follow international clinical safety guidelines and sterile precautions."],
              ["QR-Authenticated Digital Reports", "Tamper-proof cryptographic QR verification ensures reports are recognized by hospitals, specialists, and travel desks."],
              ["AI-Assisted Clinical Insights", "Plain-English explanations help patients understand their findings and prepare informed questions for their doctor."],
              ["Transparent Honest Pricing", "No hidden phlebotomy fees or surprise charges. Free home pickup on all orders above ₹500."],
            ].map(([head, p]) => (
              <div className="lp-why-item" key={head}>
                <CheckCircle2 size={20} color="#0f5c63" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <h3>{head}</h3>
                  <p>{p}</p>
                </div>
              </div>
            ))}
          </div>

          <section className="lp-fb-section" id="feedback">
            <div className="lp-fb-grid">
              <div className="lp-fb-form-wrap">
                <h2 className="lp-section-heading" style={{ marginBottom: 6 }}>Share Your Feedback</h2>
                <p style={{ margin: "0 0 18px", fontSize: 14, color: "#475569" }}>
                  Visited us or booked a home sample collection? Let us know how your experience was.
                </p>

                <form onSubmit={submitFeedback} className="lp-fb-form">
                  <div className="lp-fb-row-2">
                    <label className="lp-book-field">
                      <span>Your Name *</span>
                      <input
                        required
                        placeholder="e.g. Sunita Devi"
                        value={fbName}
                        onChange={(e) => setFbName(e.target.value)}
                      />
                    </label>
                    <label className="lp-book-field">
                      <span>Test / Service (optional)</span>
                      <input
                        placeholder="e.g. CBC, Home Collection"
                        value={fbTest}
                        onChange={(e) => setFbTest(e.target.value)}
                      />
                    </label>
                  </div>

                  <div className="lp-book-field">
                    <span>Rating</span>
                    <div className="lp-fb-stars" role="radiogroup" aria-label="Rating">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          className={`lp-fb-star-btn ${n <= fbRating ? "active" : ""}`}
                          onClick={() => setFbRating(n)}
                          aria-label={`${n} star${n > 1 ? "s" : ""}`}
                        >
                          <Star
                            size={20}
                            fill={n <= fbRating ? "#f59e0b" : "none"}
                            color={n <= fbRating ? "#f59e0b" : "#94a3b8"}
                          />
                        </button>
                      ))}
                      <span className="lp-fb-rating-label">{fbRating} / 5</span>
                    </div>
                  </div>

                  <label className="lp-book-field">
                    <span>Your Feedback *</span>
                    <textarea
                      required
                      rows={3}
                      placeholder="Write a short note about our service, staff, or report speed..."
                      value={fbComment}
                      onChange={(e) => setFbComment(e.target.value)}
                    />
                  </label>

                  {fbDone && (
                    <div className="lp-fb-success">
                      Thank you! Your feedback has been added to Patient Reviews.
                    </div>
                  )}

                  <button type="submit" className="lp-btn-primary" style={{ alignSelf: "flex-start" }}>
                    Submit Feedback
                  </button>
                </form>
              </div>

              <div className="lp-fb-reviews-col">
                <div className="lp-fb-reviews-head">
                  <h2 className="lp-section-heading" style={{ margin: 0 }}>Patient Reviews</h2>
                  {allReviews.length > 0 && (
                    <span className="lp-fb-avg">
                      {allReviews.length} review{allReviews.length > 1 ? "s" : ""}
                    </span>
                  )}
                </div>
                {allReviews.length === 0 ? (
                  <p style={{ margin: 0, fontSize: 14, color: "#64748b", padding: "18px 0", borderTop: "1px solid #e5e7eb" }}>
                    No reviews yet. Submit the form to share your experience.
                  </p>
                ) : (
                  <div className="lp-fb-list">
                    {allReviews.slice(0, 6).map((rev) => (
                      <article key={rev.id} className="lp-fb-review-item">
                        <div className="lp-fb-review-top">
                          <div>
                            <strong>{rev.name}</strong>
                            <span>{rev.location} · {rev.date}</span>
                          </div>
                          <div className="lp-fb-review-stars">
                            {[...Array(rev.rating)].map((_, i) => (
                              <Star key={i} size={13} fill="#f59e0b" color="#f59e0b" />
                            ))}
                          </div>
                        </div>
                        <small>{rev.test}</small>
                        <p>"{rev.comment}"</p>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        </>
      );
    }

    if (page === "contact" || page === "map") {
      return (
        <div className="lp-contact-grid-2">
          <article className="lp-contact-card">
            <h3 className="lp-card-title-row">
              <MapPin size={20} /> {LAB_INFO.fullName}
            </h3>
            <p className="lp-contact-address">
              {LAB_INFO.address}
              <br />
              <strong>Landmark:</strong> Near Bal Bhawan, Rani Talab
            </p>
            <div className="lp-contact-meta-list">
              <div><Phone size={15} /> <strong>Phone:</strong> <a href={`tel:${LAB_INFO.phoneClean}`}>{LAB_INFO.phone}</a></div>
              <div><MessageCircle size={15} /> <strong>WhatsApp:</strong> +91 93068 48671</div>
              <div><Mail size={15} /> <strong>Email:</strong> {LAB_INFO.reportsEmail}</div>
              <div><Clock3 size={15} /> <strong>Mon–Sat:</strong> 6:30 AM – 8:30 PM</div>
              <div><Clock3 size={15} /> <strong>Sunday:</strong> 7:00 AM – 2:00 PM</div>
            </div>
            <a
              className="lp-btn-primary lp-gmaps-inline"
              href="https://www.google.com/maps/search/?api=1&query=Delhi+Laboratory+Shop+No+25+Gohana+Road+Jind+Haryana+126102"
              target="_blank"
              rel="noopener noreferrer"
              style={{ marginTop: "auto", justifyContent: "center" }}
            >
              <GoogleMapsLogo size={26} />
              <span>Open in Google Maps</span>
              <ExternalLink size={15} />
            </a>
          </article>

          <article className="lp-contact-card">
            <h3 className="lp-card-title-row">
              <MessageCircle size={20} /> Quick Booking &amp; Support
            </h3>
            <p className="lp-contact-address">
              Prefer booking over phone or WhatsApp? Reach our reception desk directly or schedule your home sample collection online in under a minute.
            </p>
            <div className="lp-contact-actions">
              <a
                className="lp-btn-whatsapp"
                href={`https://wa.me/${LAB_INFO.phoneClean}?text=Hello%2C%20I%20want%20to%20inquire%20about%20tests%20at%20Delhi%20Lab`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle size={18} /> Chat on WhatsApp
              </a>
              <button className="lp-btn-primary" style={{ justifyContent: "center" }} onClick={() => navigate("/book")}>
                <CalendarDays size={16} /> Book Home Collection
              </button>
              <a className="lp-btn-outline" style={{ justifyContent: "center" }} href={`tel:${LAB_INFO.phoneClean}`}>
                <Phone size={16} /> Call {LAB_INFO.phone}
              </a>
            </div>
          </article>
        </div>
      );
    }

    if (page === "timeline") {
      return (
        <div className="lp-info-card-clean">
          <p style={{ margin: 0, color: "#64748b", fontSize: 14.5 }}>
            Lab milestones and quality updates will be published here.
          </p>
        </div>
      );
    }

    return (
      <div className="lp-info-card-clean">
        <h3 style={{ color: "#0f2b46", marginTop: 0 }}>Mission &amp; Clinical Values</h3>
        <p style={{ color: "#475569", lineHeight: 1.65 }}>
          Founded in Jind, Haryana, {LAB_INFO.fullName} is dedicated to making ethical, accurate, and accessible diagnostic healthcare available to every family.
        </p>
        <p style={{ color: "#475569", lineHeight: 1.65 }}>
          Led by {LAB_INFO.pathologist}{LAB_INFO.pathologistReg ? ` (${LAB_INFO.pathologistReg})` : ""}, our centre integrates automated clinical biochemistry, digital hematology, and patient-first phlebotomy services.
        </p>
        <div className="lp-about-stats">
          <div className="lp-about-stat">
            <b>{tests.length}</b>
            <span>Available Tests</span>
          </div>
          <div className="lp-about-stat">
            <b>{packages.length}</b>
            <span>Health Packages</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="lp-root">
      <LpHeader active={page} />

      <main className="lp-page-main">
        <div className="lp-container">
          <nav className="lp-breadcrumb" aria-label="Breadcrumb">
            <Link to="/home">Home</Link>
            <span>›</span>
            <span>{title}</span>
          </nav>

          <div className={page === "offers" ? "lp-pkg-header-row" : undefined}>
            <div className={`lp-pkg-inner ${innerTone}`}>
              <div className="lp-pkg-inner-head">
                <h1 className={`lp-section-heading lp-pkg-heading ${headingTone}`}>{title}</h1>
                {description && <p className="lp-section-sub">{description}</p>}
              </div>
            </div>
            {page === "offers" && (
              <PkgMobileHeaderNav
                safePkgPage={safePkgPage}
                totalPkgPages={totalPkgPages}
                setPkgPage={setPkgPage}
              />
            )}
          </div>

          {renderContent()}
        </div>
      </main>

      <LpFooter />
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
  const [loadingCatalogue, setLoadingCatalogue] = useState(true);
  const [activePackage, setActivePackage] = useState(null);
  const [step, setStep] = useState("details");
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [done, setDone] = useState(null);
  const [copiedId, setCopiedId] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locMsg, setLocMsg] = useState("");
  const [paymentConfig, setPaymentConfig] = useState({ onlineEnabled: true, mode: "checking" });
  const pendingApptRef = useRef(null);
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
    if (!token || !user) return;
    try {
      const raw = sessionStorage.getItem("labcare_pending_booking");
      if (!raw) return;
      const saved = JSON.parse(raw);
      sessionStorage.removeItem("labcare_pending_booking");
      if (saved?.form) {
        setForm((prev) => ({
          ...prev,
          ...saved.form,
          fullName: saved.form.fullName || user.name || "",
          phone: saved.form.phone || user.phone || "",
          email: saved.form.email || user.email || "",
        }));
      }
      if (saved?.activePackage) setActivePackage(saved.activePackage);
      if (saved?.paymentMethod) setPaymentMethod(saved.paymentMethod);
      setStep("payment");
    } catch { /* ignore invalid saved booking */ }
  }, [token, user]);

  useEffect(() => {
    fetchPublicTests()
      .then((t) => {
        if (!t.length) setError("Could not load test list. Please refresh.");
        setCatalogue(t);
      })
      .finally(() => setLoadingCatalogue(false));
    fetchPublicPackages().then((p) => setPackages(p));
    fetch(API + "/public/payment/config")
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg) => {
        if (!cfg) return;
        setPaymentConfig(cfg);
        if (!cfg.onlineEnabled) {
          setPaymentMethod("COD");
        }
      })
      .catch(() => {});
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
      const bookingSig = JSON.stringify({
        fullName: form.fullName,
        phone: form.phone,
        scheduledAt: form.scheduledAt,
        collectionType: form.collectionType,
        address: form.address,
        testIds: [...form.testIds].sort(),
        packageId: activePackage?.id || null,
      });

      let apptData = pendingApptRef.current?.signature === bookingSig ? pendingApptRef.current.apptData : null;
      if (!apptData) {
        const bookingPayload = { ...form, notes: combinedNotes, paymentMethod: "ONLINE", packageId: activePackage?.id || null };
        const apptRes = await fetch(API + "/public/appointments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(bookingPayload),
        });
        apptData = await apptRes.json();
        if (!apptRes.ok) throw new Error(apptData.error || "Unable to create appointment");
        pendingApptRef.current = { signature: bookingSig, apptData };
      }

      const orderResponse = await fetch(API + "/public/payment/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId: apptData.appointmentId }),
      });
      const order = await orderResponse.json();
      if (!orderResponse.ok) throw new Error(order.error || "Unable to start online payment");
      if (order.isMock) {
        pendingApptRef.current = null;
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
        theme: { color: "#0f5c63" },
        handler: async (response) => {
          try {
            const verifyResponse = await fetch(API + "/public/payment/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...response, appointmentId: apptData.appointmentId }),
            });
            const result = await verifyResponse.json();
            if (!verifyResponse.ok) throw new Error(result.error || "Payment verification failed");
            pendingApptRef.current = null;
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
            setError("Payment was cancelled. You can retry or switch to Cash on Collection.");
          },
        },
      };
      const checkout = new window.Razorpay(options);
      checkout.on("payment.failed", (resp) => {
        setBusy(false);
        setError(resp?.error?.description || "Payment failed. Please try again or pay on collection.");
      });
      checkout.open();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  function handleUseCurrentLocation() {
    setLocMsg("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocMsg("Location not supported on this browser. Please type your address.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const r = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&accept-language=en`,
          );
          if (!r.ok) throw new Error("lookup failed");
          const data = await r.json();
          const a = data?.address || {};
          const parts = [
            a.house_number,
            a.road || a.street,
            a.neighbourhood || a.suburb || a.residential,
            a.city || a.town || a.village || a.county,
            a.state,
            a.postcode,
          ].filter(Boolean);
          const resolved = parts.length ? parts.join(", ") : data?.display_name || "";
          const near = a.amenity || a.suburb || a.neighbourhood || "";
          if (resolved) {
            setForm((prev) => ({
              ...prev,
              address: resolved,
              landmark: prev.landmark || (near && !resolved.startsWith(near) ? near : prev.landmark),
            }));
            setLocMsg("Location added. Please add house/flat number if needed.");
          } else {
            throw new Error("empty address");
          }
        } catch {
          setForm((prev) => ({
            ...prev,
            address: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
          }));
          setLocMsg("Coordinates added. Please type your house number & street.");
        } finally {
          setLocating(false);
        }
      },
      (geoErr) => {
        setLocating(false);
        if (geoErr?.code === 1) {
          setLocMsg("Location permission denied. Please type your address.");
        } else {
          setLocMsg("Could not detect location. Please type your address.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  const filteredCatalogue = catalogue.filter((t) =>
    `${t.name || ""} ${t.category || ""}`.toLowerCase().includes(searchFilter.toLowerCase()),
  );

  return (
    <div className="lp-root">
      <LpHeader active="book" />

      <main className="lp-page-main">
        <div className="lp-container">
          <div className="lp-book-top-row">
            <nav className="lp-breadcrumb" aria-label="Breadcrumb" style={{ marginBottom: 0 }}>
              <Link to={token ? "/home" : "/"}>Home</Link>
              <span>›</span>
              <span>Book a Test</span>
            </nav>
            {token && user && (
              <span className="lp-book-signedin">
                Signed in as <strong>{user.name}</strong>
              </span>
            )}
          </div>

          <div className="lp-pkg-inner lp-tests-inner">
            <div className="lp-pkg-inner-head">
              <h1 className="lp-section-heading lp-pkg-heading lp-tests-heading">Book a Test</h1>
            </div>
          </div>

          {!done && (
            <div className="lp-book-steps" aria-label="Booking progress">
              <button
                type="button"
                className={`lp-book-step-pill ${step === "details" ? "active" : "done"}`}
                onClick={() => setStep("details")}
              >
                <span className="lp-step-num">1</span>
                <span>Details &amp; Tests</span>
              </button>
              <span className="lp-step-divider" />
              <div className={`lp-book-step-pill ${step === "payment" ? "active" : ""}`}>
                <span className="lp-step-num">2</span>
                <span>Confirm &amp; Pay</span>
              </div>
            </div>
          )}

          {done ? (
            <div className="ck-receipt">
              <div className="ck-receipt-head">
                <div>
                  <span className="ck-receipt-lab">{LAB_INFO.name}</span>
                  <h2>{done.paymentStatus === "PAID" ? "Payment receipt" : "Booking confirmed"}</h2>
                </div>
                <div className="ck-receipt-meta-top">
                  <span className={`ck-status ${done.paymentStatus === "PAID" ? "is-paid" : "is-pending"}`}>
                    {done.paymentStatus === "PAID" ? "Paid" : "Payment pending"}
                  </span>
                  <small>{done.scheduledAt ? new Date(done.scheduledAt).toLocaleDateString("en-IN", { dateStyle: "medium" }) : ""}</small>
                </div>
              </div>

              <div className="ck-receipt-table">
                <div className="ck-receipt-row is-highlight">
                  <span>Patient ID</span>
                  <div className="ck-id-copy">
                    <strong className="ck-mono">{done.patientCode || "Assigned"}</strong>
                    {done.patientCode && (
                      <button
                        type="button"
                        className="ck-link-btn"
                        onClick={() => {
                          navigator.clipboard?.writeText(done.patientCode).catch(() => {});
                          setCopiedId(true);
                          setTimeout(() => setCopiedId(false), 1800);
                        }}
                      >
                        {copiedId ? "Copied" : "Copy"}
                      </button>
                    )}
                  </div>
                </div>
                <div className="ck-receipt-row">
                  <span>Booking reference</span>
                  <strong className="ck-mono">{done.bookingReference}</strong>
                </div>
                <div className="ck-receipt-row">
                  <span>Patient name</span>
                  <strong>{done.patientName || form.fullName}</strong>
                </div>
                <div className="ck-receipt-row">
                  <span>Service</span>
                  <strong>{isHome ? "Home sample collection" : "Centre visit (Jind)"}</strong>
                </div>
                <div className="ck-receipt-row">
                  <span>Appointment</span>
                  <strong>
                    {done.scheduledAt
                      ? new Date(done.scheduledAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
                      : "—"}
                  </strong>
                </div>
                <div className="ck-receipt-row">
                  <span>Payment method</span>
                  <strong>{formatPayment(done.paymentMethod)}</strong>
                </div>
                {done.paymentId && (
                  <div className="ck-receipt-row">
                    <span>Transaction ID</span>
                    <strong className="ck-mono">{done.paymentId}</strong>
                  </div>
                )}
                <div className="ck-receipt-row is-total">
                  <span>Amount {done.paymentStatus === "PAID" ? "paid" : "due"}</span>
                  <strong>₹{Number(done.totalAmount ?? total).toFixed(2)}</strong>
                </div>
              </div>

              <p className="ck-receipt-note">
                Please keep your Patient ID for future visits and report downloads. Our reception desk will call briefly to confirm your slot.
              </p>

              <div className="ck-receipt-actions">
                <button className="ck-btn-primary" onClick={() => navigate("/")}>
                  {token ? "Go to dashboard" : "Back to home"}
                </button>
                <div className="ck-receipt-sec-actions">
                  {done.appointmentId && token && (
                    <button
                      type="button"
                      className="ck-btn-secondary"
                      onClick={() => openAuthenticatedInvoice(`/appointments/${done.appointmentId}/invoice`)}
                    >
                      Download invoice
                    </button>
                  )}
                  <button
                    type="button"
                    className="ck-btn-secondary"
                    onClick={() => window.print()}
                  >
                    Print
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (step === "details") {
                  if (!form.fullName.trim() || !form.phone || !form.scheduledAt) {
                    setError("Please fill all required patient details and choose a date & time.");
                    return;
                  }
                  if (!PHONE_REGEX.test(form.phone)) {
                    setError("Phone number must be exactly 10 digits.");
                    return;
                  }
                  if (isHome && !form.address.trim()) {
                    setError("Please enter your home address for sample collection.");
                    return;
                  }
                  if (!form.testIds.length) {
                    setError("Please select at least one test or health package.");
                    return;
                  }
                  setError("");
                  if (!token || !user) {
                    try {
                      sessionStorage.setItem(
                        "labcare_pending_booking",
                        JSON.stringify({ form, activePackage, paymentMethod }),
                      );
                      sessionStorage.setItem("labcare_post_login_redirect", "/book");
                    } catch { /* ignore storage errors */ }
                    navigate("/login", { state: { redirectTo: "/book" } });
                    return;
                  }
                  setStep("payment");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                } else {
                  paymentMethod === "COD" ? submitCod() : startGatewayPayment();
                }
              }}
            >
              {error && <div className="error" style={{ marginBottom: 18 }}>{error}</div>}

              {step === "details" ? (
                <div className="lp-book-layout">
                  <div className="lp-book-main-col">
                    {/* 1. Collection Type Card */}
                    <section className="lp-book-card">
                      <h2 className="lp-book-card-title">How would you like to give your sample?</h2>
                      <div className="lp-book-mode-grid">
                        <button
                          type="button"
                          className={`lp-book-mode-btn ${isHome ? "active" : ""}`}
                          onClick={() => setForm({ ...form, collectionType: "HOME" })}
                        >
                          <div className="lp-book-mode-icon"><MapPin size={20} /></div>
                          <div className="lp-book-mode-text">
                            <strong>Home Sample Collection</strong>
                            <span>Phlebotomist visits your doorstep · Free above ₹500</span>
                          </div>
                          {isHome && <CheckCircle2 size={18} className="lp-book-mode-check" />}
                        </button>

                        <button
                          type="button"
                          className={`lp-book-mode-btn ${!isHome ? "active" : ""}`}
                          onClick={() => setForm({ ...form, collectionType: "CENTRE" })}
                        >
                          <div className="lp-book-mode-icon"><Stethoscope size={20} /></div>
                          <div className="lp-book-mode-text">
                            <strong>Centre Visit (Jind)</strong>
                            <span>Walk in at Gohana Road lab · No pickup fee</span>
                          </div>
                          {!isHome && <CheckCircle2 size={18} className="lp-book-mode-check" />}
                        </button>
                      </div>
                    </section>

                    {/* 2. Patient & Schedule Card */}
                    <section className="lp-book-card">
                      <h2 className="lp-book-card-title">Patient details &amp; time slot</h2>
                      <div className="lp-book-form-grid">
                        <label className="lp-book-field">
                          <span>Full Patient Name *</span>
                          <input
                            required
                            placeholder="e.g. Ramesh Kumar"
                            value={form.fullName}
                            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                          />
                        </label>

                        <label className="lp-book-field">
                          <span>Mobile Number (10 digits) *</span>
                          <input
                            required
                            type="tel"
                            inputMode="numeric"
                            minLength={10}
                            maxLength={10}
                            pattern="[0-9]{10}"
                            onKeyDown={strictPhoneKeyDown}
                            placeholder="9876543210"
                            value={form.phone}
                            onChange={(e) => setForm({ ...form, phone: sanitizePhone(e.target.value) })}
                          />
                        </label>

                        <label className="lp-book-field">
                          <span>Email (optional, for PDF reports)</span>
                          <input
                            type="email"
                            placeholder="name@email.com"
                            value={form.email}
                            onChange={(e) => setForm({ ...form, email: e.target.value })}
                          />
                        </label>

                        <label className="lp-book-field">
                          <span>Preferred Date &amp; Time *</span>
                          <input
                            required
                            type="datetime-local"
                            value={form.scheduledAt}
                            onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                          />
                        </label>

                        {isHome ? (
                          <>
                            <div className="lp-book-field lp-book-span-2">
                              <div className="lp-addr-label-row">
                                <span>Home Address *</span>
                                <div className="lp-addr-actions">
                                  {user?.address && (
                                    <button
                                      type="button"
                                      className="lp-loc-btn"
                                      onClick={() => {
                                        setForm((prev) => ({ ...prev, address: user.address }));
                                        setLocMsg("Saved address filled.");
                                      }}
                                    >
                                      Use saved address
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="lp-loc-btn is-primary"
                                    onClick={handleUseCurrentLocation}
                                    disabled={locating}
                                  >
                                    <MapPin size={13} />
                                    {locating ? "Detecting..." : "Use current location"}
                                  </button>
                                </div>
                              </div>
                              <input
                                required
                                placeholder="House No, Street, Sector"
                                value={form.address}
                                onChange={(e) => {
                                  setForm({ ...form, address: e.target.value });
                                  if (locMsg) setLocMsg("");
                                }}
                              />
                              {locMsg && <small className="lp-loc-msg">{locMsg}</small>}
                            </div>
                            <label className="lp-book-field lp-book-span-2">
                              <span>Nearby Landmark</span>
                              <input
                                placeholder="e.g. Near Bal Bhawan"
                                value={form.landmark}
                                onChange={(e) => setForm({ ...form, landmark: e.target.value })}
                              />
                            </label>
                          </>
                        ) : (
                          <div className="lp-book-centre-note lp-book-span-2">
                            <MapPin size={18} />
                            <div>
                              <strong>{LAB_INFO.fullName}</strong>
                              <span>{LAB_INFO.address} · {LAB_INFO.hoursWeekday}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </section>

                    {/* 3. Health Packages Quick Select */}
                    {packages.length > 0 && (
                      <section className="lp-book-card">
                        <div className="lp-book-section-head">
                          <h2 className="lp-book-card-title" style={{ margin: 0 }}>Health Packages (optional)</h2>
                          <span className="lp-pkg-save-pill">
                            {activePackage ? `${activePackage.name} selected` : "Save up to 64%"}
                          </span>
                        </div>
                        <div className="lp-book-pkg-grid">
                          {packages.map((pkg) => {
                            const isSelected = activePackage?.id === pkg.id;
                            const pkgTestCount = getTestIdsForPackage(pkg, catalogue).length;
                            return (
                              <button
                                key={pkg.id}
                                type="button"
                                className={`lp-book-pkg-btn ${isSelected ? "active" : ""}`}
                                onClick={() => selectPackage(pkg)}
                              >
                                <div className="lp-book-pkg-top">
                                  <span className="lp-book-pkg-name">{pkg.name}</span>
                                  {isSelected && <Check size={16} />}
                                </div>
                                <div className="lp-book-pkg-meta">
                                  <strong>₹{pkg.price}</strong>
                                  <span>{pkgTestCount > 0 ? `${pkgTestCount} tests included` : "Full panel"}</span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {/* 4. Tests Selection Card */}
                    <section className="lp-book-card">
                      <div className="lp-book-section-head">
                        <h2 className="lp-book-card-title" style={{ margin: 0 }}>Select Tests *</h2>
                        <div className="lp-search-box lp-tests-search-box lp-book-search">
                          <Search size={16} aria-hidden="true" />
                          <input
                            placeholder="Filter tests..."
                            value={searchFilter}
                            onChange={(e) => setSearchFilter(e.target.value)}
                          />
                        </div>
                      </div>

                      {loadingCatalogue ? (
                        <CircularLoader size={24} />
                      ) : filteredCatalogue.length === 0 ? (
                        <p className="lp-empty">No matching tests found.</p>
                      ) : (
                        <div className="lp-book-test-list">
                          {filteredCatalogue.map((t) => {
                            const isChecked = form.testIds.includes(t.id);
                            const isPartOfActivePackage = activePackage && packageTestSet.has(t.id);
                            return (
                              <label
                                key={t.id}
                                className={`lp-book-test-row ${isPartOfActivePackage ? "in-pkg" : isChecked ? "checked" : ""}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) => toggleTest(t.id, e.target.checked)}
                                />
                                <div className="lp-book-test-info">
                                  <div className="lp-book-test-name">
                                    <strong>{t.name}</strong>
                                    {isPartOfActivePackage && (
                                      <span className="lp-pkg-save-pill">Included</span>
                                    )}
                                  </div>
                                  <small>{t.category} · {t.sampleType || "Blood"}</small>
                                </div>
                                <div className="lp-book-test-price">
                                  {isPartOfActivePackage ? (
                                    <>
                                      <span className="lp-book-free">FREE</span>
                                      <s>₹{Number(t.price).toFixed(0)}</s>
                                    </>
                                  ) : (
                                    <strong>₹{Number(t.price).toFixed(0)}</strong>
                                  )}
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  </div>

                  {/* Sticky Summary Sidebar */}
                  <aside className="lp-book-summary-col">
                    <div className="lp-book-card lp-book-summary">
                      <h2 className="lp-book-card-title">Booking Summary</h2>

                      <div className="lp-book-sum-row">
                        <span>Collection</span>
                        <strong>{isHome ? "Home Visit" : "Centre Visit"}</strong>
                      </div>
                      <div className="lp-book-sum-row">
                        <span>Selection</span>
                        <strong>{activePackage ? activePackage.name : `${selectedTests.length} test(s)`}</strong>
                      </div>

                      {selectedTests.length > 0 && (
                        <div className="lp-book-sum-chips">
                          {selectedTests.slice(0, 6).map((t) => (
                            <span key={t.id} className="lp-book-chip">{t.name}</span>
                          ))}
                          {selectedTests.length > 6 && (
                            <span className="lp-book-chip muted">+{selectedTests.length - 6} more</span>
                          )}
                        </div>
                      )}

                      <div className="lp-book-sum-divider" />

                      {activePackage ? (
                        <>
                          <div className="lp-book-sum-row muted">
                            <span>Individual price</span>
                            <s>₹{rawSubtotal.toFixed(0)}</s>
                          </div>
                          <div className="lp-book-sum-row">
                            <span>Package price</span>
                            <strong>₹{Number(activePackage.price).toFixed(0)}</strong>
                          </div>
                          {extraTests.length > 0 && (
                            <div className="lp-book-sum-row">
                              <span>Extra tests ({extraTests.length})</span>
                              <strong>+₹{extraTestsPrice.toFixed(0)}</strong>
                            </div>
                          )}
                          {totalSavings > 0 && (
                            <div className="lp-book-saving-banner">
                              You save ₹{totalSavings.toFixed(0)} ({Math.round((totalSavings / rawSubtotal) * 100)}% off)
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="lp-book-sum-row">
                          <span>Tests subtotal</span>
                          <strong>₹{subtotal.toFixed(0)}</strong>
                        </div>
                      )}

                      {isHome && (
                        <div className="lp-book-sum-row">
                          <span>Home pickup fee</span>
                          <strong style={{ color: homeFee === 0 ? "#15803d" : "#0b0f14" }}>
                            {homeFee === 0 ? "FREE" : "₹100"}
                          </strong>
                        </div>
                      )}

                      <div className="lp-book-sum-total">
                        <span>Total</span>
                        <strong>₹{total.toFixed(0)}</strong>
                      </div>

                      <button type="submit" className="lp-btn-primary lp-pkg-btn">
                        Continue to Payment →
                      </button>

                      <p className="lp-book-help">
                        Need help? Call <a href={`tel:${LAB_INFO.phoneClean}`}>{LAB_INFO.phone}</a>
                      </p>
                    </div>
                  </aside>
                </div>
              ) : (
                <div className="ck-shell">
                  <div className="ck-left">
                    <h2 className="ck-heading">Payment</h2>
                    <p className="ck-desc">Select a payment method to complete your booking.</p>

                    <div className="ck-methods" role="radiogroup" aria-label="Payment method">
                      {paymentConfig.onlineEnabled && (
                        <label className={`ck-method ${paymentMethod === "UPI" ? "is-selected" : ""}`}>
                          <input
                            type="radio"
                            name="payment"
                            checked={paymentMethod === "UPI"}
                            onChange={() => setPaymentMethod("UPI")}
                          />
                          <div className="ck-method-text">
                            <strong>
                              Pay online
                              {paymentConfig.mode === "test" ? " (Test mode)" : paymentConfig.mode === "mock" ? " (Demo mode)" : ""}
                            </strong>
                            <span>UPI, Debit/Credit Card, Net Banking via Razorpay</span>
                          </div>
                        </label>
                      )}

                      <label className={`ck-method ${paymentMethod === "COD" ? "is-selected" : ""}`}>
                        <input
                          type="radio"
                          name="payment"
                          checked={paymentMethod === "COD"}
                          onChange={() => setPaymentMethod("COD")}
                        />
                        <div className="ck-method-text">
                          <strong>{isHome ? "Cash on collection" : "Pay at centre"}</strong>
                          <span>
                            {isHome
                              ? "Pay our phlebotomist after your sample is collected"
                              : "Pay by cash, UPI, or card at reception"}
                          </span>
                        </div>
                      </label>
                    </div>

                    {!paymentConfig.onlineEnabled && (
                      <p className="ck-note" style={{ marginBottom: 8 }}>
                        Online payments are temporarily unavailable. You can confirm now and pay after collection or at the centre.
                      </p>
                    )}

                    <p className="ck-note">
                      A unique Patient ID will be generated once your booking is confirmed.
                    </p>

                    <button type="submit" className="ck-btn-primary ck-submit" disabled={busy}>
                      {busy
                        ? "Processing..."
                        : paymentMethod === "COD"
                          ? `Confirm booking — ₹${total.toFixed(0)}`
                          : `Pay ₹${total.toFixed(0)}`}
                    </button>

                    <button type="button" className="ck-back-link" onClick={() => setStep("details")}>
                      ← Back to booking details
                    </button>
                  </div>

                  <aside className="ck-right">
                    <h3 className="ck-sum-title">Summary</h3>

                    <div className="ck-patient-lines">
                      <strong>{form.fullName}</strong>
                      <span>{form.phone}{form.email ? ` · ${form.email}` : ""}</span>
                      <span>
                        {form.scheduledAt
                          ? new Date(form.scheduledAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
                          : "—"}
                      </span>
                      <span>
                        {isHome
                          ? `Home visit — ${form.address}${form.landmark ? `, ${form.landmark}` : ""}`
                          : `Centre visit — ${LAB_INFO.address}`}
                      </span>
                    </div>

                    <div className="ck-divider" />

                    <div className="ck-items">
                      {loadingCatalogue ? (
                        <CircularLoader size={20} />
                      ) : activePackage ? (
                        <>
                          <div className="ck-line">
                            <span>{activePackage.name}</span>
                            <span>₹{Number(activePackage.price).toFixed(0)}</span>
                          </div>
                          {extraTests.map((t) => (
                            <div key={t.id} className="ck-line is-muted">
                              <span>{t.name}</span>
                              <span>₹{Number(t.price).toFixed(0)}</span>
                            </div>
                          ))}
                        </>
                      ) : (
                        selectedTests.map((t) => (
                          <div key={t.id} className="ck-line">
                            <span>{t.name}</span>
                            <span>₹{Number(t.price).toFixed(0)}</span>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="ck-divider" />

                    {totalSavings > 0 && (
                      <div className="ck-line is-saving">
                        <span>Package savings</span>
                        <span>−₹{totalSavings.toFixed(0)}</span>
                      </div>
                    )}

                    {isHome && (
                      <div className="ck-line">
                        <span>Home collection</span>
                        <span>{homeFee === 0 ? "Free" : "₹100"}</span>
                      </div>
                    )}

                    <div className="ck-total">
                      <span>Total due</span>
                      <strong>₹{total.toFixed(0)}</strong>
                    </div>
                  </aside>
                </div>
              )}
            </form>
          )}
        </div>
      </main>

      <LpFooter />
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
function CompactTestList({ requestedTests = [], notes = "" }) {
  const [expanded, setExpanded] = useState(false);
  const rawNotes = String(notes || "");
  const pkgMatch = rawNotes.match(/\[Package:\s*([^\]]+)\]/i);
  const pkgName = pkgMatch ? pkgMatch[1].trim() : "";
  const cleanNote = rawNotes
    .replace(/\[(?:CENTRE VISIT|HOME PICKUP|Home Sample Pickup)\]/gi, "")
    .replace(/\[Home Collection at:[^\]]*\]/gi, "")
    .replace(/\[Package:[^\]]*\]/gi, "")
    .replace(/\[BARCODE:[^\]]*\]/gi, "")
    .replace(/\[SPECIMEN_STATUS:[^\]]*\]/gi, "")
    .trim();

  const names = (requestedTests || [])
    .map((i) => i?.test?.name)
    .filter(Boolean);

  if (!names.length) {
    return (
      <div className="ctl-wrap">
        {pkgName && <span className="ctl-pkg-tag">{pkgName}</span>}
        <span className="ctl-empty">Diagnostic consultation</span>
        {cleanNote && <div className="ctl-note">{cleanNote}</div>}
      </div>
    );
  }

  const LIMIT = 2;
  const hiddenCount = Math.max(0, names.length - LIMIT);
  const shown = expanded ? names : names.slice(0, LIMIT);

  return (
    <div className="ctl-wrap">
      {pkgName && <span className="ctl-pkg-tag">{pkgName}</span>}
      <div className={`ctl-list ${expanded ? "is-expanded" : ""}`}>
        {shown.map((name, idx) => (
          <div key={idx} className="ctl-item">
            {name}
          </div>
        ))}
      </div>
      {hiddenCount > 0 && (
        <div className="ctl-actions">
          <button
            type="button"
            className="ctl-toggle"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? "Show less" : `+${hiddenCount} more (${names.length} tests)`}
          </button>
        </div>
      )}
      {cleanNote && <div className="ctl-note">{cleanNote}</div>}
    </div>
  );
}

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
    navigate("/book", preselectPkg?.id ? { state: { packageId: preselectPkg.id } } : undefined);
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

  async function sendChat(e, overrideText = null) {
    e?.preventDefault();
    const text = (overrideText ?? chatInput).trim();
    if (!text || chatBusy) return;

    const historySnapshot = chatMessages.slice(-6);
    setChatMessages((c) => [...c, { role: "user", content: text }]);
    if (!overrideText) setChatInput("");
    setChatBusy(true);

    try {
      const result = await request("/patient/ai-chat", {
        method: "POST",
        body: JSON.stringify({ message: text, history: historySnapshot }),
      });
      setChatMessages((c) => [
        ...c,
        {
          role: "assistant",
          content: result.reply,
          suggestions: Array.isArray(result.suggestions) ? result.suggestions : [],
        },
      ]);
    } catch (err) {
      setChatMessages((c) => [
        ...c,
        {
          role: "assistant",
          content: err?.message || "Unable to reach the assistant right now. Please try again in a moment.",
        },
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
            onClick={() => navigate("/home")}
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
              {greetingLabel}, {firstName}
            </h1>
            <p>
              Track doorstep sample pickups, download QR-verified pathology reports, and get instant AI preparation help — all in one place.
            </p>
            <div className="patient-welcome-meta">
              <span className="patient-meta-pill">UHID: {profile?.patientCode || "PAT-1001"}</span>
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
                      <td style={{ maxWidth: 280, whiteSpace: "normal" }}>
                        <CompactTestList requestedTests={a.requestedTests} notes={a.notes} />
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
                "What is the price of CBC?",
                "Show health packages",
                "Check my latest report",
                "Home collection charges",
                "Do I need to fast before lipid profile?",
              ].map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="pd-prompt-chip"
                  disabled={chatBusy}
                  onClick={() => sendChat(null, q)}
                >
                  {q}
                </button>
              ))}
            </div>

            <div className="pd-chat-box">
              {chatMessages.length === 0 ? (
                <div className="pd-chat-empty">
                  <Sparkles size={26} color="#0f5c63" />
                  <b>Hello {firstName}! How can I help today?</b>
                  <p>Ask about test prices, fasting rules, health packages, your appointments, or your latest report.</p>
                </div>
              ) : (
                chatMessages.map((m, i) => (
                  <React.Fragment key={i}>
                    <div className={`pd-chat-bubble ${m.role}`} style={{ whiteSpace: "pre-wrap" }}>
                      {m.content}
                    </div>
                    {m.role === "assistant" &&
                      i === chatMessages.length - 1 &&
                      Array.isArray(m.suggestions) &&
                      m.suggestions.length > 0 &&
                      !chatBusy && (
                        <div className="pd-prompt-chips" style={{ marginTop: 4, marginBottom: 4 }}>
                          {m.suggestions.map((s, sIdx) => (
                            <button
                              key={sIdx}
                              type="button"
                              className="pd-prompt-chip"
                              onClick={() => sendChat(null, s)}
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      )}
                  </React.Fragment>
                ))
              )}
              {chatBusy && <div className="pd-chat-typing">Assistant is typing...</div>}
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

      <LpFooter />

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

  const stats = [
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
  ];

  const maxRev = Math.max(...(d?.revenueTrend || []).map((t) => t.revenue || 0), 1000);

  return (
    <>
      <PageTitle
        eyebrow="LAB MEMBER DASHBOARD"
        title={`Welcome, ${user?.name || "Lab Member"}`}
        desc="Unified workspace for daily collections, patients, appointments, and reports."
        action={
          <div style={{ display: "flex", gap: 10 }}>
            <NavLink className="btn primary" to="/appointments">
              <CalendarDays size={16} /> Schedule Appointment
            </NavLink>
            <NavLink className="btn secondary" to="/reports">
              <Plus size={16} /> New Report
            </NavLink>
          </div>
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

      {/* 7-Day Revenue Trend Chart */}
      {d?.revenueTrend && (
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
      </div>

      {/* Recent Patients Table */}
      {(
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
        request("/patients"),
        request("/members"),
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
                <th style={{ width: "24%" }}>TESTS / REMARKS</th>
                <th style={{ width: "14%" }}>PAYMENT</th>
                <th style={{ width: "14%" }}>ASSIGNED MEMBER</th>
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
                  <td style={{ maxWidth: 280, whiteSpace: "normal" }}>
                    <CompactTestList requestedTests={a.requestedTests} notes={a.notes} />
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
        request("/members"),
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

            <Field label="Assign Lab Member">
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
  const location = useLocation();
  const pendingRedirect = useMemo(() => {
    if (location.state?.redirectTo && String(location.state.redirectTo).startsWith("/")) {
      return location.state.redirectTo;
    }
    try {
      const saved = sessionStorage.getItem("labcare_post_login_redirect");
      return saved && saved.startsWith("/") ? saved : null;
    } catch {
      return null;
    }
  }, [location.state]);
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
    if (token) {
      let target = pendingRedirect;
      try {
        if (target) sessionStorage.removeItem("labcare_post_login_redirect");
      } catch { /* ignore */ }
      navigate(target || "/");
    }
  }, [token, navigate, pendingRedirect]);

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
    <div className="lp-root">
      <LpHeader active="login" />
      <main className="lp-login-main">
        <div className="login-card lp-login-card">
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

        {pendingRedirect === "/book" && (mode === "login" || mode === "register") && (
          <div style={{ background: "#f0fdfa", color: "#0f5c63", padding: "9px 12px", borderRadius: 10, fontSize: 12.5, fontWeight: 600, marginBottom: 12, textAlign: "center" }}>
            Sign in to continue to payment for your test booking.
          </div>
        )}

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
      </main>
      <LpFooter />
    </div>
  );
}

// ----------------------------------------------------
// UI Helpers: PageTitle, Modal, Field
// ----------------------------------------------------
function PageTitle({ eyebrow, title, desc, action }) {
  return (
    <div className="page-title">
      <div className="pt-heading-box">
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        {desc && <p>{desc}</p>}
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

// HeroPhotoSlider — appended
