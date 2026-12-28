import { day, businesses, types } from "./data";
export const groups = {
  Today: ["Home", "Dispatch", "Schedule", "Jobs", "Daily reports"],
  Customers: ["Customers", "Inbox", "Calls", "Reviews", "Customer portal"],
  Money: ["Quotes", "Invoices", "Job profit", "Finances"],
  Assistant: [
    "Automations",
    "Opportunities",
    "Clean data",
    "Everything it does",
  ],
  "Team and kit": [
    "Team",
    "Attendance",
    "Vans and stock",
    "Certificates",
    "Compliance",
  ],
  Business: ["Reports", "Business setup"],
};
export const pageKind = {
  "Daily reports": "Report",
  Team: "Worker",
  Jobs: "Job",
  Dispatch: "Job",
  Schedule: "Job",
  Customers: "Customer",
  Inbox: "Message",
  Calls: "Call",
  Reviews: "Review",
  Quotes: "Quote",
  Invoices: "Invoice",
  Finances: "Income",
  "Vans and stock": "Stock",
  Certificates: "Certificate",
  Compliance: "Check",
  Opportunities: "Opportunity",
  Attendance: "Shift",
  "Customer portal": "Customer",
};
export const statuses = {
  Worker: ["Active", "On leave", "Inactive"],
  Report: ["Submitted", "Reviewed", "Follow up"],
  Job: ["Scheduled", "Travelling", "On site", "Completed", "Cancelled"],
  Customer: ["Active", "Inactive"],
  Message: ["Unread", "Read", "Draft", "Sent"],
  Call: ["Incoming", "Outgoing", "Missed", "Returned"],
  Review: ["New", "Responded"],
  Quote: ["Draft", "Sent", "Accepted", "Declined"],
  Invoice: ["Unpaid", "Paid", "Void"],
  Certificate: ["Valid", "Renewed"],
  Check: ["Pending", "Passed", "Failed"],
  Opportunity: ["Open", "Quoted", "Deferred"],
  Shift: ["Present", "Absent", "Leave"],
  Income: [],
  Expense: [],
  Stock: [],
  Vehicle: [],
  Rule: ["Enabled", "Disabled"],
};
export const priced = ["Quote", "Invoice", "Opportunity", "Income", "Expense"];
export const clientKinds = [
  "Job",
  "Quote",
  "Invoice",
  "Call",
  "Review",
  "Message",
  "Opportunity",
  "Certificate",
];
export const staffKinds = [
  "Job",
  "Report",
  "Shift",
  "Vehicle",
  "Certificate",
  "Check",
  "Expense",
];
export const jobKinds = [
  "Income",
  "Expense",
  "Quote",
  "Invoice",
  "Report",
  "Review",
];
export const triggers = [
  ["Enquiries", "Instant reply to web enquiries", "Web enquiry"],
  ["Enquiries", "Instant reply to WhatsApp enquiries", "WhatsApp enquiry"],
  ["Enquiries", "Instant reply to email enquiries", "Email enquiry"],
  ["Enquiries", "Missed-call text-back", "Missed call"],
  ["Enquiries", "Out-of-hours and overflow calls", "After hours"],
  ["Enquiries", "Enquiry follow-up", "Unanswered for 2 days"],
  ["Booking", "Booking confirmation", "Scheduled"],
  ["On the day", "On-my-way text", "Travelling"],
  ["On the day", "Daily job list to workers", "Daily list"],
  ["Aftercare", "Review requests", "Completed"],
  ["Team", "Flag urgent worker reports", "Urgent report"],
  ["Compliance", "Certificate renewal reminder", "Due in 7 days"],
  ["Money", "Overdue invoice reminder", "Overdue"],
];
export const uid = () => crypto.randomUUID();
export function make(kind, b, extra = {}) {
  return {
    id: uid(),
    kind,
    b,
    date: day(),
    title: "",
    notes: "",
    time: "09:00",
    type: types[Math.max(0, b)][0],
    status: statuses[kind]?.[0],
    amount: "",
    minimum: 0,
    ...extra,
  };
}
export function demo(rows) {
  let extra = [];
  businesses.forEach((_, b) => {
    const add = (kind, title, details = {}) => {
      const r = make(kind, b, { title, ...details });
      extra.push(r);
      return r.id;
    };
    const worker = add(
      "Worker",
      ["Asha Juma", "Joseph Peter", "Neema John"][b],
      { role: ["Director", "Site supervisor", "Store manager"][b] },
    );
    const customer = add(
      "Customer",
      ["Kibo Studio", "Lake Resources", "Afya Supplies"][b],
    );
    const second = add("Worker", ["Daniel Paul", "Musa Ali", "Rose James"][b], {
      role: ["Camera operator", "Driver", "Stock assistant"][b],
    });
    rows
      .filter((r) => r.kind === "Job" && r.b === b)
      .forEach((r, i) =>
        Object.assign(r, {
          worker: i ? second : worker,
          customer,
          duration: 2,
          status:
            b === 0 && !i
              ? "On site"
              : b === 1 && !i
                ? "Completed"
                : "Scheduled",
        }),
      );
    add("Shift", "Morning shift", { worker, hours: 8 });
    add(
      "Invoice",
      ["Production deposit", "Delivery balance", "Supply order"][b],
      {
        customer,
        amount: [900000, 1250000, 480000][b],
        date: day(-16 + b * 7),
      },
    );
    add(
      "Opportunity",
      ["Annual camera hire", "Monthly haulage", "Stock renewal"][b],
      {
        customer,
        amount: 500000 + b * 200000,
        category: "No service plan",
        notes: "Would you like a quote for a recurring booking next month?",
      },
    );
    add(
      "Message",
      ["Availability for Friday?", "Delivery schedule", "Restock request"][b],
      { customer, channel: "WhatsApp enquiry" },
    );
    if (b < 2)
      add("Report", b ? "Site inspection complete" : "Studio ready", {
        worker,
        issue: b === 1,
        hours: 3,
        notes: b
          ? "Two safety helmets need replacement."
          : "All equipment checked.",
      });
    add(
      "Certificate",
      ["Equipment insurance", "Vehicle inspection", "Supplier registration"][b],
      { date: day(b + 3), customer },
    );
  });
  return [...extra, ...rows];
}
export const money = (n) => "TZS " + Number(n).toLocaleString("en-US");
export const total = (rows, k) =>
  rows.reduce((s, r) => s + (r.kind === k ? Number(r.amount) : 0), 0);
export function eventOf(r) {
  if (r.kind === "Message" && r.status === "Unread")
    return day(-2) >= r.date ? "Unanswered for 2 days" : r.channel;
  if (r.kind === "Call" && r.status === "Missed")
    return r.time < "08:00" || r.time > "18:00" ? "After hours" : "Missed call";
  if (r.kind === "Job") return r.status;
  if (r.kind === "Report" && r.issue && r.status === "Submitted")
    return "Urgent report";
  if (r.kind === "Certificate" && r.status === "Valid" && r.date <= day(7))
    return "Due in 7 days";
  if (r.kind === "Invoice" && r.status === "Unpaid" && r.date < day())
    return "Overdue";
}
export function drafts(rows, rules) {
  const runs = [];
  for (const rule of rules) {
    const existing = new Set(rows.filter((r) => r.run).map((r) => r.run));
    for (const r of rows.filter((r) => r.b === rule.b)) {
      const daily = rule.trigger === "Daily list";
      if (
        daily
          ? !(r.kind === "Worker" && r.status === "Active")
          : eventOf(r) !== rule.trigger
      )
        continue;
      const run = rule.id + "-" + r.id + (daily ? day() : "");
      if (existing.has(run)) continue;
      const list = rows
        .filter(
          (j) => j.kind === "Job" && j.worker === r.id && j.date === day(),
        )
        .map((j) => j.time + " " + j.title)
        .join(", ");
      if (daily && !list) continue;
      runs.push(
        make("Message", r.b, {
          run,
          customer: r.customer,
          worker: daily ? r.id : r.worker,
          status: "Draft",
          title: rule.title + " · " + r.title,
          notes:
            rule.notes ||
            (list && daily && list) ||
            templates[rule.trigger]?.(r) ||
            "Thank you for your enquiry. Please confirm your preferred date and service.",
        }),
      );
    }
  }
  return runs;
}
const templates = {
  Scheduled: (r) =>
    "Your booking for " +
    r.title +
    " is confirmed for " +
    r.date +
    " at " +
    r.time +
    ".",
  Travelling: (r) => "Our team is on the way for " + r.title + ".",
  Completed: (r) =>
    "How did we do on " + r.title + "? We welcome your feedback.",
  Overdue: (r) =>
    "Please arrange payment of " +
    money(r.amount) +
    " for " +
    r.title +
    ", due " +
    r.date +
    ".",
  "Due in 7 days": (r) =>
    r.title + " expires on " + r.date + ". Please arrange renewal.",
  "Urgent report": (r) => "Owner review needed. " + r.notes,
  "Missed call": () => "Sorry we missed your call. When can we call back?",
};
