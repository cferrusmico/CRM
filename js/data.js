/* Sample records, shared lists, and small helpers used by every screen. */

const CRM = {};

CRM.STAGES = [
  "Lead",
  "Contact",
  "B2B registration pending",
  "Registered",
  "Won",
  "Lost"
];

CRM.CHANNELS = ["Call", "WhatsApp", "SMS", "Email", "Web form", "Instagram"];

CRM.TYPES = ["Club", "Retailer", "Distributor", "Other"];

const COMPANY_FIELDS = {
  contact: "contactName",
  "contact name": "contactName",
  "contact person": "contactName",
  person: "contactName",
  contacto: "contactName",
  "persona de contacto": "contactName",
  "nombre de contacto": "contactName",
  email: "email",
  "e-mail": "email",
  "email address": "email",
  mail: "email",
  "mail address": "email",
  correo: "email",
  "correo electronico": "email",
  phone: "phone",
  "phone number": "phone",
  tel: "phone",
  telephone: "phone",
  telefono: "phone",
  mobile: "phone",
  movil: "phone",
  celular: "phone",
  country: "country",
  pais: "country",
  city: "city",
  town: "city",
  ciudad: "city",
  localidad: "city",
  website: "website",
  "website link": "website",
  "web site": "website",
  web: "website",
  url: "website",
  link: "website",
  enlace: "website",
  "sitio web": "website",
  "pagina web": "website",
  type: "type",
  "company type": "type",
  tipo: "type",
  "tipo de empresa": "type"
};

function plainLabel(label) {
  return String(label ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[._]+/g, " ")
    .replace(/\s+/g, " ");
}

/* Column header or Notes label to a company field. Empty when it is not one of those fields. */
CRM.companyField = function (label) {
  const key = plainLabel(label);
  if (!key) return "";
  if (COMPANY_FIELDS[key]) return COMPANY_FIELDS[key];
  if (/\b(e-?mail|correo|email)\b/.test(key)) return "email";
  if (/\b(phone|telephone|telefono|movil|mobile|celular)\b/.test(key)) return "phone";
  if (/\b(website|url|link|enlace)\b/.test(key) || key.includes("sitio web") || key.includes("pagina web") || key.includes("web site")) return "website";
  if (/\b(country|pais)\b/.test(key)) return "country";
  if (/\b(city|ciudad|town|localidad)\b/.test(key)) return "city";
  if (/\b(contacto|contact)\b/.test(key)) return "contactName";
  if (/\b(type|tipo)\b/.test(key)) return "type";
  return "";
};

CRM.escape = function (value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
};

CRM.display = function (value) {
  const text = String(value ?? "").trim();
  return text ? CRM.escape(text) : "—";
};

function toISODate(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

CRM.today = function () {
  return toISODate(new Date());
};

CRM.shiftDate = function (days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toISODate(date);
};

CRM.displayDate = function (iso) {
  if (!iso) return "—";
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
};

CRM.isOpenStage = function (stage) {
  return stage !== "Won" && stage !== "Lost";
};

/* Today plus the next six days is a seven-day window. */
CRM.isUpcoming = function (task) {
  if (!task || task.completed) return false;
  const start = CRM.today();
  const end = CRM.shiftDate(6);
  return task.dueDate >= start && task.dueDate <= end;
};

CRM.isOverdue = function (task) {
  return Boolean(task) && !task.completed && task.dueDate < CRM.today();
};

CRM.createSeed = function () {
  return {
    companies: [
      {
        id: "c1",
        name: "Costa Padel Club",
        contactName: "Maria Costa",
        email: "maria@costapadel.example",
        phone: "+34 600 111 222",
        country: "Spain",
        city: "Barcelona",
        type: "Club",
        website: "https://costapadel.example",
        notes: "Two indoor courts. Interested in a lighting upgrade."
      },
      {
        id: "c2",
        name: "Nordic Padel House",
        contactName: "Erik Lind",
        email: "erik@nordicpadel.example",
        phone: "+46 70 123 456",
        country: "Sweden",
        city: "Stockholm",
        type: "Retailer",
        website: "https://nordicpadel.example",
        notes: "Buys apparel before the winter season."
      },
      {
        id: "c3",
        name: "Loire Padel Distribution",
        contactName: "Claire Martin",
        email: "claire@loirepadel.example",
        phone: "+33 6 12 34 56 78",
        country: "France",
        city: "Nantes",
        type: "Distributor",
        website: "https://loirepadel.example",
        notes: "Covers western France."
      },
      {
        id: "c4",
        name: "Roma Smash Club",
        contactName: "Luca Bianchi",
        email: "luca@romasmash.example",
        phone: "+39 333 123 4567",
        country: "Italy",
        city: "Rome",
        type: "Club",
        website: "https://romasmash.example",
        notes: "Looking at a starter kit for new members."
      },
      {
        id: "c5",
        name: "Rhine Court Retail",
        contactName: "Anna Keller",
        email: "anna@rhinecourt.example",
        phone: "+49 171 234567",
        country: "Germany",
        city: "Cologne",
        type: "Retailer",
        website: "https://rhinecourt.example",
        notes: "Closed a package of indoor courts."
      },
      {
        id: "c6",
        name: "Alpine Padel Supply",
        contactName: "Jonas Berger",
        email: "jonas@alpinepadel.example",
        phone: "+43 664 123456",
        country: "Austria",
        city: "Innsbruck",
        type: "Distributor",
        website: "https://alpinepadel.example",
        notes: "Supplies clubs in the Alps."
      },
      {
        id: "c7",
        name: "Lisbon Padel Center",
        contactName: "Ines Rocha",
        email: "ines@lisbonpadel.example",
        phone: "+351 91 234 5678",
        country: "Portugal",
        city: "Lisbon",
        type: "Club",
        website: "https://lisbonpadel.example",
        notes: "Asked for a first call about lighting."
      },
      {
        id: "c8",
        name: "Padel Media Desk",
        contactName: "Sophie de Vries",
        email: "sophie@padelmedia.example",
        phone: "+31 6 12345678",
        country: "Netherlands",
        city: "Amsterdam",
        type: "Other",
        website: "https://padelmedia.example",
        notes: "Writes club guides. Not a buyer yet."
      }
    ],
    opportunities: [
      { id: "o1", title: "Lighting upgrade", companyId: "c1", stage: "B2B registration pending", channel: "Email", position: 0 },
      { id: "o2", title: "Winter apparel order", companyId: "c2", stage: "Won", channel: "Call", position: 1 },
      { id: "o3", title: "Member starter kits", companyId: "c4", stage: "Registered", channel: "Web form", position: 0 },
      { id: "o4", title: "Court lighting call", companyId: "c7", stage: "Contact", channel: "Call", position: 0 },
      { id: "o6", title: "Indoor court package", companyId: "c5", stage: "Won", channel: "Email", position: 0 },
      { id: "o7", title: "Brochure partnership", companyId: "c8", stage: "Lost", channel: "SMS", position: 0 },
      { id: "o8", title: "West France wholesale", companyId: "c3", stage: "Contact", channel: "WhatsApp", position: 1 }
    ],
    tasks: [
      {
        id: "t1",
        description: "Send the lighting proposal to Maria",
        companyId: "c1",
        dueDate: CRM.shiftDate(2),
        completed: false
      },
      {
        id: "t2",
        description: "Confirm the apparel quantities with Erik",
        companyId: "c2",
        dueDate: CRM.shiftDate(1),
        completed: false
      },
      {
        id: "t3",
        description: "Follow up with Luca on the starter kits",
        companyId: "c4",
        dueDate: CRM.shiftDate(-5),
        completed: false
      },
      {
        id: "t4",
        description: "Prepare the Alpine fit-out outline",
        companyId: "c6",
        dueDate: CRM.shiftDate(12),
        completed: false
      },
      {
        id: "t5",
        description: "Intro email to Rhine Court",
        companyId: "c5",
        dueDate: CRM.shiftDate(-2),
        completed: true
      },
      {
        id: "t6",
        description: "Book a visit in Lisbon",
        companyId: "c7",
        dueDate: CRM.shiftDate(6),
        completed: false
      }
    ],
    leadColumnCleared: true
  };
};
