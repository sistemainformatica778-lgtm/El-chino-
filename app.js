const STORAGE_KEY = "chato-taller-records-v1";
const MAX_PHOTOS = 4;
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const jobForm = $("#job-form");
const reportForm = $("#report-form");
const reportDialog = $("#report-dialog");
const detailDialog = $("#detail-dialog");
const toast = $("#toast");
let records = loadRecords();
let selectedPhotos = [];
let activeFilter = "all";
let toastTimer;

function loadRecords() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{"jobs":[],"reports":[]}');
    return {
      jobs: Array.isArray(stored.jobs) ? stored.jobs : [],
      reports: Array.isArray(stored.reports) ? stored.reports : [],
    };
  } catch {
    return { jobs: [], reports: [] };
  }
}

function saveRecords(nextRecords) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextRecords));
    records = nextRecords;
    return true;
  } catch {
    showToast("No se pudo guardar. El almacenamiento del dispositivo está lleno.");
    return false;
  }
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function localDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(dateString, options = { day: "numeric", month: "short", year: "numeric" }) {
  if (!dateString) return "Sin fecha";
  const date = new Date(`${dateString}T12:00:00`);
  return Number.isNaN(date.getTime()) ? "Sin fecha" : new Intl.DateTimeFormat("es-MX", options).format(date);
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 3000);
}

function render() {
  renderJobs();
  renderReports();
  $("#pending-stat").textContent = records.jobs.length;
  $("#pending-nav-count").textContent = records.jobs.length;
  $("#reports-stat").textContent = records.reports.length;
  const technicians = new Set(records.reports.map((report) => report.technician.trim().toLocaleLowerCase()).filter(Boolean));
  $("#team-stat").textContent = technicians.size;
  $("#all-count").textContent = records.jobs.length;
  $("#report-total").textContent = `${records.reports.length} ${records.reports.length === 1 ? "reporte" : "reportes"}`;
}

function renderJobs() {
  const query = $("#job-search").value.trim().toLocaleLowerCase();
  const today = localDate();
  const matches = records.jobs.filter((job) => {
    const textMatches = `${job.title} ${job.location} ${job.description || ""}`.toLocaleLowerCase().includes(query);
    return textMatches && (activeFilter !== "today" || job.date === today);
  }).sort((a, b) => a.date.localeCompare(b.date));

  $("#job-list").innerHTML = matches.map((job) => {
    const overdue = job.date < today;
    return `<article class="job-card">
      <div class="job-card-top"><div class="job-title-row"><span class="job-marker">⌖</span><h3>${escapeHtml(job.title)}</h3></div>
      <span class="job-status${overdue ? " overdue" : ""}">${overdue ? "Atrasado" : "Pendiente"}</span></div>
      ${job.description ? `<p class="job-description">${escapeHtml(job.description)}</p>` : ""}
      <div class="job-meta"><span>⌖ ${escapeHtml(job.location)}</span><span>▦ ${escapeHtml(formatDate(job.date))}</span></div>
      <div class="job-actions"><button class="button button-outline button-small delete-job" type="button" data-delete-job="${escapeHtml(job.id)}" aria-label="Eliminar ${escapeHtml(job.title)}" title="Eliminar trabajo">×</button><button class="button button-primary button-small" type="button" data-report-job="${escapeHtml(job.id)}">Reportar trabajo <span>→</span></button></div>
    </article>`;
  }).join("");

  const noJobs = matches.length === 0;
  $("#jobs-empty").classList.toggle("hidden", !noJobs);
  $("#job-list").classList.toggle("hidden", noJobs);
  if (noJobs && (query || records.jobs.length)) {
    $("#empty-title").textContent = query ? "No encontramos resultados" : "No hay trabajos para hoy";
    $("#empty-copy").textContent = query ? "Prueba con otro nombre o ubicación." : "No tienes trabajos programados para hoy.";
    $("#empty-new-job").classList.toggle("hidden", query.length > 0);
  } else {
    $("#empty-title").textContent = "¡Todo al día!";
    $("#empty-copy").textContent = "No hay trabajos pendientes. Puedes crear uno nuevo cuando lo necesites.";
    $("#empty-new-job").classList.remove("hidden");
  }
}

function renderReports() {
  const query = $("#report-search").value.trim().toLocaleLowerCase();
  const matches = records.reports.filter((report) =>
    `${report.title} ${report.technician} ${report.phone} ${report.location} ${report.notes || ""}`.toLocaleLowerCase().includes(query),
  ).sort((a, b) => b.completedAt.localeCompare(a.completedAt));

  $("#reports-list").innerHTML = matches.map((report) => {
    const completed = new Date(report.completedAt);
    const when = Number.isNaN(completed.getTime()) ? "Fecha no disponible" : new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(completed);
    return `<article class="report-card">
      <div class="report-card-heading"><div><h3>${escapeHtml(report.title)}</h3><span class="report-card-date">Completado el ${escapeHtml(when)}</span></div><span class="report-done">✓ Reportado</span></div>
      <div class="report-info-grid"><div><small>TÉCNICO</small><strong>${escapeHtml(report.technician)}</strong></div><div><small>CELULAR</small><strong>${escapeHtml(report.phone)}</strong></div><div><small>UBICACIÓN</small><strong>${escapeHtml(report.location)}</strong></div></div>
      <div class="report-card-footer"><span class="photo-count">${report.photos.length ? `▧ ${report.photos.length} ${report.photos.length === 1 ? "foto" : "fotos"}` : "Sin fotos adjuntas"}</span><button class="button button-outline button-small" type="button" data-view-report="${escapeHtml(report.id)}">Ver reporte →</button></div>
    </article>`;
  }).join("");
  const empty = matches.length === 0;
  $("#reports-empty").classList.toggle("hidden", !empty);
  $("#reports-list").classList.toggle("hidden", empty);
  $("#reports-empty h3").textContent = query && records.reports.length ? "No encontramos resultados" : "Aún no hay reportes";
  $("#reports-empty p").textContent = query && records.reports.length ? "Prueba con otro nombre, técnico o ubicación." : "Cuando un técnico termine un trabajo, completa su reporte para verlo aquí.";
  $("#back-to-jobs").classList.toggle("hidden", query && records.reports.length > 0);
}

function switchView(view) {
  const reports = view === "reports";
  $("#pending-view").classList.toggle("hidden", reports);
  $("#reports-view").classList.toggle("hidden", !reports);
  $$(".nav-link").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
  $("#breadcrumb-current").textContent = reports ? "Reportes realizados" : "Trabajos asignados";
}

function openReport(jobId) {
  const job = records.jobs.find((item) => item.id === jobId);
  if (!job) return;
  reportForm.reset();
  selectedPhotos = [];
  $("#photo-previews").replaceChildren();
  $("#report-photos").value = "";
  $("#report-job-id").value = job.id;
  $("#dialog-job-title").textContent = job.title;
  $("#report-location").value = job.location;
  $("#location-hint").textContent = "Puedes escribir una dirección o registrar las coordenadas del dispositivo.";
  reportDialog.showModal();
}

jobForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = new FormData(jobForm);
  const job = {
    id: crypto.randomUUID(),
    title: form.get("title").trim(),
    location: form.get("location").trim(),
    description: form.get("description").trim(),
    date: form.get("date"),
    createdAt: new Date().toISOString(),
  };
  if (!saveRecords({ ...records, jobs: [...records.jobs, job] })) return;
  jobForm.reset();
  $("#job-date").value = localDate();
  render();
  showToast("Trabajo asignado correctamente.");
});

reportForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!reportForm.reportValidity()) return;
  const jobId = $("#report-job-id").value;
  const job = records.jobs.find((item) => item.id === jobId);
  if (!job) {
    showToast("Este trabajo ya no está disponible.");
    reportDialog.close();
    return;
  }
  const form = new FormData(reportForm);
  const report = {
    id: crypto.randomUUID(),
    jobId: job.id,
    title: job.title,
    technician: form.get("technician").trim(),
    phone: form.get("phone").trim(),
    location: form.get("location").trim(),
    notes: form.get("notes").trim(),
    photos: selectedPhotos,
    completedAt: new Date().toISOString(),
  };
  const nextRecords = {
    jobs: records.jobs.filter((item) => item.id !== job.id),
    reports: [...records.reports, report],
  };
  if (!saveRecords(nextRecords)) return;
  reportDialog.close();
  render();
  showToast("Reporte guardado. El trabajo pasó al historial.");
});

$("#report-photos").addEventListener("change", (event) => {
  const files = [...event.target.files];
  const available = MAX_PHOTOS - selectedPhotos.length;
  if (files.length > available) showToast(`Puedes adjuntar hasta ${MAX_PHOTOS} fotos por reporte.`);
  const accepted = files.slice(0, Math.max(available, 0));
  const oversized = accepted.filter((file) => file.size > MAX_PHOTO_SIZE);
  if (oversized.length) showToast("Cada foto debe pesar menos de 5 MB.");
  const valid = accepted.filter((file) => file.size <= MAX_PHOTO_SIZE && ["image/jpeg", "image/png", "image/webp"].includes(file.type));

  Promise.all(valid.map((file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, data: reader.result });
    reader.onerror = () => reject(new Error("No se pudo leer una de las fotos."));
    reader.readAsDataURL(file);
  }))).then((photos) => {
    selectedPhotos = [...selectedPhotos, ...photos];
    renderPhotoPreviews();
  }).catch(() => showToast("No se pudo cargar una foto. Intenta seleccionarla de nuevo."));
  event.target.value = "";
});

function renderPhotoPreviews() {
  $("#photo-previews").innerHTML = selectedPhotos.map((photo, index) =>
    `<div class="photo-preview"><img src="${photo.data}" alt="${escapeHtml(photo.name)}"><button type="button" data-remove-photo="${index}" aria-label="Quitar foto">×</button></div>`,
  ).join("");
}

$("#use-location").addEventListener("click", () => {
  const button = $("#use-location");
  const hint = $("#location-hint");
  if (!navigator.geolocation) {
    hint.textContent = "Este dispositivo no permite obtener la ubicación automáticamente.";
    return;
  }
  button.disabled = true;
  hint.textContent = "Obteniendo ubicación...";
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      $("#report-location").value = `${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`;
      hint.textContent = "Ubicación registrada como coordenadas GPS.";
      button.disabled = false;
    },
    (error) => {
      const message = error.code === error.PERMISSION_DENIED
        ? "Permiso denegado. Escribe la dirección manualmente o habilita la ubicación."
        : error.code === error.POSITION_UNAVAILABLE
          ? "No se pudo obtener la ubicación. Inténtalo de nuevo o escribe la dirección."
          : "La solicitud de ubicación tardó demasiado. Inténtalo de nuevo.";
      hint.textContent = message;
      button.disabled = false;
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
  );
});

document.addEventListener("click", (event) => {
  const reportButton = event.target.closest("[data-report-job]");
  if (reportButton) openReport(reportButton.dataset.reportJob);

  const deleteButton = event.target.closest("[data-delete-job]");
  if (deleteButton) {
    const job = records.jobs.find((item) => item.id === deleteButton.dataset.deleteJob);
    if (!job || !window.confirm(`¿Eliminar el trabajo "${job.title}"?`)) return;
    if (saveRecords({ ...records, jobs: records.jobs.filter((item) => item.id !== job.id) })) {
      render();
      showToast("Trabajo eliminado.");
    }
  }

  const removePhoto = event.target.closest("[data-remove-photo]");
  if (removePhoto) {
    selectedPhotos.splice(Number(removePhoto.dataset.removePhoto), 1);
    renderPhotoPreviews();
  }

  const viewButton = event.target.closest("[data-view-report]");
  if (viewButton) openReportDetails(viewButton.dataset.viewReport);
});

function openReportDetails(reportId) {
  const report = records.reports.find((item) => item.id === reportId);
  if (!report) return;
  const completed = new Date(report.completedAt);
  const when = Number.isNaN(completed.getTime()) ? "Fecha no disponible" : new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(completed);
  $("#detail-title").textContent = report.title;
  $("#report-detail-content").innerHTML = `<div class="detail-grid">
    <div class="detail-item"><small>TÉCNICO</small><strong>${escapeHtml(report.technician)}</strong></div>
    <div class="detail-item"><small>CELULAR</small><strong><a href="tel:${escapeHtml(report.phone)}">${escapeHtml(report.phone)}</a></strong></div>
    <div class="detail-item"><small>UBICACIÓN</small><strong>${escapeHtml(report.location)}</strong></div>
    <div class="detail-item"><small>FECHA Y HORA</small><strong>${escapeHtml(when)}</strong></div>
  </div>
  ${report.notes ? `<div class="detail-notes">${escapeHtml(report.notes)}</div>` : ""}
  ${report.photos.length ? `<div class="detail-photos">${report.photos.map((photo) => `<a href="${photo.data}" target="_blank" rel="noopener noreferrer"><img src="${photo.data}" alt="${escapeHtml(photo.name)}"></a>`).join("")}</div>` : `<p class="field-hint">Este reporte no incluye fotos.</p>`}`;
  detailDialog.showModal();
}

$("#job-search").addEventListener("input", renderJobs);
$("#report-search").addEventListener("input", renderReports);
$$(".filter-chip").forEach((button) => button.addEventListener("click", () => {
  activeFilter = button.dataset.filter;
  $$(".filter-chip").forEach((chip) => chip.classList.toggle("selected", chip === button));
  renderJobs();
}));
$$(".nav-link").forEach((button) => button.addEventListener("click", () => switchView(button.dataset.view)));
$("#new-job-shortcut").addEventListener("click", () => $("#job-title").focus());
$("#empty-new-job").addEventListener("click", () => $("#job-title").focus());
$("#back-to-jobs").addEventListener("click", () => switchView("pending"));
$("#close-dialog").addEventListener("click", () => reportDialog.close());
$("#cancel-report").addEventListener("click", () => reportDialog.close());
$("#close-detail").addEventListener("click", () => detailDialog.close());
$("#today-label").textContent = new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(new Date());
$("#job-date").value = localDate();
render();
