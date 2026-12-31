// One app for Projects, Clients, Finance, Hiring and Sales.
const ROLES = {
  manager: ["projects", "clients", "finance", "hiring", "sales"],
  editor: ["projects", "clients"],
};
const TITLES = { home: "Home", projects: "Projects", clients: "Clients", finance: "Finance", hiring: "Hiring", sales: "Sales" };

let data;
let role = "manager";

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const day = (iso) => new Date(iso + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const money = (n) => "₹" + n.toLocaleString("en-IN");
const clientName = (id) => data.clients.find((c) => c.id === id).name;

const tag = (text, kind = "") => `<span class="tag ${kind}">${esc(text)}</span>`;
const waiting = (who) => tag(`Waiting on ${who}`, who === "us" ? "us" : "client");
const link = (id) => `<a href="#client-${id}">${esc(clientName(id))}</a>`;
const table = (rows) => rows.length
  ? `<table class="table">${rows.map((cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`
  : `<div class="empty">Nothing here yet.</div>`;

const SECTIONS = {
  projects: () => table(data.projects.map((p) => [
    `<strong>${esc(p.name)}</strong><div class="small">${esc(p.next)}</div>`,
    esc(clientName(p.clientId)), tag(p.status), waiting(p.waitingOn), day(p.due)])),
  clients: () => table(data.clients.map((c) => [`<strong>${link(c.id)}</strong>`, esc(c.contact), "Open before a call"])),
  finance: () => table(data.invoices.map((i) => [
    `<strong>${esc(i.id)}</strong>`, esc(clientName(i.clientId)), money(i.amount),
    tag(i.status, i.status === "Overdue" ? "danger" : ""), waiting(i.waitingOn), day(i.due)])),
  hiring: () => table(data.candidates.map((h) => [
    `<strong>${esc(h.name)}</strong><div class="small">${esc(h.role)}</div>`,
    tag(h.stage), waiting(h.waitingOn), day(h.date)])),
  sales: () => table(data.deals.map((d) => [
    `<strong>${esc(d.name)}</strong><div class="small">${esc(d.next)}</div>`,
    esc(clientName(d.clientId)), money(d.value), tag(d.stage), waiting(d.waitingOn), day(d.date)])),
};

// Home: everything late, due today or blocked, split by whose move is next.
function home() {
  const allowed = ROLES[role];
  const items = [];
  const add = (part, title, clientId, date, who, blocked) => {
    if (!allowed.includes(part) || (date > data.today && !blocked)) return;
    items.push({ part, title, clientId, date, who, blocked });
  };
  data.projects.forEach((p) => add("projects", `${p.name}: ${p.next}`, p.clientId, p.due, p.waitingOn, p.status === "Blocked"));
  data.invoices.forEach((i) => add("finance", `${i.id}, ${money(i.amount)}, ${i.status}`, i.clientId, i.due, i.waitingOn));
  data.candidates.forEach((h) => add("hiring", `${h.name}: ${h.role}, ${h.stage}`, null, h.date, h.waitingOn));
  data.deals.forEach((d) => add("sales", `${d.name}: ${d.next}`, d.clientId, d.date, d.waitingOn));
  items.sort((a, b) => a.date.localeCompare(b.date));

  const state = (i) => i.blocked ? tag("Blocked", "danger")
    : i.date < data.today ? tag(`Late since ${day(i.date)}`, "danger") : tag("Due today");

  const group = (title, who, kind) => {
    const list = items.filter((i) => i.who === who);
    return `<h2>${tag(title, kind)} ${list.length}</h2>` + table(list.map((i) => [
      `<strong>${esc(i.title)}</strong><div class="small">${TITLES[i.part]}${i.clientId ? " · " + link(i.clientId) : ""}</div>`,
      state(i)]));
  };

  // Messages from the last two days.
  const since = new Date(data.today);
  since.setDate(since.getDate() - 1);
  const recent = data.messages
    .filter((m) => m.date >= since.toISOString().slice(0, 10))
    .sort((a, b) => b.date.localeCompare(a.date));
  const late = items.filter((i) => i.date < data.today).length;

  return `<p class="small">Today is ${day(data.today)}</p>`
    + (late ? `<div class="alert">${late} ${late === 1 ? "item is" : "items are"} late.</div>` : "")
    + group("Waiting on us", "us", "us")
    + group("Waiting on client", "client", "client")
    + `<h2>Latest from clients</h2>`
    + table(recent.map((m) => [
      `<strong>${link(m.clientId)}</strong><div>“${esc(m.text)}”</div><div class="small">${esc(m.from)} · ${day(m.date)}</div>`]));
}

// Before the client call: everything about one client, last message first.
function clientPage(client) {
  const allowed = ROLES[role];
  const mine = (list) => list.filter((x) => x.clientId === client.id);
  const last = mine(data.messages).sort((a, b) => b.date.localeCompare(a.date))[0];
  const projects = mine(data.projects);
  const invoices = allowed.includes("finance") ? mine(data.invoices) : [];
  const deals = allowed.includes("sales") ? mine(data.deals) : [];
  const people = allowed.includes("hiring")
    ? data.candidates.filter((h) => projects.some((p) => p.id === h.projectId)) : [];

  const open = [
    ...projects.map((p) => ({ who: p.waitingOn, text: p.next })),
    ...invoices.map((i) => ({ who: i.waitingOn, text: `${i.status === "Draft" ? "Send" : "Payment of"} ${i.id}, ${money(i.amount)}` })),
    ...deals.map((d) => ({ who: d.waitingOn, text: d.next })),
  ];
  const box = (who, title) => {
    const list = open.filter((o) => o.who === who);
    return `<div class="card">${tag(title, who === "us" ? "us" : "client")}
      ${list.length ? list.map((o) => `<div>${esc(o.text)}</div>`).join("") : `<div class="small">Nothing open</div>`}</div>`;
  };
  const section = (part, title, rows) => allowed.includes(part) ? `<h2>${title}</h2>${table(rows)}` : "";

  return `<p class="small">Contact: ${esc(client.contact)}</p>
    <div class="card">
      <div class="small">Last message from client${last ? " · " + day(last.date) : ""}</div>
      <h2>${last ? "“" + esc(last.text) + "”" : "No messages yet"}</h2>
    </div>
    <h2>Before you call</h2>
    <div class="grid">${box("us", "Waiting on us")}${box("client", "Waiting on client")}</div>`
    + section("projects", "Projects", projects.map((p) => [`<strong>${esc(p.name)}</strong>`, tag(p.status), `Due ${day(p.due)}`]))
    + section("finance", "Invoices", invoices.map((i) => [`<strong>${esc(i.id)}</strong>`, money(i.amount), tag(i.status, i.status === "Overdue" ? "danger" : ""), `Due ${day(i.due)}`]))
    + section("sales", "Sales", deals.map((d) => [`<strong>${esc(d.name)}</strong>`, money(d.value), tag(d.stage)]))
    + section("hiring", "Hiring for this client", people.map((h) => [`<strong>${esc(h.name)}</strong>`, esc(h.role), tag(h.stage)]));
}

function render() {
  const allowed = ["home", ...ROLES[role]];
  let page = location.hash.slice(1) || "home";
  const client = data.clients.find((c) => page === `client-${c.id}`);
  if (client) page = "clients";
  if (!allowed.includes(page)) page = "home";

  document.getElementById("nav").innerHTML = allowed
    .map((key) => `<a href="#${key}" ${key === page ? 'aria-current="page"' : ""}>${TITLES[key]}</a>`)
    .join("") + `<a href="design-system.html">Design</a>`;

  const body = client ? clientPage(client) : page === "home" ? home() : SECTIONS[page]();
  const title = client ? client.name : TITLES[page];
  document.getElementById("view").innerHTML = `<h1>${esc(title)}</h1>${body}`;
  document.title = `${title} · Workspace`;
  window.scrollTo(0, 0);
}

fetch("data.json")
  .then((res) => res.json())
  .then((json) => {
    data = json;
    document.getElementById("role").addEventListener("change", (e) => { role = e.target.value; render(); });
    window.addEventListener("hashchange", render);
    render();
  });
