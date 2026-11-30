import { useContext, useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AuthContext } from "../contexts/AuthContext";

import "./history.css";

// Icons without additional dependencies
const Icon = ({ name, size = 22 }) => {
  const icons = {
    video: (
      <>
        <rect x="2" y="5" width="14" height="14" rx="3" />
        <path d="m16 10 6-4v12l-6-4" />
      </>
    ),

    history: (
      <>
        <path d="M3 12a9 9 0 1 1 3 6.7" />
        <path d="M3 4v8h8" />
        <path d="M12 7v5l3 2" />
      </>
    ),

    back: <path d="m12 19-7-7 7-7M5 12h15" />,

    arrow: <path d="M5 12h14m-7-7 7 7-7 7" />,

    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5" />
      </>
    ),

    copy: (
      <>
        <rect x="8" y="8" width="13" height="13" rx="2" />
        <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
      </>
    ),

    link: (
      <>
        <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2" />
        <path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2" />
      </>
    ),

    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="3" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),

    check: <path d="m5 12 4 4L19 6" />,

    refresh: (
      <>
        <path d="M20 7v5h-5M4 17v-5h5" />
        <path d="M5 8a8 8 0 0 1 13-3l2 7M4 12l2 7a8 8 0 0 0 13-3" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  );
};

// Meeting date ko readable format mein convert karna
const formatDate = (date) => {
  if (!date) return "Date unavailable";

  const meetingDate = new Date(date);

  if (Number.isNaN(meetingDate.getTime())) {
    return "Date unavailable";
  }

  return meetingDate.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

// Meeting code validate karna
const isValidMeetingCode = (code) => {
  const reservedCodes = [
    "home",
    "auth",
    "login",
    "register",
    "history",
    "forgot-password",
  ];

  return (
    /^[a-zA-Z0-9_-]{1,128}$/.test(code) &&
    !reservedCodes.includes(code.toLowerCase())
  );
};

export default function History() {
  const { getUserHistory } = useContext(AuthContext);

  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Search aur sorting
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState("latest");

  // Copy button feedback
  const [copied, setCopied] = useState(null);
  const [copyError, setCopyError] = useState("");

  // History dobara fetch karne ke liye
  const [retryCount, setRetryCount] = useState(0);

  const route = useNavigate();

  // Backend se meeting history fetch karna
  useEffect(() => {
    let cancelled = false;

    const fetchHistory = async () => {
      setLoading(true);
      setError("");

      try {
        const history = await getUserHistory();

        if (!Array.isArray(history)) {
          throw new Error("Invalid meeting history response");
        }

        if (!cancelled) {
          setMeetings(history);
        }
      } catch (error) {
        console.error("Error fetching user history:", error);

        if (!cancelled) {
          setError(
            error.response?.data?.message ||
              "Unable to load meeting history. Please try again.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchHistory();

    return () => {
      cancelled = true;
    };
  }, [getUserHistory, retryCount]);

  // Copy feedback ko automatically hide karna
  useEffect(() => {
    if (!copied && !copyError) return;

    const timer = setTimeout(() => {
      setCopied(null);
      setCopyError("");
    }, 2500);

    return () => clearTimeout(timer);
  }, [copied, copyError]);

  // Meeting code ke according search karna
  const filteredMeetings = meetings
    .filter((meeting) =>
      String(meeting.meeting_code ?? "")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    )
    .sort((a, b) => {
      const first = new Date(a.date).getTime();
      const second = new Date(b.date).getTime();

      const firstValid = a.date && Number.isFinite(first);
      const secondValid = b.date && Number.isFinite(second);

      if (!firstValid && !secondValid) return 0;
      if (!firstValid) return 1;
      if (!secondValid) return -1;

      return sortOrder === "latest" ? second - first : first - second;
    });

  // Meeting code ya invitation link copy karna
  const copyMeeting = async (code, type, id) => {
    setCopied(null);
    setCopyError("");

    if (!isValidMeetingCode(code)) {
      setCopyError("Invalid meeting code.");
      return;
    }

    const text =
      type === "link"
        ? `${window.location.origin}/${encodeURIComponent(code)}`
        : code;

    try {
      await navigator.clipboard.writeText(text);

      setCopied({ id, type });
    } catch (error) {
      console.error("Copy failed:", error);

      setCopyError(
        "Unable to copy. Please select and copy the meeting code manually.",
      );
    }
  };

  // Existing meeting lobby open karna
  const rejoinMeeting = (code) => {
    if (!isValidMeetingCode(code)) {
      setCopyError("Invalid meeting code.");
      return;
    }

    route(`/${encodeURIComponent(code)}`);
  };

  return (
    <div className="history-page">
      {/* Navbar */}
      <nav className="history-navbar">
        <Link to="/home" className="history-brand">
          <span className="history-logo">
            <Icon name="video" size={27} />
          </span>

          <span>
            Call<strong>Sphere</strong>
          </span>
        </Link>

        <button
          type="button"
          className="history-back-button"
          onClick={() => route("/home")}
        >
          <Icon name="back" size={18} />

          <span>Dashboard</span>
        </button>
      </nav>

      <main className="history-main">
        {/* Page Heading */}
        <section className="history-hero">
          <div className="history-hero-content">
            <span className="history-tag">YOUR CONNECTIONS</span>

            <h1>
              Meeting <span>History</span>
            </h1>

            <p>
              Explore your previous meetings and reconnect with your people.
            </p>
          </div>

          {/* Total Meetings */}
          <div className="history-stat">
            <div className="history-stat-icon">
              <Icon name="history" size={30} />
            </div>

            <div>
              <h2>{loading || error ? "—" : meetings.length}</h2>

              <p>Total meetings</p>
            </div>
          </div>
        </section>

        {/* Search and Sorting */}
        <section className="history-toolbar">
          <div className="history-search">
            <Icon name="search" size={21} />

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search meeting code..."
              aria-label="Search meeting code"
            />

            {search && (
              <button
                type="button"
                className="history-clear-search"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>

          <select
            className="history-sort"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            aria-label="Sort meetings"
          >
            <option value="latest">Latest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </section>

        {/* Copy notification */}
        {copied && (
          <div className="history-toast" role="status">
            <Icon name="check" size={20} />

            {copied.type === "link"
              ? "Meeting link copied!"
              : "Meeting code copied!"}
          </div>
        )}

        {copyError && (
          <div className="history-toast history-toast-error" role="alert">
            {copyError}
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="history-state" role="status">
            <div className="history-spinner"></div>

            <h2>Loading your meetings...</h2>

            <p>Please wait while we fetch your history.</p>
          </div>
        ) : error ? (
          /* Error State */
          <div className="history-state" role="alert">
            <div className="history-state-icon error-icon">
              <Icon name="refresh" size={35} />
            </div>

            <h2>Unable to load history</h2>

            <p>{error}</p>

            <button
              type="button"
              className="history-primary-button"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              <Icon name="refresh" size={18} />
              Try again
            </button>
          </div>
        ) : filteredMeetings.length === 0 ? (
          /* Empty State */
          <div className="history-state">
            <div className="history-state-icon">
              <Icon name={search ? "search" : "history"} size={38} />
            </div>

            <h2>
              {search ? "No matching meetings" : "No meeting history yet"}
            </h2>

            <p>
              {search
                ? "Try searching with a different meeting code."
                : "Your meetings will appear here after you join them."}
            </p>

            <button
              type="button"
              className="history-primary-button"
              onClick={() => (search ? setSearch("") : route("/home"))}
            >
              {search ? "Clear search" : "Go to Dashboard"}

              <Icon name="arrow" size={18} />
            </button>
          </div>
        ) : (
          <>
            {/* Meeting Count */}
            <div className="history-results-heading">
              <h2>Previous meetings</h2>

              <span>
                {filteredMeetings.length}{" "}
                {filteredMeetings.length === 1 ? "meeting" : "meetings"}
              </span>
            </div>

            {/* Meeting History Cards */}
            <section className="history-grid">
              {filteredMeetings.map((meeting, index) => {
                const code = String(meeting.meeting_code ?? "");

                const id = meeting._id || `${code}-${index}`;

                const validCode = isValidMeetingCode(code);

                return (
                  <article key={id} className="history-card">
                    <div className="history-card-header">
                      <div className="history-meeting-icon">
                        <Icon name="video" size={27} />
                      </div>

                      <span className="history-record-label">
                        Meeting record
                      </span>
                    </div>

                    <div className="history-card-content">
                      <span className="history-code-label">MEETING CODE</span>

                      <h3 className="history-code">{code || "Unavailable"}</h3>

                      <div className="history-date">
                        <Icon name="calendar" size={17} />

                        <span>{formatDate(meeting.date)}</span>
                      </div>
                    </div>

                    {/* Card Actions */}
                    <div className="history-card-actions">
                      <button
                        type="button"
                        className="history-secondary-button"
                        disabled={!validCode}
                        onClick={() => copyMeeting(code, "code", id)}
                      >
                        <Icon
                          name={
                            copied?.id === id && copied.type === "code"
                              ? "check"
                              : "copy"
                          }
                          size={17}
                        />

                        {copied?.id === id && copied.type === "code"
                          ? "Copied!"
                          : "Copy code"}
                      </button>

                      <button
                        type="button"
                        className="history-secondary-button"
                        disabled={!validCode}
                        onClick={() => copyMeeting(code, "link", id)}
                      >
                        <Icon
                          name={
                            copied?.id === id && copied.type === "link"
                              ? "check"
                              : "link"
                          }
                          size={17}
                        />

                        {copied?.id === id && copied.type === "link"
                          ? "Copied!"
                          : "Copy link"}
                      </button>

                      <button
                        type="button"
                        className="history-primary-button"
                        disabled={!validCode}
                        onClick={() => rejoinMeeting(code)}
                      >
                        Rejoin
                        <Icon name="arrow" size={17} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="history-footer">
        <span>
          © {new Date().getFullYear()} CallSphere. All rights reserved.
        </span>

        <p>Stay connected no matter the distance.</p>
      </footer>
    </div>
  );
}
