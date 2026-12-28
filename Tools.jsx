import React, { useState as state } from "react";
import { Plus, X, Send } from "lucide-react";
import { day, businesses as biz } from "./data";
import { triggers, make, money, total } from "./model";
export function Portal({ client, mode, by, portal, portalAction, change }) {
  const [message, say] = state("");
  async function act(action, r) {
    try {
      const p = await portalAction(action, r);
      if (action === "publish") {
        const url =
          (p.address || "http://localhost:5177/portal") +
          "#" +
          p.links.find((x) => x.id === r.id).key;
        say(url);
        await navigator.clipboard.writeText(url).catch(() => {});
      } else say("");
    } catch (e) {
      say(e.message);
    }
  }
  return (
    <section>
      <div className="head">
        <h3>{client ? "Customer access" : "Worker reporting links"}</h3>
        {mode === "local" && (
          <button onClick={() => act(portal.address ? "stop" : "start")}>
            {portal.address ? "Stop Wi-Fi sharing" : "Enable Wi-Fi sharing"}
          </button>
        )}
      </div>
      {mode !== "local" ? (
        <button onClick={() => change("local")}>
          Open local workspace to create private links →
        </button>
      ) : (
        <>
          <p>
            {portal.address
              ? "Sharing on " + portal.address
              : "Only this computer."}{" "}
            Anyone with a link can view the published{" "}
            {client ? "bookings and bills" : "jobs and submit reports"}. Use
            only trusted Wi-Fi. Links use HTTP. Revoke access when finished.
          </p>
          {by(client ? "Customer" : "Worker")
            .filter((w) => w.status === "Active")
            .map((w) => (
              <div className="line" key={w.id}>
                <strong>
                  {w.title} · {biz[w.b]}
                </strong>
                <button onClick={() => act("publish", w)}>Copy link</button>
                {portal.links.some((l) => l.id === w.id) && (
                  <button onClick={() => act("revoke", w)}>Revoke</button>
                )}
              </div>
            ))}
          {message && (
            <input
              aria-label="Private link"
              readOnly
              value={message}
              onClick={(e) => e.target.select()}
            />
          )}
        </>
      )}
    </section>
  );
}
export function Rules({ by, b, create, set, commit, list, log }) {
  const [tab, choose] = state(log ? "Run log" : "Library"),
    [q, search] = state(""),
    [cat, select] = state("All");
  const groups = [...new Set(triggers.map((t) => t[0]))],
    rules = by("Rule"),
    runs = by("Message").filter((r) => r.run);
  return (
    <>
      <div className="head">
        <small>
          {rules.filter((r) => r.status === "Enabled").length} on ·{" "}
          {runs.length} drafts created · Runs while open
        </small>
        <button onClick={() => create("Rule")}>
          <Plus />
          Describe one
        </button>
      </div>
      <div className="tabs">
        {["Library", "Run log"].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => choose(t)}
          >
            {t}
          </button>
        ))}
        <input
          placeholder="Search automations"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      {tab === "Run log" ? (
        <section>
          {list(
            runs.filter((r) => r.title.toLowerCase().includes(q.toLowerCase())),
          )}
        </section>
      ) : (
        <>
          <div className="tabs">
            {["All", ...groups, "Custom"].map((t) => (
              <button
                key={t}
                className={cat === t ? "active" : ""}
                onClick={() => select(t)}
              >
                {t}
              </button>
            ))}
          </div>
          {b < 0 && (
            <p>Select a business above to switch its automations on or off.</p>
          )}
          {[...groups, "Custom"]
            .filter((g) => cat === "All" || g === cat)
            .map((g) => {
              const data =
                g === "Custom"
                  ? rules.filter((r) => !r.builtin)
                  : triggers
                      .filter((t) => t[0] === g)
                      .map(
                        ([, title, trigger]) =>
                          rules.find((r) => r.builtin === trigger) ||
                          make("Rule", b, {
                            title,
                            trigger,
                            builtin: trigger,
                            status: "Disabled",
                          }),
                      );
              const matched = data.filter((r) =>
                r.title.toLowerCase().includes(q.toLowerCase()),
              );
              return matched.length ? (
                <section key={g}>
                  <h3>{g}</h3>
                  {matched.map((r) => (
                    <div className="line" key={r.id}>
                      <button
                        className="grow"
                        disabled={b < 0}
                        onClick={() => set(r)}
                      >
                        <div>
                          {r.title}
                          <small>
                            {r.trigger} · Prepare a draft in Inbox ·{" "}
                            {runs.filter((m) => m.run.startsWith(r.id)).length}{" "}
                            runs
                          </small>
                        </div>
                      </button>
                      <button
                        disabled={b < 0}
                        role="switch"
                        aria-label={r.title}
                        aria-checked={r.status === "Enabled"}
                        onClick={() =>
                          commit([
                            {
                              ...r,
                              status:
                                r.status === "Enabled" ? "Disabled" : "Enabled",
                            },
                          ])
                        }
                      />
                    </div>
                  ))}
                </section>
              ) : null;
            })}
        </>
      )}
    </>
  );
}
export function Assistant({
  close,
  rows,
  overdue,
  invoices,
  today,
  missing,
  pending,
  nav,
  set,
  commit,
}) {
  const [q, type] = state(""),
    [question, ask] = state("");
  const t = question.toLowerCase(),
    reminder = t.includes("remind"),
    debt = overdue.filter((r) => r.date < day(-14));
  const a = reminder
    ? debt
    : t.includes("owe")
      ? invoices
      : t.includes("today")
        ? today
        : t.includes("missing")
          ? missing
          : t.includes("report")
            ? pending
            : t.includes("run log")
              ? rows.filter((r) => r.run)
              : rows.filter((r) =>
                  [r.title, r.notes, r.phone]
                    .join(" ")
                    .toLowerCase()
                    .includes(t),
                );
  return (
    <section className="assistant">
      <div className="head">
        <h3>Ask Directorcrix</h3>
        <button onClick={close}>
          <X />
        </button>
      </div>
      <p>
        Search records or choose a question. Suggestions use the selected
        business.
      </p>
      {[
        "Who owes us money?",
        "What’s on today?",
        "Who is missing a report?",
        "Reports to review",
        "Remind everyone over 14 days",
        "Show run log",
      ].map((x) => (
        <button key={x} onClick={() => ask(x)}>
          {x}
        </button>
      ))}
      {question && (
        <>
          <h4>{question}</h4>
          <p>
            {a.length} results{" "}
            {a.some((r) => r.kind === "Invoice") && money(total(a, "Invoice"))}
          </p>
          {a.map((r) => (
            <button key={r.id} onClick={() => set(r)}>
              {r.title} · {biz[r.b]}
            </button>
          ))}
          {reminder && a.length > 0 && (
            <button
              onClick={() => {
                commit(
                  a.map((r) =>
                    make("Message", r.b, {
                      title: "Payment reminder · " + r.title,
                      notes:
                        "Please arrange payment of " +
                        money(r.amount) +
                        " due " +
                        r.date +
                        ".",
                      status: "Draft",
                      customer: r.customer,
                    }),
                  ),
                );
                nav("Inbox");
                close();
              }}
            >
              Create {a.length} reminder drafts
            </button>
          )}
        </>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
          type("");
        }}
      >
        <input
          placeholder="Find a record or ask…"
          value={q}
          onChange={(e) => type(e.target.value)}
        />
        <button>
          <Send />
        </button>
      </form>
    </section>
  );
}
export function Extras({
  page,
  rows,
  all,
  b,
  by,
  name,
  create,
  list,
  commit,
  workers,
  mode,
  change,
  user,
  db,
  range,
  period,
}) {
  const [category, choose] = state("All");
  if (page === "Business setup")
    return (
      <section>
        <h3>Directorcrix Management System</h3>
        <p>
          Local and demo workspaces are separate. Use the same browser on this
          computer for local records.
        </p>
        <div className="tabs">
          {["demo", "local", "cloud"].map((m, i) => (
            <button
              key={m}
              disabled={m === "cloud" && !db}
              className={m === mode ? "active" : ""}
              onClick={() => change(m)}
            >
              {
                [
                  "Demo with sample data",
                  "Local business records",
                  "Supabase cloud",
                ][i]
              }
            </button>
          ))}
          {user && <button onClick={() => db.auth.signOut()}>Sign out</button>}
          <a
            download={"directorcrix-" + mode + "-" + day() + ".json"}
            href={
              "data:application/json;charset=utf-8," +
              encodeURIComponent(JSON.stringify(all))
            }
          >
            Export all businesses
          </a>
        </div>
      </section>
    );
  if (page === "Job profit")
    return (
      <section>
        {by("Job").map((j) => {
          const a = rows.filter((r) => r.job === j.id);
          return (
            <div className="line" key={j.id}>
              <strong>
                {j.title}
                <small>
                  {biz[j.b]} · {name(j.worker)}
                </small>
              </strong>
              {money(total(a, "Income") - total(a, "Expense"))}
              <button onClick={() => create("Income", { job: j.id, b: j.b })}>
                + Income
              </button>
              <button onClick={() => create("Expense", { job: j.id, b: j.b })}>
                + Expense
              </button>
            </div>
          );
        })}
        <p>Profit includes only income and expenses linked to each job.</p>
      </section>
    );
  if (page === "Clean data")
    return (
      <section>
        <h3>Duplicate contacts and missing phone numbers</h3>
        {list(
          by("Customer").filter(
            (r) =>
              !r.phone ||
              by("Customer").some(
                (x) =>
                  x.b === r.b &&
                  x.id !== r.id &&
                  (x.phone === r.phone ||
                    r.title.toLowerCase() === x.title.toLowerCase()),
              ),
          ),
        )}
      </section>
    );
  if (page === "Opportunities") {
    const a = by("Opportunity"),
      open = a.filter((r) => r.status === "Open");
    const suggested = rows.filter(
      (r) =>
        !a.some((x) => x.source === r.id) &&
        ((r.kind === "Certificate" &&
          r.status === "Valid" &&
          r.date <= day(30)) ||
          (r.kind === "Job" &&
            r.status === "Completed" &&
            r.customer &&
            r.date <= day(-30) &&
            !rows.some(
              (j) =>
                j.customer === r.customer &&
                j.kind === "Job" &&
                j.date > r.date,
            ))),
    );
    const generate = () =>
      commit(
        suggested.map((r) =>
          make("Opportunity", r.b, {
            title: r.title + " · follow-up",
            source: r.id,
            category:
              r.kind === "Certificate"
                ? "Certificate expiring"
                : "Repeat booking",
            customer: r.customer,
            notes:
              "Would you like us to arrange a follow-up for " + r.title + "?",
            amount: 0,
          }),
        ),
      );
    return (
      <>
        <section>
          <div className="head">
            <h3>
              {open.length} open · {money(total(open, "Opportunity"))} potential
              value
            </h3>
            <button disabled={!suggested.length} onClick={generate}>
              Add {suggested.length} renewal and repeat leads
            </button>
          </div>
          <div className="tabs">
            {[
              "All",
              ...new Set(a.map((r) => r.category)),
              "Deferred",
              "Quoted",
            ].map((t) => (
              <button
                className={t === category ? "active" : ""}
                key={t}
                onClick={() => choose(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </section>
        <div className="grid">
          {a
            .filter(
              (r) =>
                r.status === category ||
                (r.status === "Open" &&
                  (category === "All" || category === r.category)),
            )
            .map((r) => (
              <section key={r.id}>
                <small>
                  {r.category} · {money(r.amount)}
                </small>
                {list([r])}
                <p>{r.notes}</p>
                <div className="tabs">
                  {r.status === "Open" ? (
                    <>
                      <button
                        onClick={() =>
                          commit([
                            { ...r, status: "Quoted" },
                            make("Quote", r.b, {
                              customer: r.customer,
                              title: r.title,
                              amount: r.amount,
                              notes: r.notes,
                            }),
                          ])
                        }
                      >
                        Make a quote
                      </button>
                      <button
                        className="white"
                        onClick={() =>
                          create("Message", {
                            b: r.b,
                            title: r.title,
                            customer: r.customer,
                            notes: r.notes,
                            status: "Draft",
                          })
                        }
                      >
                        Draft reply
                      </button>
                      <button
                        onClick={() => commit([{ ...r, status: "Deferred" }])}
                      >
                        Not now
                      </button>
                    </>
                  ) : (
                    <button onClick={() => commit([{ ...r, status: "Open" }])}>
                      Reopen
                    </button>
                  )}
                </div>
              </section>
            ))}
        </div>
      </>
    );
  }
  const recent = rows.filter(
    (r) => r.date >= day(1 - range) && r.date <= day(),
  );
  return (
    <>
      <div className="tabs">
        {[1, 7, 30, 90].map((x) => (
          <button
            key={x}
            className={x === range ? "active" : ""}
            onClick={() => period(x)}
          >
            {x === 1 ? "Today" : x + " days"}
          </button>
        ))}
        <button onClick={() => window.print()}>Print / PDF</button>
      </div>
      {biz.map((n, i) => {
        if (b >= 0 && b !== i) return null;
        const a = recent.filter((r) => r.b === i);
        return (
          <section key={i}>
            <h2>{n}</h2>
            <div className="line">
              Income {money(total(a, "Income"))} · Expenses{" "}
              {money(total(a, "Expense"))}
              <b>Profit {money(total(a, "Income") - total(a, "Expense"))}</b>
            </div>
            {workers
              .filter((w) => w.b === i)
              .map((w) => {
                const entries = a.filter((r) => r.worker === w.id),
                  reports = entries.filter((r) => r.kind === "Report");
                return (
                  <div key={w.id} className="line">
                    <strong>
                      {w.title}
                      <small>{w.role}</small>
                    </strong>
                    {
                      entries.filter(
                        (r) => r.kind === "Job" && r.status === "Completed",
                      ).length
                    }{" "}
                    jobs done · {reports.length} reports ·{" "}
                    {reports.reduce((s, r) => s + Number(r.hours || 0), 0)}{" "}
                    hours ·{" "}
                    {
                      entries.filter(
                        (r) => r.kind === "Shift" && r.status === "Present",
                      ).length
                    }{" "}
                    shifts present
                  </div>
                );
              })}
            {list(a.filter((r) => r.kind === "Report"))}
          </section>
        );
      })}
    </>
  );
}
