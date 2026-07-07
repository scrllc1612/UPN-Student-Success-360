(() => {
  "use strict";

  const SUPABASE_URL = "https://cjffdfvxknwtvphatbod.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_0Npu7VdDf_UoghB2_SDmiQ_nXG6FH-a";
  const APP_PREFERENCES_ID = "default";
  const ALERT_TYPES = ["satisfaction", "participation", "health", "risk", "comments"];
  const COLORS = {
    gold: "#fbbc35",
    magenta: "#ef40da",
    purple: "#930cf5",
    blue: "#20bbfa",
    muted: "#a0a0a0",
    grid: "rgba(160,160,160,.12)"
  };

  const MODULES = {
    dashboard: ["Dashboard ejecutivo", "Vista general"],
    students: ["Gestión de estudiantes", "Directorio estudiantil"],
    profile: ["Perfil 360°", "Ficha ejecutiva"],
    health: ["Student Health Score", "Salud estudiantil"],
    risk: ["Riesgo de deserción", "Intervención temprana"],
    alerts: ["Centro de alertas", "Seguimiento operativo"],
    insights: ["Insights automáticos", "Inteligencia institucional"],
    segments: ["Segmentación inteligente", "Audiencias dinámicas"],
    empathy: ["Mapa de empatía", "Comprensión estudiantil"],
    journey: ["Journey del estudiante", "Historia de interacciones"],
    import: ["Importación y exportación", "Gestión de datos"],
    formshare: ["Formulario estudiantil / QR", "Captación de respuestas"],
    simulator: ["Simulador de decisiones", "Planeamiento estratégico"]
  };

  const CYCLE_ORDER = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
  const NEGATIVE_WORDS = [
    "malo", "mala", "difícil", "dificil", "problema", "caro", "cara", "insatisfecho",
    "insatisfecha", "abandonar", "retirar", "pésimo", "pesimo", "estrés", "estres",
    "ansiedad", "cansado", "cansada", "deuda", "desmotivado", "desmotivada", "queja"
  ];
  const REQUIRED_IMPORT_FIELDS = ["code", "name", "lastName", "career", "cycle", "modality", "satisfaction", "participation"];
  const FIELD_ALIASES = {
    code: ["codigo", "código", "codigo de estudiante", "código de estudiante", "cod", "student code", "1. Código"],
    name: ["nombre", "nombres", "2. Nombres"],
    lastName: ["apellidos", "apellido", "3. Apellidos"],
    career: ["carrera", "programa", "programa academico", "programa académico", "4. Carrera"],
    cycle: ["ciclo", "semestre", "5. Ciclo actual"],
    modality: ["modalidad", "6. Modalidad de estudios"],
    work: ["situacion laboral", "situación laboral", "trabajo", "7. ¿Actualmente trabajas?"],
    satisfaction: ["satisfaccion", "satisfacción", "satisfaccion (1-10)", "satisfacción (1-10)", "10. ¿Qué tan satisfecho estás con tu experiencia en la UPN?"],
    participation: ["participacion", "participación", "11. ¿Cómo calificarías tu nivel de participación en clases y actividades?"],
    need: ["necesidad principal", "necesidad", "12. ¿Cuál es tu principal necesidad como estudiante UPN?"],
    pain: ["dolor principal", "dolor", "13. ¿Cuál es tu mayor dificultad o frustración en la universidad?"],
    channel: ["canal preferido", "canal", "14. ¿Por qué canal prefieres que la universidad te contacte?"],
    email: ["correo", "email", "correo electronico", "8. Correo electrónico"],
    phone: ["telefono", "teléfono", "9. Número de teléfono / WhatsApp"],
    comments: ["comentarios", "comentario", "observaciones", "15. ¿Tienes algún comentario, sugerencia o situación que quieras compartir con nosotros?"]
  };

  const SEGMENTS = [
    { id: "ambassadors", name: "Embajadores UPN", icon: "🏆", color: COLORS.gold, description: "Experiencia sobresaliente y alto potencial de recomendación." },
    { id: "satisfied", name: "Alta satisfacción", icon: "✓", color: COLORS.blue, description: "Estudiantes con satisfacción superior a 8." },
    { id: "atRisk", name: "En riesgo", icon: "⚠", color: COLORS.magenta, description: "Requieren una intervención de retención prioritaria." },
    { id: "workers", name: "Estudiantes trabajadores", icon: "▣", color: COLORS.purple, description: "Compatibilizan sus estudios con trabajo a tiempo completo." },
    { id: "lowParticipation", name: "Baja participación", icon: "↘", color: COLORS.gold, description: "Presentan baja interacción con la experiencia académica." },
    { id: "followUp", name: "Necesitan seguimiento", icon: "◎", color: COLORS.blue, description: "Tienen alertas activas pendientes de atención." },
    { id: "dropout", name: "Potenciales desertores", icon: "!", color: COLORS.magenta, description: "Riesgo alto y Health Score por debajo de 40." }
  ];

  const state = {
    students: [],
    alertStatus: {},
    scenarios: [],
    currentModule: "dashboard",
    selectedStudentId: null,
    profileTab: "academic",
    studentFilters: { search: "", career: "", cycle: "", modality: "", risk: "", segment: "" },
    alertFilters: { search: "", priority: "", status: "", career: "" },
    sort: { key: "name", direction: "asc" },
    importPreview: null,
    publicSuccessStudent: null,
    simulator: { pension: 0, tutoring: 0, scholarships: 0, campaign: "Ninguna", psychological: "No" },
    theme: "dark",
    charts: {},
    isSyncing: false,
    syncError: null
  };

  const elements = {
    main: document.getElementById("mainContent"),
    moduleTitle: document.getElementById("moduleTitle"),
    moduleEyebrow: document.getElementById("moduleEyebrow"),
    sidebar: document.getElementById("sidebar"),
    overlay: document.getElementById("sidebarOverlay"),
    studentModal: document.getElementById("studentModal"),
    detailModal: document.getElementById("detailModal"),
    studentForm: document.getElementById("studentForm"),
    toastRegion: document.getElementById("toastRegion"),
    publicPortal: document.getElementById("publicPortal"),
    publicContent: document.getElementById("publicContent"),
    adminApp: document.getElementById("adminApp")
  };

  async function init() {
    setCurrentDate();
    bindGlobalEvents();
    applyTheme(state.theme);
    await syncStateFromSupabase();
    applyTheme(state.theme);
    updateAlertBadges();
    await applyRoute();
    window.setTimeout(() => document.getElementById("appLoader").classList.add("hidden"), 1500);
  }

  function bindGlobalEvents() {
    document.querySelectorAll(".nav-item[data-module]").forEach((button) => {
      button.addEventListener("click", () => navigate(button.dataset.module));
    });
    document.querySelectorAll("[data-public-route]").forEach((button) => {
      button.addEventListener("click", () => goToRoute(button.dataset.publicRoute));
    });
    document.getElementById("menuButton").addEventListener("click", openSidebar);
    document.getElementById("sidebarClose").addEventListener("click", closeSidebar);
    elements.overlay.addEventListener("click", closeSidebar);
    document.getElementById("themeToggle").addEventListener("click", toggleTheme);
    document.getElementById("publicThemeToggle").addEventListener("click", toggleTheme);
    document.getElementById("quickAddButton").addEventListener("click", () => openStudentModal());
    document.getElementById("notificationButton").addEventListener("click", () => navigate("alerts"));
    elements.studentForm.addEventListener("submit", handleStudentSubmit);

    document.querySelectorAll("[data-close-modal]").forEach((button) => {
      button.addEventListener("click", () => closeModal(button.dataset.closeModal));
    });
    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (event) => {
        if (event.target === backdrop) closeModal(backdrop.id);
      });
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeModal("studentModal");
        closeModal("detailModal");
        closeSidebar();
      }
    });

    elements.main.addEventListener("click", handleMainClick);
    elements.main.addEventListener("input", handleMainInput);
    elements.main.addEventListener("change", handleMainChange);
    elements.main.addEventListener("dragover", handleDragOver);
    elements.main.addEventListener("dragleave", handleDragLeave);
    elements.main.addEventListener("drop", handleDrop);
    elements.publicContent.addEventListener("click", handlePublicClick);
    elements.publicContent.addEventListener("submit", handlePublicSubmit);
    window.addEventListener("hashchange", applyRoute);
    window.addEventListener("focus", () => syncStateFromSupabase({ renderAdmin: true, silent: true }));
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) syncStateFromSupabase({ renderAdmin: true, silent: true });
    });
  }

  async function loadState() {
    const [students, alertStatus, scenarios, preferences] = await Promise.all([
      fetchStudents(),
      fetchAlertStatus(),
      fetchScenarios(),
      fetchAppPreferences()
    ]);

    state.students = students.map(normalizeStudent);
    state.alertStatus = alertStatus;
    state.scenarios = scenarios;
    state.theme = preferences?.theme || state.theme || "dark";
    state.simulator = { ...state.simulator, ...(preferences?.simulator_defaults || preferences?.simulatorDefaults || {}) };
    state.selectedStudentId = preferences?.selected_student_id || preferences?.selectedStudentId || state.selectedStudentId || state.students[0]?.id || null;
    if (state.selectedStudentId && !state.students.some((student) => student.id === state.selectedStudentId)) {
      state.selectedStudentId = state.students[0]?.id || null;
    }
    recalculateAll();
  }

  async function saveState() {
    await saveAppPreferences({
      selected_student_id: state.selectedStudentId,
      theme: state.theme,
      current_module: state.currentModule,
      simulator_defaults: state.simulator,
      saved_at: new Date().toISOString()
    });
  }

  async function syncStateFromSupabase({ renderAdmin = false, silent = false } = {}) {
    const previousSignature = getDataSignature();
    state.isSyncing = true;
    try {
      await loadState();
      updateAlertBadges();
      state.syncError = null;
      const changed = previousSignature !== getDataSignature();
      if (renderAdmin && changed && !elements.adminApp.hidden) renderCurrentModule(false);
      return true;
    } catch (error) {
      state.syncError = error;
      console.error("No se pudo sincronizar con Supabase.", error);
      if (!silent) showToast("Conexión Supabase pendiente", supabaseErrorMessage(error), "error");
      return false;
    } finally {
      state.isSyncing = false;
    }
  }

  function getDataSignature() {
    return JSON.stringify({
      students: state.students.map((student) => [student.id, student.code, student.updatedAt, student.healthScore, student.risk]),
      alertStatus: state.alertStatus,
      scenarios: state.scenarios.map((scenario) => [scenario.id, scenario.createdAt]),
      selectedStudentId: state.selectedStudentId,
      theme: state.theme
    });
  }

  function ensureSupabaseConfigured() {
    if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || SUPABASE_PUBLISHABLE_KEY.includes("...")) {
      throw new Error("Falta pegar la Publishable Key completa de Supabase en app.js.");
    }
  }

  async function supabaseRequest(path, options = {}) {
    ensureSupabaseConfigured();
    const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      method: options.method || "GET",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
        "Content-Type": "application/json",
        ...options.headers,
        "Accept-Profile": "public",
        "Content-Profile": "public"
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    });
    const text = await response.text();
    const payload = text ? safeJsonParse(text) : null;
    if (!response.ok) {
      const error = new Error(payload?.message || payload?.hint || text || "Supabase rechazó la solicitud.");
      error.status = response.status;
      error.code = payload?.code;
      error.details = payload?.details;
      throw error;
    }
    return payload;
  }

  async function fetchStudents() {
    const rows = await supabaseRequest("app_students?select=*");
    return Array.isArray(rows) ? rows.map(dbStudentToState) : [];
  }

  async function fetchAlertStatus() {
    const rows = await supabaseRequest("app_alert_status?select=*");
    return rows?.[0]?.alertStatus || {};
  }

  async function fetchScenarios() {
    const rows = await supabaseRequest("app_scenarios?select=*");
    return Array.isArray(rows) ? rows.map(dbScenarioToState) : [];
  }

  async function fetchAppPreferences() {
    const rows = await supabaseRequest(`app_preferences?select=*&id=eq.${encodeURIComponent(APP_PREFERENCES_ID)}`);
    if (rows?.[0]) return rows[0];
    await saveAppPreferences({ id: APP_PREFERENCES_ID });
    return { id: APP_PREFERENCES_ID, theme: state.theme };
  }

  async function saveAppPreferences(preferences = {}) {
    const rows = await supabaseRequest("app_preferences?on_conflict=id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: [{ id: APP_PREFERENCES_ID, ...preferences }]
    });
    return rows?.[0] || null;
  }

  async function insertStudentRecord(student, source = "manual") {
    await supabaseRequest("students", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: [studentToDbRow(student, source)]
    });
    await insertJourneyEvents(student.id, student.journey || []);
    return student;
  }

  async function updateStudentRecord(student) {
    await supabaseRequest(`students?id=eq.${encodeURIComponent(student.id)}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: studentToDbRow(student)
    });
    return student;
  }

  async function deleteStudentRecord(id) {
    await supabaseRequest(`students?id=eq.${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" }
    });
  }

  async function insertJourneyEvents(studentId, events) {
    const rows = events.map((event) => journeyEventToDbRow(studentId, event));
    if (!rows.length) return;
    await supabaseRequest("student_journey_events", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: rows
    });
  }

  async function insertJourneyEventsForStudents(students) {
    const rows = students.flatMap((student) => (student.journey || []).map((event) => journeyEventToDbRow(student.id, event)));
    if (!rows.length) return;
    await supabaseRequest("student_journey_events", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: rows
    });
  }

  async function upsertAlertStatus(alertId, status) {
    const parsed = parseAlertId(alertId);
    if (!parsed) return;
    const attendedAt = status === "Atendida" ? new Date().toISOString() : null;
    state.alertStatus[alertId] = status;
    await supabaseRequest("student_alert_statuses?on_conflict=student_id,alert_type", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: [{
        student_id: parsed.studentId,
        alert_type: parsed.alertType,
        status,
        attended_at: attendedAt
      }]
    });
  }

  async function insertScenarioRecord(scenario) {
    await supabaseRequest("simulation_scenarios", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: [scenarioToDbRow(scenario)]
    });
  }

  async function deleteScenarioRecord(id) {
    await supabaseRequest(`simulation_scenarios?id=eq.${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" }
    });
  }

  function dbStudentToState(row) {
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      lastName: row.lastName ?? row.last_name,
      career: row.career,
      cycle: row.cycle,
      modality: row.modality,
      work: row.work ?? row.work_status,
      satisfaction: row.satisfaction,
      participation: row.participation,
      need: row.need,
      pain: row.pain,
      channel: row.channel,
      email: row.email,
      phone: row.phone,
      comments: row.comments,
      healthScore: row.healthScore ?? row.health_score,
      risk: row.risk,
      createdAt: row.createdAt ?? row.created_at,
      updatedAt: row.updatedAt ?? row.updated_at,
      journey: normalizeJourneyEvents(row.journey)
    };
  }

  function studentToDbRow(student, source = student.source || "manual") {
    return {
      id: student.id,
      code: normalizeStudentCode(student.code),
      name: student.name,
      last_name: student.lastName,
      career: student.career,
      cycle: student.cycle,
      modality: student.modality,
      work_status: student.work,
      satisfaction: Number(student.satisfaction) || 1,
      participation: student.participation,
      need: student.need,
      pain: student.pain,
      channel: student.channel,
      email: student.email || "",
      phone: student.phone || "",
      comments: student.comments || "",
      source,
      created_at: student.createdAt,
      updated_at: student.updatedAt
    };
  }

  function normalizeJourneyEvents(events) {
    if (!Array.isArray(events)) return [];
    return events.map((event) => ({
      id: event.id || createId(),
      date: event.date || event.event_date || event.created_at || new Date().toISOString(),
      type: event.type || event.event_type || "registro",
      title: event.title || "Evento registrado",
      description: event.description || ""
    }));
  }

  function journeyEventToDbRow(studentId, event) {
    return {
      id: event.id || createId(),
      student_id: studentId,
      event_date: event.date || new Date().toISOString(),
      event_type: event.type || "registro",
      title: event.title || "Evento registrado",
      description: event.description || ""
    };
  }

  function dbScenarioToState(row) {
    const controls = row.controls || {
      pension: row.pension,
      tutoring: row.tutoring,
      scholarships: row.scholarships,
      campaign: row.campaign,
      psychological: row.psychological
    };
    const projection = row.projection || {
      baseRate: row.base_rate,
      dropoutRate: row.dropout_rate,
      recovered: row.recovered,
      cost: row.cost,
      roi: row.roi
    };
    return {
      id: row.id,
      createdAt: row.createdAt || row.created_at || new Date().toISOString(),
      controls: {
        pension: Number(controls.pension || 0),
        tutoring: Number(controls.tutoring || 0),
        scholarships: Number(controls.scholarships || 0),
        campaign: controls.campaign || "Ninguna",
        psychological: controls.psychological || "No"
      },
      projection: {
        baseRate: Number(projection.baseRate ?? projection.base_rate ?? 0),
        dropoutRate: Number(projection.dropoutRate ?? projection.dropout_rate ?? 0),
        recovered: Number(projection.recovered || 0),
        cost: Number(projection.cost || 0),
        roi: Number(projection.roi || 0)
      }
    };
  }

  function scenarioToDbRow(scenario) {
    return {
      id: scenario.id,
      created_at: scenario.createdAt,
      pension: scenario.controls.pension,
      tutoring: scenario.controls.tutoring,
      scholarships: scenario.controls.scholarships,
      campaign: scenario.controls.campaign,
      psychological: scenario.controls.psychological,
      base_rate: scenario.projection.baseRate,
      dropout_rate: scenario.projection.dropoutRate,
      recovered: scenario.projection.recovered,
      cost: scenario.projection.cost,
      roi: scenario.projection.roi
    };
  }

  function parseAlertId(id) {
    const alertType = ALERT_TYPES.find((type) => id.endsWith(`-${type}`));
    if (!alertType) return null;
    return {
      alertType,
      studentId: id.slice(0, -(alertType.length + 1))
    };
  }

  function isDuplicateError(error) {
    return error?.code === "23505" || String(error?.message || "").toLowerCase().includes("duplicate");
  }

  function supabaseErrorMessage(error) {
    if (!SUPABASE_PUBLISHABLE_KEY || SUPABASE_PUBLISHABLE_KEY.includes("...")) {
      return "Pega la Publishable Key completa en app.js.";
    }
    if (error?.status === 401 || error?.status === 403) {
      return "Revisa permisos RLS o la Publishable Key.";
    }
    return error?.message || "Verifica la conexión y permisos de Supabase.";
  }

  function safeJsonParse(text) {
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  function normalizeStudent(student) {
    const now = new Date().toISOString();
    return {
      id: student.id || createId(),
      code: normalizeStudentCode(student.code),
      name: String(student.name || "").trim(),
      lastName: String(student.lastName || "").trim(),
      career: String(student.career || "Sin carrera").trim(),
      cycle: normalizeCycle(student.cycle),
      modality: String(student.modality || "Presencial").trim(),
      work: normalizeWorkStatus(student.work),
      satisfaction: clamp(Number(student.satisfaction) || 1, 1, 10),
      participation: normalizeParticipation(student.participation),
      need: String(student.need || "Orientación académica").trim(),
      pain: String(student.pain || "No especificado").trim(),
      channel: String(student.channel || "WhatsApp").trim(),
      email: String(student.email || "").trim(),
      phone: String(student.phone || "").trim(),
      comments: String(student.comments || "").trim(),
      createdAt: student.createdAt || now,
      updatedAt: student.updatedAt || now,
      journey: Array.isArray(student.journey) && student.journey.length
        ? normalizeJourneyEvents(student.journey)
        : [{ id: createId(), date: now, type: "registro", title: "Registro en el sistema", description: "El estudiante fue incorporado a Student Success 360." }],
      healthScore: Number.isFinite(Number(student.healthScore)) ? Number(student.healthScore) : 0,
      risk: student.risk || "Bajo"
    };
  }

  function normalizeCycle(value) {
    const raw = String(value || "I").trim().toUpperCase();
    const numeric = Number(raw);
    if (numeric >= 1 && numeric <= 10) return CYCLE_ORDER[numeric - 1];
    return CYCLE_ORDER.includes(raw) ? raw : "I";
  }

  function normalizeParticipation(value) {
    const normalized = stripAccents(String(value || "Media")).toLowerCase();
    if (normalized.includes("baj")) return "Baja";
    if (normalized.includes("alt")) return "Alta";
    return "Media";
  }

  function normalizeStudentCode(value) {
    return String(value || "")
      .trim()
      .split("@")[0]
      .replace(/\s+/g, "")
      .toUpperCase();
  }

  function normalizeWorkStatus(value) {
    const original = String(value || "No trabaja").trim();
    const normalized = stripAccents(original).toLowerCase();
    if (normalized.includes("no trabajo") || normalized.includes("no trabaja")) return "No trabaja";
    if (normalized.includes("medio tiempo") || normalized.includes("tiempo parcial") || normalized.includes("menos de 6")) return "Tiempo parcial";
    if (normalized.includes("tiempo completo") || normalized.includes("mas de 6")) return "Tiempo completo";
    if (normalized.includes("emprend")) return "Emprendimiento propio";
    return original;
  }

  function recalculateAll() {
    state.students = state.students.map((student) => {
      const healthScore = calculateHealthScore(student);
      const risk = calculateRisk(student, healthScore);
      return { ...student, healthScore, risk };
    });
    if (!state.selectedStudentId && state.students.length) state.selectedStudentId = state.students[0].id;
  }

  function calculateHealthScore(student) {
    const satisfactionScore = clamp(student.satisfaction, 1, 10) * 10;
    const participationScore = { Alta: 100, Media: 65, Baja: 25 }[student.participation] || 65;
    const workScore = {
      "No trabaja": 100,
      "Tiempo parcial": 75,
      "Emprendimiento propio": 70,
      "Tiempo completo": 40
    }[student.work] || 70;
    const indicatorCount = [
      student.satisfaction < 5,
      student.participation === "Baja",
      student.work === "Tiempo completo",
      hasNegativeComments(student)
    ].filter(Boolean).length;
    const alertScore = Math.max(15, 100 - indicatorCount * 24);
    const commentScore = hasNegativeComments(student) ? 25 : 100;
    return Math.round(
      satisfactionScore * 0.35 +
      participationScore * 0.25 +
      workScore * 0.20 +
      alertScore * 0.10 +
      commentScore * 0.10
    );
  }

  function calculateRisk(student, healthScore) {
    let points = 0;
    if (student.satisfaction < 5) points += 4;
    else if (student.satisfaction < 7) points += 1;
    if (student.participation === "Baja") points += 2;
    if (student.work === "Tiempo completo") points += 2;
    if (hasNegativeComments(student)) points += 2;
    if (healthScore < 50) points += 3;
    else if (healthScore < 65) points += 1;
    if (points >= 6 || student.satisfaction < 4) return "Alto";
    if (points >= 3) return "Medio";
    return "Bajo";
  }

  function getAlerts(student) {
    const alerts = [];
    const add = (type, reason, priority, action) => {
      const id = `${student.id}-${type}`;
      alerts.push({
        id,
        studentId: student.id,
        date: student.updatedAt || student.createdAt,
        priority,
        reason,
        action,
        status: state.alertStatus[id] || "Pendiente"
      });
    };
    if (student.satisfaction < 5) add("satisfaction", `Satisfacción crítica (${student.satisfaction}/10)`, "Alta", "Reunión con coordinación académica");
    if (student.participation === "Baja") add("participation", "Participación académica baja", "Media", "Seguimiento en plataforma virtual");
    if (student.healthScore < 50) add("health", `Health Score en zona de riesgo (${student.healthScore})`, "Alta", "Activar intervención integral");
    if (student.risk === "Alto") add("risk", "Riesgo alto de deserción detectado", "Alta", "Contacto directo esta semana");
    if (hasNegativeComments(student)) add("comments", "Se detectaron comentarios negativos", "Media", "Seguimiento psicológico preventivo");
    return alerts;
  }

  function getAllAlerts() {
    return state.students
      .flatMap((student) => getAlerts(student).map((alert) => ({ ...alert, student })))
      .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority) || new Date(b.date) - new Date(a.date));
  }

  function getStudentSegments(student) {
    const alertsPending = getAlerts(student).some((alert) => alert.status === "Pendiente");
    const ids = [];
    if (student.healthScore > 85) ids.push("ambassadors");
    if (student.satisfaction > 8) ids.push("satisfied");
    if (student.risk === "Medio" || student.risk === "Alto") ids.push("atRisk");
    if (student.work === "Tiempo completo") ids.push("workers");
    if (student.participation === "Baja") ids.push("lowParticipation");
    if (alertsPending) ids.push("followUp");
    if (student.risk === "Alto" && student.healthScore < 40) ids.push("dropout");
    return ids.length ? ids : ["satisfied"];
  }

  function getPrimarySegment(student) {
    const priority = ["dropout", "followUp", "atRisk", "ambassadors", "workers", "lowParticipation", "satisfied"];
    const ids = getStudentSegments(student);
    const id = priority.find((item) => ids.includes(item)) || ids[0];
    return SEGMENTS.find((segment) => segment.id === id);
  }

  function getRecommendations(student) {
    const recommendations = [];
    if (student.healthScore < 50) recommendations.push(["Intervención urgente recomendada", "Coordinar un plan de soporte integral dentro de las próximas 48 horas.", COLORS.magenta]);
    if (student.satisfaction < 4) recommendations.push(["Reunión con coordinador académico", "Explorar causas de insatisfacción y acordar compromisos concretos.", COLORS.magenta]);
    if (student.work === "Tiempo completo" && CYCLE_ORDER.indexOf(student.cycle) <= 2) recommendations.push(["Tutoría de adaptación universitaria", "Acompañar la organización del tiempo durante los primeros ciclos.", COLORS.purple]);
    if (student.participation === "Baja") recommendations.push(["Seguimiento de plataforma virtual", "Revisar accesos, entregas y barreras de participación.", COLORS.gold]);
    if (hasNegativeComments(student)) recommendations.push(["Seguimiento psicológico preventivo", "Ofrecer una conversación confidencial y evaluar soporte especializado.", COLORS.blue]);
    if (student.risk === "Alto") recommendations.push(["Contacto directo esta semana", `Usar ${student.channel || "su canal preferido"} para una intervención oportuna.`, COLORS.magenta]);
    if (!recommendations.length) recommendations.push(
      ["Mantener acompañamiento preventivo", "Continuar con puntos de contacto periódicos para sostener su buena experiencia.", COLORS.blue],
      ["Invitar a iniciativas de comunidad", "Promover mentorías, clubes y actividades de liderazgo estudiantil.", COLORS.gold],
      ["Recoger feedback cualitativo", "Documentar qué aspectos de la experiencia generan mayor valor.", COLORS.purple]
    );
    return recommendations.slice(0, 5);
  }

  async function applyRoute() {
    let route = window.location.hash.replace(/^#/, "") || "welcome";
    if (!['welcome', 'student-form', 'admin-login', 'admin'].includes(route)) route = "welcome";

    if (route === "admin" && sessionStorage.getItem("upn-success-360-admin") !== "true") {
      route = "admin-login";
      if (window.location.hash !== "#admin-login") window.location.hash = "admin-login";
    }

    const isAdmin = route === "admin";
    elements.adminApp.hidden = !isAdmin;
    elements.publicPortal.hidden = isAdmin;
    document.body.classList.toggle("public-mode", !isAdmin);

    if (isAdmin) {
      await syncStateFromSupabase({ silent: true });
      renderCurrentModule(false);
      return;
    }
    destroyCharts();
    renderPublicRoute(route);
  }

  function goToRoute(route) {
    const nextHash = `#${route}`;
    if (window.location.hash === nextHash) applyRoute();
    else window.location.hash = nextHash;
  }

  function renderPublicRoute(route) {
    if (route === "student-form") renderStudentPublicForm();
    else if (route === "admin-login") renderAdminLogin();
    else renderWelcome();
    elements.publicContent.scrollTop = 0;
  }

  function renderWelcome() {
    state.publicSuccessStudent = null;
    elements.publicContent.innerHTML = `
      <section class="public-page welcome-layout">
        <div class="welcome-copy">
          <span class="eyebrow">Inteligencia para el éxito estudiantil</span>
          <h1>Tu experiencia importa. <span>Tu futuro también.</span></h1>
          <p>UPN Student Success 360 transforma la voz de cada estudiante en acciones concretas de acompañamiento, bienestar y mejora universitaria.</p>
          <div class="welcome-actions">
            <button class="primary-button" data-public-route="student-form">Soy estudiante <span>→</span></button>
            <button class="secondary-button" data-public-route="admin-login">Soy administrador / desarrollador</button>
          </div>
          <div class="welcome-proof">
            <span>Registro confidencial</span>
            <span>Formulario de 3 minutos</span>
            <span>Soporte personalizado</span>
          </div>
        </div>
        <aside class="welcome-panel">
          <div class="welcome-panel-header"><strong>Elige tu acceso</strong><span>UPN · 2026</span></div>
          <button class="access-card" style="--access-color:${COLORS.gold}" data-public-route="student-form">
            <span class="access-card-icon">◎</span>
            <span class="access-card-copy"><strong>Portal del estudiante</strong><small>Registra tu experiencia y necesidades para recibir mejor acompañamiento.</small></span>
            <span class="access-card-arrow">›</span>
          </button>
          <button class="access-card" style="--access-color:${COLORS.blue}" data-public-route="admin-login">
            <span class="access-card-icon">◇</span>
            <span class="access-card-copy"><strong>Panel administrativo</strong><small>Visualiza indicadores, riesgos, alertas e insights institucionales.</small></span>
            <span class="access-card-arrow">›</span>
          </button>
          <div class="share-note"><span>✦</span><span>Los datos se procesan en Student Success 360 para orientar decisiones de apoyo estudiantil.</span></div>
        </aside>
      </section>
    `;
  }

  function renderAdminLogin() {
    elements.publicContent.innerHTML = `
      <section class="public-page admin-login-layout">
        <div class="admin-login-copy">
          <span class="eyebrow">Acceso institucional</span>
          <h1>Decisiones más humanas, respaldadas por datos.</h1>
          <p>Ingresa al centro de inteligencia estudiantil para monitorear bienestar, anticipar riesgos y coordinar intervenciones oportunas.</p>
        </div>
        <form class="card login-card" id="adminLoginForm">
          <span class="eyebrow">UPN Student Success 360</span>
          <h2>Bienvenido nuevamente</h2>
          <p>Utiliza las credenciales de demostración para acceder al panel.</p>
          <label class="field"><span>Usuario</span><input name="username" autocomplete="username" required placeholder="Ingresa tu usuario"></label>
          <label class="field"><span>Contraseña</span><input name="password" type="password" autocomplete="current-password" required placeholder="Ingresa tu contraseña"></label>
          <p class="form-error" id="adminLoginError" role="alert"></p>
          <button class="primary-button" type="submit">Ingresar al dashboard →</button>
          <div class="demo-credentials"><strong>Credenciales demo</strong><br>Usuario: admin · Contraseña: upn360</div>
        </form>
      </section>
    `;
  }

  function renderStudentPublicForm() {
    if (state.publicSuccessStudent) {
      const student = state.publicSuccessStudent;
      elements.publicContent.innerHTML = `
        <section class="public-page public-success">
          <article class="card public-success-card">
            <div class="success-mark">✓</div>
            <span class="eyebrow">Registro completado</span>
            <h1>Gracias, tus datos fueron registrados correctamente.</h1>
            <p>${escapeHtml(student.name)}, tu información ya forma parte de UPN Student Success 360 y ayudará a brindar un acompañamiento más oportuno.</p>
            <div class="button-row">
              <button class="primary-button" data-action="new-public-response">Registrar otra respuesta</button>
              <button class="secondary-button" data-public-route="welcome">Volver al inicio</button>
            </div>
          </article>
        </section>
      `;
      return;
    }

    elements.publicContent.innerHTML = `
      <section class="public-form-shell">
        <div class="public-form-intro">
          <div>
            <span class="eyebrow">Encuesta de experiencia estudiantil</span>
            <h1>Queremos conocerte mejor</h1>
            <p>Completa este formulario para que la universidad pueda comprender tus necesidades y ofrecerte un acompañamiento más personalizado.</p>
          </div>
          <span class="privacy-chip">● Datos protegidos localmente</span>
        </div>
        <form class="card student-public-form" id="publicStudentForm">
          <section class="form-section">
            <header class="form-section-header"><span class="form-step">01</span><div><h2>Información académica</h2><p>Cuéntanos quién eres y dónde estudias.</p></div></header>
            <div class="public-form-grid">
              <label class="field"><span>Código universitario *</span><input name="code" required maxlength="30" placeholder="Ej. N00123456"></label>
              <label class="field"><span>Nombres *</span><input name="name" required placeholder="Tus nombres"></label>
              <label class="field"><span>Apellidos *</span><input name="lastName" required placeholder="Tus apellidos"></label>
              <label class="field"><span>Carrera *</span><input name="career" required list="careerOptions" placeholder="Carrera profesional"></label>
              <label class="field"><span>Ciclo *</span><select name="cycle" required><option value="">Seleccionar</option>${CYCLE_ORDER.map((cycle) => `<option>${cycle}</option>`).join("")}</select></label>
              <label class="field"><span>Modalidad *</span><select name="modality" required><option value="">Seleccionar</option><option>Presencial</option><option>Semipresencial</option><option>Virtual</option></select></label>
            </div>
          </section>
          <section class="form-section">
            <header class="form-section-header"><span class="form-step">02</span><div><h2>Tu experiencia UPN</h2><p>Estas respuestas nos permiten identificar oportunidades de apoyo.</p></div></header>
            <div class="public-form-grid">
              <label class="field"><span>Situación laboral *</span><select name="work" required><option value="">Seleccionar</option><option>No trabaja</option><option>Tiempo parcial</option><option>Tiempo completo</option><option>Emprendimiento propio</option></select></label>
              <label class="field"><span>Satisfacción (1-10) *</span><select name="satisfaction" required><option value="">Seleccionar</option>${Array.from({ length: 10 }, (_, index) => `<option value="${index + 1}">${index + 1}${index === 0 ? " · Muy baja" : index === 9 ? " · Excelente" : ""}</option>`).join("")}</select></label>
              <label class="field"><span>Participación en clase *</span><select name="participation" required><option value="">Seleccionar</option><option>Alta</option><option>Media</option><option>Baja</option></select></label>
              <label class="field"><span>Necesidad principal</span><input name="need" placeholder="Ej. Flexibilidad de horarios"></label>
              <label class="field"><span>Dolor o dificultad principal</span><input name="pain" placeholder="Ej. Carga académica"></label>
              <label class="field"><span>Canal preferido</span><select name="channel"><option>WhatsApp</option><option>Correo</option><option>Teléfono</option><option>Campus virtual</option><option>Presencialmente</option></select></label>
            </div>
          </section>
          <section class="form-section">
            <header class="form-section-header"><span class="form-step">03</span><div><h2>Contacto y comentarios</h2><p>La información será utilizada únicamente para fines de acompañamiento.</p></div></header>
            <div class="public-form-grid">
              <label class="field"><span>Correo institucional *</span><input name="email" type="email" required placeholder="codigo@upn.pe"></label>
              <label class="field"><span>Teléfono</span><input name="phone" type="tel" placeholder="+51 999 999 999"></label>
              <label class="field field--span-2"><span>Comentario abierto</span><textarea name="comments" rows="4" placeholder="Comparte cualquier comentario, sugerencia o situación que debamos conocer"></textarea></label>
            </div>
          </section>
          <footer class="public-submit-bar">
            <p>Al enviar confirmas que la información proporcionada es correcta.</p>
            <button class="primary-button" type="submit">Enviar mis respuestas →</button>
          </footer>
        </form>
      </section>
    `;
  }

  function handlePublicClick(event) {
    const routeButton = event.target.closest("[data-public-route]");
    if (routeButton) {
      goToRoute(routeButton.dataset.publicRoute);
      return;
    }
    const actionButton = event.target.closest("[data-action]");
    if (actionButton?.dataset.action === "new-public-response") {
      state.publicSuccessStudent = null;
      renderStudentPublicForm();
    }
  }

  function handlePublicSubmit(event) {
    event.preventDefault();
    if (event.target.id === "adminLoginForm") {
      const formData = new FormData(event.target);
      const isValid = formData.get("username") === "admin" && formData.get("password") === "upn360";
      const error = document.getElementById("adminLoginError");
      if (!isValid) {
        error.textContent = "Usuario o contraseña incorrectos.";
        return;
      }
      sessionStorage.setItem("upn-success-360-admin", "true");
      showToast("Acceso concedido", "Bienvenido al panel administrativo.", "success");
      goToRoute("admin");
      return;
    }
    if (event.target.id === "publicStudentForm") registerPublicStudent(event.target);
  }

  async function registerPublicStudent(form) {
    await syncStateFromSupabase({ silent: true });
    const formData = new FormData(form);
    const code = normalizeStudentCode(formData.get("code"));
    const duplicate = state.students.find((student) => normalizeStudentCode(student.code) === code);
    if (duplicate) {
      showToast("Código ya registrado", "Este código universitario ya existe en el sistema.", "error");
      form.querySelector('[name="code"]').focus();
      return;
    }
    const now = new Date().toISOString();
    const student = normalizeStudent({
      id: createId(),
      code,
      name: formData.get("name"),
      lastName: formData.get("lastName"),
      career: formData.get("career"),
      cycle: formData.get("cycle"),
      modality: formData.get("modality"),
      work: formData.get("work"),
      satisfaction: formData.get("satisfaction"),
      participation: formData.get("participation"),
      need: formData.get("need"),
      pain: formData.get("pain"),
      channel: formData.get("channel"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      comments: formData.get("comments"),
      createdAt: now,
      updatedAt: now,
      journey: [{ id: createId(), date: now, type: "registro", title: "Formulario estudiantil completado", description: "El estudiante registró sus datos mediante el formulario público." }]
    });
    try {
      await insertStudentRecord(student, "public_form");
      state.students.push(student);
      state.selectedStudentId = student.id;
      clearStudentFilters();
      recalculateAll();
      await syncStateFromSupabase({ silent: true });
      state.selectedStudentId = student.id;
      updateAlertBadges();
      state.publicSuccessStudent = state.students.find((item) => item.id === student.id) || student;
      renderStudentPublicForm();
      showToast("Registro guardado", "El estudiante ya fue agregado al panel y a los indicadores.", "success");
    } catch (error) {
      if (isDuplicateError(error)) {
        showToast("Código ya registrado", "Este código universitario ya existe en Supabase.", "error");
        form.querySelector('[name="code"]').focus();
        return;
      }
      console.error(error);
      showToast("No se pudo guardar", supabaseErrorMessage(error), "error");
    }
  }

  function clearStudentFilters() {
    state.studentFilters = { search: "", career: "", cycle: "", modality: "", risk: "", segment: "" };
  }

  function navigate(module, options = {}) {
    if (!MODULES[module]) return;
    state.currentModule = module;
    if (options.studentId) state.selectedStudentId = options.studentId;
    document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.module === module));
    elements.moduleTitle.textContent = MODULES[module][0];
    elements.moduleEyebrow.textContent = MODULES[module][1];
    closeSidebar();
    renderCurrentModule(true);
  }

  function renderCurrentModule(withLoader = true) {
    destroyCharts();
    if (withLoader) {
      elements.main.classList.add("module-loading");
      window.setTimeout(() => {
        elements.main.classList.remove("module-loading");
        renderModule();
      }, 240);
    } else {
      renderModule();
    }
  }

  function renderModule() {
    const renderers = {
      dashboard: renderDashboard,
      students: renderStudents,
      profile: renderProfile,
      health: renderHealth,
      risk: renderRisk,
      alerts: renderAlerts,
      insights: renderInsights,
      segments: renderSegments,
      empathy: renderEmpathy,
      journey: renderJourney,
      import: renderImport,
      formshare: renderFormShare,
      simulator: renderSimulator
    };
    renderers[state.currentModule]();
    elements.main.scrollTop = 0;
    elements.main.focus({ preventScroll: true });
  }

  function renderDashboard() {
    if (!state.students.length) {
      elements.main.innerHTML = renderWelcomeEmptyState();
      return;
    }

    const averageHealth = average(state.students.map((student) => student.healthScore));
    const averageSatisfaction = average(state.students.map((student) => student.satisfaction));
    const highRisk = state.students.filter((student) => student.risk === "Alto").length;
    const pendingAlerts = getAllAlerts().filter((alert) => alert.status === "Pendiente");
    const insights = buildNarrativeInsights();
    const recommendations = buildStrategicRecommendations();
    const recentActivity = getRecentActivity(5);

    elements.main.innerHTML = `
      <section class="section-heading">
        <div>
          <span class="eyebrow">Pulso institucional</span>
          <h2>Estado de la experiencia estudiantil</h2>
          <p>Indicadores actualizados automáticamente con ${state.students.length} ${pluralize(state.students.length, "estudiante registrado", "estudiantes registrados")}.</p>
        </div>
        <button class="secondary-button" data-action="export-executive">⇩ Exportar reporte</button>
      </section>

      <section class="kpi-grid">
        ${renderKpi("Total estudiantes activos", state.students.length, "Base analizada", COLORS.blue, "◉")}
        ${renderKpi("Health Score promedio", `${averageHealth}/100`, healthLabel(averageHealth), healthColor(averageHealth), "↗")}
        ${renderKpi("Estudiantes en riesgo alto", highRisk, `${percentage(highRisk, state.students.length)}% de la población`, COLORS.magenta, "△")}
        ${renderKpi("Satisfacción promedio", `${averageSatisfaction.toFixed(1)}/10`, satisfactionMessage(averageSatisfaction), COLORS.gold, "✦")}
      </section>

      <section class="dashboard-grid">
        <article class="card span-7">
          ${cardHeader("Tendencia de satisfacción", "Evolución estimada de los últimos 6 ciclos académicos")}
          <div class="chart-wrap"><canvas id="satisfactionTrendChart"></canvas></div>
        </article>
        <article class="card span-5">
          ${cardHeader("Riesgo por carrera", "Distribución Bajo / Medio / Alto")}
          <div class="chart-wrap"><canvas id="riskCareerChart"></canvas></div>
        </article>
        <article class="card span-4">
          ${cardHeader("Distribución por segmento", "Segmento prioritario de cada estudiante")}
          <div class="chart-wrap chart-wrap--small"><canvas id="segmentChart"></canvas></div>
        </article>
        <article class="card span-4">
          ${cardHeader("Satisfacción por carrera", "Comparación de programas académicos")}
          <div class="chart-wrap chart-wrap--small"><canvas id="careerRadarChart"></canvas></div>
        </article>
        <article class="card span-4">
          ${cardHeader("Alertas recientes", `${pendingAlerts.length} alertas pendientes`)}
          <div class="card-body list">
            ${pendingAlerts.slice(0, 5).map(renderAlertListItem).join("") || renderMiniEmpty("No hay alertas pendientes")}
          </div>
        </article>
        <article class="card span-4">
          ${cardHeader("Insights automáticos", "Hallazgos generados desde los datos")}
          <div class="card-body list">
            ${insights.map((text, index) => renderSimpleListItem(["✦", "↗", "◎", "◇"][index], text, [COLORS.gold, COLORS.magenta, COLORS.blue, COLORS.purple][index])).join("")}
          </div>
        </article>
        <article class="card span-4">
          ${cardHeader("Recomendaciones estratégicas", "Acciones sugeridas para autoridades")}
          <div class="card-body list">
            ${recommendations.map((text, index) => renderSimpleListItem(index + 1, text, [COLORS.magenta, COLORS.gold, COLORS.blue][index])).join("")}
          </div>
        </article>
        <article class="card span-4">
          ${cardHeader("Actividad reciente", "Últimos movimientos registrados")}
          <div class="card-body list">
            ${recentActivity.map(renderActivityListItem).join("") || renderMiniEmpty("Aún no hay actividad")}
          </div>
        </article>
      </section>
    `;

    requestAnimationFrame(() => {
      createSatisfactionTrendChart();
      createRiskByCareerChart("riskCareerChart");
      createSegmentChart("segmentChart");
      createCareerRadarChart();
      animateCounters();
    });
  }

  function renderWelcomeEmptyState() {
    return `
      <section class="empty-state">
        <div class="empty-state-card">
          <div class="empty-visual">
            <div class="brand-mark brand-mark--large" aria-hidden="true"><span></span><span></span><span></span></div>
          </div>
          <span class="eyebrow">Inteligencia estudiantil</span>
          <h2>Bienvenido a UPN Student Success 360</h2>
          <p>Importa tu lista de estudiantes para comenzar</p>
          <div class="button-row">
            <button class="primary-button" data-action="go-import">⇧ Importar estudiantes</button>
            <button class="secondary-button" data-action="add-student">＋ Agregar estudiante manualmente</button>
          </div>
        </div>
      </section>
    `;
  }

  function renderStudents() {
    if (!state.students.length) {
      elements.main.innerHTML = renderNoData("Gestión de estudiantes", "Agrega o importa estudiantes para construir el directorio institucional.");
      return;
    }

    const filtered = getFilteredStudents();
    const careers = unique(state.students.map((student) => student.career)).sort();
    const modalities = unique(state.students.map((student) => student.modality)).sort();
    elements.main.innerHTML = `
      <section class="section-heading">
        <div>
          <span class="eyebrow">Base estudiantil</span>
          <h2>${filtered.length} de ${state.students.length} estudiantes</h2>
          <p>Busca, filtra y administra la información que alimenta toda la inteligencia de la plataforma.</p>
        </div>
      </section>
      <section class="toolbar">
        <div class="toolbar-group">
          <label class="search-box"><span>⌕</span><input id="studentSearch" placeholder="Buscar por nombre, código o carrera" value="${escapeAttr(state.studentFilters.search)}"></label>
          ${renderFilterSelect("careerFilter", "Todas las carreras", careers, state.studentFilters.career)}
          ${renderFilterSelect("cycleFilter", "Todos los ciclos", CYCLE_ORDER, state.studentFilters.cycle)}
          ${renderFilterSelect("modalityFilter", "Todas las modalidades", modalities, state.studentFilters.modality)}
          ${renderFilterSelect("riskFilter", "Todos los riesgos", ["Bajo", "Medio", "Alto"], state.studentFilters.risk)}
          ${renderFilterSelect("segmentFilter", "Todos los segmentos", SEGMENTS.map((segment) => segment.id), state.studentFilters.segment, (id) => SEGMENTS.find((segment) => segment.id === id)?.name || id)}
        </div>
        <div class="toolbar-group">
          <button class="secondary-button" data-action="export-filtered">⇩ Exportar CSV</button>
          <button class="primary-button" data-action="add-student">＋ Nuevo estudiante</button>
        </div>
      </section>
      <section class="card table-card">
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                ${renderSortableHeader("code", "Código")}
                ${renderSortableHeader("name", "Estudiante")}
                ${renderSortableHeader("career", "Carrera")}
                ${renderSortableHeader("cycle", "Ciclo")}
                ${renderSortableHeader("satisfaction", "Satisfacción")}
                ${renderSortableHeader("healthScore", "Health Score")}
                ${renderSortableHeader("risk", "Riesgo")}
                <th>Segmento</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map(renderStudentRow).join("") || `<tr><td colspan="9">${renderMiniEmpty("No hay resultados para estos filtros")}</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>
    `;
  }

  function renderStudentRow(student) {
    const segment = getPrimarySegment(student);
    return `
      <tr>
        <td><strong>${escapeHtml(student.code)}</strong></td>
        <td>
          <div class="student-cell">
            <div class="avatar">${getInitials(student)}</div>
            <div><strong>${escapeHtml(fullName(student))}</strong><small>${escapeHtml(student.email || "Sin correo")}</small></div>
          </div>
        </td>
        <td>${escapeHtml(student.career)}</td>
        <td>${escapeHtml(student.cycle)}</td>
        <td>${student.satisfaction}/10</td>
        <td>${renderScoreCell(student.healthScore)}</td>
        <td>${renderRiskBadge(student.risk)}</td>
        <td><span class="badge badge-neutral">${segment.icon} ${escapeHtml(segment.name)}</span></td>
        <td>
          <div class="table-actions">
            <button class="mini-button primary" data-action="view-profile" data-id="${student.id}" data-tooltip="Ver Perfil 360°">360°</button>
            <button class="mini-button primary" data-action="send-message" data-id="${student.id}">✉ Contactar</button>
            <button class="mini-button" data-action="edit-student" data-id="${student.id}" data-tooltip="Editar">✎</button>
            <button class="mini-button mini-button--danger" data-action="delete-student" data-id="${student.id}">Eliminar</button>
          </div>
        </td>
      </tr>
    `;
  }

  function renderProfile() {
    if (!state.students.length) {
      elements.main.innerHTML = renderNoData("Perfil 360°", "Selecciona un estudiante después de cargar la base institucional.");
      return;
    }
    const student = getSelectedStudent();
    const tabs = [
      ["academic", "Académico"],
      ["personal", "Personal"],
      ["alerts", "Alertas"],
      ["journey", "Journey"],
      ["recommendations", "Recomendaciones"]
    ];
    elements.main.innerHTML = `
      <section class="toolbar">
        <div class="toolbar-group">
          <span class="kpi-label">Estudiante seleccionado</span>
          ${renderStudentSelector("profileStudentSelect", student.id)}
        </div>
        <div class="toolbar-group">
          <button class="secondary-button" data-action="send-message" data-id="${student.id}">✉ Contactar</button>
          <button class="primary-button" data-action="action-plan" data-id="${student.id}">✦ Generar Plan de Acción</button>
        </div>
      </section>
      <section class="card profile-hero">
        <div class="profile-identity">
          <div class="avatar avatar--large">${getInitials(student)}</div>
          <div>
            <span class="eyebrow">${escapeHtml(student.code)}</span>
            <h2>${escapeHtml(fullName(student))}</h2>
            <p>${escapeHtml(student.career)} · Ciclo ${escapeHtml(student.cycle)} · ${escapeHtml(student.modality)}</p>
            ${renderRiskBadge(student.risk)}
          </div>
        </div>
        <div class="profile-score">
          <div>
            <span class="kpi-label">Student Health Score</span>
            <p class="score-explanation">${escapeHtml(healthExplanation(student))}</p>
          </div>
          ${renderGauge(student.healthScore)}
        </div>
      </section>
      <div class="tabs">
        ${tabs.map(([id, label]) => `<button class="tab-button ${state.profileTab === id ? "active" : ""}" data-action="profile-tab" data-tab="${id}">${label}</button>`).join("")}
      </div>
      <section id="profileTabContent">${renderProfileTab(student, state.profileTab)}</section>
    `;
    if (state.profileTab === "academic") requestAnimationFrame(() => createCompetencyRadar(student));
  }

  function renderProfileTab(student, tab) {
    if (tab === "academic") {
      return `
        <div class="dashboard-grid">
          <article class="card span-5">
            ${cardHeader("Resumen académico", "Indicadores actuales del estudiante")}
            <div class="card-body detail-grid">
              ${infoBlock("Satisfacción", `${student.satisfaction}/10`)}
              ${infoBlock("Participación", student.participation)}
              ${infoBlock("Modalidad", student.modality)}
              ${infoBlock("Ciclo", student.cycle)}
            </div>
          </article>
          <article class="card span-7">
            ${cardHeader("Radar de competencias", "Aproximación basada en participación y experiencia")}
            <div class="chart-wrap chart-wrap--small"><canvas id="competencyRadarChart"></canvas></div>
          </article>
        </div>
      `;
    }
    if (tab === "personal") {
      return `
        <article class="card">
          ${cardHeader("Contexto personal y preferencias", "Información clave para una atención empática")}
          <div class="card-body detail-grid">
            ${infoBlock("Situación laboral", student.work)}
            ${infoBlock("Canal preferido", student.channel)}
            ${infoBlock("Necesidad principal", student.need)}
            ${infoBlock("Dolor principal", student.pain)}
            ${infoBlock("Correo", student.email || "No registrado")}
            ${infoBlock("Teléfono", student.phone || "No registrado")}
            <div class="info-block" style="grid-column:1/-1"><span>Comentarios</span><p>${escapeHtml(student.comments || "Sin comentarios registrados.")}</p></div>
          </div>
        </article>
      `;
    }
    if (tab === "alerts") {
      const alerts = getAlerts(student);
      return `
        <article class="card">
          ${cardHeader("Alertas asociadas", `${alerts.filter((alert) => alert.status === "Pendiente").length} pendientes`)}
          <div class="card-body list">
            ${alerts.map((alert) => renderAlertListItem({ ...alert, student })).join("") || renderMiniEmpty("Este estudiante no tiene alertas activas")}
          </div>
        </article>
      `;
    }
    if (tab === "journey") {
      return `<article class="card"><div class="card-body">${renderTimeline(student)}</div></article>`;
    }
    const recommendations = getRecommendations(student);
    return `
      <article class="card">
        ${cardHeader("Recomendaciones personalizadas", "Motor de recomendaciones de Student Success 360")}
        <div class="card-body list">
          ${recommendations.map(([title, detail, color], index) => `
            <div class="list-item">
              <div class="list-icon" style="--item-color:${color}">${index + 1}</div>
              <div class="list-copy"><strong>${escapeHtml(title)}</strong><p>${escapeHtml(detail)}</p></div>
            </div>
          `).join("")}
        </div>
      </article>
    `;
  }

  function renderHealth() {
    if (!state.students.length) {
      elements.main.innerHTML = renderNoData("Student Health Score", "El ranking se calculará automáticamente cuando existan estudiantes.");
      return;
    }
    const ranked = [...state.students].sort((a, b) => b.healthScore - a.healthScore);
    elements.main.innerHTML = `
      <section class="section-heading">
        <div>
          <span class="eyebrow">Modelo integral 0-100</span>
          <h2>Ranking de salud estudiantil</h2>
          <p>Satisfacción 35% · Participación 25% · Situación laboral 20% · Alertas 10% · Comentarios 10%</p>
        </div>
      </section>
      <section class="ranking-list">
        ${ranked.map((student, index) => `
          <article class="ranking-item hoverable">
            <div class="rank-number">${String(index + 1).padStart(2, "0")}</div>
            <div class="student-cell">
              <div class="avatar">${getInitials(student)}</div>
              <div><strong>${escapeHtml(fullName(student))}</strong><small>${escapeHtml(student.career)} · Ciclo ${student.cycle}</small></div>
            </div>
            <div>
              <div class="score-cell"><strong>${student.healthScore}</strong><div class="progress"><span style="width:${student.healthScore}%;--progress-color:${healthColor(student.healthScore)}"></span></div></div>
              <span class="badge ${healthBadgeClass(student.healthScore)}" style="margin-top:7px">${healthLabel(student.healthScore)}</span>
            </div>
            <div class="score-explanation">${escapeHtml(healthExplanation(student))}</div>
          </article>
        `).join("")}
      </section>
    `;
  }

  function renderRisk() {
    if (!state.students.length) {
      elements.main.innerHTML = renderNoData("Riesgo de deserción", "Carga estudiantes para activar el modelo de detección temprana.");
      return;
    }
    const ranked = [...state.students].sort((a, b) => riskRank(b.risk) - riskRank(a.risk) || a.healthScore - b.healthScore);
    elements.main.innerHTML = `
      <section class="section-heading">
        <div>
          <span class="eyebrow">Detección temprana</span>
          <h2>Priorización de riesgo</h2>
          <p>El modelo combina satisfacción, participación, situación laboral, alertas y señales cualitativas.</p>
        </div>
      </section>
      <section class="dashboard-grid">
        <article class="card span-7 table-card">
          ${cardHeader("Ranking de estudiantes", "Ordenado por urgencia de intervención")}
          <div class="table-scroll">
            <table>
              <thead><tr><th>Estudiante</th><th>Riesgo</th><th>Health Score</th><th>Intervención</th><th>Acción</th></tr></thead>
              <tbody>
                ${ranked.map((student) => `
                  <tr>
                    <td><div class="student-cell"><div class="avatar">${getInitials(student)}</div><div><strong>${escapeHtml(fullName(student))}</strong><small>${escapeHtml(student.career)}</small></div></div></td>
                    <td>${renderRiskBadge(student.risk)}</td>
                    <td>${renderScoreCell(student.healthScore)}</td>
                    <td>${escapeHtml(interventionForRisk(student.risk))}</td>
                    <td><button class="mini-button primary" data-action="send-message" data-id="${student.id}">✉ Contactar</button></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </article>
        <article class="card span-5">
          ${cardHeader("Distribución por carrera", "Comparación de niveles de riesgo")}
          <div class="chart-wrap"><canvas id="riskModuleChart"></canvas></div>
        </article>
        <article class="card span-12">
          ${cardHeader("Protocolo de intervención", "Respuesta recomendada según el nivel detectado")}
          <div class="card-body detail-grid">
            ${infoBlock("Riesgo alto", "Contacto en 48 horas, diagnóstico integral y plan de acción con responsable.", COLORS.magenta)}
            ${infoBlock("Riesgo medio", "Seguimiento quincenal, tutoría focalizada y monitoreo de participación.", COLORS.gold)}
            ${infoBlock("Riesgo bajo", "Acompañamiento preventivo y fortalecimiento del vínculo institucional.", COLORS.blue)}
            ${infoBlock("Escalamiento", "Derivar a bienestar, coordinación o soporte financiero según la causa.", COLORS.purple)}
          </div>
        </article>
      </section>
    `;
    requestAnimationFrame(() => createRiskByCareerChart("riskModuleChart"));
  }

  function renderAlerts() {
    if (!state.students.length) {
      elements.main.innerHTML = renderNoData("Centro de alertas", "Las alertas aparecerán automáticamente al detectar señales de riesgo.");
      return;
    }
    const alerts = getFilteredAlerts();
    const careers = unique(state.students.map((student) => student.career)).sort();
    elements.main.innerHTML = `
      <section class="section-heading">
        <div>
          <span class="eyebrow">Seguimiento operativo</span>
          <h2>${alerts.length} alertas encontradas</h2>
          <p>Cada alerta incluye una acción sugerida y conserva su estado de atención.</p>
        </div>
        <button class="secondary-button" data-action="export-alerts">⇩ Exportar activas</button>
      </section>
      <section class="toolbar">
        <div class="toolbar-group">
          <label class="search-box"><span>⌕</span><input id="alertSearch" placeholder="Buscar estudiante o motivo" value="${escapeAttr(state.alertFilters.search)}"></label>
          ${renderFilterSelect("alertPriorityFilter", "Todas las prioridades", ["Alta", "Media", "Baja"], state.alertFilters.priority)}
          ${renderFilterSelect("alertStatusFilter", "Todos los estados", ["Pendiente", "Atendida"], state.alertFilters.status)}
          ${renderFilterSelect("alertCareerFilter", "Todas las carreras", careers, state.alertFilters.career)}
        </div>
      </section>
      <section class="card table-card">
        <div class="table-scroll">
          <table>
            <thead><tr><th>Fecha</th><th>Estudiante</th><th>Prioridad</th><th>Motivo</th><th>Estado</th><th>Acción sugerida</th><th>Gestión</th></tr></thead>
            <tbody>
              ${alerts.map((alert) => `
                <tr>
                  <td>${formatDate(alert.date)}</td>
                  <td><div class="student-cell"><div class="avatar">${getInitials(alert.student)}</div><div><strong>${escapeHtml(fullName(alert.student))}</strong><small>${escapeHtml(alert.student.career)}</small></div></div></td>
                  <td><span class="badge ${priorityBadgeClass(alert.priority)}">${alert.priority}</span></td>
                  <td>${escapeHtml(alert.reason)}</td>
                  <td><span class="badge ${alert.status === "Atendida" ? "badge-low" : "badge-attention"}">${alert.status}</span></td>
                  <td>${escapeHtml(alert.action)}</td>
                  <td>
                    <div class="table-actions">
                      <button class="mini-button primary" data-action="send-message" data-id="${alert.student.id}">✉</button>
                      ${alert.status === "Pendiente" ? `<button class="mini-button primary" data-action="attend-alert" data-id="${alert.id}">Atender</button>` : `<button class="mini-button" data-action="reopen-alert" data-id="${alert.id}">Reabrir</button>`}
                    </div>
                  </td>
                </tr>
              `).join("") || `<tr><td colspan="7">${renderMiniEmpty("No hay alertas para estos filtros")}</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>
    `;
  }

  function renderInsights() {
    if (!state.students.length) {
      elements.main.innerHTML = renderNoData("Insights automáticos", "Los hallazgos se generarán desde la información real de tus estudiantes.");
      return;
    }
    const insights = calculateInstitutionalInsights();
    elements.main.innerHTML = `
      <section class="section-heading">
        <div>
          <span class="eyebrow">Inteligencia institucional</span>
          <h2>Lo que los datos están diciendo</h2>
          <p>Conclusiones narrativas recalculadas automáticamente ante cualquier cambio en la base.</p>
        </div>
      </section>
      <section class="insight-grid">
        ${insights.map((insight) => `
          <article class="card insight-card hoverable" style="--accent:${insight.color}">
            <div class="list-icon" style="--item-color:${insight.color}">${insight.icon}</div>
            <h3>${escapeHtml(insight.title)}</h3>
            <strong class="insight-value">${escapeHtml(insight.value)}</strong>
            <p>${escapeHtml(insight.conclusion)}</p>
          </article>
        `).join("")}
      </section>
    `;
  }

  function renderSegments() {
    if (!state.students.length) {
      elements.main.innerHTML = renderNoData("Segmentación inteligente", "Los segmentos se actualizarán automáticamente cuando cargues estudiantes.");
      return;
    }
    const segmentCounts = SEGMENTS.map((segment) => ({
      ...segment,
      students: state.students.filter((student) => getStudentSegments(student).includes(segment.id))
    }));
    elements.main.innerHTML = `
      <section class="section-heading">
        <div>
          <span class="eyebrow">Audiencias dinámicas</span>
          <h2>7 segmentos de acción</h2>
          <p>Un estudiante puede pertenecer a varios segmentos según sus necesidades y comportamiento.</p>
        </div>
      </section>
      <section class="dashboard-grid" style="margin-bottom:14px">
        <article class="card span-4">
          ${cardHeader("Distribución prioritaria", "Un segmento principal por estudiante")}
          <div class="chart-wrap"><canvas id="segmentsModuleChart"></canvas></div>
        </article>
        <div class="span-8 segment-grid">
          ${segmentCounts.map((segment) => `
            <article class="card segment-card hoverable" style="--accent:${segment.color}">
              <div class="list-icon" style="--item-color:${segment.color}">${segment.icon}</div>
              <h3>${escapeHtml(segment.name)}</h3>
              <strong class="segment-count">${segment.students.length}</strong>
              <p>${escapeHtml(segment.description)}</p>
              <button class="secondary-button compact-button" data-action="view-segment" data-segment="${segment.id}">Ver estudiantes</button>
            </article>
          `).join("")}
        </div>
      </section>
    `;
    requestAnimationFrame(() => createSegmentChart("segmentsModuleChart"));
  }

  function renderEmpathy() {
    if (!state.students.length) {
      elements.main.innerHTML = renderNoData("Mapa de empatía", "Selecciona un estudiante después de cargar la base para generar su canvas.");
      return;
    }
    const student = getSelectedStudent();
    const cards = buildEmpathyMap(student);
    elements.main.innerHTML = `
      <section class="card empathy-selector">
        <div>
          <span class="eyebrow">Canvas dinámico</span>
          <strong>${escapeHtml(fullName(student))}</strong>
        </div>
        <div class="toolbar-group">
          ${renderStudentSelector("empathyStudentSelect", student.id)}
          <button class="secondary-button" data-action="print-empathy">⇩ Exportar / Imprimir</button>
        </div>
      </section>
      <section class="empathy-canvas">
        ${cards.map((card) => `
          <article class="card empathy-card hoverable" style="--accent:${card.color}">
            <h3><span>${card.icon}</span>${escapeHtml(card.title)}</h3>
            <ul>${card.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
          </article>
        `).join("")}
      </section>
    `;
  }

  function renderJourney() {
    if (!state.students.length) {
      elements.main.innerHTML = renderNoData("Journey del estudiante", "El historial se construirá con registros, alertas e interacciones.");
      return;
    }
    const student = getSelectedStudent();
    elements.main.innerHTML = `
      <section class="card journey-selector">
        <div>
          <span class="eyebrow">Historia de interacciones</span>
          <strong>${escapeHtml(fullName(student))}</strong>
        </div>
        <div class="toolbar-group">
          ${renderStudentSelector("journeyStudentSelect", student.id)}
          <button class="primary-button" data-action="add-interaction" data-id="${student.id}">＋ Registrar interacción</button>
        </div>
      </section>
      <section class="dashboard-grid">
        <article class="card span-8">
          <div class="card-body">${renderTimeline(student)}</div>
        </article>
        <article class="card span-4">
          ${cardHeader("Evolución de satisfacción", "Estimación basada en el estado actual")}
          <div class="chart-wrap chart-wrap--small"><canvas id="journeySatisfactionChart"></canvas></div>
          <div class="card-body detail-grid">
            ${infoBlock("Eventos", student.journey.length)}
            ${infoBlock("Satisfacción actual", `${student.satisfaction}/10`)}
          </div>
        </article>
      </section>
    `;
    requestAnimationFrame(() => createJourneyChart(student));
  }

  function renderImport() {
    elements.main.innerHTML = `
      <section class="section-heading">
        <div>
          <span class="eyebrow">Primer paso recomendado</span>
          <h2>Conecta tus datos estudiantiles</h2>
          <p>Importa archivos CSV o Excel. Validaremos estructura y duplicados antes de guardar.</p>
        </div>
        <button class="secondary-button" data-action="download-template">⇩ Descargar plantilla CSV</button>
      </section>
      <section class="import-layout">
        <article class="card">
          ${cardHeader("Importar estudiantes", "Formatos compatibles: .csv, .xlsx y .xls")}
          <div class="card-body">
            <label class="drop-zone" id="dropZone">
              <input type="file" id="importFile" accept=".csv,.xlsx,.xls">
              <div>
                <div class="upload-icon">⇧</div>
                <h3>Arrastra tu archivo aquí</h3>
                <p>o selecciónalo desde tu equipo. Los datos se procesan únicamente en este navegador.</p>
                <span class="primary-button">Seleccionar archivo</span>
              </div>
            </label>
          </div>
        </article>
        <article class="card">
          ${cardHeader("Exportación con un clic", `${state.students.length} estudiantes disponibles`)}
          <div class="export-list">
            ${renderExportButton("all", "Todos los estudiantes", "Base completa en formato CSV")}
            ${renderExportButton("filtered", "Estudiantes filtrados", "Respeta los filtros del directorio")}
            ${renderExportButton("risk", "Estudiantes en riesgo", "Riesgo medio y alto")}
            ${renderExportButton("alerts", "Alertas activas", "Solo alertas pendientes")}
            ${renderExportButton("executive", "Reporte ejecutivo completo", "Indicadores institucionales consolidados")}
          </div>
        </article>
        ${renderImportPreview()}
      </section>
    `;
  }

  function renderImportPreview() {
    const preview = state.importPreview;
    if (!preview) return "";
    const validRows = preview.rows.filter((row) => !row.errors.length);
    const duplicates = preview.rows.filter((row) => row.duplicate).length;
    const invalid = preview.rows.filter((row) => row.errors.length).length;
    return `
      <article class="card preview-area">
        <div class="card-header">
          <div><h3>Vista previa: ${escapeHtml(preview.fileName)}</h3><p>Revisa el resultado antes de confirmar la importación</p></div>
          <button class="primary-button" data-action="confirm-import" ${validRows.length ? "" : "disabled"}>Importar ${validRows.length} registros válidos</button>
        </div>
        <div class="card-body">
          <div class="import-summary">
            <div class="summary-box"><strong style="color:${COLORS.blue}">${validRows.length}</strong><span>Listos para importar</span></div>
            <div class="summary-box"><strong style="color:${COLORS.magenta}">${invalid}</strong><span>Con errores</span></div>
            <div class="summary-box"><strong style="color:${COLORS.gold}">${duplicates}</strong><span>Duplicados detectados</span></div>
          </div>
          ${preview.missingColumns.length ? `<div class="list-item" style="margin-bottom:12px"><div class="list-icon" style="--item-color:${COLORS.magenta}">!</div><div class="list-copy"><strong>Faltan columnas requeridas</strong><p>${preview.missingColumns.join(", ")}</p></div></div>` : ""}
        </div>
        <div class="table-scroll">
          <table>
            <thead><tr><th>Fila</th><th>Código</th><th>Nombre</th><th>Carrera</th><th>Satisfacción</th><th>Participación</th><th>Validación</th></tr></thead>
            <tbody>
              ${preview.rows.slice(0, 50).map((row, index) => `
                <tr>
                  <td>${index + 2}</td>
                  <td>${escapeHtml(row.student.code)}</td>
                  <td>${escapeHtml(fullName(row.student))}</td>
                  <td>${escapeHtml(row.student.career)}</td>
                  <td>${row.student.satisfaction}</td>
                  <td>${escapeHtml(row.student.participation)}</td>
                  <td>${row.errors.length ? `<span class="badge badge-high">${escapeHtml(row.errors.join("; "))}</span>` : `<span class="badge badge-low">Válido</span>`}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </article>
    `;
  }

  function renderFormShare() {
    const formUrl = getStudentFormUrl();
    const isLocalFile = window.location.protocol === "file:";
    elements.main.innerHTML = `
      <section class="section-heading">
        <div>
          <span class="eyebrow">Captación de respuestas</span>
          <h2>Formulario estudiantil y código QR</h2>
          <p>Comparte el acceso para que los estudiantes registren su experiencia directamente en Student Success 360.</p>
        </div>
        <button class="primary-button" data-action="preview-student-form">↗ Abrir formulario</button>
      </section>
      <section class="share-layout">
        <article class="card share-card">
          <span class="eyebrow">Enlace compartible</span>
          <h3>URL del formulario estudiantil</h3>
          <p>Envía este enlace por correo, WhatsApp o publícalo en el campus virtual.</p>
          <div class="share-url-box">
            <input id="studentFormUrl" value="${escapeAttr(formUrl)}" readonly aria-label="URL del formulario estudiantil">
            <button class="primary-button" data-action="copy-form-url">Copiar URL del formulario</button>
          </div>
          <div class="share-note" style="border-color:${isLocalFile ? "rgba(251,188,53,.3)" : "rgba(32,187,250,.25)"}">
            <span>${isLocalFile ? "△" : "✓"}</span>
            <span>${isLocalFile
        ? "Esta aplicación está abierta como archivo local. Para usar el QR desde otros celulares, publica estos archivos en un servidor web. Los datos ya se guardan en Supabase."
        : "El enlace está listo para compartir. Las respuestas se guardan en Supabase y quedan disponibles para el panel administrativo."}</span>
          </div>
          <div class="share-steps">
            <div class="share-step"><span>1</span><p>Copia el enlace o descarga el código QR.</p></div>
            <div class="share-step"><span>2</span><p>El estudiante completa y envía el formulario.</p></div>
            <div class="share-step"><span>3</span><p>Health Score, riesgo, alertas y segmentos se calculan automáticamente.</p></div>
          </div>
        </article>
        <article class="card qr-card">
          <span class="eyebrow">Acceso móvil</span>
          <h3>Escanea para registrar información</h3>
          <p>Escanea este código QR para registrar tu información en UPN Student Success 360.</p>
          <div class="qr-frame"><div id="studentFormQr" aria-label="Código QR del formulario"></div></div>
          <div class="button-row">
            <button class="secondary-button" data-action="download-form-qr">⇩ Descargar QR en PNG</button>
          </div>
        </article>
      </section>
      <section class="card" style="margin-top:14px">
        ${cardHeader("Uso recomendado", "Guía breve para la presentación y operación del formulario")}
        <div class="card-body detail-grid">
          ${infoBlock("Presentación académica", "Abre el formulario desde este panel o escanea el QR en el mismo equipo para demostrar el registro automático.")}
          ${infoBlock("Publicación real", "Hospeda index.html, styles.css y app.js bajo una URL HTTPS antes de compartir el QR con otros dispositivos.")}
          ${infoBlock("Persistencia actual", "Los registros se almacenan en Supabase y permanecen disponibles al recargar o abrir el panel desde otro equipo.")}
          ${infoBlock("Sincronización institucional", "Las respuestas de múltiples dispositivos se centralizan en la base de datos del proyecto Supabase.")}
        </div>
      </section>
    `;
    requestAnimationFrame(() => generateStudentFormQr(formUrl));
  }

  function getStudentFormUrl() {
    return `${window.location.href.split("#")[0]}#student-form`;
  }

  function generateStudentFormQr(url) {
    const container = document.getElementById("studentFormQr");
    if (!container) return;
    container.innerHTML = "";
    if (!window.QRCode) {
      container.innerHTML = '<p class="qr-fallback">No se pudo cargar el generador QR. Verifica tu conexión y recarga la aplicación.</p>';
      return;
    }
    new QRCode(container, {
      text: url,
      width: 200,
      height: 200,
      colorDark: "#1f1f1f",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.H
    });
  }

  async function copyStudentFormUrl() {
    const url = getStudentFormUrl();
    try {
      await navigator.clipboard.writeText(url);
    } catch (error) {
      const helper = document.createElement("textarea");
      helper.value = url;
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.appendChild(helper);
      helper.select();
      document.execCommand("copy");
      helper.remove();
    }
    showToast("URL copiada", "El enlace del formulario está listo para compartir.", "success");
  }

  function downloadStudentFormQr() {
    const container = document.getElementById("studentFormQr");
    const canvas = container?.querySelector("canvas");
    const image = container?.querySelector("img");
    const source = canvas?.toDataURL("image/png") || image?.src;
    if (!source) {
      showToast("QR no disponible", "Espera a que el código termine de generarse.", "error");
      return;
    }
    const link = document.createElement("a");
    link.href = source;
    link.download = "qr-formulario-estudiantil-upn360.png";
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast("QR descargado", "La imagen PNG está lista para compartir.", "success");
  }

  function renderSimulator() {
    const projection = calculateProjection();
    elements.main.innerHTML = `
      <section class="section-heading">
        <div>
          <span class="eyebrow">Panel para autoridades · Nuevo</span>
          <h2>Simula antes de decidir</h2>
          <p>Explora el impacto potencial de intervenciones sobre la retención y el retorno institucional.</p>
        </div>
      </section>
      <section class="simulator-layout">
        <article class="card control-panel">
          <div class="section-heading"><div><h3>Variables de control</h3><p>Ajusta las iniciativas del escenario.</p></div></div>
          ${renderRangeControl("pensionRange", "Reducción de pensión", state.simulator.pension, 0, 30, 1, "%")}
          ${renderRangeControl("tutoringRange", "Tutorías semanales adicionales", state.simulator.tutoring, 0, 10, 1, "")}
          ${renderRangeControl("scholarshipRange", "Becas nuevas disponibles", state.simulator.scholarships, 0, 50, 1, "")}
          <div class="control-group">
            <div class="control-label"><span>Campaña de reenganche</span><span class="control-value" id="campaignValue">${state.simulator.campaign}</span></div>
            <div class="toggle-options four">
              ${["Ninguna", "Email", "WhatsApp", "Ambas"].map((value) => `<button class="choice-button ${state.simulator.campaign === value ? "active" : ""}" data-action="set-campaign" data-value="${value}">${value}</button>`).join("")}
            </div>
          </div>
          <div class="control-group">
            <div class="control-label"><span>Refuerzo psicológico</span><span class="control-value" id="psychologicalValue">${state.simulator.psychological}</span></div>
            <div class="toggle-options">
              ${["Sí", "No"].map((value) => `<button class="choice-button ${state.simulator.psychological === value ? "active" : ""}" data-action="set-psychological" data-value="${value}">${value}</button>`).join("")}
            </div>
          </div>
        </article>
        <article class="card projection-panel">
          <div class="section-heading">
            <div><h3>Proyección en tiempo real</h3><p>Modelo referencial basado en la población cargada.</p></div>
            <button class="primary-button" data-action="save-scenario">＋ Guardar escenario</button>
          </div>
          <div class="projection-kpis">
            <div class="projection-kpi"><span>Deserción proyectada</span><strong id="projectedDropout" style="color:${projection.dropoutRate > 15 ? COLORS.magenta : projection.dropoutRate > 8 ? COLORS.gold : COLORS.blue}">${projection.dropoutRate.toFixed(1)}%</strong></div>
            <div class="projection-kpi"><span>Estudiantes recuperados</span><strong id="recoveredStudents" style="color:${COLORS.blue}">${projection.recovered}</strong></div>
            <div class="projection-kpi"><span>Costo de intervención</span><strong id="interventionCost">S/ ${formatNumber(projection.cost)}</strong></div>
            <div class="projection-kpi"><span>ROI proyectado</span><strong id="projectedRoi" style="color:${projection.roi >= 0 ? COLORS.gold : COLORS.magenta}">${projection.roi.toFixed(0)}%</strong></div>
          </div>
          <div class="chart-wrap"><canvas id="simulatorChart"></canvas></div>
        </article>
      </section>
      <section class="card scenario-table">
        ${cardHeader("Escenarios guardados", `${state.scenarios.length} comparaciones disponibles`)}
        <div class="table-scroll">
          <table>
            <thead><tr><th>Escenario</th><th>Fecha</th><th>Deserción</th><th>Recuperados</th><th>Costo</th><th>ROI</th><th></th></tr></thead>
            <tbody>
              ${state.scenarios.map((scenario, index) => `
                <tr><td>Escenario ${index + 1}</td><td>${formatDate(scenario.createdAt)}</td><td>${scenario.projection.dropoutRate.toFixed(1)}%</td><td>${scenario.projection.recovered}</td><td>S/ ${formatNumber(scenario.projection.cost)}</td><td>${scenario.projection.roi.toFixed(0)}%</td><td><button class="mini-button" data-action="delete-scenario" data-id="${scenario.id}">×</button></td></tr>
              `).join("") || `<tr><td colspan="7">${renderMiniEmpty("Aún no has guardado escenarios")}</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>
    `;
    requestAnimationFrame(() => createSimulatorChart(projection));
  }

  function handleMainClick(event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const { action, id, tab, segment, value, exportType } = button.dataset;

    const actions = {
      "go-import": () => navigate("import"),
      "add-student": () => openStudentModal(),
      "view-profile": () => navigate("profile", { studentId: id }),
      "edit-student": () => openStudentModal(id),
      "delete-student": () => requestDeleteStudent(id),
      "sort-students": () => sortStudents(button.dataset.key),
      "export-filtered": () => exportStudents(getFilteredStudents(), "estudiantes-filtrados.csv"),
      "export-executive": exportExecutiveReport,
      "profile-tab": () => { state.profileTab = tab; renderProfile(); },
      "action-plan": () => showActionPlan(id),
      "send-message": () => showPersonalizedMessageModal(id),
      "contact-student": () => showPersonalizedMessageModal(id),
      "attend-alert": () => changeAlertStatus(id, "Atendida"),
      "reopen-alert": () => changeAlertStatus(id, "Pendiente"),
      "export-alerts": () => exportAlerts(true),
      "view-segment": () => { state.studentFilters.segment = segment; navigate("students"); },
      "print-empathy": () => window.print(),
      "add-interaction": () => showInteractionModal(id),
      "download-template": downloadTemplate,
      "confirm-import": confirmImport,
      "export-data": () => handleExportType(exportType),
      "copy-form-url": copyStudentFormUrl,
      "preview-student-form": () => window.open(getStudentFormUrl(), "_blank", "noopener"),
      "download-form-qr": downloadStudentFormQr,
      "set-campaign": () => { state.simulator.campaign = value; renderSimulator(); },
      "set-psychological": () => { state.simulator.psychological = value; renderSimulator(); },
      "save-scenario": saveScenario,
      "delete-scenario": () => deleteScenario(id)
    };
    actions[action]?.();
  }

  function handleMainInput(event) {
    const target = event.target;
    if (target.id === "studentSearch") {
      state.studentFilters.search = target.value;
      renderAndRestoreInput(renderStudents, "studentSearch", target.value);
    }
    if (target.id === "alertSearch") {
      state.alertFilters.search = target.value;
      renderAndRestoreInput(renderAlerts, "alertSearch", target.value);
    }
    if (["pensionRange", "tutoringRange", "scholarshipRange"].includes(target.id)) {
      const key = { pensionRange: "pension", tutoringRange: "tutoring", scholarshipRange: "scholarships" }[target.id];
      state.simulator[key] = Number(target.value);
      updateSimulatorProjection();
    }
  }

  async function handleMainChange(event) {
    const target = event.target;
    const studentFilterMap = {
      careerFilter: "career",
      cycleFilter: "cycle",
      modalityFilter: "modality",
      riskFilter: "risk",
      segmentFilter: "segment"
    };
    const alertFilterMap = {
      alertPriorityFilter: "priority",
      alertStatusFilter: "status",
      alertCareerFilter: "career"
    };
    if (studentFilterMap[target.id]) {
      state.studentFilters[studentFilterMap[target.id]] = target.value;
      renderStudents();
    } else if (alertFilterMap[target.id]) {
      state.alertFilters[alertFilterMap[target.id]] = target.value;
      renderAlerts();
    } else if (["profileStudentSelect", "empathyStudentSelect", "journeyStudentSelect"].includes(target.id)) {
      state.selectedStudentId = target.value;
      await saveState().catch((error) => showToast("No se pudo guardar la selección", supabaseErrorMessage(error), "error"));
      renderCurrentModule(false);
    } else if (target.id === "importFile" && target.files[0]) {
      processImportFile(target.files[0]);
    }
  }

  function handleDragOver(event) {
    const zone = event.target.closest("#dropZone");
    if (!zone) return;
    event.preventDefault();
    zone.classList.add("dragging");
  }

  function handleDragLeave(event) {
    event.target.closest("#dropZone")?.classList.remove("dragging");
  }

  function handleDrop(event) {
    const zone = event.target.closest("#dropZone");
    if (!zone) return;
    event.preventDefault();
    zone.classList.remove("dragging");
    const file = event.dataTransfer.files[0];
    if (file) processImportFile(file);
  }

  function openStudentModal(studentId = null) {
    elements.studentForm.reset();
    document.getElementById("studentModalTitle").textContent = studentId ? "Editar estudiante" : "Agregar estudiante";
    document.getElementById("studentId").value = studentId || "";
    if (studentId) {
      const student = state.students.find((item) => item.id === studentId);
      if (!student) return;
      Object.entries({
        studentCode: student.code,
        studentName: student.name,
        studentLastName: student.lastName,
        studentCareer: student.career,
        studentCycle: student.cycle,
        studentModality: student.modality,
        studentWork: student.work,
        studentSatisfaction: student.satisfaction,
        studentParticipation: student.participation,
        studentNeed: student.need,
        studentPain: student.pain,
        studentChannel: student.channel,
        studentEmail: student.email,
        studentPhone: student.phone,
        studentComments: student.comments
      }).forEach(([id, value]) => { document.getElementById(id).value = value; });
    } else {
      document.getElementById("studentSatisfaction").value = 7;
      document.getElementById("studentParticipation").value = "Media";
    }
    openModal("studentModal");
    window.setTimeout(() => document.getElementById("studentCode").focus(), 120);
  }

  async function handleStudentSubmit(event) {
    event.preventDefault();
    const formData = new FormData(elements.studentForm);
    const id = formData.get("id");
    const code = normalizeStudentCode(formData.get("code"));
    const duplicate = state.students.find((student) => normalizeStudentCode(student.code) === code && student.id !== id);
    if (duplicate) {
      showToast("Código duplicado", "Ya existe un estudiante con ese código.", "error");
      return;
    }
    const existing = state.students.find((student) => student.id === id);
    const now = new Date().toISOString();
    const student = normalizeStudent({
      ...(existing || {}),
      id: existing?.id || createId(),
      code,
      name: formData.get("name"),
      lastName: formData.get("lastName"),
      career: formData.get("career"),
      cycle: formData.get("cycle"),
      modality: formData.get("modality"),
      work: formData.get("work"),
      satisfaction: formData.get("satisfaction"),
      participation: formData.get("participation"),
      need: formData.get("need"),
      pain: formData.get("pain"),
      channel: formData.get("channel"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      comments: formData.get("comments"),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      journey: existing?.journey || undefined
    });
    try {
      if (existing) {
        const journeyEvent = {
          id: createId(),
          date: now,
          type: "actualizacion",
          title: "Perfil actualizado",
          description: "Se actualizaron datos del estudiante y se recalcularon sus indicadores."
        };
        await updateStudentRecord(student);
        await insertJourneyEvents(student.id, [journeyEvent]);
        student.journey.unshift(journeyEvent);
        state.students = state.students.map((item) => item.id === id ? student : item);
      } else {
        student.journey = [{
          id: createId(),
          date: now,
          type: "registro",
          title: "Registro en el sistema",
          description: "El estudiante fue incorporado a Student Success 360."
        }];
        await insertStudentRecord(student, "manual");
        state.students.push(student);
        state.selectedStudentId = student.id;
        clearStudentFilters();
      }
      recalculateAll();
      await saveState();
      await syncStateFromSupabase({ silent: true });
      if (!existing) state.selectedStudentId = student.id;
      updateAlertBadges();
      closeModal("studentModal");
      renderCurrentModule(false);
      showToast(existing ? "Estudiante actualizado" : "Estudiante agregado", `${fullName(student)} ya forma parte del análisis.`, "success");
    } catch (error) {
      if (isDuplicateError(error)) {
        showToast("Código duplicado", "Ya existe un estudiante con ese código en Supabase.", "error");
        return;
      }
      console.error(error);
      showToast("No se pudo guardar", supabaseErrorMessage(error), "error");
    }
  }

  function requestDeleteStudent(id) {
    const student = state.students.find((item) => item.id === id);
    if (!student) return;
    showDetailModal({
      eyebrow: "Confirmar eliminación",
      title: "¿Eliminar estudiante?",
      body: `<p style="color:var(--muted);line-height:1.7">Se eliminará a <strong style="color:var(--text)">${escapeHtml(fullName(student))}</strong> y su historial local. Esta acción no se puede deshacer.</p>`,
      footer: `
        <button class="secondary-button" id="cancelDetailAction">Cancelar</button>
        <button class="danger-button" id="confirmDetailAction">Eliminar definitivamente</button>
      `,
      onConfirm: () => deleteStudent(id)
    });
  }

  async function deleteStudent(id) {
    try {
      await deleteStudentRecord(id);
      state.students = state.students.filter((student) => student.id !== id);
      if (state.selectedStudentId === id) state.selectedStudentId = state.students[0]?.id || null;
      recalculateAll();
      await saveState();
      await syncStateFromSupabase({ silent: true });
      updateAlertBadges();
      closeModal("detailModal");
      renderCurrentModule(false);
      showToast("Estudiante eliminado", "El registro fue retirado de la plataforma.", "success");
    } catch (error) {
      console.error(error);
      showToast("No se pudo eliminar", supabaseErrorMessage(error), "error");
    }
  }

  function showActionPlan(id) {
    const student = state.students.find((item) => item.id === id);
    if (!student) return;
    const recommendations = getRecommendations(student);
    showDetailModal({
      eyebrow: "Plan personalizado",
      title: `Plan de acción · ${fullName(student)}`,
      body: `
        <div class="detail-grid" style="margin-bottom:14px">
          ${infoBlock("Prioridad", student.risk === "Alto" ? "Inmediata (48 horas)" : student.risk === "Medio" ? "Esta semana" : "Preventiva")}
          ${infoBlock("Responsable sugerido", student.risk === "Alto" ? "Coordinación + Bienestar" : "Tutor académico")}
        </div>
        <div class="list">
          ${recommendations.map(([title, detail, color], index) => `<div class="list-item"><div class="list-icon" style="--item-color:${color}">${index + 1}</div><div class="list-copy"><strong>${escapeHtml(title)}</strong><p>${escapeHtml(detail)}</p></div></div>`).join("")}
        </div>
      `,
      footer: `<button class="secondary-button" id="cancelDetailAction">Cerrar</button><button class="primary-button" id="confirmDetailAction">Registrar plan en journey</button>`,
      onConfirm: async () => {
        try {
          await addJourneyEvent(student, "plan", "Plan de acción generado", `${recommendations.length} acciones personalizadas fueron definidas para seguimiento.`);
          await syncStateFromSupabase({ silent: true });
          closeModal("detailModal");
          if (state.currentModule === "profile") renderProfile();
          showToast("Plan registrado", "El plan de acción fue agregado al journey.", "success");
        } catch (error) {
          console.error(error);
          showToast("No se pudo registrar el plan", supabaseErrorMessage(error), "error");
        }
      }
    });
  }

  async function contactStudent(id) {
    const student = state.students.find((item) => item.id === id);
    if (!student) return;
    try {
      await addJourneyEvent(student, "contacto", "Contacto de retención registrado", `Se simuló un contacto por ${student.channel || "canal preferido"}.`);
      await syncStateFromSupabase({ silent: true });
      recalculateAll();
      renderRisk();
      showToast("Contacto registrado", `La interacción con ${fullName(student)} fue añadida al journey.`, "success");
    } catch (error) {
      console.error(error);
      showToast("No se pudo registrar el contacto", supabaseErrorMessage(error), "error");
    }
  }

  function showPersonalizedMessageModal(id) {
    const student = state.students.find((item) => item.id === id);
    if (!student) return;
    const whatsappMessage = generatePersonalizedMessage(student, "whatsapp");
    const emailSubject = generateEmailSubject(student);
    const emailMessage = generatePersonalizedMessage(student, "email");
    const hasPhone = Boolean(normalizePhoneForWhatsApp(student.phone));
    const hasEmail = Boolean(String(student.email || "").trim());

    showDetailModal({
      eyebrow: "Mensajería personalizada",
      title: `Contactar a ${fullName(student)}`,
      body: `
        <div class="message-modal" data-student-id="${escapeAttr(student.id)}">
          <div class="message-tabs" role="tablist">
            <button class="message-tab-button active" type="button" data-message-tab="whatsapp" onclick="window.switchMsgTab('whatsapp')">WhatsApp</button>
            <button class="message-tab-button" type="button" data-message-tab="email" onclick="window.switchMsgTab('email')">Correo</button>
          </div>

          <section class="message-panel active" id="messagePanelWhatsapp">
            ${hasPhone ? "" : `<div class="message-warning">Sin número registrado</div>`}
            <label class="field">
              <span>Mensaje WhatsApp</span>
              <textarea id="whatsappMessageText" rows="9">${escapeHtml(whatsappMessage)}</textarea>
            </label>
            <div class="button-row message-actions">
              <button class="secondary-button" type="button" onclick="window.copyMessage('whatsapp')">Copiar mensaje</button>
              <button class="primary-button" type="button" id="openWhatsAppMessage" ${hasPhone ? "" : "disabled"}>Abrir en WhatsApp</button>
            </div>
          </section>

          <section class="message-panel" id="messagePanelEmail">
            ${hasEmail ? "" : `<div class="message-warning">Sin correo registrado</div>`}
            <label class="field">
              <span>Para:</span>
              <input id="emailMessageTo" value="${escapeAttr(student.email || "")}" readonly>
            </label>
            <label class="field">
              <span>Asunto:</span>
              <input id="emailMessageSubject" value="${escapeAttr(emailSubject)}">
            </label>
            <label class="field">
              <span>Cuerpo del correo</span>
              <textarea id="emailMessageText" rows="10">${escapeHtml(emailMessage)}</textarea>
            </label>
            <div class="button-row message-actions">
              <button class="secondary-button" type="button" onclick="window.copyMessage('email')">Copiar mensaje</button>
              <button class="primary-button" type="button" id="openEmailMessage" ${hasEmail ? "" : "disabled"}>Abrir en correo</button>
            </div>
          </section>
        </div>
      `,
      footer: `<button class="secondary-button" id="cancelDetailAction">Cancelar</button><button class="primary-button" id="confirmDetailAction">Registrar contacto en journey</button>`,
      onConfirm: async () => registerPersonalizedContact(student)
    });

    document.getElementById("openWhatsAppMessage")?.addEventListener("click", () => openGeneratedMessage("whatsapp", student));
    document.getElementById("openEmailMessage")?.addEventListener("click", () => openGeneratedMessage("email", student));
  }

  function generatePersonalizedMessage(student, channel) {
    const firstName = student.name || "estudiante";
    const name = fullName(student);
    const satisfaction = satisfactionText(student.satisfaction);
    const tone = messageTone(student);
    const need = student.need || "acompañamiento";
    const pain = student.pain || "las dificultades que estás viviendo";
    const action = suggestedActionForNeed(need);
    const isWorker = student.work && student.work !== "No trabaja";
    const isFirstCycles = ["I", "II", "III"].includes(student.cycle);
    const lowParticipation = student.participation === "Baja";
    const hasComments = String(student.comments || "").trim().length > 0;

    if (channel === "email") {
      return [
        `Hola ${name},`,
        `${tone.email} Hemos revisado tu experiencia como estudiante de ${student.career}, ciclo ${student.cycle}, en modalidad ${student.modality}, y queremos darte un seguimiento personalizado por tu canal preferido: ${student.channel}.`,
        `Tu nivel de satisfacción registrado es ${satisfaction}. También identificamos como necesidad principal: "${need}", y como dificultad principal: "${pain}". ${isWorker ? "Entendemos además que combinar trabajo y estudios puede hacer más exigente tu avance académico. " : ""}${isFirstCycles ? "Sabemos que los primeros ciclos suelen ser especialmente desafiantes, y queremos que sepas que no estás solo/a. " : ""}${lowParticipation ? "También notamos una menor participación, por lo que podemos ayudarte a recuperar ritmo y confianza. " : ""}${hasComments ? "Tomamos en cuenta lo que expresaste en tus comentarios para orientar mejor este acompañamiento. " : ""}`,
        action.email,
        "Quedamos atentos para coordinar contigo el canal y horario que te resulte más conveniente.",
        "Atentamente,\nUPN - Coordinación de Experiencia Estudiantil"
      ].join("\n\n");
    }

    return [
      `Hola *${firstName}* ${tone.whatsapp}`,
      `Vimos tu experiencia en *${student.career}*, ciclo *${student.cycle}*, modalidad *${student.modality}*. Tu satisfacción figura como *${satisfaction}* y tu canal preferido es *${student.channel}*. También registraste como necesidad principal: *${need}*, y como dificultad: *${pain}*.`,
      `${isWorker ? "Sabemos que combinar trabajo y estudio puede ser retador. " : ""}${isFirstCycles ? "Los primeros ciclos suelen ser los más desafiantes, pero no estás solo/a. " : ""}${lowParticipation ? "También notamos menor participación y queremos ayudarte a retomar el ritmo. " : ""}${hasComments ? "Además, tomamos en cuenta lo que compartiste en tus comentarios. " : ""}`.trim(),
      action.whatsapp,
      `_UPN - Coordinación de Experiencia Estudiantil_`
    ].filter(Boolean).join("\n\n");
  }

  function generateEmailSubject(student) {
    if (student.risk === "Alto" || student.healthScore < 50) return `Queremos acompañarte este ciclo, ${student.name || "estudiante"}`;
    if (student.risk === "Medio") return "Seguimiento personalizado de tu experiencia en UPN";
    return `¡Gracias por tu compromiso con UPN, ${student.name || "estudiante"}!`;
  }

  function messageTone(student) {
    if (student.risk === "Alto" || student.healthScore < 50) {
      return {
        whatsapp: "👋 Hemos notado tu situación y queremos acompañarte con apoyo oportuno.",
        email: "Hemos notado señales importantes en tu situación actual y queremos acompañarte con empatía y apoyo oportuno."
      };
    }
    if (student.risk === "Medio") {
      return {
        whatsapp: "👋 Queremos hacerte un seguimiento cercano y preventivo para que sigas avanzando con confianza.",
        email: "Queremos realizar un seguimiento cercano y preventivo para ayudarte a sostener tu avance académico."
      };
    }
    return {
      whatsapp: "🌟 Queremos reconocer tu compromiso y motivarte a seguir avanzando.",
      email: "Queremos reconocer tu compromiso y motivarte a seguir fortaleciendo tu experiencia universitaria."
    };
  }

  function satisfactionText(value) {
    const score = Number(value) || 1;
    if (score <= 3) return "muy baja";
    if (score <= 5) return "baja";
    if (score <= 7) return "regular";
    return "buena";
  }

  function suggestedActionForNeed(need) {
    const normalized = stripAccents(String(need || "").toLowerCase());
    if (normalized.includes("apoyo academico") || normalized.includes("tutoria")) {
      return {
        whatsapp: "Te invitamos a coordinar una *tutoría personalizada* para revisar tu avance y definir próximos pasos.",
        email: "Te invitamos a coordinar una tutoría personalizada para revisar tu avance, resolver dudas y definir próximos pasos concretos."
      };
    }
    if (normalized.includes("apoyo economico") || normalized.includes("beca") || normalized.includes("pension")) {
      return {
        whatsapp: "Podemos orientarte sobre *opciones de financiamiento y becas* disponibles.",
        email: "Podemos orientarte sobre opciones de financiamiento y becas disponibles para evaluar alternativas de apoyo."
      };
    }
    if (normalized.includes("apoyo psicologico") || normalized.includes("emocional") || normalized.includes("estres")) {
      return {
        whatsapp: "Podemos conectarte con *bienestar estudiantil* de forma confidencial.",
        email: "Podemos conectarte con bienestar estudiantil de forma confidencial para brindarte acompañamiento emocional."
      };
    }
    if (normalized.includes("plataforma") || normalized.includes("digital") || normalized.includes("virtual")) {
      return {
        whatsapp: "Podemos ayudarte con *soporte técnico* para revisar cualquier dificultad digital o de plataforma.",
        email: "Podemos ayudarte con soporte técnico para revisar cualquier dificultad relacionada con plataformas digitales o servicios virtuales."
      };
    }
    if (normalized.includes("horarios") || normalized.includes("flexibilidad")) {
      return {
        whatsapp: "Podemos informarte sobre *modalidades flexibles* y alternativas de organización académica.",
        email: "Podemos informarte sobre modalidades flexibles y alternativas de organización académica que se ajusten mejor a tu situación."
      };
    }
    return {
      whatsapp: "Te proponemos coordinar una *reunión con tu coordinador* para revisar tu caso y definir una ruta de apoyo.",
      email: "Te proponemos coordinar una reunión con tu coordinador para revisar tu caso y definir una ruta de apoyo personalizada."
    };
  }

  function switchMsgTab(channel) {
    document.querySelectorAll(".message-tab-button").forEach((button) => {
      button.classList.toggle("active", button.dataset.messageTab === channel);
    });
    document.getElementById("messagePanelWhatsapp")?.classList.toggle("active", channel === "whatsapp");
    document.getElementById("messagePanelEmail")?.classList.toggle("active", channel === "email");
  }

  async function copyMessage(channel) {
    const text = channel === "email"
      ? document.getElementById("emailMessageText")?.value
      : document.getElementById("whatsappMessageText")?.value;
    await copyTextToClipboard(text || "");
    showToast("Mensaje copiado", "El mensaje personalizado está listo para pegar.", "success");
  }

  function openGeneratedMessage(channel, student) {
    if (channel === "email") {
      const email = String(student.email || "").trim();
      if (!email) {
        showToast("Sin correo registrado", "Agrega un correo para abrir el cliente de email.", "warning");
        return;
      }
      const subject = document.getElementById("emailMessageSubject")?.value || generateEmailSubject(student);
      const body = document.getElementById("emailMessageText")?.value || generatePersonalizedMessage(student, "email");
      window.location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      return;
    }

    const phone = normalizePhoneForWhatsApp(student.phone);
    if (!phone) {
      showToast("Sin número registrado", "Agrega un teléfono para abrir WhatsApp.", "warning");
      return;
    }
    const message = document.getElementById("whatsappMessageText")?.value || generatePersonalizedMessage(student, "whatsapp");
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
  }

  async function registerPersonalizedContact(student) {
    const activeChannel = document.querySelector(".message-tab-button.active")?.dataset.messageTab === "email" ? "correo" : "WhatsApp";
    try {
      await addJourneyEvent(
        student,
        "contacto",
        "Mensaje personalizado enviado",
        `Se generó y envió mensaje por ${activeChannel} basado en su perfil y respuestas de encuesta.`
      );
      await syncStateFromSupabase({ silent: true });
      closeModal("detailModal");
      renderCurrentModule(false);
      showToast("Contacto registrado", `El mensaje por ${activeChannel} fue agregado al journey.`, "success");
    } catch (error) {
      console.error(error);
      showToast("No se pudo registrar el contacto", supabaseErrorMessage(error), "error");
    }
  }

  function normalizePhoneForWhatsApp(phone) {
    const digits = String(phone || "").replace(/\D/g, "");
    if (!digits) return "";
    if (digits.startsWith("51") && digits.length >= 11) return digits;
    return `51${digits}`;
  }

  async function copyTextToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (error) {
      const helper = document.createElement("textarea");
      helper.value = text;
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.appendChild(helper);
      helper.select();
      document.execCommand("copy");
      helper.remove();
    }
  }

  window.switchMsgTab = switchMsgTab;
  window.copyMessage = copyMessage;

  async function changeAlertStatus(id, status) {
    const alert = getAllAlerts().find((item) => item.id === id);
    try {
      await upsertAlertStatus(id, status);
      if (alert) {
        await addJourneyEvent(alert.student, "alerta", `Alerta ${status.toLowerCase()}`, alert.reason);
      }
      await syncStateFromSupabase({ silent: true });
      updateAlertBadges();
      renderCurrentModule(false);
      showToast(status === "Atendida" ? "Alerta atendida" : "Alerta reabierta", "El estado se actualizó correctamente.", "success");
    } catch (error) {
      console.error(error);
      showToast("No se pudo actualizar la alerta", supabaseErrorMessage(error), "error");
    }
  }

  function showInteractionModal(id) {
    const student = state.students.find((item) => item.id === id);
    if (!student) return;
    showDetailModal({
      eyebrow: "Journey estudiantil",
      title: "Registrar interacción",
      body: `
        <div class="field" style="margin-bottom:13px"><span>Tipo de interacción</span><select id="interactionType"><option>Reunión con tutor</option><option>Llamada de seguimiento</option><option>Orientación académica</option><option>Soporte psicológico</option><option>Encuesta completada</option></select></div>
        <label class="field"><span>Detalle</span><textarea id="interactionDetail" rows="4" placeholder="Describe brevemente el resultado de la interacción"></textarea></label>
      `,
      footer: `<button class="secondary-button" id="cancelDetailAction">Cancelar</button><button class="primary-button" id="confirmDetailAction">Guardar interacción</button>`,
      onConfirm: async () => {
        const type = document.getElementById("interactionType").value;
        const detail = document.getElementById("interactionDetail").value.trim() || "Interacción registrada sin comentarios adicionales.";
        try {
          await addJourneyEvent(student, "interaccion", type, detail);
          await syncStateFromSupabase({ silent: true });
          closeModal("detailModal");
          renderJourney();
          showToast("Interacción registrada", "El journey fue actualizado.", "success");
        } catch (error) {
          console.error(error);
          showToast("No se pudo guardar la interacción", supabaseErrorMessage(error), "error");
        }
      }
    });
  }

  async function addJourneyEvent(student, type, title, description) {
    const journeyEvent = { id: createId(), date: new Date().toISOString(), type, title, description };
    student.journey.unshift(journeyEvent);
    student.updatedAt = new Date().toISOString();
    await insertJourneyEvents(student.id, [journeyEvent]);
    return journeyEvent;
  }

  async function processImportFile(file) {
    const extension = file.name.split(".").pop().toLowerCase();
    if (!["csv", "xlsx", "xls"].includes(extension)) {
      showToast("Formato no compatible", "Selecciona un archivo CSV o Excel.", "error");
      return;
    }
    try {
      let records;
      if (extension === "csv") {
        records = parseCsv(await file.text());
      } else if (window.XLSX && (extension === "xlsx" || extension === "xls")) {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        records = XLSX.utils.sheet_to_json(sheet, { defval: "" });
      } else {
        throw new Error("La librería de Excel no está disponible.");
      }
      buildImportPreview(file.name, records);
      renderImport();
      showToast("Archivo analizado", `${records.length} filas fueron procesadas para validación.`, "success");
    } catch (error) {
      console.error(error);
      showToast("No se pudo leer el archivo", "Verifica que el documento no esté dañado y tenga encabezados.", "error");
    }
  }

  function buildImportPreview(fileName, records) {
    const headers = records.length ? Object.keys(records[0]) : [];
    const mapping = {};
    const usedHeaders = new Set();
    Object.entries(FIELD_ALIASES).forEach(([field, aliases]) => {
      const header = findImportHeader(headers, aliases, usedHeaders);
      if (header) {
        mapping[field] = header;
        usedHeaders.add(header);
      }
    });
    const missingColumns = REQUIRED_IMPORT_FIELDS.filter((field) => !mapping[field]).map(importFieldLabel);
    const existingCodes = new Set(state.students.map((student) => student.code.toLowerCase()));
    const fileCodes = new Set();
    const rows = records.map((record) => {
      const raw = {};
      Object.keys(FIELD_ALIASES).forEach((field) => { raw[field] = mapping[field] ? record[mapping[field]] : ""; });
      const student = normalizeStudent(raw);
      const errors = [];
      const codeKey = student.code.toLowerCase();
      const duplicate = Boolean(codeKey && (existingCodes.has(codeKey) || fileCodes.has(codeKey)));
      if (!student.code) errors.push("Código requerido");
      if (!student.name) errors.push("Nombre requerido");
      if (!student.lastName) errors.push("Apellidos requeridos");
      if (!student.career) errors.push("Carrera requerida");
      if (!raw.satisfaction || Number(raw.satisfaction) < 1 || Number(raw.satisfaction) > 10) errors.push("Satisfacción inválida");
      if (duplicate) errors.push("Código duplicado");
      if (missingColumns.length) errors.push("Estructura incompleta");
      if (codeKey) fileCodes.add(codeKey);
      return { student, errors, duplicate };
    });
    state.importPreview = { fileName, rows, missingColumns };
  }

  function findImportHeader(headers, aliases, usedHeaders) {
    const candidates = headers
      .filter((header) => !usedHeaders.has(header))
      .map((header) => ({ header, normalized: normalizeHeader(header) }));
    const normalizedAliases = aliases
      .map(normalizeHeader)
      .filter(Boolean)
      .sort((a, b) => b.length - a.length);

    const exactMatch = candidates.find((candidate) => normalizedAliases.includes(candidate.normalized));
    if (exactMatch) return exactMatch.header;

    const partialMatch = candidates.find((candidate) =>
      normalizedAliases.some((alias) => {
        const shortestLength = Math.min(alias.length, candidate.normalized.length);
        return shortestLength >= 5 &&
          (candidate.normalized.includes(alias) || alias.includes(candidate.normalized));
      })
    );
    return partialMatch?.header || null;
  }

  async function confirmImport() {
    if (!state.importPreview) return;
    const valid = state.importPreview.rows.filter((row) => !row.errors.length).map((row) => row.student);
    if (!valid.length) {
      showToast("Sin registros válidos", "Corrige los errores del archivo antes de importar.", "error");
      return;
    }
    const now = new Date().toISOString();
    valid.forEach((student) => {
      student.journey = [{
        id: createId(),
        date: now,
        type: "registro",
        title: "Importación al sistema",
        description: `Registro importado desde ${state.importPreview.fileName}.`
      }];
    });
    try {
      await supabaseRequest("students", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: valid.map((student) => studentToDbRow(student, "import"))
      });
      await insertJourneyEventsForStudents(valid);
      state.students.push(...valid);
      state.selectedStudentId ||= valid[0].id;
      const imported = valid.length;
      const rejected = state.importPreview.rows.length - valid.length;
      state.importPreview = null;
      recalculateAll();
      await saveState();
      await syncStateFromSupabase({ silent: true });
      updateAlertBadges();
      renderImport();
      showDetailModal({
        eyebrow: "Importación completada",
        title: "Datos procesados correctamente",
        body: `
          <div class="import-summary">
            <div class="summary-box"><strong style="color:${COLORS.blue}">${imported}</strong><span>Importados</span></div>
            <div class="summary-box"><strong style="color:${COLORS.magenta}">${rejected}</strong><span>Omitidos</span></div>
            <div class="summary-box"><strong style="color:${COLORS.gold}">${state.students.length}</strong><span>Total en la plataforma</span></div>
          </div>
          <p style="color:var(--muted);font-size:10px;line-height:1.6">Health Score, riesgo, alertas, segmentos e insights ya fueron recalculados.</p>
        `,
        footer: `<button class="primary-button" id="confirmDetailAction">Ir al dashboard</button>`,
        onConfirm: () => { closeModal("detailModal"); navigate("dashboard"); }
      });
    } catch (error) {
      console.error(error);
      showToast("No se pudo importar", isDuplicateError(error) ? "Supabase detectó códigos duplicados." : supabaseErrorMessage(error), "error");
    }
  }

  function downloadTemplate() {
    const headers = ["Código", "Nombre", "Apellidos", "Carrera", "Ciclo", "Modalidad", "Situación laboral", "Satisfacción (1-10)", "Participación", "Necesidad principal", "Dolor principal", "Canal preferido", "Correo", "Teléfono", "Comentarios"];
    downloadCsv([headers], "plantilla-upn-student-success-360.csv", false);
    showToast("Plantilla descargada", "Completa los encabezados sin modificarlos y vuelve a importar.", "success");
  }

  function handleExportType(type) {
    const actions = {
      all: () => exportStudents(state.students, "todos-los-estudiantes.csv"),
      filtered: () => exportStudents(getFilteredStudents(), "estudiantes-filtrados.csv"),
      risk: () => exportStudents(state.students.filter((student) => student.risk !== "Bajo"), "estudiantes-en-riesgo.csv"),
      alerts: () => exportAlerts(true),
      executive: exportExecutiveReport
    };
    actions[type]?.();
  }

  function exportStudents(students, fileName) {
    if (!students.length) {
      showToast("Sin datos para exportar", "No hay estudiantes en esta selección.", "error");
      return;
    }
    const headers = ["Código", "Nombre", "Apellidos", "Carrera", "Ciclo", "Modalidad", "Situación laboral", "Satisfacción", "Participación", "Health Score", "Riesgo", "Segmento", "Necesidad principal", "Dolor principal", "Canal preferido", "Correo", "Teléfono", "Comentarios"];
    const rows = students.map((student) => [
      student.code, student.name, student.lastName, student.career, student.cycle, student.modality,
      student.work, student.satisfaction, student.participation, student.healthScore, student.risk,
      getPrimarySegment(student).name, student.need, student.pain, student.channel, student.email,
      student.phone, student.comments
    ]);
    downloadCsv([headers, ...rows], fileName);
    showToast("Exportación lista", `${students.length} estudiantes fueron incluidos.`, "success");
  }

  function exportAlerts(onlyPending = false) {
    const alerts = getAllAlerts().filter((alert) => !onlyPending || alert.status === "Pendiente");
    if (!alerts.length) {
      showToast("Sin alertas para exportar", "No existen alertas que coincidan con la selección.", "error");
      return;
    }
    const rows = [
      ["Fecha", "Código", "Estudiante", "Carrera", "Prioridad", "Motivo", "Estado", "Acción sugerida"],
      ...alerts.map((alert) => [formatDate(alert.date), alert.student.code, fullName(alert.student), alert.student.career, alert.priority, alert.reason, alert.status, alert.action])
    ];
    downloadCsv(rows, "alertas-activas.csv");
    showToast("Alertas exportadas", `${alerts.length} registros incluidos.`, "success");
  }

  function exportExecutiveReport() {
    if (!state.students.length) {
      showToast("Sin datos para exportar", "Carga estudiantes para generar el reporte ejecutivo.", "error");
      return;
    }
    const averageHealth = average(state.students.map((student) => student.healthScore));
    const averageSatisfaction = average(state.students.map((student) => student.satisfaction));
    const rows = [
      ["UPN Student Success 360 - Reporte Ejecutivo"],
      ["Generado", new Date().toLocaleString("es-PE")],
      [],
      ["Indicador", "Resultado"],
      ["Total estudiantes", state.students.length],
      ["Health Score promedio", averageHealth],
      ["Satisfacción promedio", averageSatisfaction.toFixed(1)],
      ["Riesgo alto", state.students.filter((student) => student.risk === "Alto").length],
      ["Alertas pendientes", getAllAlerts().filter((alert) => alert.status === "Pendiente").length],
      [],
      ["Insight", "Conclusión"],
      ...calculateInstitutionalInsights().map((item) => [item.title, `${item.value}: ${item.conclusion}`])
    ];
    downloadCsv(rows, "reporte-ejecutivo-upn-success-360.csv");
    showToast("Reporte generado", "El reporte ejecutivo fue exportado correctamente.", "success");
  }

  function calculateProjection() {
    const total = Math.max(state.students.length, 100);
    const currentHigh = state.students.length
      ? state.students.filter((student) => student.risk === "Alto").length
      : Math.round(total * 0.18);
    const baseRate = state.students.length ? Math.max(4, percentage(currentHigh, state.students.length)) : 18;
    const campaignImpact = { Ninguna: 0, Email: 1.5, WhatsApp: 2.5, Ambas: 4 }[state.simulator.campaign];
    const impact =
      state.simulator.pension * 0.16 +
      state.simulator.tutoring * 0.42 +
      state.simulator.scholarships * 0.07 +
      campaignImpact +
      (state.simulator.psychological === "Sí" ? 2.4 : 0);
    const dropoutRate = Math.max(2, baseRate - impact);
    const recovered = Math.max(0, Math.round(total * (baseRate - dropoutRate) / 100));
    const cost =
      total * state.simulator.pension * 11 +
      state.simulator.tutoring * 1500 +
      state.simulator.scholarships * 2400 +
      ({ Ninguna: 0, Email: 1800, WhatsApp: 3200, Ambas: 4300 }[state.simulator.campaign]) +
      (state.simulator.psychological === "Sí" ? 8500 : 0);
    const retainedValue = recovered * 9500;
    const roi = cost ? ((retainedValue - cost) / cost) * 100 : 0;
    return { baseRate, dropoutRate, recovered, cost: Math.round(cost), roi };
  }

  function updateSimulatorProjection() {
    const projection = calculateProjection();
    const pensionValue = document.getElementById("pensionRangeValue");
    const tutoringValue = document.getElementById("tutoringRangeValue");
    const scholarshipValue = document.getElementById("scholarshipRangeValue");
    if (pensionValue) pensionValue.textContent = `${state.simulator.pension}%`;
    if (tutoringValue) tutoringValue.textContent = state.simulator.tutoring;
    if (scholarshipValue) scholarshipValue.textContent = state.simulator.scholarships;
    document.getElementById("projectedDropout").textContent = `${projection.dropoutRate.toFixed(1)}%`;
    document.getElementById("recoveredStudents").textContent = projection.recovered;
    document.getElementById("interventionCost").textContent = `S/ ${formatNumber(projection.cost)}`;
    document.getElementById("projectedRoi").textContent = `${projection.roi.toFixed(0)}%`;
    createSimulatorChart(projection);
  }

  async function saveScenario() {
    const scenario = {
      id: createId(),
      createdAt: new Date().toISOString(),
      controls: { ...state.simulator },
      projection: calculateProjection()
    };
    try {
      await insertScenarioRecord(scenario);
      state.scenarios.push(scenario);
      await syncStateFromSupabase({ silent: true });
      renderSimulator();
      showToast("Escenario guardado", "Ya puedes compararlo en la tabla inferior.", "success");
    } catch (error) {
      console.error(error);
      showToast("No se pudo guardar el escenario", supabaseErrorMessage(error), "error");
    }
  }

  async function deleteScenario(id) {
    try {
      await deleteScenarioRecord(id);
      state.scenarios = state.scenarios.filter((scenario) => scenario.id !== id);
      await syncStateFromSupabase({ silent: true });
      renderSimulator();
      showToast("Escenario eliminado", "La comparación fue retirada.", "success");
    } catch (error) {
      console.error(error);
      showToast("No se pudo eliminar el escenario", supabaseErrorMessage(error), "error");
    }
  }

  function getFilteredStudents() {
    const filters = state.studentFilters;
    const search = stripAccents(filters.search.toLowerCase());
    const filtered = state.students.filter((student) => {
      const haystack = stripAccents(`${student.code} ${fullName(student)} ${student.career}`.toLowerCase());
      return (!search || haystack.includes(search)) &&
        (!filters.career || student.career === filters.career) &&
        (!filters.cycle || student.cycle === filters.cycle) &&
        (!filters.modality || student.modality === filters.modality) &&
        (!filters.risk || student.risk === filters.risk) &&
        (!filters.segment || getStudentSegments(student).includes(filters.segment));
    });
    return filtered.sort((a, b) => compareValues(a, b, state.sort.key) * (state.sort.direction === "asc" ? 1 : -1));
  }

  function getFilteredAlerts() {
    const filters = state.alertFilters;
    const search = stripAccents(filters.search.toLowerCase());
    return getAllAlerts().filter((alert) => {
      const haystack = stripAccents(`${fullName(alert.student)} ${alert.reason} ${alert.student.code}`.toLowerCase());
      return (!search || haystack.includes(search)) &&
        (!filters.priority || alert.priority === filters.priority) &&
        (!filters.status || alert.status === filters.status) &&
        (!filters.career || alert.student.career === filters.career);
    });
  }

  function sortStudents(key) {
    if (state.sort.key === key) state.sort.direction = state.sort.direction === "asc" ? "desc" : "asc";
    else state.sort = { key, direction: "asc" };
    renderStudents();
  }

  function compareValues(a, b, key) {
    if (key === "cycle") return CYCLE_ORDER.indexOf(a.cycle) - CYCLE_ORDER.indexOf(b.cycle);
    if (key === "risk") return riskRank(a.risk) - riskRank(b.risk);
    const valueA = typeof a[key] === "string" ? stripAccents(a[key].toLowerCase()) : a[key];
    const valueB = typeof b[key] === "string" ? stripAccents(b[key].toLowerCase()) : b[key];
    return valueA > valueB ? 1 : valueA < valueB ? -1 : 0;
  }

  function calculateInstitutionalInsights() {
    const careerGroups = groupBy(state.students, "career");
    const careerAverages = Object.entries(careerGroups).map(([career, students]) => ({
      career,
      satisfaction: average(students.map((student) => student.satisfaction))
    })).sort((a, b) => b.satisfaction - a.satisfaction);
    const cycleGroups = groupBy(state.students, "cycle");
    const riskiestCycle = Object.entries(cycleGroups).map(([cycle, students]) => ({
      cycle,
      rate: percentage(students.filter((student) => student.risk !== "Bajo").length, students.length)
    })).sort((a, b) => b.rate - a.rate)[0];
    const modality = mostFrequent(state.students.map((student) => student.modality));
    const channel = mostFrequent(state.students.map((student) => student.channel));
    const need = mostFrequent(state.students.map((student) => student.need).filter(Boolean));
    const pain = mostFrequent(state.students.map((student) => student.pain).filter(Boolean));
    const workers = state.students.filter((student) => student.work !== "No trabaja").length;
    return [
      { icon: "↗", title: "Mayor satisfacción", value: careerAverages[0]?.career || "Sin datos", conclusion: `Lidera la experiencia con ${careerAverages[0]?.satisfaction.toFixed(1) || 0}/10 de satisfacción promedio.`, color: COLORS.blue },
      { icon: "↘", title: "Menor satisfacción", value: careerAverages.at(-1)?.career || "Sin datos", conclusion: `Registra ${careerAverages.at(-1)?.satisfaction.toFixed(1) || 0}/10 y merece una revisión cualitativa.`, color: COLORS.magenta },
      { icon: "△", title: "Ciclo con mayor riesgo", value: `Ciclo ${riskiestCycle?.cycle || "-"}`, conclusion: `${riskiestCycle?.rate || 0}% se encuentra en riesgo medio o alto.`, color: COLORS.gold },
      { icon: "◫", title: "Modalidad más frecuente", value: modality || "Sin datos", conclusion: "Concentra la mayor parte de la población estudiantil analizada.", color: COLORS.purple },
      { icon: "◇", title: "Canal más utilizado", value: channel || "Sin datos", conclusion: "Debe priorizarse para campañas de seguimiento y reenganche.", color: COLORS.blue },
      { icon: "◎", title: "Necesidad más frecuente", value: need || "No especificada", conclusion: "Representa una oportunidad para diseñar una respuesta institucional escalable.", color: COLORS.gold },
      { icon: "!", title: "Dolor más frecuente", value: pain || "No especificado", conclusion: "Conviene profundizar sus causas y responsables de solución.", color: COLORS.magenta },
      { icon: "▣", title: "Estudiantes trabajadores", value: `${percentage(workers, state.students.length)}%`, conclusion: `${workers} estudiantes combinan sus estudios con alguna actividad laboral.`, color: COLORS.purple }
    ];
  }

  function buildNarrativeInsights() {
    const insights = calculateInstitutionalInsights();
    const highRiskByCareer = Object.entries(groupBy(state.students, "career"))
      .map(([career, students]) => ({ career, rate: percentage(students.filter((student) => student.risk === "Alto").length, students.length) }))
      .sort((a, b) => b.rate - a.rate)[0];
    return [
      `${highRiskByCareer.career} presenta la mayor proporción de riesgo alto, con ${highRiskByCareer.rate}% en zona crítica.`,
      `${insights[0].value} lidera la satisfacción institucional este ciclo.`,
      `${insights[5].value} es la necesidad más repetida entre los estudiantes.`,
      `El ${insights[7].value} de la población combina trabajo y estudios.`
    ];
  }

  function buildStrategicRecommendations() {
    const highRisk = state.students.filter((student) => student.risk === "Alto").length;
    const lowParticipation = state.students.filter((student) => student.participation === "Baja").length;
    const fullTime = state.students.filter((student) => student.work === "Tiempo completo").length;
    return [
      highRisk ? `Activar una célula de intervención para ${highRisk} ${pluralize(highRisk, "estudiante", "estudiantes")} en riesgo alto.` : "Mantener monitoreo preventivo semanal para anticipar nuevas señales.",
      lowParticipation ? `Implementar una campaña de reenganche para ${lowParticipation} ${pluralize(lowParticipation, "estudiante", "estudiantes")} con baja participación.` : "Escalar las prácticas que sostienen la participación actual.",
      fullTime ? `Diseñar opciones flexibles para ${fullTime} ${pluralize(fullTime, "estudiante que trabaja", "estudiantes que trabajan")} tiempo completo.` : "Reforzar tutorías y comunidad durante los primeros ciclos."
    ];
  }

  function buildEmpathyMap(student) {
    const lowSatisfaction = student.satisfaction < 6;
    const worker = student.work !== "No trabaja";
    return [
      {
        icon: "💭", title: "Qué piensa y siente", color: COLORS.purple,
        items: [
          lowSatisfaction ? "Siente que su experiencia actual no cubre completamente sus expectativas." : "Percibe valor en continuar y avanzar en su carrera.",
          worker ? "Le preocupa equilibrar responsabilidades laborales y académicas." : "Busca consolidar su identidad y autonomía universitaria.",
          `Su necesidad central es: ${student.need}.`
        ]
      },
      {
        icon: "👁", title: "Qué ve", color: COLORS.blue,
        items: [
          `Una experiencia principalmente ${student.modality.toLowerCase()}.`,
          `Compañeros que atraviesan retos propios del ciclo ${student.cycle}.`,
          worker ? "Horarios y exigencias que compiten por su tiempo." : "Oportunidades para participar más en la vida universitaria."
        ]
      },
      {
        icon: "◖", title: "Qué escucha", color: COLORS.gold,
        items: [
          "Mensajes de docentes, compañeros y familiares sobre su progreso.",
          `Comunicaciones institucionales principalmente por ${student.channel}.`,
          student.risk === "Alto" ? "Preocupación por su continuidad académica." : "Expectativas de crecimiento profesional."
        ]
      },
      {
        icon: "🗣", title: "Qué dice y hace", color: COLORS.magenta,
        items: [
          `Declara una satisfacción de ${student.satisfaction}/10.`,
          `Su nivel de participación es ${student.participation.toLowerCase()}.`,
          student.comments || "No ha dejado comentarios cualitativos adicionales."
        ]
      },
      {
        icon: "!", title: "Dolores", color: COLORS.magenta,
        items: [
          student.pain || "No ha especificado un dolor principal.",
          worker ? "Disponibilidad de tiempo limitada." : "Presión por responder a las exigencias académicas.",
          student.risk !== "Bajo" ? "Posible desconexión progresiva con la institución." : "Riesgo de que necesidades no expresadas pasen inadvertidas."
        ]
      },
      {
        icon: "◎", title: "Necesidades y ganancias", color: COLORS.blue,
        items: [
          student.need || "Orientación clara y acompañamiento oportuno.",
          "Sentir que la universidad reconoce su contexto individual.",
          `Recibir soporte útil a través de ${student.channel}.`
        ]
      }
    ];
  }

  function renderTimeline(student) {
    const automaticAlerts = getAlerts(student).map((alert) => ({
      id: `timeline-${alert.id}`,
      date: alert.date,
      type: "alerta",
      title: alert.reason,
      description: `Acción sugerida: ${alert.action}.`
    }));
    const events = [...student.journey, ...automaticAlerts].sort((a, b) => new Date(b.date) - new Date(a.date));
    return `
      <div class="timeline">
        ${events.map((event) => {
      const meta = journeyTypeMeta(event.type);
      return `
            <div class="timeline-item">
              <div class="timeline-dot" style="--item-color:${meta.color}">${meta.icon}</div>
              <article class="card timeline-content">
                <header><h3>${escapeHtml(event.title)}</h3><time>${formatDateTime(event.date)}</time></header>
                <p>${escapeHtml(event.description)}</p>
              </article>
            </div>
          `;
    }).join("")}
      </div>
    `;
  }

  function getRecentActivity(limit) {
    return state.students
      .flatMap((student) => student.journey.map((event) => ({ ...event, student })))
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, limit);
  }

  function createSatisfactionTrendChart() {
    const averageValue = average(state.students.map((student) => student.satisfaction));
    const labels = ["2024-I", "2024-II", "2025-I", "2025-II", "2026-I", "Actual"];
    const offsets = [-0.8, -0.5, -0.65, -0.25, -0.15, 0];
    const data = offsets.map((offset) => clamp(Number((averageValue + offset).toFixed(1)), 1, 10));
    createChart("satisfactionTrendChart", {
      type: "line",
      data: { labels, datasets: [{ label: "Satisfacción", data, borderColor: COLORS.gold, backgroundColor: "rgba(251,188,53,.12)", fill: true, tension: 0.38, pointRadius: 3, pointBackgroundColor: COLORS.gold }] },
      options: chartOptions({ scales: true, min: 0, max: 10 })
    });
  }

  function createRiskByCareerChart(canvasId) {
    const groups = groupBy(state.students, "career");
    const labels = Object.keys(groups).slice(0, 7);
    createChart(canvasId, {
      type: "bar",
      data: {
        labels,
        datasets: [
          { label: "Bajo", data: labels.map((career) => groups[career].filter((student) => student.risk === "Bajo").length), backgroundColor: COLORS.blue, borderRadius: 4 },
          { label: "Medio", data: labels.map((career) => groups[career].filter((student) => student.risk === "Medio").length), backgroundColor: COLORS.gold, borderRadius: 4 },
          { label: "Alto", data: labels.map((career) => groups[career].filter((student) => student.risk === "Alto").length), backgroundColor: COLORS.magenta, borderRadius: 4 }
        ]
      },
      options: chartOptions({ scales: true, stacked: true })
    });
  }

  function createSegmentChart(canvasId) {
    const counts = SEGMENTS.map((segment) => state.students.filter((student) => getPrimarySegment(student).id === segment.id).length);
    const active = SEGMENTS.map((segment, index) => ({ ...segment, count: counts[index] })).filter((segment) => segment.count);
    createChart(canvasId, {
      type: "doughnut",
      data: {
        labels: active.map((segment) => segment.name),
        datasets: [{ data: active.map((segment) => segment.count), backgroundColor: active.map((segment) => segment.color), borderColor: getCssVariable("--panel"), borderWidth: 3, hoverOffset: 7 }]
      },
      options: chartOptions({ doughnut: true })
    });
  }

  function createCareerRadarChart() {
    const groups = groupBy(state.students, "career");
    const entries = Object.entries(groups).slice(0, 6);
    createChart("careerRadarChart", {
      type: "radar",
      data: {
        labels: entries.map(([career]) => shortText(career, 17)),
        datasets: [{ label: "Satisfacción", data: entries.map(([, students]) => average(students.map((student) => student.satisfaction))), borderColor: COLORS.purple, backgroundColor: "rgba(147,12,245,.17)", pointBackgroundColor: COLORS.blue, borderWidth: 2 }]
      },
      options: chartOptions({ radar: true, max: 10 })
    });
  }

  function createCompetencyRadar(student) {
    const base = student.healthScore / 10;
    const participation = { Alta: 9, Media: 6.5, Baja: 3.5 }[student.participation];
    createChart("competencyRadarChart", {
      type: "radar",
      data: {
        labels: ["Compromiso", "Autonomía", "Participación", "Adaptación", "Bienestar"],
        datasets: [{
          label: fullName(student),
          data: [
            clamp((student.satisfaction + participation) / 2, 1, 10),
            clamp(base + (student.work === "No trabaja" ? 0 : 0.8), 1, 10),
            participation,
            clamp(base + (CYCLE_ORDER.indexOf(student.cycle) / 10), 1, 10),
            clamp(student.satisfaction - (hasNegativeComments(student) ? 2 : 0), 1, 10)
          ],
          borderColor: COLORS.gold,
          backgroundColor: "rgba(251,188,53,.14)",
          pointBackgroundColor: COLORS.blue
        }]
      },
      options: chartOptions({ radar: true, max: 10 })
    });
  }

  function createJourneyChart(student) {
    const offsets = [-1.8, -1.3, -0.9, -0.5, -0.2, 0];
    createChart("journeySatisfactionChart", {
      type: "line",
      data: {
        labels: ["Inicio", "Hito 1", "Hito 2", "Hito 3", "Hito 4", "Actual"],
        datasets: [{ data: offsets.map((offset) => clamp(student.satisfaction + offset, 1, 10)), borderColor: COLORS.blue, backgroundColor: "rgba(32,187,250,.12)", fill: true, tension: 0.4, pointRadius: 2 }]
      },
      options: chartOptions({ scales: true, min: 0, max: 10, legend: false })
    });
  }

  function createSimulatorChart(projection) {
    createChart("simulatorChart", {
      type: "bar",
      data: {
        labels: ["Escenario actual", "Escenario simulado"],
        datasets: [{ label: "Deserción proyectada (%)", data: [projection.baseRate, projection.dropoutRate], backgroundColor: [COLORS.magenta, COLORS.blue], borderRadius: 7, barThickness: 55 }]
      },
      options: chartOptions({ scales: true, min: 0, max: Math.max(25, Math.ceil(projection.baseRate + 5)), legend: false })
    });
  }

  function createChart(canvasId, config) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || !window.Chart) return;
    state.charts[canvasId]?.destroy();
    state.charts[canvasId] = new Chart(canvas, config);
  }

  function destroyCharts() {
    Object.values(state.charts).forEach((chart) => chart?.destroy());
    state.charts = {};
  }

  function chartOptions(options = {}) {
    const textColor = getCssVariable("--muted");
    const base = {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 700 },
      plugins: {
        legend: {
          display: options.legend !== false,
          position: "bottom",
          labels: { color: textColor, usePointStyle: true, boxWidth: 7, padding: 14, font: { family: "Inter", size: 9 } }
        },
        tooltip: {
          backgroundColor: "#111111",
          titleFont: { family: "Inter", size: 10 },
          bodyFont: { family: "Inter", size: 9 },
          padding: 10,
          cornerRadius: 8
        }
      }
    };
    if (options.scales) {
      base.scales = {
        x: { stacked: options.stacked || false, grid: { display: false }, ticks: { color: textColor, font: { size: 8, family: "Inter" }, maxRotation: 35, minRotation: 0 } },
        y: { stacked: options.stacked || false, min: options.min, max: options.max, beginAtZero: true, grid: { color: COLORS.grid }, ticks: { color: textColor, font: { size: 8, family: "Inter" } } }
      };
    }
    if (options.radar) {
      base.scales = {
        r: {
          min: 0,
          max: options.max || 10,
          grid: { color: COLORS.grid },
          angleLines: { color: COLORS.grid },
          pointLabels: { color: textColor, font: { size: 8, family: "Inter" } },
          ticks: { display: false }
        }
      };
    }
    if (options.doughnut) base.cutout = "68%";
    return base;
  }

  function updateAlertBadges() {
    const count = getAllAlerts().filter((alert) => alert.status === "Pendiente").length;
    document.getElementById("sidebarAlertBadge").textContent = count;
    document.getElementById("headerAlertBadge").textContent = count;
  }

  function openModal(id) {
    const modal = document.getElementById(id);
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    if (!document.querySelector(".modal-backdrop.open")) document.body.style.overflow = "";
  }

  function showDetailModal({ eyebrow, title, body, footer, onConfirm }) {
    document.getElementById("detailModalEyebrow").textContent = eyebrow;
    document.getElementById("detailModalTitle").textContent = title;
    document.getElementById("detailModalBody").innerHTML = body;
    document.getElementById("detailModalFooter").innerHTML = footer;
    const cancel = document.getElementById("cancelDetailAction");
    const confirm = document.getElementById("confirmDetailAction");
    cancel?.addEventListener("click", () => closeModal("detailModal"));
    confirm?.addEventListener("click", onConfirm);
    openModal("detailModal");
  }

  function showToast(title, message, type = "success") {
    const colors = { success: COLORS.blue, error: COLORS.magenta, warning: COLORS.gold };
    const icons = { success: "✓", error: "!", warning: "△" };
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.style.setProperty("--toast-color", colors[type] || COLORS.blue);
    toast.innerHTML = `<span class="toast-icon">${icons[type] || "✓"}</span><div><strong>${escapeHtml(title)}</strong><small>${escapeHtml(message)}</small></div>`;
    elements.toastRegion.appendChild(toast);
    window.setTimeout(() => {
      toast.classList.add("removing");
      window.setTimeout(() => toast.remove(), 250);
    }, 3600);
  }

  function openSidebar() {
    elements.sidebar.classList.add("open");
    elements.overlay.classList.add("open");
  }

  function closeSidebar() {
    elements.sidebar.classList.remove("open");
    elements.overlay.classList.remove("open");
  }

  function toggleTheme() {
    const theme = document.body.classList.contains("light-theme") ? "dark" : "light";
    state.theme = theme;
    applyTheme(theme);
    saveState().catch((error) => showToast("No se pudo guardar el tema", supabaseErrorMessage(error), "error"));
    if (!elements.adminApp.hidden) renderCurrentModule(false);
  }

  function applyTheme(theme) {
    document.body.classList.toggle("light-theme", theme === "light");
    const icon = theme === "light" ? "☀" : "☾";
    document.getElementById("themeToggle").textContent = icon;
    document.getElementById("publicThemeToggle").textContent = icon;
  }

  function setCurrentDate() {
    document.getElementById("currentDate").textContent = new Intl.DateTimeFormat("es-PE", {
      weekday: "long", day: "numeric", month: "long", year: "numeric"
    }).format(new Date());
  }

  function renderNoData(title, description) {
    return `
      <section class="empty-state">
        <div class="empty-state-card">
          <div class="empty-visual"><div class="brand-mark brand-mark--large"><span></span><span></span><span></span></div></div>
          <span class="eyebrow">Módulo listo</span>
          <h2>${escapeHtml(title)}</h2>
          <p>${escapeHtml(description)}</p>
          <div class="button-row">
            <button class="primary-button" data-action="go-import">⇧ Importar estudiantes</button>
            <button class="secondary-button" data-action="add-student">＋ Agregar manualmente</button>
          </div>
        </div>
      </section>
    `;
  }

  function renderKpi(label, value, foot, color, icon) {
    const numericValue = Number.parseFloat(String(value)) || 0;
    return `
      <article class="card kpi-card hoverable" style="--accent:${color}">
        <div class="kpi-top"><span class="kpi-label">${escapeHtml(label)}</span><span class="kpi-icon">${icon}</span></div>
        <strong class="kpi-value" data-count-value="${numericValue}" data-display-value="${escapeAttr(value)}">${escapeHtml(value)}</strong>
        <div class="kpi-foot"><span style="color:${color}">●</span>${escapeHtml(foot)}</div>
      </article>
    `;
  }

  function animateCounters() {
    document.querySelectorAll("[data-count-value]").forEach((element) => {
      const target = Number(element.dataset.countValue);
      const display = element.dataset.displayValue;
      if (!Number.isFinite(target)) return;
      const start = performance.now();
      const duration = 650;
      const numericMatch = display.match(/^-?\d+(?:\.\d+)?/);
      const decimals = numericMatch?.[0].includes(".") ? 1 : 0;
      const suffix = numericMatch ? display.slice(numericMatch[0].length) : "";
      const tick = (now) => {
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        element.textContent = `${(target * eased).toFixed(decimals)}${suffix}`;
        if (progress < 1) requestAnimationFrame(tick);
        else element.textContent = display;
      };
      requestAnimationFrame(tick);
    });
  }

  function cardHeader(title, subtitle) {
    return `<div class="card-header"><div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(subtitle)}</p></div></div>`;
  }

  function renderFilterSelect(id, placeholder, options, selected, labelFn = (value) => value) {
    return `<select id="${id}"><option value="">${escapeHtml(placeholder)}</option>${options.map((option) => `<option value="${escapeAttr(option)}" ${selected === option ? "selected" : ""}>${escapeHtml(labelFn(option))}</option>`).join("")}</select>`;
  }

  function renderStudentSelector(id, selectedId) {
    return `<select id="${id}">${state.students.map((student) => `<option value="${student.id}" ${student.id === selectedId ? "selected" : ""}>${escapeHtml(fullName(student))} · ${escapeHtml(student.code)}</option>`).join("")}</select>`;
  }

  function renderSortableHeader(key, label) {
    const arrow = state.sort.key === key ? (state.sort.direction === "asc" ? " ↑" : " ↓") : "";
    return `<th class="sortable" data-action="sort-students" data-key="${key}">${label}${arrow}</th>`;
  }

  function renderRiskBadge(risk) {
    return `<span class="badge badge-${risk === "Alto" ? "high" : risk === "Medio" ? "medium" : "low"}">${escapeHtml(risk)}</span>`;
  }

  function renderScoreCell(score) {
    return `<div class="score-cell"><strong style="color:${healthColor(score)}">${score}</strong><div class="progress"><span style="width:${score}%;--progress-color:${healthColor(score)}"></span></div></div>`;
  }

  function renderGauge(score) {
    return `<div class="gauge" style="--score:${score};--gauge-color:${healthColor(score)}"><div class="gauge-value"><strong>${score}</strong><small>${healthLabel(score)}</small></div></div>`;
  }

  function renderAlertListItem(alert) {
    return `
      <div class="list-item">
        <div class="list-icon" style="--item-color:${alert.priority === "Alta" ? COLORS.magenta : COLORS.gold}">!</div>
        <div class="list-copy"><strong>${escapeHtml(alert.reason)}</strong><p>${escapeHtml(fullName(alert.student))} · ${escapeHtml(alert.student.career)}</p></div>
        <span class="list-meta">${formatDate(alert.date)}</span>
      </div>
    `;
  }

  function renderSimpleListItem(icon, text, color) {
    return `<div class="list-item"><div class="list-icon" style="--item-color:${color}">${icon}</div><div class="list-copy"><strong>${escapeHtml(text)}</strong></div></div>`;
  }

  function renderActivityListItem(activity) {
    const meta = journeyTypeMeta(activity.type);
    return `<div class="list-item"><div class="list-icon" style="--item-color:${meta.color}">${meta.icon}</div><div class="list-copy"><strong>${escapeHtml(activity.title)}</strong><p>${escapeHtml(fullName(activity.student))}</p></div><span class="list-meta">${formatDate(activity.date)}</span></div>`;
  }

  function renderMiniEmpty(text) {
    return `<div class="empty-inline"><strong>Todo en orden</strong><p>${escapeHtml(text)}</p></div>`;
  }

  function infoBlock(label, value, color = "") {
    return `<div class="info-block" ${color ? `style="border-left:3px solid ${color}"` : ""}><span>${escapeHtml(label)}</span><p>${escapeHtml(value)}</p></div>`;
  }

  function renderExportButton(type, title, description) {
    return `<button class="export-button" data-action="export-data" data-export-type="${type}"><div><strong>${escapeHtml(title)}</strong><small>${escapeHtml(description)}</small></div><span>⇩</span></button>`;
  }

  function renderRangeControl(id, label, value, min, max, step, suffix) {
    return `<div class="control-group"><div class="control-label"><span>${label}</span><span class="control-value" id="${id}Value">${value}${suffix}</span></div><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${escapeAttr(label)}"></div>`;
  }

  function renderAndRestoreInput(renderer, inputId, value) {
    renderer();
    requestAnimationFrame(() => {
      const input = document.getElementById(inputId);
      if (!input) return;
      input.focus();
      input.setSelectionRange(value.length, value.length);
    });
  }

  function getSelectedStudent() {
    return state.students.find((student) => student.id === state.selectedStudentId) || state.students[0];
  }

  function healthColor(score) {
    return score >= 80 ? COLORS.blue : score >= 50 ? COLORS.gold : COLORS.magenta;
  }

  function healthLabel(score) {
    return score >= 80 ? "Excelente" : score >= 50 ? "Atención" : "Riesgo";
  }

  function healthBadgeClass(score) {
    return score >= 80 ? "badge-excellent" : score >= 50 ? "badge-attention" : "badge-risk";
  }

  function healthExplanation(student) {
    const reasons = [];
    if (student.satisfaction >= 8) reasons.push("alta satisfacción");
    if (student.satisfaction < 5) reasons.push("satisfacción crítica");
    if (student.participation === "Alta") reasons.push("participación sólida");
    if (student.participation === "Baja") reasons.push("baja participación");
    if (student.work === "Tiempo completo") reasons.push("carga laboral completa");
    if (hasNegativeComments(student)) reasons.push("señales negativas en comentarios");
    if (!reasons.length) reasons.push("indicadores dentro del rango esperado");
    return `${healthLabel(student.healthScore)} por ${reasons.slice(0, 3).join(", ")}.`;
  }

  function satisfactionMessage(value) {
    if (value >= 8) return "Experiencia destacada";
    if (value >= 6) return "Con oportunidades de mejora";
    return "Requiere intervención";
  }

  function interventionForRisk(risk) {
    return risk === "Alto" ? "Contacto en 48 horas" : risk === "Medio" ? "Seguimiento esta semana" : "Monitoreo preventivo";
  }

  function priorityBadgeClass(priority) {
    return priority === "Alta" ? "badge-high" : priority === "Media" ? "badge-medium" : "badge-low";
  }

  function journeyTypeMeta(type) {
    const map = {
      registro: { icon: "＋", color: COLORS.blue },
      actualizacion: { icon: "↻", color: COLORS.gold },
      alerta: { icon: "!", color: COLORS.magenta },
      contacto: { icon: "◖", color: COLORS.purple },
      interaccion: { icon: "◇", color: COLORS.blue },
      plan: { icon: "✦", color: COLORS.gold }
    };
    return map[type] || { icon: "•", color: COLORS.blue };
  }

  function hasNegativeComments(student) {
    const text = stripAccents(String(student.comments || "").toLowerCase());
    return NEGATIVE_WORDS.some((word) => text.includes(stripAccents(word)));
  }

  function riskRank(risk) {
    return { Bajo: 1, Medio: 2, Alto: 3 }[risk] || 0;
  }

  function priorityRank(priority) {
    return { Alta: 1, Media: 2, Baja: 3 }[priority] || 4;
  }

  function groupBy(items, key) {
    return items.reduce((result, item) => {
      const value = typeof key === "function" ? key(item) : item[key];
      (result[value] ||= []).push(item);
      return result;
    }, {});
  }

  function mostFrequent(values) {
    if (!values.length) return "";
    const counts = values.reduce((result, value) => {
      const clean = String(value || "No especificado").trim() || "No especificado";
      result[clean] = (result[clean] || 0) + 1;
      return result;
    }, {});
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  }

  function average(values) {
    if (!values.length) return 0;
    return Math.round((values.reduce((sum, value) => sum + Number(value || 0), 0) / values.length) * 10) / 10;
  }

  function percentage(part, total) {
    return total ? Math.round((part / total) * 100) : 0;
  }

  function pluralize(count, singular, plural) {
    return Number(count) === 1 ? singular : plural;
  }

  function unique(values) {
    return [...new Set(values.filter(Boolean))];
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function fullName(student) {
    return `${student.name || ""} ${student.lastName || ""}`.trim() || "Estudiante sin nombre";
  }

  function getInitials(student) {
    return `${student.name?.[0] || "E"}${student.lastName?.[0] || ""}`.toUpperCase();
  }

  function stripAccents(value) {
    return String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function normalizeHeader(value) {
    return stripAccents(String(value).trim().toLowerCase()).replace(/[^a-z0-9]/g, "");
  }

  function importFieldLabel(field) {
    const labels = {
      code: "Código", name: "Nombre", lastName: "Apellidos", career: "Carrera",
      cycle: "Ciclo", modality: "Modalidad", satisfaction: "Satisfacción", participation: "Participación"
    };
    return labels[field] || field;
  }

  function shortText(value, length) {
    return value.length > length ? `${value.slice(0, length - 1)}…` : value;
  }

  function formatDate(value) {
    return new Intl.DateTimeFormat("es-PE", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));
  }

  function formatDateTime(value) {
    return new Intl.DateTimeFormat("es-PE", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
  }

  function formatNumber(value) {
    return new Intl.NumberFormat("es-PE").format(value);
  }

  function createId() {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  }

  function getCssVariable(name) {
    return getComputedStyle(document.body).getPropertyValue(name).trim();
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[character]);
  }

  function escapeAttr(value) {
    return escapeHtml(value);
  }

  function parseCsv(text) {
    text = text.replace(/\0/g, "");
    if (text.startsWith("\uFEFF")) {
      text = text.slice(1);
    }
    const firstLine = text.split(/\r?\n|\r/)[0] || "";
    let delimiter = ",";
    let commaCount = 0;
    let semicolonCount = 0;
    let tabCount = 0;
    let inQuotes = false;
    for (let i = 0; i < firstLine.length; i++) {
      const char = firstLine[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (!inQuotes) {
        if (char === ',') commaCount++;
        else if (char === ';') semicolonCount++;
        else if (char === '\t') tabCount++;
      }
    }
    if (semicolonCount > commaCount && semicolonCount > tabCount) {
      delimiter = ";";
    } else if (tabCount > commaCount && tabCount > semicolonCount) {
      delimiter = "\t";
    }

    const rows = [];
    let row = [];
    let cell = "";
    let quoted = false;
    for (let index = 0; index < text.length; index += 1) {
      const character = text[index];
      if (character === '"') {
        if (quoted && text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else quoted = !quoted;
      } else if (character === delimiter && !quoted) {
        row.push(cell);
        cell = "";
      } else if ((character === "\n" || character === "\r") && !quoted) {
        if (character === "\r" && text[index + 1] === "\n") index += 1;
        row.push(cell);
        if (row.some((value) => value.trim())) rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += character;
      }
    }
    row.push(cell);
    if (row.some((value) => value.trim())) rows.push(row);
    const headers = rows.shift()?.map((header) => header.trim()) || [];
    return rows.map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] || ""])));
  }

  function downloadCsv(rows, fileName, addBom = true) {
    const content = rows.map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([addBom ? `\uFEFF${content}` : content], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(link.href);
  }

  init();
})();


