const STORAGE_KEY = "tebkar_bahareh_v1";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

let state = loadState();
let selectedPersonId = null;
let deferredInstallPrompt = null;

const viewMeta = {
  dashboard: ["داشبورد مدیریتی", "نمای کلی وضعیت سلامت شغلی کارکنان"],
  people: ["پرسنل و پرونده‌ها", "جست‌وجو و مشاهده پرونده سلامت چندساله"],
  exam: ["ثبت معاینه سالانه", "ورود داده‌های معاینات شغلی، آزمایش‌ها و نظر پزشک"],
  analytics: ["تحلیل روندها", "تحلیل ریسک، مواجهه‌ها و ماتریس واحدها"],
  reports: ["گزارش‌گیری", "خروجی اکسل/CSV و گزارش مدیریتی"],
  settings: ["تنظیمات", "اطلاعات فنی و مسیر توسعه سامانه"]
};

document.addEventListener("DOMContentLoaded", () => {
  setupNavigation();
  setupModal();
  setupForms();
  setupPWA();
  renderAll();
});

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && saved.people && saved.exams) return saved;
  } catch (e) {}
  return { people: [], exams: [] };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function uid() {
  return crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random());
}

function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2600);
}

function setupNavigation() {
  $$(".nav-item").forEach(btn => {
    btn.addEventListener("click", () => setView(btn.dataset.view));
  });
  $("#menuBtn").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
}

function setView(view) {
  $$(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.view === view));
  $$(".view").forEach(v => v.classList.toggle("active", v.id === view));
  $("#viewTitle").textContent = viewMeta[view][0];
  $("#viewSubtitle").textContent = viewMeta[view][1];
  $("#sidebar").classList.remove("open");
  renderAll();
}

function setupModal() {
  const personModal = $("#personModal");

  $$("[data-open-modal='personModal']").forEach(btn => {
    btn.addEventListener("click", () => personModal.showModal());
  });

  $("#cancelPersonModal").addEventListener("click", () => {
    $("#personForm").reset();
    personModal.close();
  });

  $("#closePersonModal").addEventListener("click", () => {
    $("#personForm").reset();
    personModal.close();
  });

  personModal.addEventListener("click", (event) => {
    if (event.target === personModal) {
      $("#personForm").reset();
      personModal.close();
    }
  });
}

function setupForms() {
  $("#personForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const person = {
      id: uid(),
      name: $("#personName").value.trim(),
      code: $("#personCode").value.trim(),
      unit: $("#personUnit").value.trim(),
      job: $("#personJob").value.trim(),
      hireYear: Number($("#personHireYear").value) || null,
      gender: $("#personGender").value,
      age: Number($("#personAge").value) || null,
      shift: $("#personShift").value,
      createdAt: new Date().toISOString()
    };
    if (!person.name || !person.code) return toast("نام و کد پرسنلی الزامی است.");
    if (state.people.some(p => p.code === person.code)) return toast("این کد پرسنلی قبلاً ثبت شده است.");
    state.people.push(person);
    saveState();
    $("#personForm").reset();
    $("#personModal").close();
    toast("فرد جدید ثبت شد.");
    renderAll();
  });

  $("#weight").addEventListener("input", autoBMI);
  $("#height").addEventListener("input", autoBMI);

  $("#examForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const personId = $("#examPerson").value;
    if (!personId) return toast("ابتدا یک فرد انتخاب کنید.");
    const exam = {
      id: uid(),
      personId,
      year: Number($("#examYear").value),
      type: $("#examType").value,
      date: $("#examDate").value.trim(),
      height: num("#height"),
      weight: num("#weight"),
      bmi: num("#bmi"),
      sbp: num("#sbp"),
      dbp: num("#dbp"),
      pulse: num("#pulse"),
      fbs: num("#fbs"),
      hba1c: num("#hba1c"),
      chol: num("#chol"),
      tg: num("#tg"),
      ldl: num("#ldl"),
      hdl: num("#hdl"),
      creatinine: num("#creatinine"),
      alt: num("#alt"),
      ast: num("#ast"),
      audioR: num("#audioR"),
      audioL: num("#audioL"),
      fev1: num("#fev1"),
      fvc: num("#fvc"),
      fev1fvc: num("#fev1fvc"),
      exposures: $("#exposures").value.split(/[،,]/).map(x => x.trim()).filter(Boolean),
      fitness: $("#fitness").value,
      restriction: $("#restriction").value.trim(),
      doctorNote: $("#doctorNote").value.trim(),
      createdAt: new Date().toISOString()
    };
    if (!exam.year) return toast("سال معاینه الزامی است.");
    state.exams.push(exam);
    saveState();
    $("#examForm").reset();
    toast("معاینه ذخیره شد.");
    renderAll();
  });

  $("#peopleSearch").addEventListener("input", renderPeople);
  $("#closeProfile").addEventListener("click", () => {
    selectedPersonId = null;
    $("#profileCard").hidden = true;
  });

  $("#seedBtn").addEventListener("click", seedSampleData);
  $("#exportPeople").addEventListener("click", () => exportCSV("personnel.csv", peopleToRows()));
  $("#exportExams").addEventListener("click", () => exportCSV("exams.csv", examsToRows()));
  $("#printReport").addEventListener("click", () => window.print());
  $("#clearData").addEventListener("click", () => {
    if (!confirm("کل داده‌های ثبت‌شده حذف شود؟")) return;
    state = { people: [], exams: [] };
    saveState();
    selectedPersonId = null;
    renderAll();
    toast("داده‌ها حذف شد.");
  });
}

function setupPWA() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("service-worker.js").catch(() => {});
  }
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    $("#installBtn").hidden = false;
  });
  $("#installBtn").addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    $("#installBtn").hidden = true;
  });
}

function num(sel) {
  const v = Number($(sel).value);
  return Number.isFinite(v) && $(sel).value !== "" ? v : null;
}

function autoBMI() {
  const h = Number($("#height").value);
  const w = Number($("#weight").value);
  if (h > 0 && w > 0) $("#bmi").value = (w / ((h / 100) ** 2)).toFixed(1);
}

function renderAll() {
  renderExamPeople();
  renderKPIs();
  renderPeople();
  renderUrgent();
  renderCharts();
  renderMatrix();
  renderReport();
  if (selectedPersonId) renderProfile(selectedPersonId);
}

function personExams(personId) {
  return state.exams.filter(e => e.personId === personId).sort((a,b) => a.year - b.year);
}

function latestExam(personId) {
  const exams = personExams(personId);
  return exams[exams.length - 1] || null;
}

function getRiskScore(exam) {
  if (!exam) return 0;
  let score = 0;
  if (exam.bmi >= 30) score += 2;
  else if (exam.bmi >= 25) score += 1;
  if (exam.sbp >= 140 || exam.dbp >= 90) score += 2;
  else if (exam.sbp >= 130 || exam.dbp >= 85) score += 1;
  if (exam.fbs >= 126 || exam.hba1c >= 6.5) score += 2;
  else if (exam.fbs >= 100 || exam.hba1c >= 5.7) score += 1;
  if (exam.tg >= 200 || exam.ldl >= 160 || exam.chol >= 240) score += 1;
  if (exam.audioR >= 40 || exam.audioL >= 40) score += 2;
  else if (exam.audioR >= 25 || exam.audioL >= 25) score += 1;
  if (exam.fev1 && exam.fev1 < 80) score += 2;
  if (exam.fvc && exam.fvc < 80) score += 1;
  if (exam.fitness === "نیازمند پیگیری") score += 2;
  if (exam.fitness === "عدم تناسب شغلی") score += 4;
  if (exam.restriction) score += 1;
  return score;
}

function riskLabel(score) {
  if (score >= 6) return ["پرریسک", "bad"];
  if (score >= 3) return ["متوسط", "warn"];
  return ["کم", "ok"];
}

function warningsForExam(exam) {
  if (!exam) return ["بدون معاینه"];
  const warnings = [];
  if (exam.bmi >= 30) warnings.push("چاقی");
  else if (exam.bmi >= 25) warnings.push("اضافه وزن");
  if (exam.sbp >= 140 || exam.dbp >= 90) warnings.push("فشار خون بالا");
  if (exam.fbs >= 126 || exam.hba1c >= 6.5) warnings.push("قند بالا");
  if (exam.audioR >= 25 || exam.audioL >= 25) warnings.push("افت شنوایی");
  if ((exam.fev1 && exam.fev1 < 80) || (exam.fvc && exam.fvc < 80)) warnings.push("اختلال تنفسی");
  if (exam.restriction) warnings.push("محدودیت کاری");
  if (exam.fitness !== "بلامانع") warnings.push(exam.fitness);
  return warnings.length ? warnings : ["بدون هشدار مهم"];
}

function renderKPIs() {
  const latest = state.people.map(p => latestExam(p.id)).filter(Boolean);
  $("#kpiPeople").textContent = state.people.length;
  $("#kpiExams").textContent = state.exams.length;
  $("#kpiFollowup").textContent = latest.filter(e => e.fitness === "نیازمند پیگیری" || e.restriction).length;
  $("#kpiRisk").textContent = latest.filter(e => getRiskScore(e) >= 6).length;
}

function renderExamPeople() {
  const select = $("#examPerson");
  select.innerHTML = "";
  const empty = document.createElement("option");
  empty.value = "";
  empty.textContent = "انتخاب کنید";
  select.appendChild(empty);
  state.people.forEach(p => {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = `${p.name} — ${p.code}`;
    select.appendChild(opt);
  });
}

function renderPeople() {
  const q = ($("#peopleSearch")?.value || "").trim().toLowerCase();
  const grid = $("#peopleGrid");
  if (!grid) return;
  const people = state.people.filter(p => {
    const text = `${p.name} ${p.code} ${p.unit} ${p.job}`.toLowerCase();
    return text.includes(q);
  });
  grid.innerHTML = "";
  if (!people.length) {
    grid.innerHTML = `<p class="muted">هنوز فردی ثبت نشده است. از گزینه «افزودن فرد» استفاده کنید یا داده نمونه بسازید.</p>`;
    return;
  }
  people.forEach(p => {
    const ex = latestExam(p.id);
    const score = getRiskScore(ex);
    const [label, cls] = riskLabel(score);
    const div = document.createElement("article");
    div.className = "person-card";
    div.innerHTML = `
      <div>
        <h4>${escapeHtml(p.name)}</h4>
        <div class="person-meta">کد: ${escapeHtml(p.code)} | ${escapeHtml(p.unit)} | ${escapeHtml(p.job)}</div>
        <div class="person-meta">سابقه: ${p.hireYear ? Math.max(0, 1405 - p.hireYear) + " سال" : "نامشخص"} | شیفت: ${escapeHtml(p.shift || "-")}</div>
      </div>
      <div>
        <span class="badge ${cls}">ریسک ${label}</span>
        <span class="badge info">${personExams(p.id).length} معاینه</span>
        ${ex ? `<span class="badge ${ex.fitness === "بلامانع" ? "ok" : "warn"}">${escapeHtml(ex.fitness)}</span>` : `<span class="badge warn">فاقد معاینه</span>`}
      </div>
      <div class="person-actions">
        <button class="primary" data-profile="${p.id}">مشاهده پرونده</button>
        <button class="secondary" data-newexam="${p.id}">ثبت معاینه</button>
      </div>
    `;
    grid.appendChild(div);
  });
  $$("[data-profile]").forEach(btn => btn.onclick = () => renderProfile(btn.dataset.profile));
  $$("[data-newexam]").forEach(btn => btn.onclick = () => {
    setView("exam");
    $("#examPerson").value = btn.dataset.newexam;
    $("#examYear").focus();
  });
}

function renderProfile(personId) {
  selectedPersonId = personId;
  const p = state.people.find(x => x.id === personId);
  if (!p) return;
  const exams = personExams(personId);
  const ex = exams[exams.length - 1];
  const score = getRiskScore(ex);
  const [label, cls] = riskLabel(score);
  $("#profileCard").hidden = false;
  $("#profileName").textContent = `پرونده سلامت: ${p.name}`;
  $("#profileMeta").textContent = `کد ${p.code} | واحد ${p.unit} | شغل ${p.job} | ${p.shift}`;
  $("#profileSummary").innerHTML = `
    <div class="summary-box"><span>تعداد معاینات</span><strong>${exams.length}</strong></div>
    <div class="summary-box"><span>آخرین سال</span><strong>${ex ? ex.year : "-"}</strong></div>
    <div class="summary-box"><span>نتیجه نهایی</span><strong>${ex ? ex.fitness : "فاقد معاینه"}</strong></div>
    <div class="summary-box"><span>ریسک</span><strong><span class="badge ${cls}">${label} (${score})</span></strong></div>
  `;
  $("#examTimeline").innerHTML = exams.length ? exams.slice().reverse().map(e => `
    <div class="timeline-item">
      <strong>${e.year} — ${escapeHtml(e.type)} — ${escapeHtml(e.fitness)}</strong>
      <div class="muted">BMI: ${v(e.bmi)} | BP: ${v(e.sbp)}/${v(e.dbp)} | FBS: ${v(e.fbs)} | FEV1: ${v(e.fev1)} | Audio: ${v(e.audioR)}/${v(e.audioL)}</div>
      <div>${warningsForExam(e).map(w => `<span class="badge ${w === "بدون هشدار مهم" ? "ok" : "warn"}">${escapeHtml(w)}</span>`).join("")}</div>
      ${e.doctorNote ? `<p class="muted">${escapeHtml(e.doctorNote)}</p>` : ""}
    </div>
  `).join("") : `<p class="muted">هنوز معاینه‌ای برای این فرد ثبت نشده است.</p>`;
  drawLineChart($("#personTrendChart"), {
    labels: exams.map(e => e.year),
    series: [
      { name: "BMI", values: exams.map(e => e.bmi || 0) },
      { name: "FBS", values: exams.map(e => e.fbs || 0) },
      { name: "ریسک", values: exams.map(e => getRiskScore(e)) }
    ]
  });
  $("#profileCard").scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderUrgent() {
  const rows = state.people.map(p => ({ p, ex: latestExam(p.id) }))
    .filter(x => !x.ex || getRiskScore(x.ex) >= 3 || x.ex.fitness !== "بلامانع" || x.ex.restriction)
    .sort((a,b) => getRiskScore(b.ex) - getRiskScore(a.ex))
    .slice(0, 10);
  $("#urgentRows").innerHTML = rows.length ? rows.map(({p, ex}) => {
    const score = getRiskScore(ex);
    const [label, cls] = riskLabel(score);
    return `<tr>
      <td>${escapeHtml(p.name)}</td>
      <td>${escapeHtml(p.code)}</td>
      <td>${escapeHtml(p.unit)}</td>
      <td>${ex ? ex.year : "-"}</td>
      <td><span class="badge ${cls}">${label} (${score})</span></td>
      <td>${warningsForExam(ex).map(w => `<span class="badge ${w === "بدون هشدار مهم" ? "ok" : "warn"}">${escapeHtml(w)}</span>`).join("")}</td>
    </tr>`;
  }).join("") : `<tr><td colspan="6">مورد فوری وجود ندارد.</td></tr>`;
}

function renderCharts() {
  const latest = state.people.map(p => latestExam(p.id)).filter(Boolean);
  const fitnessCounts = countBy(latest, e => e.fitness || "نامشخص");
  drawBarChart($("#fitnessChart"), Object.keys(fitnessCounts), Object.values(fitnessCounts));

  const problems = {
    "فشار خون": latest.filter(e => e.sbp >= 140 || e.dbp >= 90).length,
    "قند": latest.filter(e => e.fbs >= 126 || e.hba1c >= 6.5).length,
    "BMI بالا": latest.filter(e => e.bmi >= 30).length,
    "شنوایی": latest.filter(e => e.audioR >= 25 || e.audioL >= 25).length,
    "تنفس": latest.filter(e => (e.fev1 && e.fev1 < 80) || (e.fvc && e.fvc < 80)).length,
    "محدودیت": latest.filter(e => e.restriction).length
  };
  drawBarChart($("#problemsChart"), Object.keys(problems), Object.values(problems));

  const unitRisk = {};
  state.people.forEach(p => {
    const ex = latestExam(p.id);
    if (!unitRisk[p.unit]) unitRisk[p.unit] = [];
    unitRisk[p.unit].push(getRiskScore(ex));
  });
  drawBarChart($("#unitRiskChart"), Object.keys(unitRisk), Object.values(unitRisk).map(arr => avg(arr)));

  const exp = {};
  latest.forEach(e => (e.exposures || []).forEach(x => exp[x] = (exp[x] || 0) + 1));
  drawBarChart($("#exposureChart"), Object.keys(exp), Object.values(exp));
}

function renderMatrix() {
  const units = [...new Set(state.people.map(p => p.unit))];
  $("#matrixRows").innerHTML = units.length ? units.map(unit => {
    const people = state.people.filter(p => p.unit === unit);
    const latest = people.map(p => latestExam(p.id)).filter(Boolean);
    return `<tr>
      <td>${escapeHtml(unit)}</td>
      <td>${people.length}</td>
      <td>${latest.filter(e => getRiskScore(e) >= 6).length}</td>
      <td>${latest.filter(e => e.sbp >= 140 || e.dbp >= 90).length}</td>
      <td>${latest.filter(e => e.fbs >= 126 || e.hba1c >= 6.5).length}</td>
      <td>${latest.filter(e => e.audioR >= 25 || e.audioL >= 25).length}</td>
      <td>${latest.filter(e => (e.fev1 && e.fev1 < 80) || (e.fvc && e.fvc < 80)).length}</td>
    </tr>`;
  }).join("") : `<tr><td colspan="7">داده‌ای ثبت نشده است.</td></tr>`;
}

function renderReport() {
  const latest = state.people.map(p => ({ p, ex: latestExam(p.id) }));
  const highRisk = latest.filter(x => getRiskScore(x.ex) >= 6).length;
  const follow = latest.filter(x => x.ex && (x.ex.fitness === "نیازمند پیگیری" || x.ex.restriction)).length;
  const noExam = latest.filter(x => !x.ex).length;
  const units = [...new Set(state.people.map(p => p.unit))].length;
  $("#managementReport").value =
`گزارش مدیریتی سامانه طب کار بهاره علیمحمدی

تعداد کل پرسنل ثبت‌شده: ${state.people.length}
تعداد واحدهای دارای پرونده: ${units}
تعداد کل معاینات ثبت‌شده: ${state.exams.length}
تعداد افراد فاقد معاینه: ${noExam}
تعداد افراد نیازمند پیگیری یا دارای محدودیت کاری: ${follow}
تعداد افراد پرریسک: ${highRisk}

جمع‌بندی مدیریتی:
${highRisk ? `- ${highRisk} نفر در گروه پرریسک قرار دارند و باید برای پیگیری پزشکی، بررسی مواجهه شغلی و اصلاح شرایط کار اولویت‌بندی شوند.` : "- در حال حاضر فرد پرریسک بر اساس داده‌های ثبت‌شده وجود ندارد."}
${follow ? `- ${follow} مورد دارای محدودیت کاری یا نیازمند پیگیری هستند. وضعیت تناسب شغلی این افراد باید با شغل فعلی تطبیق داده شود.` : "- مورد فعال نیازمند پیگیری ثبت نشده است."}
${noExam ? `- ${noExam} نفر هنوز معاینه ثبت‌شده ندارند و باید در برنامه معاینات دوره‌ای قرار گیرند.` : "- برای همه افراد حداقل یک معاینه ثبت شده است."}

پیشنهاد عملیاتی:
1. تکمیل پرونده مواجهه‌های شغلی برای تمام افراد.
2. بررسی ویژه افراد مواجهه‌دار با صدا، گردوغبار، حلال‌ها و شیفت شب.
3. تهیه فهرست ارجاع‌های باز و پیگیری نتیجه آن‌ها.
4. بررسی روند چندساله BMI، فشار خون، FBS، ادیومتری و اسپیرومتری در کمیته HSE.
`;
}

function countBy(arr, fn) {
  return arr.reduce((acc, item) => {
    const k = fn(item);
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});
}

function avg(arr) {
  if (!arr.length) return 0;
  return +(arr.reduce((a,b) => a + b, 0) / arr.length).toFixed(1);
}

function drawBarChart(canvas, labels, values) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width = canvas.clientWidth * devicePixelRatio;
  const h = canvas.height = Number(canvas.getAttribute("height")) * devicePixelRatio;
  ctx.scale(devicePixelRatio, devicePixelRatio);
  const W = canvas.clientWidth;
  const H = Number(canvas.getAttribute("height"));
  ctx.clearRect(0,0,W,H);
  ctx.font = "12px Tahoma";
  ctx.textAlign = "center";
  ctx.fillStyle = "#64748b";
  if (!labels.length) {
    ctx.fillText("داده‌ای برای نمایش وجود ندارد", W/2, H/2);
    return;
  }
  const max = Math.max(...values, 1);
  const pad = 36;
  const barW = Math.max(24, (W - pad*2) / labels.length - 12);
  labels.forEach((label, i) => {
    const x = pad + i * ((W - pad*2) / labels.length) + 6;
    const bh = (values[i] / max) * (H - 86);
    const y = H - 52 - bh;
    ctx.fillStyle = "#0f766e";
    roundRect(ctx, x, y, barW, bh, 9);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.fillText(String(values[i]), x + barW/2, y - 8);
    ctx.fillStyle = "#64748b";
    wrapText(ctx, String(label), x + barW/2, H - 32, Math.max(55, barW + 20), 14);
  });
}

function drawLineChart(canvas, data) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = canvas.width = canvas.clientWidth * devicePixelRatio;
  const Hattr = Number(canvas.getAttribute("height"));
  const H = canvas.height = Hattr * devicePixelRatio;
  ctx.scale(devicePixelRatio, devicePixelRatio);
  const width = canvas.clientWidth;
  const height = Hattr;
  ctx.clearRect(0,0,width,height);
  ctx.font = "12px Tahoma";
  if (!data.labels.length) {
    ctx.fillStyle = "#64748b";
    ctx.textAlign = "center";
    ctx.fillText("داده روندی وجود ندارد", width/2, height/2);
    return;
  }
  const pad = 42;
  const allVals = data.series.flatMap(s => s.values).filter(v => Number.isFinite(v));
  const max = Math.max(...allVals, 1);
  const min = Math.min(...allVals, 0);
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  for (let i=0;i<5;i++) {
    const y = pad + i * (height - pad*2) / 4;
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(width - pad, y);
    ctx.stroke();
  }
  data.series.forEach((s, si) => {
    ctx.strokeStyle = ["#0f766e", "#334155", "#f59e0b"][si % 3];
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = 2;
    ctx.beginPath();
    s.values.forEach((v, i) => {
      const x = pad + (data.labels.length === 1 ? .5 : i/(data.labels.length-1)) * (width-pad*2);
      const y = height - pad - ((v - min) / Math.max(1, max-min)) * (height-pad*2);
      if (i === 0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    });
    ctx.stroke();
    s.values.forEach((v, i) => {
      const x = pad + (data.labels.length === 1 ? .5 : i/(data.labels.length-1)) * (width-pad*2);
      const y = height - pad - ((v - min) / Math.max(1, max-min)) * (height-pad*2);
      ctx.beginPath(); ctx.arc(x,y,4,0,Math.PI*2); ctx.fill();
    });
    ctx.textAlign = "right";
    ctx.fillText(s.name, width - pad, 18 + si * 18);
  });
  ctx.fillStyle = "#64748b";
  ctx.textAlign = "center";
  data.labels.forEach((label, i) => {
    const x = pad + (data.labels.length === 1 ? .5 : i/(data.labels.length-1)) * (width-pad*2);
    ctx.fillText(String(label), x, height - 12);
  });
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w/2, h/2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split("");
  let line = "";
  let lines = [];
  words.forEach(ch => {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line); line = ch;
    } else line = test;
  });
  lines.push(line);
  lines.slice(0,2).forEach((l, i) => ctx.fillText(l, x, y + i*lineHeight));
}

function seedSampleData() {
  if (state.people.length && !confirm("داده نمونه به داده‌های فعلی اضافه شود؟")) return;
  const people = [
    ["علی رضایی","1001","تولید","اپراتور خط",1395,"مرد",38,"نوبت‌کار"],
    ["مریم احمدی","1002","آزمایشگاه","کارشناس آزمایشگاه",1398,"زن",34,"روزکار"],
    ["حسین کریمی","1003","تعمیرات","تکنسین مکانیک",1392,"مرد",45,"چرخشی"],
    ["زهرا محمدی","1004","اداری","کارشناس منابع انسانی",1400,"زن",31,"روزکار"],
    ["رضا اکبری","1005","انبار","لیفتراک‌ران",1390,"مرد",49,"شب‌کار"],
    ["سارا جعفری","1006","تولید","کنترل کیفیت",1399,"زن",29,"نوبت‌کار"]
  ].map(x => ({ id: uid(), name:x[0], code:x[1], unit:x[2], job:x[3], hireYear:x[4], gender:x[5], age:x[6], shift:x[7], createdAt: new Date().toISOString() }));
  state.people.push(...people);
  const find = code => people.find(p => p.code === code).id;
  const exams = [
    [find("1001"),1403,28.4,135,85,108,190,24,22,92,91,"بلامانع","صدا، گرما"],
    [find("1001"),1404,29.3,142,92,119,210,31,29,88,86,"نیازمند پیگیری","صدا، گرما"],
    [find("1001"),1405,30.1,148,94,132,230,37,35,78,80,"نیازمند پیگیری","صدا، گرما"],
    [find("1002"),1405,23.2,118,76,88,160,10,12,96,98,"بلامانع","حلال، مواد شیمیایی"],
    [find("1003"),1403,26.1,128,82,95,180,18,20,82,83,"بلامانع","صدا، ارتعاش، گردوغبار"],
    [find("1003"),1405,27.5,136,88,104,198,28,26,74,78,"مشروط","صدا، ارتعاش، گردوغبار"],
    [find("1004"),1405,24.0,112,70,82,155,8,7,99,100,"بلامانع","کار با نمایشگر"],
    [find("1005"),1404,31.6,150,96,140,245,42,45,81,79,"عدم تناسب شغلی","شیفت شب، حمل بار"],
    [find("1006"),1405,22.8,116,75,90,170,13,12,94,95,"بلامانع","صدا، شیفت شب"]
  ].map(x => ({
    id: uid(), personId:x[0], year:x[1], type:"دوره‌ای", date:`${x[1]}/04/01`,
    height:null, weight:null, bmi:x[2], sbp:x[3], dbp:x[4], pulse:null, fbs:x[5],
    hba1c:null, chol:x[6], tg:null, ldl:null, hdl:null, creatinine:null, alt:null, ast:null,
    audioR:x[7], audioL:x[8], fev1:x[9], fvc:x[10], fev1fvc:null,
    fitness:x[11], exposures:x[12].split("،").map(s => s.trim()),
    restriction:x[11] === "بلامانع" ? "" : "نیازمند بررسی پزشک طب کار",
    doctorNote:x[11] === "بلامانع" ? "ادامه کار بلامانع است." : "پیگیری تخصصی و کنترل مواجهه شغلی توصیه می‌شود.",
    createdAt: new Date().toISOString()
  }));
  state.exams.push(...exams);
  saveState();
  renderAll();
  toast("داده نمونه اضافه شد.");
}

function peopleToRows() {
  return state.people.map(p => ({
    "نام": p.name, "کد پرسنلی": p.code, "واحد": p.unit, "شغل": p.job,
    "سال استخدام": p.hireYear || "", "جنسیت": p.gender || "", "سن": p.age || "", "شیفت": p.shift || ""
  }));
}

function examsToRows() {
  return state.exams.map(e => {
    const p = state.people.find(x => x.id === e.personId) || {};
    return {
      "نام": p.name || "", "کد پرسنلی": p.code || "", "واحد": p.unit || "", "شغل": p.job || "",
      "سال": e.year, "نوع": e.type, "تاریخ": e.date, "BMI": e.bmi || "",
      "SBP": e.sbp || "", "DBP": e.dbp || "", "FBS": e.fbs || "", "Chol": e.chol || "",
      "Audio R": e.audioR || "", "Audio L": e.audioL || "", "FEV1": e.fev1 || "", "FVC": e.fvc || "",
      "مواجهه": (e.exposures || []).join("، "),
      "نتیجه": e.fitness, "محدودیت": e.restriction || "", "توضیح پزشک": e.doctorNote || ""
    };
  });
}

function exportCSV(filename, rows) {
  if (!rows.length) return toast("داده‌ای برای خروجی وجود ندارد.");
  const headers = Object.keys(rows[0]);
  const csv = "\uFEFF" + [
    headers.join(","),
    ...rows.map(row => headers.map(h => `"${String(row[h] ?? "").replaceAll('"','""')}"`).join(","))
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

function v(x) { return x === null || x === undefined || x === "" ? "-" : x; }

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;"
  }[ch]));
}
