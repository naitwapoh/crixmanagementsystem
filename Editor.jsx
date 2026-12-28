import React from "react";
import { X } from "lucide-react";
import { types, businesses as biz, day } from "./data";
import {
  statuses,
  priced,
  clientKinds,
  staffKinds,
  jobKinds,
  make,
  triggers,
} from "./model";
export default function Editor({ edit: r, set, rows, commit, busy, create }) {
  const k = r.kind,
    exists = rows.some((x) => x.id === r.id),
    patch = (o) => set({ ...r, ...o });
  const options = (kind) => rows.filter((x) => x.b === r.b && x.kind === kind);
  function field(key, label, type = "text", required = false, attrs = {}) {
    const p = {
      value: r[key] ?? "",
      required,
      onChange: (e) => patch({ [key]: e.target.value }),
      ...attrs,
    };
    return (
      <label>
        {label}
        {Array.isArray(type) ? (
          <select {...p}>
            <option value="">Select…</option>
            {type.map((x) =>
              typeof x === "string" ? (
                <option key={x}>{x}</option>
              ) : (
                <option value={x.id} key={x.id}>
                  {x.title}
                </option>
              ),
            )}
          </select>
        ) : type === "area" ? (
          <textarea {...p} />
        ) : (
          <input type={type} {...p} />
        )}
      </label>
    );
  }
  const follow = (kind) =>
    create(kind, {
      b: r.b,
      customer: r.customer,
      title: r.title,
      job: r.job,
      amount: r.amount,
      notes: r.notes,
    });
  return (
    <div className="shade modal">
      <section>
        <div className="head">
          <h2>
            {exists ? "Edit" : "New"} {k.toLowerCase()}
          </h2>
          <button onClick={() => set(null)}>
            <X />
          </button>
        </div>
        <article className="printDoc">
          <h2>Directorcrix · {biz[r.b]}</h2>
          <h3>
            {k} · {r.title}
          </h3>
          <p>{options("Customer").find((x) => x.id === r.customer)?.title}</p>
          <p>
            {k === "Invoice" ? "Due" : "Date"} {r.date}
          </p>
          <h2>TZS {Number(r.amount).toLocaleString("en-US")}</h2>
          <p>{r.notes}</p>
        </article>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!r.title.trim()) return;
            const record = {
              ...r,
              title: r.title.trim(),
              amount: Number(r.amount || 0),
              minimum: Number(r.minimum || 0),
            };
            if (
              k === "Report" &&
              r.job &&
              options("Job").find((j) => j.id === r.job)?.worker !== r.worker
            )
              return alert("Choose a job assigned to this worker.");
            commit([record]);
          }}
        >
          {!exists && (
            <label>
              Record type
              <select
                value={k}
                onChange={(e) => set(make(e.target.value, r.b))}
              >
                {Object.keys(statuses).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Business
            <select
              disabled={exists}
              value={r.b}
              onChange={(e) =>
                set({
                  ...r,
                  b: +e.target.value,
                  worker: "",
                  job: "",
                  customer: "",
                  type: types[e.target.value][0],
                })
              }
            >
              {biz.map((n, i) => (
                <option key={n} value={i}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          {field(
            "title",
            ["Worker", "Customer"].includes(k)
              ? "Full name"
              : k === "Report"
                ? "Work completed"
                : "Title",
            "text",
            true,
          )}
          {["Worker", "Customer"].includes(k) && (
            <>
              {field("phone", "Phone", "tel")}
              {field("email", "Email", "email")}
              {k === "Worker"
                ? field("role", "Role", "text", true)
                : field("address", "Address")}
            </>
          )}
          {field(
            "date",
            k === "Certificate"
              ? "Expiry date"
              : k === "Invoice"
                ? "Due date"
                : "Date",
            "date",
            true,
          )}
          {["Job", "Call", "Shift"].includes(k) &&
            field("time", "Time", "time", true)}
          {k === "Job" && (
            <>
              {field("type", "Service", types[r.b], true)}
              {field("duration", "Duration in hours", "number", false, {
                min: 0.25,
                step: 0.25,
                max: 24,
                placeholder: "2",
              })}
              {field("location", "Site or address")}
            </>
          )}
          {staffKinds.includes(k) &&
            field(
              "worker",
              "Worker",
              options("Worker").filter(
                (w) => w.status === "Active" || r.worker === w.id,
              ),
              ["Report", "Shift"].includes(k),
            )}
          {clientKinds.includes(k) &&
            field("customer", "Customer", options("Customer"))}
          {jobKinds.includes(k) &&
            field(
              "job",
              "Related job",
              options("Job").filter(
                (j) => k !== "Report" || j.worker === r.worker,
              ),
            )}
          {["Report", "Shift"].includes(k) &&
            field("hours", "Hours worked", "number", true, {
              min: 0,
              max: 24,
              step: 0.25,
            })}
          {k === "Report" && (
            <label>
              <input
                type="checkbox"
                checked={!!r.issue}
                onChange={(e) => patch({ issue: e.target.checked })}
              />{" "}
              Needs owner attention
            </label>
          )}
          {k === "Review" &&
            field("rating", "Rating out of 5", "number", true, {
              min: 1,
              max: 5,
            })}
          {k === "Message" &&
            field("channel", "Channel", [
              "Web enquiry",
              "Email enquiry",
              "WhatsApp enquiry",
              "Internal",
            ])}
          {k === "Opportunity" &&
            field(
              "category",
              "Reason",
              [
                "No service plan",
                "Equipment renewal",
                "Certificate expiring",
                "Repeat booking",
              ],
              true,
            )}
          {k === "Rule" &&
            field(
              "trigger",
              "When this happens",
              triggers.map((t) => t[2]),
              true,
            )}
          {statuses[k]?.length > 0 &&
            field(
              "status",
              "Status",
              [...new Set([...statuses[k], r.status].filter(Boolean))],
              true,
            )}
          {priced.includes(k) &&
            field("amount", "Amount (TZS)", "number", true, { min: 0 })}
          {k === "Stock" && (
            <>
              {field("amount", "Quantity", "number", true, { min: 0 })}
              {field("minimum", "Minimum quantity", "number", true, { min: 0 })}
            </>
          )}
          {field(
            "notes",
            k === "Report"
              ? "Results and next steps"
              : k === "Rule"
                ? "Draft message"
                : "Notes",
            "area",
            k === "Report",
          )}
          {k === "Report" && field("feedback", "Owner feedback", "area")}
          <button className="white" disabled={busy}>
            Save record
          </button>
        </form>
        {exists && (
          <div className="tabs actions">
            {k === "Worker" && (
              <>
                <button onClick={() => create("Job", { worker: r.id, b: r.b })}>
                  Assign job
                </button>
                <button
                  onClick={() => create("Shift", { worker: r.id, b: r.b })}
                >
                  Attendance
                </button>
                <button
                  onClick={() => create("Report", { worker: r.id, b: r.b })}
                >
                  Add report
                </button>
              </>
            )}
            {k === "Job" && (
              <button
                onClick={() =>
                  create("Report", { worker: r.worker, job: r.id, b: r.b })
                }
              >
                Add report
              </button>
            )}
            {k === "Quote" && (
              <button onClick={() => follow("Invoice")}>Make invoice</button>
            )}
            {["Invoice", "Quote"].includes(k) && (
              <button onClick={() => window.print()}>Print / PDF</button>
            )}
            {k === "Invoice" && r.status === "Unpaid" && (
              <button
                onClick={() =>
                  commit([
                    { ...r, status: "Paid" },
                    make("Income", r.b, {
                      title: r.title,
                      job: r.job,
                      amount: r.amount,
                      invoice: r.id,
                    }),
                  ])
                }
              >
                Receive payment
              </button>
            )}
            {["Message", "Quote", "Invoice"].includes(k) && (
              <button
                onClick={() =>
                  navigator.clipboard.writeText(r.title + " " + r.notes)
                }
              >
                Copy text
              </button>
            )}
            <button
              disabled={busy}
              onClick={() => confirm("Delete this record?") && commit([], r)}
            >
              Delete
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
