// GS eFootball Tournament - browser-based starter system.
// Demo admin PIN: 2468. Change ADMIN_PIN before using the system publicly.
const ADMIN_PIN = "2468";
const ADMIN_PHONE = "0797220119";
const ENTRY_FEE = 100;
const STORAGE_KEY = "gsEfootballParticipants";
const SETTINGS_KEY = "gsEfootballSettings";

const $ = (id) => document.getElementById(id);
const readPlayers = () => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
};
const savePlayers = (players) => localStorage.setItem(STORAGE_KEY, JSON.stringify(players));
const readSettings = () => {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || { capacity: 24 }; }
  catch { return { capacity: 24 }; }
};
const saveSettings = (settings) => localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
let currentRegistrationId = null;

function normalizePhone(value) {
  let phone = value.replace(/[\s-]/g, "");
  if (phone.startsWith("+254")) phone = "0" + phone.slice(4);
  if (phone.startsWith("254")) phone = "0" + phone.slice(3);
  return phone;
}
function validPhone(phone) { return /^0[17]\d{8}$/.test(phone); }
function makeId() { return "GS-" + Date.now().toString().slice(-8) + Math.floor(Math.random()*90+10); }
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;" }[ch]));
}
function countStatus(players, status) { return players.filter(p => p.status === status).length; }

$("registrationForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = $("playerName").value.trim();
  const phone = normalizePhone($("phone").value);
  const message = $("registrationMessage");
  message.textContent = "";
  if (name.length < 2) { message.textContent = "Please enter your full name."; message.className = "form-message error"; return; }
  if (!validPhone(phone)) { message.textContent = "Enter a valid Kenyan mobile number, for example 0712345678."; message.className = "form-message error"; return; }
  if (!$("paymentAcknowledged").checked) { message.textContent = "Please confirm that you understand the payment instructions."; message.className = "form-message error"; return; }

  const players = readPlayers();
  const existing = players.find(p => p.phone === phone && p.status !== "rejected");
  if (existing) { message.textContent = "This phone number already has a registration. Use Check status or contact the admin."; message.className = "form-message error"; return; }
  const settings = readSettings();
  if (countStatus(players, "confirmed") + countStatus(players, "pending") >= settings.capacity) {
    message.textContent = "Registration is currently full. Please contact the admin."; message.className = "form-message error"; return;
  }
  const player = { id: makeId(), name, phone, mpesaRef: "", status: "awaiting_reference", amount: ENTRY_FEE, createdAt: new Date().toISOString() };
  players.push(player);
  savePlayers(players);
  currentRegistrationId = player.id;
  $("paymentPrompt").textContent = `Pay KSh ${ENTRY_FEE} to ${ADMIN_PHONE}. After completing the payment, enter the M-Pesa transaction code below. Your registration ID is ${player.id}.`;
  $("registrationForm").classList.add("hidden");
  $("referenceForm").classList.remove("hidden");
  $("mpesaRef").focus();
});

$("referenceForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const ref = $("mpesaRef").value.trim().toUpperCase().replace(/\s/g, "");
  const message = $("referenceMessage");
  if (!/^[A-Z0-9]{8,15}$/.test(ref)) {
    message.textContent = "Enter a valid M-Pesa transaction code (8–15 letters or numbers).";
    message.className = "form-message error"; return;
  }
  const players = readPlayers();
  const player = players.find(p => p.id === currentRegistrationId);
  if (!player) { message.textContent = "Registration not found. Please start again."; message.className = "form-message error"; return; }
  if (players.some(p => p.id !== player.id && p.mpesaRef === ref)) {
    message.textContent = "That M-Pesa code has already been submitted. Check the code and try again.";
    message.className = "form-message error"; return;
  }
  player.mpesaRef = ref;
  player.status = "pending";
  player.submittedAt = new Date().toISOString();
  savePlayers(players);
  $("referenceForm").classList.add("hidden");
  $("registrationForm").reset();
  $("registrationForm").classList.remove("hidden");
  $("registrationMessage").textContent = `Payment code submitted. Your registration ID is ${player.id}. Wait for admin verification.`;
  $("registrationMessage").className = "form-message success";
  $("referenceMessage").textContent = "";
  $("mpesaRef").value = "";
  currentRegistrationId = null;
  if (!$("adminPanel").classList.contains("hidden")) renderAdmin();
});

$("backToDetails").addEventListener("click", () => {
  $("referenceForm").classList.add("hidden");
  $("registrationForm").classList.remove("hidden");
});

$("checkStatus").addEventListener("click", () => {
  const phone = normalizePhone($("statusPhone").value);
  const result = $("statusResult");
  if (!validPhone(phone)) { result.innerHTML = '<div class="result-card error">Enter a valid Kenyan phone number.</div>'; return; }
  const player = readPlayers().find(p => p.phone === phone);
  if (!player) { result.innerHTML = '<div class="result-card">No registration found for this number.</div>'; return; }
  const labels = { awaiting_reference: "Awaiting M-Pesa code", pending: "Payment pending verification", confirmed: "Payment verified · Registration confirmed", rejected: "Payment rejected · Contact admin" };
  result.innerHTML = `<div class="result-card"><b>${escapeHtml(player.name)}</b><p>Registration ID: ${escapeHtml(player.id)}</p><p>Status: <span class="pill ${player.status}">${labels[player.status]}</span></p>${player.status === "confirmed" ? "<p>Your place in the tournament is confirmed. Good luck!</p>" : ""}</div>`;
});

$("adminLoginForm").addEventListener("submit", (event) => {
  event.preventDefault();
  if ($("adminPin").value !== ADMIN_PIN) {
    $("adminLoginMessage").textContent = "Incorrect admin PIN.";
    $("adminLoginMessage").className = "form-message error"; return;
  }
  $("adminLoginCard").classList.add("hidden");
  $("adminPanel").classList.remove("hidden");
  $("adminLoginMessage").textContent = "";
  renderAdmin();
});
$("adminLogout").addEventListener("click", () => {
  $("adminPanel").classList.add("hidden");
  $("adminLoginCard").classList.remove("hidden");
  $("adminPin").value = "";
});
$("saveCapacity").addEventListener("click", () => {
  const capacity = Number($("capacity").value);
  const players = readPlayers();
  const occupied = countStatus(players, "confirmed") + countStatus(players, "pending");
  if (capacity < occupied) { alert(`There are already ${occupied} confirmed or pending registrations. Choose a capacity of at least ${occupied}.`); return; }
  saveSettings({ capacity });
  renderAdmin();
  alert(`Tournament capacity set to ${capacity} players.`);
});

function renderAdmin() {
  const players = readPlayers();
  const settings = readSettings();
  const confirmed = countStatus(players, "confirmed");
  const pending = countStatus(players, "pending");
  $("capacity").value = String(settings.capacity);
  $("confirmedCount").textContent = confirmed;
  $("pendingCount").textContent = pending;
  $("totalCollected").textContent = `KSh ${confirmed * ENTRY_FEE}`;
  $("placesLeft").textContent = Math.max(0, settings.capacity - confirmed - pending);
  const tbody = $("participantsTable");
  if (!players.length) { tbody.innerHTML = '<tr><td colspan="5" class="empty">No registrations yet.</td></tr>'; return; }
  tbody.innerHTML = players.slice().reverse().map(p => {
    const status = p.status === "confirmed" ? '<span class="pill confirmed">Confirmed</span>' :
      p.status === "pending" ? '<span class="pill pending">Pending</span>' :
      p.status === "rejected" ? '<span class="pill rejected">Rejected</span>' : '<span class="pill pending">Awaiting code</span>';
    const actions = p.status === "pending" ? `<button class="action-btn approve" data-action="approve" data-id="${escapeHtml(p.id)}">VERIFY</button><button class="action-btn reject" data-action="reject" data-id="${escapeHtml(p.id)}">REJECT</button>` : "—";
    return `<tr><td>${escapeHtml(p.name)}<br><small>${escapeHtml(p.id)}</small></td><td>${escapeHtml(p.phone)}</td><td>${escapeHtml(p.mpesaRef || "Not submitted")}</td><td>${status}</td><td>${actions}</td></tr>`;
  }).join("");
}
$("participantsTable").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const players = readPlayers();
  const player = players.find(p => p.id === button.dataset.id);
  if (!player || player.status !== "pending") return;
  if (button.dataset.action === "approve") {
    const settings = readSettings();
    if (countStatus(players, "confirmed") >= settings.capacity) { alert("The tournament is full. Increase capacity before confirming another player."); return; }
    if (!confirm(`Have you checked M-Pesa and confirmed KSh 100 for ${player.name}, code ${player.mpesaRef}?`)) return;
    player.status = "confirmed";
    player.verifiedAt = new Date().toISOString();
  } else {
    if (!confirm(`Reject the submitted payment code for ${player.name}?`)) return;
    player.status = "rejected";
  }
  savePlayers(players);
  renderAdmin();
});

$("exportCsv").addEventListener("click", () => {
  const players = readPlayers();
  if (!players.length) { alert("There are no participants to export."); return; }
  const rows = [["Registration ID","Name","Phone","M-Pesa Reference","Status","Amount (KSh)","Registered"]];
  players.forEach(p => rows.push([p.id,p.name,p.phone,p.mpesaRef,p.status,p.status === "confirmed" ? ENTRY_FEE : 0,p.createdAt]));
  const csv = rows.map(row => row.map(value => `"${String(value ?? "").replace(/"/g,'""')}"`).join(",")).join("\r\n");
  const blob = new Blob([csv], {type:"text/csv;charset=utf-8;"});
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = "GS-eFootball-participants.csv"; link.click();
  URL.revokeObjectURL(url);
});

$("navToggle").addEventListener("click", () => $("mainNav").classList.toggle("open"));
document.querySelectorAll("#mainNav a").forEach(link => link.addEventListener("click", () => $("mainNav").classList.remove("open")));
