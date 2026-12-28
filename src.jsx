import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
  Aperture,
  LayoutDashboard,
  CalendarDays,
  Wallet,
  Boxes,
  Video,
  Pickaxe,
  FlaskConical,
  Settings,
  Search,
  Plus,
  ArrowUpRight,
  ChevronRight,
  X,
  Menu,
  Download,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
import Art from "./Art";
import { businesses as biz, day, types, sample } from "./data";
const env = import.meta.env,
  db =
    env.VITE_SUPABASE_URL && env.VITE_SUPABASE_KEY
      ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_KEY)
      : null;
const icons = [Video, Pickaxe, FlaskConical],
  pages = ["Overview", "Schedule", "Finances", "Inventory", ...biz, "Settings"],
  navIcons = [LayoutDashboard, CalendarDays, Wallet, Boxes, ...icons, Settings];
const money = (n) => "TZS " + n.toLocaleString("en-US"),
  format = (d, opts = { month: "short", day: "numeric" }) =>
    new Date(d + "T12:00").toLocaleDateString("en-US", opts);
const total = (rows, k) =>
  rows.reduce((a, r) => a + (r.kind === k ? r.amount : 0), 0);
const kinds = ["Job", "Income", "Expense", "Stock"];
function App() {
  const [page, go] = state(0),
    [menu, toggle] = state(false),
    [range, period] = state(30),
    [edit, set] = state(null),
    [query, search] = state(""),
    [filter, choose] = state("All"),
    [busy, lock] = state(false);
  const [mode, switchMode] = state(localStorage.workspace || "demo"),
    [user, login] = state(null),
    [rows, save] = state([]),
    [error, warn] = state("");
  useEffect(() => {
    if (db) {
      const { data } = db.auth.onAuthStateChange((_, s) =>
        login(s?.user || null),
      );
      return () => data.subscription.unsubscribe();
    }
  }, []);
  useEffect(() => {
    let active = true;
    save([]);
    warn("");
    if (mode === "cloud") {
      if (user)
        (async () => {
          const all = [];
          while (active) {
            const { data, error } = await db
              .from("records")
              .select("payload")
              .order("id")
              .range(all.length, all.length + 499);
            if (!active) return;
            if (error) {
              warn(error.message);
              return;
            }
            all.push(...data.map((x) => x.payload));
            if (data.length < 500) {
              save(all);
              return;
            }
          }
        })();
    } else {
      if (!localStorage[mode])
        localStorage[mode] = JSON.stringify(mode === "demo" ? sample() : []);
      save(JSON.parse(localStorage[mode]));
    }
    return () => {
      active = false;
    };
  }, [mode, user]);
  function navigate(i) {
    go(i);
    toggle(false);
    search("");
    choose("All");
    window.scrollTo(0, 0);
  }
  function change(m) {
    localStorage.workspace = m;
    switchMode(m);
    navigate(0);
  }
  const b = page >= 4 && page <= 6 ? page - 4 : -1,
    home = page === 0 || b >= 0,
    scope = rows.filter((r) => b < 0 || r.b === b);
  const recent = scope.filter(
      (r) => r.date >= day(1 - range) && r.date <= day(),
    ),
    income = total(recent, "Income"),
    cost = total(recent, "Expense");
  const jobs = scope
    .filter((r) => r.kind === "Job")
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const today = jobs.filter((r) => r.date === day()),
    stock = scope.filter((r) => r.kind === "Stock"),
    low = stock.filter((r) => r.amount <= r.minimum);
  const finances = scope
    .filter((r) => ["Income", "Expense"].includes(r.kind))
    .sort((a, b) => b.date.localeCompare(a.date));
  const list = query
    ? scope.filter((r) =>
        [r.title, r.kind, r.type, r.notes, biz[r.b], r.date]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
      )
    : page === 1
      ? jobs
      : page === 3
        ? stock
        : finances;
  function create(kind) {
    set({
      id: crypto.randomUUID(),
      kind,
      b: Math.max(0, b),
      date: day(),
      time: "09:00",
      status: "Scheduled",
      type: types[Math.max(0, b)][0],
      title: "",
      amount: "",
      minimum: 0,
      notes: "",
    });
  }
  async function update(remove = false) {
    if (remove && !confirm("Delete this record?")) return;
    lock(true);
    try {
      const r = {
        ...edit,
        title: edit.title.trim(),
        amount: edit.kind === "Job" ? 0 : Number(edit.amount),
        minimum: Number(edit.minimum),
      };
      if (!remove && !r.title) throw Error("Enter a title");
      if (mode === "cloud") {
        const table = db.from("records");
        const { error } = await (remove
          ? table.delete().eq("id", r.id)
          : table.upsert({ id: r.id, payload: r }));
        if (error) throw error;
      }
      const next = rows.filter((x) => x.id !== r.id);
      if (!remove) next.unshift(r);
      if (mode !== "cloud") localStorage[mode] = JSON.stringify(next);
      save(next);
      set(null);
    } catch (e) {
      alert(e.message);
    } finally {
      lock(false);
    }
  }
  function row(r) {
    const Icon = icons[r.b],
      job = r.kind === "Job",
      item = r.kind === "Stock";
    return (
      <button className={"row c" + r.b} key={r.id} onClick={() => set(r)}>
        {job && <time>{r.time}</time>}
        <span className="tile">
          <Icon size={17} />
        </span>
        <span className="grow">
          <strong>{r.title}</strong>
          <small>
            {biz[r.b]} · {job ? r.type : item ? "Min. " + r.minimum : r.kind}
          </small>
        </span>
        {!item && (!job || !home || query) && (
          <small>{format(r.date, { dateStyle: "medium" })}</small>
        )}
        {job ? (
          <em>{r.status}</em>
        ) : item ? (
          <strong>
            {r.amount <= r.minimum ? "Low · " : ""}
            {r.amount} units
          </strong>
        ) : (
          <strong className={r.kind === "Income" ? "green" : ""}>
            {r.kind === "Income" ? "+" : "−"} {money(r.amount)}
          </strong>
        )}
        <ChevronRight size={15} />
      </button>
    );
  }
  const empty = <p className="empty">No records here yet</p>;
  const add = page === 2 ? "Income" : page === 3 ? "Stock" : "Job";
  const nav = (i) => {
    let Icon = navIcons[i];
    return (
      <button
        key={i}
        className={"nav c" + (i - 4) + (page === i ? " on" : "")}
        onClick={() => navigate(i)}
      >
        <Icon size={18} />
        {pages[i]}
      </button>
    );
  };
  const patch = (o) => set({ ...edit, ...o });
  return (
    <div>
      {menu && <div className="cover" onClick={() => toggle(false)} />}
      <aside className={menu ? "open" : ""}>
        <div className="brand">
          <Aperture size={36} />
          <div>
            Directorcrix<small>Management System</small>
          </div>
        </div>
        <label>Workspace</label>
        {[0, 1, 2, 3].map(nav)}
        <label>Businesses</label>
        {[4, 5, 6].map(nav)}
        <div className="grow" />
        {nav(7)}
        <button className="profile" onClick={() => navigate(7)}>
          <span>DC</span>
          <div>
            Directorcrix
            <small>
              {mode === "demo"
                ? "Demo workspace"
                : mode === "local"
                  ? "Local workspace"
                  : "Supabase"}
            </small>
          </div>
          <ChevronRight size={16} />
        </button>
      </aside>
      <main>
        <header>
          <button className="mobile" onClick={() => toggle(true)}>
            <Menu />
          </button>
          <h3>{pages[page]}</h3>
          <div className="grow" />
          <div className="search">
            <Search size={16} />
            <input
              placeholder="Search records…"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {query && (
              <button onClick={() => search("")}>
                <X size={15} />
              </button>
            )}
          </div>
          <button
            className="primary"
            onClick={() => create(add)}
            disabled={mode === "cloud" && !user}
          >
            <Plus size={17} />
            New record
          </button>
        </header>
        {error && <p>{error}</p>}
        {mode === "cloud" && !user ? (
          <section>
            <h2>Supabase sign in</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const { error } = await db.auth.signInWithPassword(
                  Object.fromEntries(new FormData(e.target)),
                );
                if (error) warn(error.message);
              }}
            >
              <input required type="email" name="email" placeholder="Email" />
              <input
                required
                name="password"
                type="password"
                placeholder="Password"
              />
              <button className="primary">Sign in</button>
            </form>
            <button onClick={() => change("demo")}>Return to demo</button>
          </section>
        ) : query || (!home && page !== 7) ? (
          <section>
            <div className="head">
              <h2>{query ? "Search results" : pages[page]}</h2>
              {!query && (
                <select value={filter} onChange={(e) => choose(e.target.value)}>
                  {["All", ...biz].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              )}
            </div>
            {list.filter(
              (r) => query || filter === "All" || biz[r.b] === filter,
            ).length
              ? list
                  .filter(
                    (r) => query || filter === "All" || biz[r.b] === filter,
                  )
                  .map(row)
              : empty}
          </section>
        ) : page === 7 ? (
          <section className="settings">
            <h2>Workspace settings</h2>
            <p>
              Demo and local records stay in this browser. Switching keeps each
              workspace separate.
            </p>
            {["demo", "local", "cloud"].map((m, i) => (
              <button
                key={m}
                disabled={m === "cloud" && !db}
                onClick={() => change(m)}
              >
                {
                  [
                    "Demo with sample data",
                    "Local business records",
                    "Supabase cloud",
                  ][i]
                }{" "}
                {m === mode ? " · Active" : ""}
              </button>
            ))}
            {!db && (
              <p>
                Supabase is pending setup. See README.md for connection steps.
              </p>
            )}
            {user && (
              <button onClick={() => db.auth.signOut()}>Sign out</button>
            )}
            <a
              download={"directorcrix-" + mode + "-" + day() + ".json"}
              href={
                "data:application/json;charset=utf-8," +
                encodeURIComponent(JSON.stringify(rows))
              }
            >
              <Download size={16} /> Export records
            </a>
          </section>
        ) : (
          <>
            <div className="welcome">
              <div>
                <h1>
                  {b < 0
                    ? "Good " +
                      (new Date().getHours() < 12
                        ? "morning"
                        : new Date().getHours() < 18
                          ? "afternoon"
                          : "evening") +
                      ", Directorcrix"
                    : biz[b]}
                </h1>
                <small>
                  {format(day(), {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </small>
              </div>
              <select value={range} onChange={(e) => period(+e.target.value)}>
                {[7, 14, 30, 90].map((x) => (
                  <option key={x} value={x}>
                    Last {x} days
                  </option>
                ))}
              </select>
            </div>
            <div className="cards">
              {b < 0
                ? biz.map((name, i) => {
                    let Icon = icons[i];
                    return (
                      <button
                        key={i}
                        className={"card c" + i}
                        onClick={() => navigate(i + 4)}
                      >
                        <Art i={i} />
                        <div className="head">
                          <Icon size={20} />
                          {name}
                          <ArrowUpRight size={17} />
                        </div>
                        <small>Revenue</small>
                        <h2>
                          {money(
                            total(
                              recent.filter((r) => r.b === i),
                              "Income",
                            ),
                          )}
                        </h2>
                      </button>
                    );
                  })
                : ["Jobs scheduled", "Stock items", "Low stock"].map(
                    (name, i) => (
                      <button
                        key={i}
                        className={"card c" + b}
                        onClick={() => {
                          navigate(i ? 3 : 1);
                          choose(biz[b]);
                        }}
                      >
                        <div>{name}</div>
                        <h2>
                          {
                            [
                              jobs.filter((j) => j.status === "Scheduled"),
                              stock,
                              low,
                            ][i].length
                          }
                        </h2>
                      </button>
                    ),
                  )}
            </div>
            <div className="split">
              <section>
                <div className="head">
                  <h3>Financial overview</h3>
                  <button onClick={() => navigate(2)}>
                    <ArrowUpRight size={18} />
                  </button>
                </div>
                <small>Net profit</small>
                <h1>{money(income - cost)}</h1>
                <div className="legend">
                  <span>Income</span>
                  <span>Expenses</span>
                </div>
                <Chart rows={recent} range={range} />
              </section>
              <section>
                <div className="head">
                  <h3>Today’s schedule</h3>
                  <button onClick={() => navigate(1)}>
                    View all <ChevronRight size={14} />
                  </button>
                </div>
                {today.length ? today.slice(0, 4).map(row) : empty}
              </section>
            </div>
            <section>
              <div className="head">
                <h3>Recent transactions</h3>
                <button onClick={() => navigate(2)}>
                  View all <ChevronRight size={14} />
                </button>
              </div>
              {finances.length ? finances.slice(0, 5).map(row) : empty}
            </section>
            {b >= 0 && (
              <section>
                <h3>Business records</h3>
                {[...jobs, ...stock].map(row)}
              </section>
            )}
          </>
        )}
      </main>
      {edit && (
        <div className="cover">
          <section className="modal">
            <div className="head">
              <h2>
                {rows.some((r) => r.id === edit.id) ? "Edit" : "New"} record
              </h2>
              <button onClick={() => set(null)}>
                <X />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                update();
              }}
            >
              <label>
                Record type
                <select
                  value={edit.kind}
                  onChange={(e) =>
                    patch({
                      kind: e.target.value,
                      type: types[edit.b][0],
                      time: "09:00",
                      status: "Scheduled",
                      amount: "",
                      minimum: 0,
                    })
                  }
                >
                  {kinds.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label>
                Business
                <select
                  value={edit.b}
                  onChange={(e) =>
                    patch({
                      b: +e.target.value,
                      type: types[e.target.value][0],
                    })
                  }
                >
                  {biz.map((n, i) => (
                    <option value={i} key={i}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Title
                <input
                  required
                  value={edit.title}
                  onChange={(e) => patch({ title: e.target.value })}
                />
              </label>
              <label>
                Date
                <input
                  required
                  type="date"
                  value={edit.date}
                  onChange={(e) => patch({ date: e.target.value })}
                />
              </label>
              {edit.kind === "Job" ? (
                <>
                  <label>
                    Time
                    <input
                      required
                      type="time"
                      value={edit.time}
                      onChange={(e) => patch({ time: e.target.value })}
                    />
                  </label>
                  <label>
                    Service
                    <select
                      value={edit.type}
                      onChange={(e) => patch({ type: e.target.value })}
                    >
                      {types[edit.b].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Status
                    <select
                      value={edit.status}
                      onChange={(e) => patch({ status: e.target.value })}
                    >
                      {[
                        "Scheduled",
                        "In progress",
                        "Completed",
                        "Cancelled",
                      ].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                </>
              ) : (
                <>
                  <label>
                    {edit.kind === "Stock" ? "Quantity" : "Amount (TZS)"}
                    <input
                      required
                      type="number"
                      min="0"
                      value={edit.amount}
                      onChange={(e) => patch({ amount: e.target.value })}
                    />
                  </label>
                  {edit.kind === "Stock" && (
                    <label>
                      Minimum quantity
                      <input
                        required
                        type="number"
                        min="0"
                        value={edit.minimum}
                        onChange={(e) => patch({ minimum: e.target.value })}
                      />
                    </label>
                  )}
                </>
              )}
              <label>
                Notes
                <textarea
                  value={edit.notes}
                  onChange={(e) => patch({ notes: e.target.value })}
                />
              </label>
              <button disabled={busy} className="primary">
                Save record
              </button>
              {rows.some((r) => r.id === edit.id) && (
                <button
                  disabled={busy}
                  type="button"
                  onClick={() => update(true)}
                >
                  Delete
                </button>
              )}
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
function Chart({ rows, range }) {
  const points = Array.from({ length: range }, (_, i) => day(1 - range + i));
  const series = ["Income", "Expense"].map((k) =>
    points.map((d) =>
      total(
        rows.filter((r) => r.date === d),
        k,
      ),
    ),
  );
  const max = Math.ceil(Math.max(1, ...series.flat()) / 400000) * 400000;
  return (
    <div className="chart">
      <svg viewBox="0 0 500 155" preserveAspectRatio="none">
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <path
              stroke="#ffffff18"
              strokeDasharray="4 4"
              d={"M46 " + (8 + i * 30) + "H498"}
            />
            <text y={12 + i * 30} x="0">
              {+((max * (4 - i)) / 4000000).toFixed(2)}M
            </text>
            <text
              x={46 + i * 112}
              y="151"
              textAnchor={i === 4 ? "end" : i ? "middle" : "start"}
            >
              {format(points[Math.round((i * (range - 1)) / 4)])}
            </text>
          </g>
        ))}
        {series.map((s, j) => {
          const color = j ? "#aea4ea" : "#ffae79",
            dx = 450 / (range - 1),
            y = (i) => 128 - (s[i] / max) * 120;
          let path = "M46 " + y(0);
          for (let i = 1; i < range; i++) {
            const mid = 46 + (i - 0.5) * dx;
            path +=
              " C" +
              mid +
              " " +
              y(i - 1) +
              " " +
              mid +
              " " +
              y(i) +
              " " +
              (46 + i * dx) +
              " " +
              y(i);
          }
          return (
            <g key={j}>
              <linearGradient id={"a" + j} x2="0" y2="1">
                <stop stopColor={color} stopOpacity=".22" />
                <stop offset="1" stopColor={color} stopOpacity="0" />
              </linearGradient>
              <path d={path + " V128H46Z"} fill={"url(#a" + j + ")"} />
              <path d={path} fill="none" stroke={color} strokeWidth="2.3" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
