/* ==========================================================================
   StudentInsight - Prediction Form Validation, Flask API Integration & Results
   ========================================================================== */

(function () {
  "use strict";

  const FIELD_RULES = {
    attendance: { label: "Attendance percentage", min: 0, max: 100, unit: "%", defaultVal: 85 },
    study_hours: { label: "Daily study hours", min: 0, max: 24, unit: "hrs", defaultVal: 5 },
    previous_score: { label: "Previous exam score", min: 0, max: 100, unit: "pts", defaultVal: 75 },
    assignment_score: { label: "Assignment score", min: 0, max: 100, unit: "pts", defaultVal: 80 },
    sleep_hours: { label: "Daily sleep hours", min: 0, max: 24, unit: "hrs", defaultVal: 7.5 },
  };

  const INPUT_PRESETS = {
    high: { attendance: 92, study_hours: 6.5, previous_score: 86, assignment_score: 90, sleep_hours: 8 },
    average: { attendance: 76, study_hours: 3.5, previous_score: 64, assignment_score: 68, sleep_hours: 7 },
    low: { attendance: 54, study_hours: 1.5, previous_score: 42, assignment_score: 48, sleep_hours: 5 },
  };

  function getElements() {
    return {
      form: document.getElementById("predictionForm"),
      predictBtn: document.getElementById("predictBtn"),
      predictBtnIdle: document.getElementById("predictBtnIdle"),
      predictBtnLoading: document.getElementById("predictBtnLoading"),
      resetBtn: document.getElementById("resetFormBtn"),
      errorAlert: document.getElementById("predictionErrorAlert"),
      placeholder: document.getElementById("resultPlaceholder"),
      resultCard: document.getElementById("resultCard"),
      resultScoreValue: document.getElementById("resultScoreValue"),
      resultBadgeWrap: document.getElementById("resultBadgeWrap"),
      resultTierNote: document.getElementById("resultTierNote"),
      resultProgressBar: document.getElementById("resultProgressBar"),
      resultInputsSummary: document.getElementById("resultInputsSummary"),
      resultSuggestions: document.getElementById("resultSuggestions"),
      resultDisclaimer: document.getElementById("resultDisclaimer"),
      predictAnotherBtn: document.getElementById("predictAnotherBtn"),
    };
  }

  function showFormError(message, title = "Prediction Error") {
    const { errorAlert } = getElements();
    if (!errorAlert) return;

    errorAlert.className = "alert alert-danger border-0 shadow-sm d-flex align-items-start gap-2 rounded-3 mb-3";
    errorAlert.innerHTML = `
      <i class="bi bi-exclamation-octagon-fill fs-5 mt-1"></i>
      <div>
        <strong class="d-block">${window.StudentInsight.escapeHtml(title)}</strong>
        <span class="small">${window.StudentInsight.escapeHtml(message)}</span>
      </div>
    `;
  }

  function clearFormError() {
    const { errorAlert } = getElements();
    if (!errorAlert) return;
    errorAlert.className = "d-none mb-3";
    errorAlert.innerHTML = "";
  }

  function setFieldError(field, message) {
    const input = document.getElementById(field);
    const errorEl = document.getElementById(`${field}Error`);
    const wrapper = document.querySelector(`[data-field-wrapper="${field}"]`);

    if (message) {
      if (input) input.classList.add("is-invalid");
      if (wrapper) wrapper.classList.add("has-error");
      if (errorEl) {
        errorEl.textContent = message;
        errorEl.classList.remove("d-none");
      }
    } else {
      if (input) input.classList.remove("is-invalid");
      if (wrapper) wrapper.classList.remove("has-error");
      if (errorEl) {
        errorEl.textContent = "";
        errorEl.classList.add("d-none");
      }
    }
  }

  function validateField(field) {
    const rule = FIELD_RULES[field];
    const input = document.getElementById(field);
    if (!input || !rule) return { valid: false, value: null };

    const raw = input.value.trim();
    if (raw === "") {
      setFieldError(field, `${rule.label} is required.`);
      return { valid: false, value: null };
    }

    const num = Number(raw);
    if (!Number.isFinite(num)) {
      setFieldError(field, `${rule.label} must be a valid number.`);
      return { valid: false, value: null };
    }

    if (num < rule.min || num > rule.max) {
      setFieldError(field, `${rule.label} must be between ${rule.min} and ${rule.max}.`);
      return { valid: false, value: null };
    }

    setFieldError(field, "");
    return { valid: true, value: num };
  }

  function validateAllFields() {
    const values = {};
    let allValid = true;

    Object.keys(FIELD_RULES).forEach((field) => {
      const result = validateField(field);
      if (!result.valid) {
        allValid = false;
      } else {
        values[field] = result.value;
      }
    });

    return { allValid, values };
  }

  function setLoading(isLoading) {
    const { predictBtn, predictBtnIdle, predictBtnLoading } = getElements();
    if (!predictBtn) return;

    predictBtn.disabled = isLoading;
    if (predictBtnIdle) predictBtnIdle.classList.toggle("d-none", isLoading);
    if (predictBtnLoading) predictBtnLoading.classList.toggle("d-none", !isLoading);
  }

  function syncSliderAndInput(field) {
    const input = document.getElementById(field);
    const range = document.getElementById(`${field}Range`);
    if (!input || !range) return;

    range.addEventListener("input", () => {
      input.value = range.value;
      validateField(field);
    });

    input.addEventListener("input", () => {
      const val = Number(input.value);
      const rule = FIELD_RULES[field];
      if (Number.isFinite(val) && val >= rule.min && val <= rule.max) {
        range.value = String(val);
      }
      validateField(field);
    });
  }

  function applyInputValues(valuesObj) {
    Object.keys(FIELD_RULES).forEach((field) => {
      const input = document.getElementById(field);
      const range = document.getElementById(`${field}Range`);
      const val = valuesObj[field];
      if (input && val !== undefined) input.value = String(val);
      if (range && val !== undefined) range.value = String(val);
      setFieldError(field, "");
    });
    clearFormError();
  }

  function renderPredictionResult(inputs, apiData) {
    const si = window.StudentInsight;
    const els = getElements();
    const score = Number(apiData.predicted_score);
    const level = String(apiData.performance_level || "");
    const note = String(apiData.note || "This is an estimate, not a guaranteed result.");
    const tier = si.getPerformanceTier(level, score);

    if (els.placeholder) els.placeholder.classList.add("d-none");
    if (els.resultCard) {
      els.resultCard.classList.remove("d-none");
      els.resultCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    els.resultScoreValue.textContent = score.toFixed(2);
    els.resultBadgeWrap.innerHTML = `
      <span class="si-perf-badge ${tier.badgeClass}">
        <i class="bi ${tier.icon}"></i> ${si.escapeHtml(tier.label)}
      </span>
    `;
    els.resultTierNote.textContent = tier.description;

    // Animate progress bar cleanly from 0 to score%
    const clampedScore = Math.max(0, Math.min(100, score));
    els.resultProgressBar.className = `si-progress-fill ${tier.progressClass}`;
    els.resultProgressBar.style.width = "0%";
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        els.resultProgressBar.style.width = `${clampedScore}%`;
      });
    });

    // Render submitted inputs snapshot
    const metrics = [
      { label: "Attendance", val: `${inputs.attendance}%`, icon: "bi-calendar-check" },
      { label: "Study Hours", val: `${inputs.study_hours} hrs`, icon: "bi-book" },
      { label: "Prev Score", val: `${inputs.previous_score}`, icon: "bi-journal-text" },
      { label: "Assignment", val: `${inputs.assignment_score}`, icon: "bi-clipboard-check" },
      { label: "Sleep Hours", val: `${inputs.sleep_hours} hrs`, icon: "bi-moon-stars" },
    ];

    els.resultInputsSummary.innerHTML = metrics
      .map(
        (m) => `
          <div class="col-6 col-sm-4">
            <div class="p-2 rounded-3 border bg-light">
              <div class="small text-muted"><i class="bi ${m.icon} me-1"></i>${si.escapeHtml(m.label)}</div>
              <div class="fw-bold text-dark tabular-nums">${si.escapeHtml(m.val)}</div>
            </div>
          </div>
        `
      )
      .join("");

    // Render personalized study suggestions
    const suggestions = si.buildStudySuggestions(inputs, score, level);
    els.resultSuggestions.innerHTML = suggestions
      .map(
        (item) => `
          <div class="p-3 rounded-3 border bg-white d-flex align-items-start gap-3">
            <span class="si-stat-icon si-icon-teal" style="width: 38px; height: 38px; font-size: 1rem;">
              <i class="bi ${item.icon}"></i>
            </span>
            <div>
              <div class="fw-semibold small text-dark">${si.escapeHtml(item.title)}</div>
              <div class="small text-secondary">${si.escapeHtml(item.detail)}</div>
            </div>
          </div>
        `
      )
      .join("");

    els.resultDisclaimer.textContent = note;
  }

  async function submitPrediction(event) {
    event.preventDefault();
    clearFormError();

    const { allValid, values } = validateAllFields();
    if (!allValid) {
      showFormError("Please fix the highlighted input fields before submitting.", "Validation Failed");
      return;
    }

    const si = window.StudentInsight;
    setLoading(true);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch(`${si.API_BASE_URL}/predict`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(values),
        signal: controller.signal,
      });

      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (response.status === 401) {
        await window.SIAuth.logout();
        location.href = "login.html?next=prediction.html";
        return;
      }

      if (!response.ok) {
        if (response.status === 503) {
          const msg = (data && data.error) || "ML model not trained yet. Run 'python train_model.py' first.";
          showFormError(msg, "Model Not Trained (HTTP 503)");
        } else {
          const msg = (data && data.error) || `Backend returned HTTP ${response.status}.`;
          showFormError(msg, "API Request Rejected");
        }
        si.refreshHealthStatus();
        return;
      }

      if (!data || typeof data.predicted_score !== "number" || !data.performance_level) {
        showFormError("Unexpected response format received from Flask API.", "Invalid API Response");
        return;
      }

      // Persist real prediction to localStorage and increment session counter
      si.incrementSessionPredictionCount();
      si.savePredictionRecord({
        inputs: values,
        predicted_score: data.predicted_score,
        performance_level: data.performance_level,
        note: data.note,
      });

      renderPredictionResult(values, data);
      si.refreshHealthStatus();
    } catch (err) {
      if (err && err.name === "AbortError") {
        showFormError("The prediction request timed out. Please try again.", "Request Timeout");
      } else {
        showFormError(
          "Could not connect to the server. Please try again in a minute.",
          "Backend Connection Error"
        );
      }
      si.refreshHealthStatus();
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const els = getElements();

    Object.keys(FIELD_RULES).forEach((field) => syncSliderAndInput(field));

    if (els.form) {
      els.form.addEventListener("submit", submitPrediction);
    }

    if (els.resetBtn) {
      els.resetBtn.addEventListener("click", () => {
        const defaults = {};
        Object.keys(FIELD_RULES).forEach((k) => {
          defaults[k] = FIELD_RULES[k].defaultVal;
        });
        applyInputValues(defaults);
      });
    }

    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-preset");
        if (INPUT_PRESETS[key]) {
          applyInputValues(INPUT_PRESETS[key]);
        }
      });
    });

    if (els.predictAnotherBtn) {
      els.predictAnotherBtn.addEventListener("click", () => {
        const firstInput = document.getElementById("attendance");
        if (firstInput) {
          firstInput.focus();
          firstInput.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
    }
  });
})();
