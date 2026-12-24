"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronDown, MessageCircle, Phone, Search } from "lucide-react";
import { LAB_INFO } from "./constants";

const MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=Delhi+Laboratory+Shop+No+25+Gohana+Road+Jind+Haryana+126102";
const WHATSAPP_URL = `https://wa.me/${LAB_INFO.phoneClean}?text=${encodeURIComponent("Hello, I want to book a test.")}`;

// Collection containers, in the order a phlebotomist draws them. `match` maps the
// catalogue's free-text sampleType onto a container.
export const TUBES = [
  {
    key: "blue",
    match: /citrate|blue/i,
    cap: "#6aaedb",
    name: "Light blue cap",
    additive: "Citrate",
    why: "Holds clotting until the lab is ready to time it.",
    used: "PT/INR and clotting tests",
    layers: [["#a32a3a", 62]],
  },
  {
    key: "gold",
    match: /sst|gold|yellow/i,
    cap: "#dda72c",
    name: "Gold cap",
    additive: "SST gel",
    why: "Lets blood clot, then a gel separates the clear serum on top.",
    used: "Liver, kidney, lipid, thyroid and vitamin tests",
    layers: [["#ecca6b", 74], ["#f3ead2", 40], ["#7f1f2d", 35]],
  },
  {
    key: "purple",
    match: /edta|purple|lavender/i,
    cap: "#7452ad",
    name: "Purple cap",
    additive: "EDTA",
    why: "Keeps blood from clotting, so every cell can be counted.",
    used: "CBC, HbA1c and blood group",
    layers: [["#a32a3a", 70]],
  },
  {
    key: "grey",
    match: /fluoride|gr[ea]y/i,
    cap: "#8b979e",
    name: "Grey cap",
    additive: "Fluoride",
    why: "Stops cells using up sugar, so your glucose reading stays true.",
    used: "Fasting and after-meal sugar",
    layers: [["#8f2534", 56]],
  },
  {
    key: "urine",
    match: /urine/i,
    cap: "#2f9c95",
    name: "Sterile cup",
    additive: "No additive",
    why: "A clean midstream sample, ideally the first of the morning.",
    used: "Urine routine and microscopy",
    layers: [["#ecd06f", 74]],
  },
];

export const tubeFor = (sampleType) => TUBES.find((t) => t.match.test(sampleType || "")) || null;
const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

function TubeIcon({ tube }) {
  const cap = tube?.cap || "#b9c6c7";
  if (tube?.key === "urine") {
    return (
      <svg className="ddc-tube-icon" viewBox="0 0 16 30" aria-hidden="true">
        <path d="M3 13h10l-1 13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" fill="#fff" stroke="#9fb3b4" />
        <rect x="1.5" y="8" width="13" height="5" rx="1.2" fill={cap} />
      </svg>
    );
  }
  return (
    <svg className="ddc-tube-icon" viewBox="0 0 16 30" aria-hidden="true">
      <path d="M4.5 8h7v17a3.5 3.5 0 0 1-7 0z" fill="#fff" stroke="#9fb3b4" />
      <rect x="3" y="1.5" width="10" height="8" rx="1.6" fill={cap} />
    </svg>
  );
}

// ── Hero: rack of collection tubes ─────────────────────────────
function TubeArt({ tube }) {
  const cup = tube.key === "urine";
  const glass = cup
    ? "M12 176h96l-8 108a12 12 0 0 1-12 11H32a12 12 0 0 1-12-11z"
    : "M12 40h40v235a20 20 0 0 1-40 0z";
  const [top, height] = cup ? [176, 119] : [40, 255];
  const clip = `ddc-clip-${tube.key}`;
  return (
    <svg viewBox={cup ? "0 0 120 300" : "0 0 64 300"} aria-hidden="true" className="ddc-tube-art">
      <defs>
        <clipPath id={clip}><path d={glass} /></clipPath>
      </defs>
      <path d={glass} fill="#fff" fillOpacity="0.75" />
      <g clipPath={`url(#${clip})`}>
        <g className="ddc-liquid">
          {tube.layers.map(([color, pct], i) => {
            const y = top + height * (1 - pct / 100);
            return (
              <g key={color}>
                <rect x="-10" y={y} width="140" height="300" fill={color} />
                {i === 0 && <ellipse cx={cup ? 60 : 32} cy={y} rx={cup ? 48 : 20} ry="4" fill="#fff" fillOpacity="0.35" />}
              </g>
            );
          })}
        </g>
        <rect x={cup ? 24 : 18} y={top} width="5" height={height} fill="#fff" fillOpacity="0.4" />
      </g>
      <path d={glass} fill="none" stroke="#94adae" strokeWidth="1.5" />
      {cup ? (
        <>
          <rect x="4" y="152" width="112" height="26" rx="5" fill={tube.cap} />
          {[...Array(9)].map((_, i) => (
            <rect key={i} x={15 + i * 11} y="157" width="2" height="16" fill="#000" fillOpacity="0.13" />
          ))}
        </>
      ) : (
        <>
          <rect x="6" y="4" width="52" height="50" rx="6" fill={tube.cap} />
          <rect x="6" y="42" width="52" height="12" rx="3" fill="#000" fillOpacity="0.12" />
          {[...Array(5)].map((_, i) => (
            <rect key={i} x={14 + i * 8.5} y="11" width="2" height="26" fill="#000" fillOpacity="0.13" />
          ))}
          <g transform="translate(15 78)">
            <rect width="34" height="62" rx="2" fill="#fff" />
            <rect width="34" height="7" rx="2" fill={tube.cap} />
            {[3, 2, 4, 2, 3, 2, 4, 3].map((h, i) => (
              <rect key={i} x="7" y={14 + i * 5.4} width="20" height={h * 0.8} fill="#20363b" />
            ))}
          </g>
        </>
      )}
    </svg>
  );
}

export function TubeRack({ tests, onSeeTests }) {
  const [activeKey, setActiveKey] = useState("purple");
  const active = TUBES.find((t) => t.key === activeKey);
  const count = tests.filter((t) => tubeFor(t.sampleType)?.key === activeKey).length;

  return (
    <div className="ddc-rack-wrap">
      <div className="ddc-rack-slot">
      <div className="ddc-rack-note" aria-live="polite" key={activeKey} style={{ "--cap": active.cap }}>
        <p className="ddc-rack-name">
          <strong>{active.name}</strong>
          <span>{active.additive}</span>
        </p>
        <p>{active.why}</p>
        {count > 0 ? (
          <button type="button" className="ddc-textlink" onClick={() => onSeeTests(activeKey)}>
            {active.used}: see {count === 1 ? "the test" : `all ${count}`} <ArrowRight size={16} aria-hidden="true" />
          </button>
        ) : (
          <p className="ddc-rack-used">{active.used}</p>
        )}
      </div>
      </div>
      <div className="ddc-rack" role="group" aria-label="Sample containers. Choose one to see what it is used for.">
        {TUBES.map((t, i) => (
          <button
            key={t.key}
            type="button"
            className={`ddc-tube ${t.key === "urine" ? "is-cup" : ""} ${t.key === activeKey ? "is-active" : ""}`}
            style={{ "--i": i }}
            aria-pressed={t.key === activeKey}
            aria-label={`${t.name}, ${t.additive}`}
            onClick={() => setActiveKey(t.key)}
            onMouseEnter={() => setActiveKey(t.key)}
          >
            <TubeArt tube={t} />
          </button>
        ))}
        <span className="ddc-rack-rail" aria-hidden="true" />
        <span className="ddc-rack-base" aria-hidden="true" />
      </div>
    </div>
  );
}

// ── Searchable test list ───────────────────────────────────────
const PREVIEW_COUNT = 8;

export function TestDirectory({ tests, loading, onBook, filterBy = "tube", tubeKey = null, onTubeChange }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(null);
  const [showAll, setShowAll] = useState(false);

  const filters = useMemo(() => {
    if (filterBy === "category") {
      return [...new Set(tests.map((t) => t.category).filter(Boolean))].sort().map((c) => ({ key: c, label: c }));
    }
    return TUBES.filter((tube) => tests.some((t) => tubeFor(t.sampleType) === tube)).map((tube) => ({
      key: tube.key,
      label: tube.name,
      tube,
    }));
  }, [tests, filterBy]);

  const selected = filterBy === "category" ? category : tubeKey;
  const select = (key) => {
    setShowAll(false);
    if (filterBy === "category") setCategory(key);
    else onTubeChange?.(key);
  };

  const q = query.trim().toLowerCase();
  const results = tests.filter((t) => {
    if (q && !`${t.name || ""} ${t.category || ""} ${t.code || ""}`.toLowerCase().includes(q)) return false;
    if (!selected) return true;
    return filterBy === "category" ? t.category === selected : tubeFor(t.sampleType)?.key === selected;
  });
  const visible = showAll ? results : results.slice(0, PREVIEW_COUNT);

  return (
    <div className="ddc-dir">
      <div className="ddc-search">
        <Search size={20} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setShowAll(false); }}
          placeholder="Search CBC, blood sugar, thyroid, vitamin D"
          aria-label="Search tests"
          autoComplete="off"
        />
        <span aria-live="polite">{loading ? "" : `${results.length} ${results.length === 1 ? "test" : "tests"}`}</span>
      </div>

      {filters.length > 1 && (
        <div className="ddc-filters" role="group" aria-label={filterBy === "category" ? "Filter by category" : "Filter by container"}>
          <button type="button" aria-pressed={!selected} onClick={() => select(null)}>All tests</button>
          {filters.map((f) => (
            <button key={f.key} type="button" aria-pressed={selected === f.key} onClick={() => select(f.key)}>
              {f.tube && <i style={{ background: f.tube.cap }} aria-hidden="true" />}
              {f.label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <ul className="ddc-tests is-loading" aria-label="Loading tests">
          {[...Array(5)].map((_, i) => <li key={i} className="ddc-test-skeleton" />)}
        </ul>
      ) : visible.length === 0 ? (
        <p className="ddc-empty">
          {tests.length === 0 ? (
            <>The test list could not be loaded. Call <a href={`tel:+${LAB_INFO.phoneClean}`}>{LAB_INFO.phone}</a> for tests and prices.</>
          ) : (
            <>No test matches this search. Call <a href={`tel:+${LAB_INFO.phoneClean}`}>{LAB_INFO.phone}</a> and we will check for you.</>
          )}
        </p>
      ) : (
        <ul className="ddc-tests">
          {visible.map((t) => {
            const tube = tubeFor(t.sampleType);
            return (
              <li key={t.id}>
                <span title={t.sampleType || "Sample"}><TubeIcon tube={tube} /></span>
                <div className="ddc-test-name">
                  <strong>{t.name}</strong>
                  <span>{t.category}</span>
                </div>
                <span className="ddc-test-prep">{t.preparation || "Ask us about preparation"}</span>
                <span className="ddc-test-time">{t.turnaroundHours ? `Report in ${t.turnaroundHours}h` : ""}</span>
                <strong className="ddc-test-price">{rupees(t.price)}</strong>
                <button type="button" className="ddc-btn is-quiet" onClick={() => onBook(t)} aria-label={`Book ${t.name}`}>Book</button>
              </li>
            );
          })}
        </ul>
      )}

      {results.length > PREVIEW_COUNT && (
        <button type="button" className="ddc-textlink ddc-more" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
          {showAll ? "Show fewer" : `Show all ${results.length} tests`}
          <ChevronDown size={17} aria-hidden="true" style={{ transform: showAll ? "rotate(180deg)" : "none" }} />
        </button>
      )}
    </div>
  );
}

// ── Packages: choose on the left, contents on the right ────────
export function PackagePicker({ packages, onBook }) {
  const [activeId, setActiveId] = useState(null);
  const active = packages.find((p) => p.id === activeId) || packages[0];
  if (!active) return null;

  return (
    <div className="ddc-pkgs" style={{ "--n": packages.length }}>
      {packages.map((p) => {
        const open = p.id === active.id;
        const included = p.testsIncluded || [];
        return (
          <React.Fragment key={p.id}>
            <button
              type="button"
              className={`ddc-pkg-tab ${open ? "is-open" : ""}`}
              aria-expanded={open}
              aria-controls={`pkg-${p.id}`}
              onClick={() => setActiveId(p.id)}
            >
              <span>{p.name}</span>
              <strong>{rupees(p.price)}</strong>
            </button>
            {open && (
              <div className="ddc-pkg-panel" id={`pkg-${p.id}`}>
                {p.tagline && <p className="ddc-pkg-tagline">{p.tagline}</p>}
                <ul>
                  {included.map((t, i) => <li key={t} style={{ "--i": i }}>{t}</li>)}
                </ul>
                <dl>
                  {p.fasting && <div><dt>Fasting</dt><dd>{p.fasting}</dd></div>}
                  {p.turnaroundHours && <div><dt>Report</dt><dd>In about {p.turnaroundHours} hours</dd></div>}
                  <div><dt>Sample</dt><dd>{p.sampleType || "Blood"}</dd></div>
                </dl>
                <div className="ddc-pkg-foot">
                  <p>
                    <strong>{rupees(p.price)}</strong>
                    {Number(p.originalPrice) > Number(p.price) && <s>{rupees(p.originalPrice)}</s>}
                  </p>
                  <button type="button" className="ddc-btn" onClick={() => onBook(p)}>Book this package</button>
                </div>
              </div>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// ── The sample's journey, drawn as the visitor scrolls ─────────
const JOURNEY = [
  ["You book", "Pick your tests and a time, online or by phone."],
  ["We collect", "A phlebotomist comes to your home with sterile, single-use equipment. It takes 10 to 15 minutes."],
  ["We label", "Each tube gets a barcode with your details before it leaves your home."],
  ["The lab tests", "Your sample is run on automated analysers at our Gohana Road lab."],
  ["You get the report", "We share it on WhatsApp. You can also download it after signing in."],
];

export function SampleJourney() {
  const ref = useRef(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setProgress(1);
      return undefined;
    }
    let frame = 0;
    const measure = () => {
      frame = 0;
      const el = ref.current;
      if (!el) return;
      const { top, height } = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // Starts as the list enters the lower part of the screen, done by mid-screen.
      const p = (vh * 0.85 - top) / (vh * 0.4 + height * 0.5);
      setProgress(Math.min(1, Math.max(0, p)));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <ol className="ddc-journey" ref={ref} style={{ "--p": progress }}>
      {JOURNEY.map(([title, text], i) => (
        <li key={title} className={progress >= i / (JOURNEY.length - 1) - 0.02 ? "is-reached" : ""}>
          <h3>{title}</h3>
          <p>{text}</p>
        </li>
      ))}
    </ol>
  );
}

// ── Fasting planner ────────────────────────────────────────────
const clock = (mins) => {
  const m = ((mins % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

export function FastingPlanner() {
  const [hours, setHours] = useState(10);
  const [slot, setSlot] = useState(450); // 7:30 AM, minutes after midnight
  const start = slot - hours * 60;
  // Strip runs from 6 PM the evening before to 12 noon.
  const pos = (m) => `${((m + 360) / 1080) * 100}%`;

  return (
    <div className="ddc-fast">
      <p className="ddc-fast-answer" aria-live="polite">
        Finish your last meal by <strong>{clock(start)}</strong>
        {start < 0 ? " the night before." : "."}
      </p>
      <div className="ddc-fast-strip" aria-hidden="true">
        <span className="ddc-fast-bar" style={{ left: pos(start), right: `calc(100% - ${pos(slot)})` }}>
          <em>Only water</em>
        </span>
        <div><span>6 PM</span><span>Midnight</span><span>6 AM</span><span>Noon</span></div>
      </div>
      <div className="ddc-fast-controls">
        <label>
          <span>Sample time <b>{clock(slot)}</b></span>
          <input
            type="range" min="390" max="660" step="15" value={slot}
            aria-valuetext={clock(slot)}
            onChange={(e) => setSlot(Number(e.target.value))}
          />
        </label>
        <fieldset>
          <legend>Fasting needed</legend>
          {[8, 10, 12].map((h) => (
            <button key={h} type="button" aria-pressed={hours === h} onClick={() => setHours(h)}>{h} hours</button>
          ))}
        </fieldset>
      </div>
    </div>
  );
}

// ── Visit ──────────────────────────────────────────────────────
function isOpenNow() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date()).map((p) => [p.type, p.value]),
  );
  const mins = Number(parts.hour) * 60 + Number(parts.minute);
  return parts.weekday === "Sun" ? mins >= 420 && mins < 840 : mins >= 390 && mins < 1230;
}

export function OpenStatus() {
  const [open, setOpen] = useState(isOpenNow);
  useEffect(() => {
    const t = setInterval(() => setOpen(isOpenNow()), 60000);
    return () => clearInterval(t);
  }, []);
  return <span className={`ddc-status ${open ? "is-open" : ""}`}>{open ? "Open now" : "Closed now"}</span>;
}

export function VisitPanel() {
  return (
    <div className="ddc-visit">
      <div className="ddc-visit-main">
        <address>{LAB_INFO.address}</address>
        <a className="ddc-btn is-light" href={MAPS_URL} target="_blank" rel="noopener noreferrer">Get directions</a>
      </div>
      <dl>
        <div>
          <dt>Hours <OpenStatus /></dt>
          <dd>Monday to Saturday, 6:30 AM – 8:30 PM</dd>
          <dd>Sunday, 7:00 AM – 2:00 PM</dd>
        </div>
        <div>
          <dt>Phone and WhatsApp</dt>
          <dd><a href={`tel:+${LAB_INFO.phoneClean}`}><Phone size={16} aria-hidden="true" /> {LAB_INFO.phone}</a></dd>
          <dd><a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} aria-hidden="true" /> Chat on WhatsApp</a></dd>
        </div>
        <div>
          <dt>Payment</dt>
          <dd>Cash, UPI, debit and credit cards. GST invoice on request.</dd>
        </div>
      </dl>
    </div>
  );
}

export function PublicFooter() {
  return (
    <footer className="ddc-footer">
      <div className="ddc-wrap">
        <div className="ddc-footer-top">
          <div>
            <strong>{LAB_INFO.name}</strong>
            <p>{LAB_INFO.address}</p>
          </div>
          <nav aria-label="Footer">
            <Link to="/tests-packages">Tests</Link>
            <Link to="/offers">Packages</Link>
            <Link to="/book">Book home collection</Link>
            <Link to="/login">Download report</Link>
            <Link to="/about">About us</Link>
            <Link to="/why-us">Why choose us</Link>
            <Link to="/hours">Timings</Link>
            <Link to="/faq">FAQs</Link>
          </nav>
          <div className="ddc-footer-contact">
            <a href={`tel:+${LAB_INFO.phoneClean}`}>{LAB_INFO.phone}</a>
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">WhatsApp</a>
            <a href={MAPS_URL} target="_blank" rel="noopener noreferrer">Get directions</a>
          </div>
        </div>
        <div className="ddc-footer-legal">
          <span>© {new Date().getFullYear()} {LAB_INFO.fullName}</span>
          <span>Reg. {LAB_INFO.regNo}, GSTIN {LAB_INFO.gstin}</span>
          <span><Link to="/contact">Privacy</Link> <Link to="/contact">Terms</Link></span>
        </div>
      </div>
    </footer>
  );
}
