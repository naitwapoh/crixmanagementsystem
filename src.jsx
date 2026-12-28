import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";

import {
  Aperture,
  House,
  Columns3,
  CalendarDays,
  Wrench,
  ClipboardList,
  Users,
  Inbox,
  Phone,
  Star,
  Globe,
  FileText,
  Receipt,
  ChartNoAxesColumn,
  Wallet,
  Zap,
  TrendingUp,
  Eraser,
  List,
  UsersRound,
  Clock,
  Truck,
  Award,
  ShieldCheck,
  ChartPie,
  Settings,
  Search,
  Plus,
  Menu,
  X,
  ArrowUpRight,
  MessageSquare,
  ChevronRight,
  PanelLeft,
  Check,
  Send,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
import { day, businesses as biz, types, sample } from "./data";
import {
  groups,
  pageKind,
  statuses,
  priced,
  clientKinds,
  staffKinds,
  jobKinds,
  triggers,
  make,
  demo,
  money,
  total,
  drafts,
} from "./model";
import Editor from "./Editor";
import { Rules, Assistant, Extras } from "./Tools";
import { Accounts, Dock, Access, request } from "./Accounts";
import "./phone.css";
const icons = {
  Home: House,
  Jobs: Wrench,
  Dispatch: Columns3,
  Schedule: CalendarDays,
  "Daily reports": ClipboardList,
  Team: UsersRound,
  Attendance: Clock,
  Reports: ChartPie,
  Finances: Wallet,
  Customers: Users,
  Quotes: FileText,
  Invoices: Receipt,
  "Job profit": ChartNoAxesColumn,
  "Vans and stock": Truck,
  Certificates: Award,
  Compliance: ShieldCheck,
  "Business setup": Settings,
  Inbox,
  Automations: Zap,
  Opportunities: TrendingUp,
};
const mainPages = ["Home", "Jobs", "Daily reports", "Team"];
const menuGroups = {
  Workspace: mainPages,
  Operations: ["Dispatch", "Schedule", "Attendance", "Vans and stock"],
  Money: ["Finances", "Quotes", "Invoices", "Job profit"],
  Business: [
    "Customers",
    "Inbox",
    "Reports",
    "Certificates",
    "Compliance",
    "Business setup",
  ],
};
const fmt = (d) =>
  new Date(d + "T12:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
const now = () => new Date().toTimeString().slice(0, 5);
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
function App({ account, refresh, logout }) {
  const [page, go] = state("Home"),
    [b, scope] = state(Number(localStorage.unit ?? -1)),
    [menu, toggle] = state(false),
    [ask, show] = state(false),
    [query, search] = state(""),
    [edit, set] = state(null),
    [filter, choose] = state("All"),
    [date, pick] = state(day()),
    [mode, switchMode] = state(
      account
        ? "shared"
        : localStorage.workspace === "local"
          ? "local"
          : "demo",
    ),
    [rows, save] = state([]),
    [error, warn] = state(""),
    [time, tick] = state(now()),
    [busy, lock] = state(false),
    [range, period] = state(30);
  useEffect(() => {
    const timer = setInterval(() => tick(now()), 15000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (account) {
      save(account.rows);
      return;
    }
    warn("");
    {
      if (!localStorage[mode])
        localStorage[mode] = JSON.stringify(
          mode === "demo" ? demo(sample()) : [],
        );
      let a = JSON.parse(localStorage[mode]);
      if (mode === "demo" && !localStorage.crmDemo) {
        if (!a.some((r) => r.kind === "Worker")) a = demo(a);
        localStorage.demo = JSON.stringify(a);
        localStorage.crmDemo = "1";
      }
      save(a);
    }
  }, [mode, account]);
  function nav(p) {
    go(p);
    toggle(false);
    show(false);
    search("");
    choose("All");
    pick(day());
    window.scrollTo(0, 0);
  }
  function change(m) {
    localStorage.workspace = m;
    switchMode(m);
    nav("Home");
  }
  function select(i) {
    localStorage.unit = i;
    scope(i);
    choose("All");
    search("");
    show(false);
  }
  const scoped = rows.filter((r) => b < 0 || r.b === b),
    by = (k) => scoped.filter((r) => r.kind === k),
    name = (id) => scoped.find((r) => r.id === id)?.title || "",
    kind = pageKind[page] || "Job";
  const jobs = by("Job").sort((a, c) =>
      (a.date + a.time).localeCompare(c.date + c.time),
    ),
    workers = by("Worker"),
    reports = by("Report"),
    pending = reports.filter((r) => r.status !== "Reviewed"),
    unread = by("Message").filter((r) => r.status === "Unread");
  const invoices = by("Invoice").filter((r) => r.status === "Unpaid"),
    overdue = invoices.filter((r) => r.date < day()),
    due = by("Certificate").filter(
      (r) => r.status === "Valid" && r.date <= day(7),
    ),
    low = by("Stock").filter((r) => r.amount <= r.minimum);
  const today = jobs.filter(
      (r) => r.date === day() && r.status !== "Cancelled",
    ),
    done = today.filter((r) => r.status === "Completed"),
    live = today.find((r) => r.status === "On site"),
    next = jobs.find(
      (r) => r.status === "Scheduled" && r.date + r.time >= day() + time,
    );
  const missing = workers.filter(
    (w) =>
      w.status === "Active" &&
      !reports.some((r) => r.worker === w.id && r.date === date) &&
      !by("Shift").some(
        (s) =>
          s.worker === w.id &&
          s.date === date &&
          ["Leave", "Absent"].includes(s.status),
      ),
  );
  const recent = scoped.filter(
      (r) => r.date >= day(1 - range) && r.date <= day(),
    ),
    net = total(recent, "Income") - total(recent, "Expense");
  const create = (k = kind, extra = {}) =>
    set(make(k, Math.max(0, b), { date, ...extra }));
  async function commit(updates = [], remove) {
    lock(true);
    try {
      const base = account ? rows : JSON.parse(localStorage[mode]);
      if (
        remove &&
        base.some((r) => [r.worker, r.customer, r.job].includes(remove.id))
      )
        throw Error(
          "Reassign linked records first or mark this record inactive.",
        );
      if (
        updates.some(
          (r) =>
            r.invoice &&
            base.some((x) => x.invoice === r.invoice && x.id !== r.id),
        )
      )
        throw Error("A payment has already been recorded for this invoice.");
      const a = [
        ...updates,
        ...base.filter(
          (x) => x.id !== remove?.id && !updates.some((y) => x.id === y.id),
        ),
      ];
      if (account) {
        await request("records", { updates, remove: remove?.id });
        await refresh();
      } else {
        localStorage[mode] = JSON.stringify(a);
      }
      if (!account) save(a);
      set(null);
      warn("");
    } catch (e) {
      alert(e.message);
    } finally {
      lock(false);
    }
  }
  const enabled = rows.filter(
    (r) => r.kind === "Rule" && r.status === "Enabled",
  );
  useEffect(() => {
    if (!busy && enabled.length && !edit) {
      const batch = drafts(rows, enabled);
      if (batch.length) commit(batch);
    }
  }, [rows, time]);
  function row(r) {
    const person = name(r.worker) || name(r.customer) || r.author;
    return (
      <button className="row" key={r.id} onClick={() => set(r)}>
        <span className={"dot d" + r.b} />
        <span className="grow">
          <strong>
            {r.issue ? "⚑ " : ""}
            {r.title}
          </strong>
          <small>
            {[
              biz[r.b],
              person,
              r.role,
              r.kind === "Job" ? r.type : null,
              r.kind === "Report" ? r.notes : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </span>
        <small>
          {r.kind === "Job" ? r.time + " · " : ""}
          {fmt(r.date)}
        </small>
        <em>
          {priced.includes(r.kind)
            ? money(r.amount)
            : r.kind === "Stock"
              ? r.amount + " units"
              : r.status || r.kind}
        </em>
        <ChevronRight size={13} />
      </button>
    );
  }
  function list(a) {
    return a.length ? a.map(row) : <p className="empty">No matching records</p>;
  }
  const ctx = {
    rows: scoped,
    b,
    name,
    by,
    workers,
    reports,
    missing,
    pending,
    overdue,
    invoices,
    due,
    low,
    today,
    nav,
    create,
    set,
    commit,
    list,
    account,
    refresh,
    logout,
    mode,
    range,
    period,
    change,
  };
  function dispatch(d) {
    const scheduled = jobs.filter(
      (j) => j.date === d && j.status !== "Cancelled",
    );
    const ids = [
      ...new Set([
        ...scheduled.map((j) => j.worker || ""),
        ...workers.filter((w) => w.status === "Active").map((w) => w.id),
      ]),
    ];
    const start = Math.min(420, ...scheduled.map((r) => mins(r.time))),
      end = Math.max(
        1140,
        ...scheduled.map((r) => mins(r.time) + (r.duration || 2) * 60),
      );
    const pos = (m) => (100 * (m - start)) / (end - start) + "%";
    return (
      <section className="dispatch">
        <div className="head">
          <div>
            <h3>Dispatch</h3>
            <small>
              {scheduled.length} jobs · {ids.filter(Boolean).length} workers
            </small>
          </div>
          {page === "Home" ? (
            <button onClick={() => nav("Dispatch")}>
              Open dispatch <ArrowUpRight />
            </button>
          ) : (
            <input
              type="date"
              value={date}
              onChange={(e) => pick(e.target.value)}
            />
          )}
        </div>
        <div className="scroll">
          <div className="timeline">
            <div className="ticks">
              {Array.from({ length: 6 }, (_, i) => (
                <small key={i}>
                  {String(
                    Math.floor((start + ((end - start) * i) / 6) / 60),
                  ).padStart(2, "0")}
                  :00
                </small>
              ))}
            </div>
            {ids.map((id) => {
              const tasks = scheduled.filter((j) => (j.worker || "") === id);
              return (
                <div className="lane" key={id}>
                  <button
                    onClick={() => create("Job", { worker: id || undefined })}
                  >
                    {name(id) || "Unassigned"}
                  </button>
                  <div>
                    {tasks.map((j) => (
                      <button
                        className={"bar d" + j.b}
                        key={j.id}
                        title={j.title + " · " + j.time}
                        onClick={() => set(j)}
                        style={{
                          marginLeft: pos(mins(j.time)),
                          width: pos(start + 60 * (j.duration || 2)),
                        }}
                      >
                        {j.title}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            {!ids.length && (
              <button onClick={() => create("Worker")}>
                + Add your first worker
              </button>
            )}
            {d === day() && mins(time) >= start && mins(time) <= end && (
              <i style={{ left: pos(mins(time)) }} />
            )}
          </div>
        </div>
      </section>
    );
  }
  function panel(title, p, a) {
    return (
      <section>
        <div className="head">
          <h3>{title}</h3>
          <button onClick={() => nav(p)}>
            View all <ArrowUpRight />
          </button>
        </div>
        {list(a.slice(0, 4))}
      </section>
    );
  }
  const elapsed = live ? Math.max(0, mins(time) - mins(live.time)) : 0;
  function home() {
    return (
      <>
        <div className="brief">
          <div>
            <small>
              {new Date().toLocaleDateString("en-GB", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </small>
            <h1>
              Good{" "}
              {+time.slice(0, 2) < 12
                ? "morning"
                : +time.slice(0, 2) < 18
                  ? "afternoon"
                  : "evening"}
              , Directorcrix
            </h1>
            <small>
              {today.length} jobs today, {done.length} completed
            </small>
          </div>
          <section>
            <div>
              <h4>Overnight</h4>
              {unread.length} unread messages ·{" "}
              {by("Call").filter((r) => r.status === "Missed").length} missed
              calls
              <br />
              {reports.filter((r) => r.date >= day(-1)).length} reports since
              yesterday
              <br />
              {money(
                total(
                  scoped.filter((r) => r.date === day(-1)),
                  "Income",
                ),
              )}{" "}
              received yesterday
            </div>
            <div>
              <h4>Needs a decision today</h4>
              <button onClick={() => nav("Invoices")}>
                {overdue.length} overdue invoices ·{" "}
                {money(total(overdue, "Invoice"))}
              </button>
              <button
                onClick={() => {
                  nav("Daily reports");
                  choose("Awaiting review");
                }}
              >
                {pending.length} reports to review · {missing.length} missing
              </button>
              <button onClick={() => nav("Certificates")}>
                {due.length} certificates due within 7 days
              </button>
              <button onClick={() => nav("Vans and stock")}>
                {low.length} low stock items
              </button>
            </div>
          </section>
        </div>
        <div className="metrics">
          <button
            className="feature"
            onClick={() => (live ? set(live) : nav("Dispatch"))}
          >
            <Aperture />
            <div>
              <small>On site now</small>
              <h1>
                {live
                  ? Math.floor(elapsed / 60) + "h " + (elapsed % 60) + "m"
                  : "—"}
              </h1>
              {live ? name(live.worker) || "Unassigned" : "No active visits"}
              <small>{live?.title || "Open dispatch"}</small>
            </div>
          </button>
          <button onClick={() => nav("Jobs")}>
            <small>Today</small>
            <h1>
              {done.length} <span>of {today.length}</span>
            </h1>
            Jobs done
            <progress max={today.length || 1} value={done.length} />
          </button>
          <button onClick={() => nav("Invoices")}>
            <small>Owed to you</small>
            <h2>{money(total(invoices, "Invoice"))}</h2>
            {overdue.length} overdue
          </button>
          <button onClick={() => (next ? set(next) : create("Job"))}>
            <small>Next up</small>
            <h1>{next?.time || "—"}</h1>
            {next?.title || "Schedule a job"}
            <small>
              {next &&
                fmt(next.date) + " · " + (name(next.worker) || "Unassigned")}
            </small>
          </button>
        </div>
        <div className="wide">
          {dispatch(day())}
          {panel("Bookings", "Schedule", today)}
        </div>
        <div className="trio">
          <section>
            <div className="head">
              <h3>Financial overview</h3>
              <button onClick={() => nav("Reports")}>
                <TrendingUp />
              </button>
            </div>
            <small>Revenue · last {range} days</small>
            <h2>{money(total(recent, "Income"))}</h2>
            <small>{money(net)} net profit</small>
            {biz.map(
              (n, i) =>
                (b < 0 || b === i) && (
                  <button key={n} className="line" onClick={() => select(i)}>
                    {n}
                    <b>
                      {money(
                        total(
                          recent.filter((r) => r.b === i),
                          "Income",
                        ),
                      )}
                    </b>
                  </button>
                ),
            )}
          </section>
          {panel("Worker reports", "Daily reports", pending)}
          {panel("Live inbox", "Inbox", by("Message"))}
        </div>
      </>
    );
  }
  const choices =
    page === "Finances"
      ? ["Income", "Expense"]
      : page === "Vans and stock"
        ? ["Stock", "Vehicle"]
        : [kind];
  let items =
    page === "Schedule"
      ? jobs.filter((r) => r.date === date)
      : page === "Jobs"
        ? jobs
        : scoped.filter((r) => choices.includes(r.kind));
  if (page === "Daily reports" && filter === "Awaiting review") items = pending;
  else if (page === "Daily reports" && filter !== "History")
    items = items.filter((r) => r.date === date);
  const filters =
    page === "Daily reports"
      ? [
          "All",
          "Awaiting review",
          "Submitted",
          "Follow up",
          "Reviewed",
          "History",
        ]
      : choices.length > 1
        ? ["All", ...choices]
        : ["All", ...(statuses[kind] || [])];
  if (!["All", "History", "Awaiting review"].includes(filter))
    items = items.filter((r) => r.kind === filter || r.status === filter);
  const results = scoped.filter((r) =>
    [
      r.title,
      r.notes,
      r.phone,
      r.status,
      r.kind,
      name(r.worker),
      name(r.customer),
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <div className={ask ? "asking" : ""}>
      {menu && <div className="shade" onClick={() => toggle(false)} />}
      <aside className={menu ? "open" : ""}>
        <button className="logo" onClick={() => nav("Home")}>
          <Aperture />
          Directorcrix <PanelLeft />
        </button>
        {Object.entries(menuGroups).map(([label, links]) => (
          <div key={label}>
            <small>{label}</small>
            {links.map((p) => {
              const Icon = icons[p],
                n =
                  p === "Inbox"
                    ? unread.length
                    : p === "Daily reports"
                      ? pending.length
                      : 0;
              return (
                <button
                  key={p}
                  onClick={() => nav(p)}
                  className={
                    (page === p ? "active " : "") +
                    (mainPages.includes(p) ? "primaryNav" : "")
                  }
                >
                  <Icon />
                  {p === "Reports"
                    ? "Business reports"
                    : p === "Vans and stock"
                      ? "Inventory"
                      : p}
                  {n > 0 && <b>{n}</b>}
                </button>
              );
            })}
          </div>
        ))}
        {account ? (
          <button onClick={logout}>Sign out</button>
        ) : (
          <a className="signLink" href="http://localhost:5180">
            Account sign in ↗
          </a>
        )}
      </aside>
      <Dock {...{ menu, toggle, page, nav }} count={pending.length} />
      <main>
        <header>
          <span className="mobile">
            <Aperture />
          </span>
          <select
            aria-label="Business workspace"
            value={b}
            onChange={(e) => select(+e.target.value)}
          >
            <option value="-1">All businesses</option>
            {biz.map((n, i) => (
              <option key={n} value={i}>
                {n}
              </option>
            ))}
          </select>
          <button className="mode" onClick={() => nav("Business setup")}>
            {mode === "demo" ? "Demo" : mode === "local" ? "Local" : "Owner"}
          </button>
          <span className="grow" />
          <button onClick={() => show(!ask)}>
            <MessageSquare />
            Ask
          </button>
          <label className="find">
            <Search />
            <input
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder="Search customers, jobs, workers…"
            />
            {query && (
              <button onClick={() => search("")}>
                <X />
              </button>
            )}
          </label>
          <button onClick={() => create("Job")}>
            <Plus />
            New job
          </button>
          <button title="Inbox" onClick={() => nav("Inbox")}>
            <Inbox />
          </button>
          <button onClick={() => nav("Business setup")}>DC</button>
        </header>
        {error && <p>{error}</p>}
        <div key={page} className="screen">
          {query ? (
            <section>
              <h2>Search results</h2>
              {list(results)}
            </section>
          ) : page === "Home" ? (
            home()
          ) : (
            <>
              <div className="head title">
                <div>
                  <h1>{page}</h1>
                  <small>
                    {biz[b] || "All businesses"} ·{" "}
                    {mode === "demo" ? "Sample data" : "Directorcrix"}
                  </small>
                </div>
                {pageKind[page] && (
                  <button className="white" onClick={() => create()}>
                    <Plus />
                    New {kind.toLowerCase()}
                  </button>
                )}
              </div>
              {page === "Dispatch" ? (
                dispatch(date)
              ) : page === "Automations" || page === "Everything it does" ? (
                <Rules {...ctx} log={page !== "Automations"} />
              ) : !pageKind[page] || page === "Opportunities" ? (
                <Extras {...ctx} page={page} all={rows} />
              ) : (
                <>
                  {page === "Daily reports" && (
                    <section>
                      <div className="head">
                        <h3>Awaiting reports · {missing.length}</h3>
                        <input
                          type="date"
                          value={date}
                          onChange={(e) => pick(e.target.value)}
                        />
                      </div>
                      <div className="tabs">
                        {missing.map((w) => (
                          <button
                            key={w.id}
                            onClick={() =>
                              create("Report", { worker: w.id, b: w.b })
                            }
                          >
                            {w.title} +
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                  {page === "Team" &&
                    (account ? (
                      <Access {...ctx} />
                    ) : (
                      <section>
                        <h3>Individual worker accounts</h3>
                        <p>
                          Open the account server to manage logins and collect
                          reports. This preview stays separate.
                        </p>
                        <a href="http://localhost:5180">Open sign in ↗</a>
                      </section>
                    ))}
                  <section>
                    <div className="head">
                      <div className="tabs">
                        {filters.map((f) => (
                          <button
                            key={f}
                            className={filter === f ? "active" : ""}
                            onClick={() => choose(f)}
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                      {page === "Schedule" && (
                        <input
                          type="date"
                          value={date}
                          onChange={(e) => pick(e.target.value)}
                        />
                      )}
                    </div>
                    {list(items)}
                  </section>
                </>
              )}
            </>
          )}
        </div>
      </main>
      {ask && <Assistant key={b + mode} {...ctx} close={() => show(false)} />}
      {edit && <Editor {...ctx} rows={rows} edit={edit} busy={busy} />}
    </div>
  );
}
createRoot(document.getElementById("root")).render(
  import.meta.env.PROD ? <Accounts Owner={App} /> : <App />,
);
