/* ==========================================================================
   StudentInsight - Shared Application Utilities & API Health Monitor
   ========================================================================== */

(function () {
  "use strict";

  const API_BASE_URL = ""; // same server as the pages
  const STORAGE_KEYS = {
    HISTORY: "studentInsight_predictionHistory",
    SESSION_COUNT: "studentInsight_sessionCount",
  };
  const MAX_HISTORY_ITEMS = 30;

  /**
   * Escape HTML special characters before inserting dynamic values into templates.
   */
  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * Format an ISO timestamp string into a clean local date/time label.
   */
  function formatDateTime(isoString) {
    try {
      const date = new Date(isoString);
      if (Number.isNaN(date.getTime())) return "Just now";
      return date.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "Just now";
    }
  }

  /**
   * Session-based prediction counter (persists across pages in the current browser tab/session).
   */
  function getSessionPredictionCount() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEYS.SESSION_COUNT);
      const parsed = Number.parseInt(raw, 10);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  function incrementSessionPredictionCount() {
    const next = getSessionPredictionCount() + 1;
    try {
      sessionStorage.setItem(STORAGE_KEYS.SESSION_COUNT, String(next));
    } catch {
      // Ignore storage quota / privacy mode errors gracefully.
    }
    syncSharedCounters();
    return next;
  }

  /**
   * Persistent prediction history stored in localStorage.
   */
  function getPredictionHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.HISTORY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function savePredictionRecord(record) {
    const history = getPredictionHistory();
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      inputs: {
        attendance: Number(record.inputs.attendance),
        study_hours: Number(record.inputs.study_hours),
        previous_score: Number(record.inputs.previous_score),
        assignment_score: Number(record.inputs.assignment_score),
        sleep_hours: Number(record.inputs.sleep_hours),
      },
      predicted_score: Number(record.predicted_score),
      performance_level: String(record.performance_level || ""),
      note: String(record.note || "This is an estimate, not a guaranteed result."),
    };

    const updated = [entry, ...history].slice(0, MAX_HISTORY_ITEMS);
    try {
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors gracefully.
    }
    syncSharedCounters();
    return entry;
  }

  function clearPredictionHistory() {
    try {
      localStorage.removeItem(STORAGE_KEYS.HISTORY);
    } catch {
      // Ignore errors gracefully.
    }
    syncSharedCounters();
  }

  /**
   * Normalize performance tier styling based on Flask's returned performance_level.
   */
  function getPerformanceTier(performanceLevel, predictedScore) {
    const normalized = String(performanceLevel || "").trim().toLowerCase();
    if (normalized === "high" || (!normalized && Number(predictedScore) >= 75)) {
      return {
        label: performanceLevel || "High",
        badgeClass: "si-perf-high",
        progressClass: "is-high",
        icon: "bi-award-fill",
        color: "#0d9488",
        description: "Strong academic trajectory across core performance indicators.",
      };
    }
    if (normalized === "average" || (!normalized && Number(predictedScore) >= 50)) {
      return {
        label: performanceLevel || "Average",
        badgeClass: "si-perf-average",
        progressClass: "is-average",
        icon: "bi-bar-chart-line-fill",
        color: "#d97706",
        description: "Steady standing with clear opportunities to raise your final score.",
      };
    }
    return {
      label: performanceLevel || "Needs Improvement",
      badgeClass: "si-perf-low",
      progressClass: "is-low",
      icon: "bi-exclamation-triangle-fill",
      color: "#dc2626",
      description: "Focused adjustments in attendance, study routine, or coursework are advised.",
    };
  }

  /**
   * Generate tailored, general educational study suggestions from inputs & Flask result.
   */
  function buildStudySuggestions(inputs, predictedScore, performanceLevel) {
    const suggestions = [];
    const attendance = Number(inputs.attendance);
    const studyHours = Number(inputs.study_hours);
    const previousScore = Number(inputs.previous_score);
    const assignmentScore = Number(inputs.assignment_score);
    const sleepHours = Number(inputs.sleep_hours);

    if (attendance < 75) {
      suggestions.push({
        icon: "bi-calendar-check",
        title: "Prioritize Class Attendance",
        detail: `Current attendance is ${attendance}%. Aiming for 85%+ keeps you aligned with lectures, lab discussions, and exam announcements.`,
      });
    }

    if (studyHours < 3) {
      suggestions.push({
        icon: "bi-clock-history",
        title: "Build Daily Focused Study Blocks",
        detail: `At ${studyHours} hrs/day, adding 1–2 structured Pomodoro study sessions daily can strengthen concept retention before exams.`,
      });
    } else if (studyHours > 12) {
      suggestions.push({
        icon: "bi-lightning-charge",
        title: "Prevent Study Burnout",
        detail: `Logging ${studyHours} study hours per day is very intense. Mix active recall and short breaks to keep retention high.`,
      });
    }

    if (assignmentScore < 70) {
      suggestions.push({
        icon: "bi-clipboard-check",
        title: "Boost Assignment Consistency",
        detail: `Assignment average is ${assignmentScore}/100. Breaking coursework into early milestones and reviewing rubrics can lift overall marks.`,
      });
    }

    if (previousScore < 65) {
      suggestions.push({
        icon: "bi-journal-bookmark",
        title: "Review Past Exam Gaps",
        detail: `With a previous exam score of ${previousScore}/100, revisiting missed topics and practicing timed mock papers is recommended.`,
      });
    }

    if (sleepHours < 6.5) {
      suggestions.push({
        icon: "bi-moon-stars",
        title: "Improve Sleep Recovery",
        detail: `Getting ${sleepHours} hrs of sleep can impair memory consolidation. Target 7–8 hours nightly for sharper exam recall.`,
      });
    } else if (sleepHours > 10) {
      suggestions.push({
        icon: "bi-sun",
        title: "Balance Daily Routine",
        detail: `At ${sleepHours} hrs of sleep per day, establishing a consistent wake schedule can free up prime morning focus time.`,
      });
    }

    // Add tier-level overarching guidance so every result has helpful, actionable advice.
    const tier = getPerformanceTier(performanceLevel, predictedScore);
    if (tier.progressClass === "is-high") {
      suggestions.push({
        icon: "bi-trophy",
        title: "Maintain Momentum & Practice Depth",
        detail: "Your indicators align with high performance. Keep consistent habits and challenge yourself with timed practice problems.",
      });
    } else if (tier.progressClass === "is-average") {
      suggestions.push({
        icon: "bi-graph-up-arrow",
        title: "Target High-Impact Gains",
        detail: "Consistent weekly revision and early assignment completion can help push your projected performance into the 75+ High tier.",
      });
    } else {
      suggestions.push({
        icon: "bi-life-preserver",
        title: "Create a Structured Recovery Plan",
        detail: "Schedule instructor office hours, form a study group, and focus first on attendance and upcoming assignments.",
      });
    }

    return suggestions.slice(0, 4);
  }

  /**
   * Query Flask GET /health endpoint with timeout.
   */
  async function checkBackendHealth(timeoutMs = 5000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(`${API_BASE_URL}/health`, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });

      if (!response.ok) {
        return {
          online: false,
          modelLoaded: false,
          statusCode: response.status,
          error: `Backend responded with HTTP ${response.status}.`,
        };
      }

      const data = await response.json();
      return {
        online: data && data.status === "ok",
        modelLoaded: Boolean(data && data.model_loaded),
        raw: data,
      };
    } catch (err) {
      const isTimeout = err && err.name === "AbortError";
      return {
        online: false,
        modelLoaded: false,
        error: isTimeout
          ? "The server took too long to respond."
          : "Cannot reach the server.",
      };
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Update navbar API status pill and optional page-level status widgets.
   */
  function renderStatusPill(health) {
    const pill = document.getElementById("apiStatusPill");
    if (!pill) return;

    pill.classList.remove("is-online", "is-warning", "is-offline");
    const label = pill.querySelector("[data-status-text]");

    if (!health.online) {
      pill.classList.add("is-offline");
      pill.title = health.error || "Flask API offline. Click to retry.";
      if (label) label.textContent = "Backend Offline";
    } else if (!health.modelLoaded) {
      pill.classList.add("is-warning");
      pill.title = "Flask API is running, but student_model.joblib is not loaded.";
      if (label) label.textContent = "Model Not Trained";
    } else {
      pill.classList.add("is-online");
      pill.title = "Flask API online & Random Forest model ready.";
      if (label) label.textContent = "API Online · Ready";
    }
  }

  /**
   * Sync shared session count, history count, and home overview widgets if present.
   */
  function syncSharedCounters() {
    const sessionCount = getSessionPredictionCount();
    const history = getPredictionHistory();

    document.querySelectorAll("[data-si-session-count]").forEach((el) => {
      el.textContent = String(sessionCount);
    });

    document.querySelectorAll("[data-si-history-count]").forEach((el) => {
      el.textContent = String(history.length);
    });

    // Home page overview widgets (if present on index.html)
    const latestScoreEl = document.getElementById("homeLatestScore");
    const latestBadgeEl = document.getElementById("homeLatestBadge");
    const avgScoreEl = document.getElementById("homeAvgScore");
    const recentContainer = document.getElementById("homeRecentList");

    if (latestScoreEl && latestBadgeEl) {
      if (history.length === 0) {
        latestScoreEl.textContent = "--";
        latestBadgeEl.innerHTML = `<span class="badge text-bg-light border text-secondary">No predictions yet</span>`;
        if (avgScoreEl) avgScoreEl.textContent = "--";
      } else {
        const latest = history[0];
        const tier = getPerformanceTier(latest.performance_level, latest.predicted_score);
        latestScoreEl.textContent = `${latest.predicted_score.toFixed(2)} / 100`;
        latestBadgeEl.innerHTML = `<span class="si-perf-badge ${tier.badgeClass}"><i class="bi ${tier.icon}"></i> ${escapeHtml(tier.label)}</span>`;

        if (avgScoreEl) {
          const sum = history.reduce((acc, item) => acc + Number(item.predicted_score || 0), 0);
          avgScoreEl.textContent = `${(sum / history.length).toFixed(1)} / 100`;
        }
      }
    }

    if (recentContainer) {
      if (history.length === 0) {
        recentContainer.innerHTML = `
          <div class="text-center py-4 text-secondary">
            <i class="bi bi-inbox fs-2 d-block mb-2 text-muted"></i>
            <p class="mb-2 fw-semibold text-dark">No predictions recorded yet</p>
            <p class="small mb-3">Run your first prediction with the Flask ML model to populate live analytics.</p>
            <a href="prediction.html" class="btn btn-sm btn-si-primary">
              <i class="bi bi-stars me-1"></i>Start First Prediction
            </a>
          </div>
        `;
      } else {
        const recent = history.slice(0, 4);
        recentContainer.innerHTML = recent
          .map((item) => {
            const tier = getPerformanceTier(item.performance_level, item.predicted_score);
            return `
              <div class="d-flex align-items-center justify-content-between py-2 border-bottom">
                <div>
                  <div class="fw-semibold text-dark tabular-nums">${item.predicted_score.toFixed(2)} / 100</div>
                  <div class="small text-secondary">
                    Att: ${item.inputs.attendance}% · Study: ${item.inputs.study_hours}h · Prev: ${item.inputs.previous_score}
                  </div>
                </div>
                <div class="text-end">
                  <span class="si-perf-badge ${tier.badgeClass} py-1 px-2 small">${escapeHtml(tier.label)}</span>
                  <div class="small text-muted mt-1">${escapeHtml(formatDateTime(item.timestamp))}</div>
                </div>
              </div>
            `;
          })
          .join("");
      }
    }
  }

  /**
   * Render an alert box inside a target container if backend is offline or model is untrained.
   */
  function renderHealthBanner(containerId, health) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (!health.online) {
      container.innerHTML = `
        <div class="alert alert-danger border-0 shadow-sm d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 rounded-4" role="alert">
          <div class="d-flex align-items-start gap-3">
            <i class="bi bi-wifi-off fs-3 text-danger"></i>
            <div>
              <h6 class="alert-heading fw-bold mb-1">Flask Backend Not Connected</h6>
              <p class="mb-0 small">
                The server may still be waking up. Wait a minute, then retry.
              </p>
            </div>
          </div>
          <button type="button" class="btn btn-sm btn-outline-danger flex-shrink-0" data-retry-health>
            <i class="bi bi-arrow-clockwise me-1"></i>Retry Connection
          </button>
        </div>
      `;
    } else if (!health.modelLoaded) {
      container.innerHTML = `
        <div class="alert alert-warning border-0 shadow-sm d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 rounded-4" role="alert">
          <div class="d-flex align-items-start gap-3">
            <i class="bi bi-exclamation-triangle-fill fs-3 text-warning"></i>
            <div>
              <h6 class="alert-heading fw-bold mb-1">Machine Learning Model Not Trained</h6>
              <p class="mb-0 small">
                The server is online, but the prediction model is not loaded. Please try again later.
              </p>
            </div>
          </div>
          <button type="button" class="btn btn-sm btn-outline-dark flex-shrink-0" data-retry-health>
            <i class="bi bi-arrow-clockwise me-1"></i>Re-check Status
          </button>
        </div>
      `;
    } else {
      container.innerHTML = "";
    }

    container.querySelectorAll("[data-retry-health]").forEach((btn) => {
      btn.addEventListener("click", () => refreshHealthStatus());
    });
  }

  let healthListeners = [];

  function onHealthUpdate(callback) {
    if (typeof callback === "function") {
      healthListeners.push(callback);
    }
  }

  async function refreshHealthStatus() {
    const pill = document.getElementById("apiStatusPill");
    if (pill) {
      const label = pill.querySelector("[data-status-text]");
      if (label) label.textContent = "Checking API...";
    }

    const health = await checkBackendHealth();
    renderStatusPill(health);
    renderHealthBanner("globalHealthBanner", health);

    // Update any home-page backend card if present
    const homeBackendState = document.getElementById("homeBackendState");
    const homeBackendDesc = document.getElementById("homeBackendDesc");
    if (homeBackendState && homeBackendDesc) {
      if (!health.online) {
        homeBackendState.innerHTML = `<span class="text-danger fw-bold">Offline</span>`;
        homeBackendDesc.textContent = "Server not reachable";
      } else if (!health.modelLoaded) {
        homeBackendState.innerHTML = `<span class="text-warning fw-bold">Model Missing</span>`;
        homeBackendDesc.textContent = "Prediction model not loaded";
      } else {
        homeBackendState.innerHTML = `<span class="text-success fw-bold">Healthy</span>`;
        homeBackendDesc.textContent = "RandomForestRegressor loaded";
      }
    }

    healthListeners.forEach((cb) => {
      try {
        cb(health);
      } catch {
        // Isolate listener failures.
      }
    });

    return health;
  }

  document.addEventListener("DOMContentLoaded", () => {
    syncSharedCounters();

    const pill = document.getElementById("apiStatusPill");
    if (pill) {
      pill.addEventListener("click", () => {
        refreshHealthStatus();
      });
    }

    refreshHealthStatus();
  });

  window.StudentInsight = {
    API_BASE_URL,
    escapeHtml,
    formatDateTime,
    getSessionPredictionCount,
    incrementSessionPredictionCount,
    getPredictionHistory,
    savePredictionRecord,
    clearPredictionHistory,
    getPerformanceTier,
    buildStudySuggestions,
    checkBackendHealth,
    refreshHealthStatus,
    onHealthUpdate,
    syncSharedCounters,
  };
})();
