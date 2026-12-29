/* ==========================================================================
   StudentInsight - Analytics Dashboard, localStorage History & Chart.js
   ========================================================================== */

(function () {
  "use strict";

  let charts = {
    academic: null,
    dailyHours: null,
    trend: null,
  };

  let selectedRecordId = null;

  function destroyChart(key) {
    if (charts[key]) {
      charts[key].destroy();
      charts[key] = null;
    }
  }

  function renderSelectedSummary(record, isLatest) {
    const si = window.StudentInsight;
    const tier = si.getPerformanceTier(record.performance_level, record.predicted_score);

    const labelEl = document.getElementById("selectedLabel");
    const tsEl = document.getElementById("selectedTimestamp");
    const badgeEl = document.getElementById("selectedBadge");
    const scoreEl = document.getElementById("selectedScore");
    const progressEl = document.getElementById("selectedProgressBar");
    const noteEl = document.getElementById("selectedNote");
    const gridEl = document.getElementById("inputDetailsGrid");

    if (labelEl) labelEl.textContent = isLatest ? "Latest Prediction" : "Selected Prediction Record";
    if (tsEl) tsEl.textContent = si.formatDateTime(record.timestamp);
    if (badgeEl) {
      badgeEl.innerHTML = `<span class="si-perf-badge ${tier.badgeClass}"><i class="bi ${tier.icon}"></i> ${si.escapeHtml(tier.label)}</span>`;
    }
    if (scoreEl) scoreEl.textContent = Number(record.predicted_score).toFixed(2);
    if (noteEl) noteEl.textContent = record.note || "This is an estimate, not a guaranteed result.";

    if (progressEl) {
      const clamped = Math.max(0, Math.min(100, Number(record.predicted_score)));
      progressEl.className = `si-progress-fill ${tier.progressClass}`;
      progressEl.style.width = "0%";
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          progressEl.style.width = `${clamped}%`;
        });
      });
    }

    if (gridEl) {
      const inputs = record.inputs;
      const cards = [
        { label: "Attendance", value: `${inputs.attendance}%`, sub: "Range: 0–100%", icon: "bi-calendar-check", iconBg: "si-icon-teal" },
        { label: "Daily Study Hours", value: `${inputs.study_hours} hrs`, sub: "Range: 0–24 hrs/day", icon: "bi-book", iconBg: "si-icon-navy" },
        { label: "Previous Exam Score", value: `${inputs.previous_score} / 100`, sub: "Range: 0–100 pts", icon: "bi-journal-text", iconBg: "si-icon-amber" },
        { label: "Assignment Score", value: `${inputs.assignment_score} / 100`, sub: "Range: 0–100 pts", icon: "bi-clipboard-check", iconBg: "si-icon-teal" },
        { label: "Daily Sleep Hours", value: `${inputs.sleep_hours} hrs`, sub: "Range: 0–24 hrs/day", icon: "bi-moon-stars", iconBg: "si-icon-navy" },
      ];

      gridEl.innerHTML = cards
        .map(
          (c) => `
            <div class="col-sm-6">
              <div class="p-3 rounded-3 border bg-light d-flex align-items-center gap-3 h-100">
                <span class="si-stat-icon ${c.iconBg}" style="width: 42px; height: 42px; font-size: 1.1rem;">
                  <i class="bi ${c.icon}"></i>
                </span>
                <div>
                  <div class="small text-secondary">${si.escapeHtml(c.label)}</div>
                  <div class="fw-bold fs-6 text-dark tabular-nums">${si.escapeHtml(c.value)}</div>
                  <div class="text-muted" style="font-size: 0.74rem;">${si.escapeHtml(c.sub)}</div>
                </div>
              </div>
            </div>
          `
        )
        .join("");
    }
  }

  function renderChartsForRecord(record, history) {
    if (typeof window.Chart === "undefined") {
      return;
    }

    const inputs = record.inputs;
    const predictedScore = Number(record.predicted_score);
    const si = window.StudentInsight;
    const tier = si.getPerformanceTier(record.performance_level, predictedScore);

    // 1. Academic Metrics & Predicted Score (0-100 scale)
    const academicCanvas = document.getElementById("academicMetricsChart");
    if (academicCanvas) {
      destroyChart("academic");
      charts.academic = new window.Chart(academicCanvas, {
        type: "bar",
        data: {
          labels: ["Attendance (%)", "Previous Score", "Assignment Score", "Predicted Score"],
          datasets: [
            {
              label: "Score / Percentage",
              data: [
                inputs.attendance,
                inputs.previous_score,
                inputs.assignment_score,
                predictedScore,
              ],
              backgroundColor: [
                "rgba(11, 31, 58, 0.85)",
                "rgba(29, 63, 110, 0.85)",
                "rgba(13, 148, 136, 0.82)",
                tier.color,
              ],
              borderRadius: 8,
              maxBarThickness: 56,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${ctx.parsed.y} / 100`,
              },
            },
          },
          scales: {
            y: {
              beginAtZero: true,
              max: 100,
              grid: { color: "rgba(15, 23, 42, 0.06)" },
            },
            x: {
              grid: { display: false },
            },
          },
        },
      });
    }

    // 2. Daily Study & Sleep Hours (0-24 hrs horizontal bar)
    const hoursCanvas = document.getElementById("dailyHoursChart");
    if (hoursCanvas) {
      destroyChart("dailyHours");
      charts.dailyHours = new window.Chart(hoursCanvas, {
        type: "bar",
        data: {
          labels: ["Daily Study Hours", "Daily Sleep Hours"],
          datasets: [
            {
              label: "Hours per day",
              data: [inputs.study_hours, inputs.sleep_hours],
              backgroundColor: ["rgba(13, 148, 136, 0.88)", "rgba(19, 45, 79, 0.88)"],
              borderRadius: 8,
              maxBarThickness: 48,
            },
          ],
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${ctx.parsed.x} hrs / day`,
              },
            },
          },
          scales: {
            x: {
              beginAtZero: true,
              max: 24,
              grid: { color: "rgba(15, 23, 42, 0.06)" },
              title: {
                display: true,
                text: "Hours (0–24)",
                font: { size: 11 },
              },
            },
            y: {
              grid: { display: false },
            },
          },
        },
      });
    }

    // 3. Trend Line Chart across saved predictions (chronological order: oldest -> newest)
    const trendCanvas = document.getElementById("scoreTrendChart");
    if (trendCanvas) {
      destroyChart("trend");
      const chronological = [...history].slice(0, 15).reverse();
      const labels = chronological.map((item, idx) => `#${idx + 1} (${new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })})`);
      const scores = chronological.map((item) => Number(item.predicted_score));

      charts.trend = new window.Chart(trendCanvas, {
        type: "line",
        data: {
          labels,
          datasets: [
            {
              label: "Predicted Score",
              data: scores,
              borderColor: "#0d9488",
              backgroundColor: "rgba(13, 148, 136, 0.14)",
              fill: true,
              tension: 0.3,
              pointRadius: 5,
              pointHoverRadius: 7,
              pointBackgroundColor: "#0b1f3a",
              pointBorderColor: "#ffffff",
              pointBorderWidth: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => ` Predicted Score: ${ctx.parsed.y.toFixed(2)} / 100`,
              },
            },
          },
          scales: {
            y: {
              beginAtZero: true,
              max: 100,
              grid: { color: "rgba(15, 23, 42, 0.06)" },
            },
            x: {
              grid: { display: false },
            },
          },
        },
      });
    }
  }

  function renderHistoryTable(history) {
    const si = window.StudentInsight;
    const tbody = document.getElementById("historyTableBody");
    if (!tbody) return;

    tbody.innerHTML = history
      .map((item) => {
        const tier = si.getPerformanceTier(item.performance_level, item.predicted_score);
        const isSelected = item.id === selectedRecordId;
        return `
          <tr class="si-history-row ${isSelected ? "is-selected" : ""}" data-record-id="${si.escapeHtml(item.id)}" title="Click to inspect this prediction's charts">
            <td class="text-nowrap small text-secondary">${si.escapeHtml(si.formatDateTime(item.timestamp))}</td>
            <td class="tabular-nums">${si.escapeHtml(item.inputs.attendance)}%</td>
            <td class="tabular-nums">${si.escapeHtml(item.inputs.study_hours)}h</td>
            <td class="tabular-nums">${si.escapeHtml(item.inputs.previous_score)}</td>
            <td class="tabular-nums">${si.escapeHtml(item.inputs.assignment_score)}</td>
            <td class="tabular-nums">${si.escapeHtml(item.inputs.sleep_hours)}h</td>
            <td class="fw-bold tabular-nums text-dark">${Number(item.predicted_score).toFixed(2)}</td>
            <td>
              <span class="si-perf-badge ${tier.badgeClass} py-1 px-2 small">${si.escapeHtml(tier.label)}</span>
            </td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll("[data-record-id]").forEach((row) => {
      row.addEventListener("click", () => {
        const id = row.getAttribute("data-record-id");
        const found = history.find((item) => item.id === id);
        if (!found) return;
        selectedRecordId = found.id;
        renderSelectedSummary(found, history[0].id === found.id);
        renderChartsForRecord(found, history);
        renderHistoryTable(history);
      });
    });
  }

  function renderDashboard() {
    const si = window.StudentInsight;
    const history = si.getPredictionHistory();

    const emptyEl = document.getElementById("dashboardEmptyState");
    const contentEl = document.getElementById("dashboardContent");
    const clearBtn = document.getElementById("clearHistoryBtn");

    if (history.length === 0) {
      if (emptyEl) emptyEl.classList.remove("d-none");
      if (contentEl) contentEl.classList.add("d-none");
      if (clearBtn) clearBtn.classList.add("d-none");
      destroyChart("academic");
      destroyChart("dailyHours");
      destroyChart("trend");
      return;
    }

    if (emptyEl) emptyEl.classList.add("d-none");
    if (contentEl) contentEl.classList.remove("d-none");
    if (clearBtn) clearBtn.classList.remove("d-none");

    let activeRecord = history.find((item) => item.id === selectedRecordId);
    if (!activeRecord) {
      activeRecord = history[0];
      selectedRecordId = activeRecord.id;
    }

    renderSelectedSummary(activeRecord, activeRecord.id === history[0].id);
    renderChartsForRecord(activeRecord, history);
    renderHistoryTable(history);
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderDashboard();

    const confirmClearBtn = document.getElementById("confirmClearHistoryBtn");
    if (confirmClearBtn) {
      confirmClearBtn.addEventListener("click", () => {
        selectedRecordId = null;
        window.StudentInsight.clearPredictionHistory();
        renderDashboard();
      });
    }
  });
})();
