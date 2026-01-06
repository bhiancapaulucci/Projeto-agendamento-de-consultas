// =============================
// BANCO DE DADOS
// =============================
const DB_USERS_KEY = "agendamento_users_v1";
const DB_APPTS_KEY = "agendamento_appts_v1";

const doctors = [
  { id: "d1", name: "Dra. Fernanda Oliveira", specialty: "Cardiologista", crm: "CRM 12345-SP" },
  { id: "d2", name: "Dr. Carlos Mendes", specialty: "Clínico Geral", crm: "CRM 98765-SP" },
  { id: "d3", name: "Dra. Laura Ribeiro", specialty: "Ginecologista", crm: "CRM 13579-SP" },
  { id: "d4", name: "Dr. Guilherme Franco", specialty: "Urologista", crm: "CRM 24680-SP" }
];


const $ = (sel) => document.querySelector(sel);
const qs = (sel) => document.querySelectorAll(sel);

function saveUsers(users) { localStorage.setItem(DB_USERS_KEY, JSON.stringify(users)); }
function loadUsers() { return JSON.parse(localStorage.getItem(DB_USERS_KEY) || "[]"); }
function saveAppts(appts) { localStorage.setItem(DB_APPTS_KEY, JSON.stringify(appts)); }
function loadAppts() { return JSON.parse(localStorage.getItem(DB_APPTS_KEY) || "[]"); }
function hashPass(p) { return btoa(p.split('').reverse().join('')); }

let currentUser = null;

// ==================================================================================
// LOGIN
// ==================================================================================
$("#login-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const email = $("#login-email").value.trim().toLowerCase();
  const pass = $("#login-pass").value;
  const users = loadUsers();

  $("#login-error").textContent = "";

  const user = users.find(u => u.email === email);
  if (!user) return $("#login-error").textContent = "Usuário não cadastrado";

  if (user.pass !== hashPass(pass))
    return $("#login-error").textContent = "Senha incorreta";

  currentUser = user;
  onLogin();
});

function onLogin() {
  $("#auth-card").hidden = true;
  $("#app-card").hidden = false;

  $("#welcome").textContent = `Olá, ${currentUser.name}`;
  $("#email-display").textContent = currentUser.email;

  if (currentUser.tipo === "paciente") {
    $("#scheduler").hidden = false;
    $("#appointments-list").hidden = true;
    populateDoctors();
  }

  if (currentUser.tipo === "medico") {
    $("#scheduler").hidden = true;
    $("#appointments-list").hidden = false;
    renderDoctorAppointments();
  }
}

$("#logout").addEventListener("click", () => {
  currentUser = null;
  $("#auth-card").hidden = false;
  $("#app-card").hidden = true;
});

// ==================================================================================
// NAVEGAÇÃO
// ==================================================================================
$("#my-appointments").addEventListener("click", () => {
  if (currentUser.tipo === "paciente") {
    $("#scheduler").hidden = true;
    $("#appointments-list").hidden = false;
    renderMyAppointments();
  }
});

$("#go-scheduler").addEventListener("click", () => {
  if (currentUser.tipo === "paciente") {
    $("#appointments-list").hidden = true;
    $("#scheduler").hidden = false;
  }
});

$("#back-scheduler").addEventListener("click", () => {
  if (currentUser.tipo === "paciente") {
    $("#appointments-list").hidden = true;
    $("#scheduler").hidden = false;
  }
});

// ==================================================================================
// POPULAR MÉDICOS
// ==================================================================================
function populateDoctors() {
  const sel = $("#doctor-select");
  sel.innerHTML = "";
  const users = loadUsers();
  const medicos = users.filter(u => u.tipo === "medico");

  medicos.forEach(m => {
  const opt = document.createElement("option");
  opt.value = m.id; // AGORA USA O MESMO ID DO LOGIN
  opt.textContent = m.name;
  sel.appendChild(opt);
});

}

// ==================================================================================
// HORÁRIOS — SEPARADOS POR TURNO + ÍCONES
// ==================================================================================
const MORNING = ["09:00","09:30","10:00","10:30","11:00","11:30"];
const AFTERNOON = ["13:30","14:00","14:30","15:00","15:30","16:00"];

function loadSlots() {
  if (currentUser.tipo !== "paciente") return;

  const date = $("#date-input").value;
  const doctorId = $("#doctor-select").value;
  const appts = loadAppts().filter(a => a.date === date && a.doctorId === doctorId);

  const container = $("#times-container");
  container.innerHTML = "";
  $("#book-btn").disabled = true;

  if (!date || !doctorId) return;

  function createTurn(title, icon, times) {
    const wrapper = document.createElement("div");
    wrapper.className = "turn-wrapper";

    const titleDiv = document.createElement("div");
    titleDiv.className = "turn-title";
    titleDiv.innerHTML = `${icon} ${title}`;
    titleDiv.style.fontWeight = "600";
    titleDiv.style.margin = "10px 0 5px 0";
    titleDiv.style.color = "#004d40";
    wrapper.appendChild(titleDiv);

    const grid = document.createElement("div");
    grid.className = "time-grid";
    grid.style.display = "grid";
    grid.style.gridTemplateColumns = "repeat(3, 1fr)";
    grid.style.gap = "8px";

    times.forEach(time => {
      const booked = appts.some(a => a.time === time);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "time-btn animated-btn";
      btn.textContent = booked ? `${time} — Ocupado` : time;

      if (booked) btn.disabled = true;

      btn.onclick = () => {
        qs(".time-btn").forEach(b => b.classList.remove("selected-animated"));
        btn.classList.add("selected-animated");
        $("#book-btn").disabled = false;
      };

      grid.appendChild(btn);
    });

    wrapper.appendChild(grid);
    container.appendChild(wrapper);
  }

  createTurn("Manhã", "🌞", MORNING);
  createTurn("Tarde", "🌙", AFTERNOON);
}

$("#doctor-select").addEventListener("change", loadSlots);
$("#date-input").addEventListener("change", loadSlots);

// ==================================================================================
// FINALIZAR AGENDAMENTO
// ==================================================================================
$("#book-btn").addEventListener("click", () => {
  if (currentUser.tipo !== "paciente") return;

  const date = $("#date-input").value;
  const selected = document.querySelector(".selected-animated");
  if (!selected) return alert("Escolha um horário");

  const time = selected.textContent.split(" ")[0];
  const doctorId = $("#doctor-select").value;
  const reason = $("#reason").value.trim();

  const appts = loadAppts();

  if (appts.find(a => a.date === date && a.time === time && a.doctorId === doctorId)) {
    alert("Horário já reservado");
    return;
  }

  // -----------------------------
  // SALVA NO BANCO DE CONSULTAS
  // -----------------------------
  const newAppt = {
    id: "a" + Date.now(),
    userId: currentUser.id,
    doctorId,
    date,
    time,
    reason
  };

  appts.push(newAppt);
  saveAppts(appts);

  // =============================================
  // SALVAR CONSULTA DENTRO DO PERFIL DO MÉDICO
  // =============================================
  let users = loadUsers();
  let medico = users.find(u => u.id === doctorId);

  if (medico) {
    if (!medico.appts) medico.appts = [];
    medico.appts.push({
      date,
      time,
      reason,
      patientId: currentUser.id,
      apptId: newAppt.id
    });

    saveUsers(users);
  }

  alert("Consulta agendada com sucesso!");

  $("#date-input").value = "";
  $("#times-container").innerHTML = "";
  $("#book-btn").disabled = true;
});

// ==================================================================================
// PACIENTE — LISTAR CONSULTAS
// ==================================================================================
function renderMyAppointments() {
  const list = $("#appt-list");
  const appts = loadAppts().filter(a => a.userId === currentUser.id);

  list.innerHTML = "";

  if (appts.length === 0) {
    list.innerHTML = "<li>Nenhuma consulta agendada.</li>";
    return;
  }

  appts.forEach(a => {
    const medicos = loadUsers().filter(u => u.tipo === "medico");
    const doc = medicos.find(m => m.id === a.doctorId);

    const li = document.createElement("li");

    li.innerHTML = `
      <div>
        <strong>${doc.name}</strong><br>
        <span>${a.date} às ${a.time}</span><br>
        <small>${a.reason || "Sem observações"}</small>
      </div>
      <button class="btn danger cancel-btn" data-id="${a.id}">Cancelar</button>
    `;

    list.appendChild(li);
  });

  qs(".cancel-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      if (!confirm("Deseja cancelar esta consulta?")) return;
      let appts = loadAppts();
      appts = appts.filter(a => a.id !== btn.dataset.id);
      saveAppts(appts);
      renderMyAppointments();
    });
  });
}

// ==================================================================================
// MÉDICO — LISTAR CONSULTAS
// ==================================================================================
function renderDoctorAppointments() {
  const list = $("#appt-list");
  const appts = loadAppts().filter(a => a.doctorId === currentUser.id);

  list.innerHTML = "";

  if (appts.length === 0) {
    list.innerHTML = "<li>Nenhuma consulta marcada para você.</li>";
    return;
  }

  appts.forEach(a => {
    const patient = loadUsers().find(u => u.id === a.userId);

    const li = document.createElement("li");
    li.innerHTML = `
      <div>
        <strong>${patient?.name || "Paciente"}</strong><br>
        <span>${a.date} às ${a.time}</span><br>
        <small>${a.reason || "Sem observações"}</small>
      </div>
    `;
    list.appendChild(li);
  });
}
