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
const table = (rows) => rows.length
  ? `<table class="table">${rows.map((cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`
  : `<div class="empty">Nothing here yet.</div>`;

const SECTIONS = {
  projects: () => table(data.projects.map((p) => [
    `<strong>${esc(p.name)}</strong><div class="small">${esc(p.next)}</div>`,
    esc(clientName(p.clientId)), tag(p.status), waiting(p.waitingOn), day(p.due)])),
  clients: () => table(data.clients.map((c) => [`<strong>${esc(c.name)}</strong>`, esc(c.contact)])),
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

function render() {
  const allowed = ["home", ...ROLES[role]];
  let page = location.hash.slice(1) || "home";
  if (!allowed.includes(page)) page = "home";

  document.getElementById("nav").innerHTML = allowed
    .map((key) => `<a href="#${key}" ${key === page ? 'aria-current="page"' : ""}>${TITLES[key]}</a>`)
    .join("") + `<a href="design-system.html">Design</a>`;

  const body = page === "home" ? `<div class="empty">Home is the next step.</div>` : SECTIONS[page]();
  document.getElementById("view").innerHTML = `<h1>${TITLES[page]}</h1>${body}`;
  document.title = `${TITLES[page]} · Workspace`;
}

fetch("data.json")
  .then((res) => res.json())
  .then((json) => {
    data = json;
    document.getElementById("role").addEventListener("change", (e) => { role = e.target.value; render(); });
    window.addEventListener("hashchange", render);
    render();
  });
