import React, { useEffect, useState as state } from "react";
import {
  Aperture,
  House,
  BriefcaseBusiness,
  ClipboardList,
  UsersRound,
  Ellipsis,
  History,
  PenLine,
  LogOut,
  CheckCircle2,
  Clock3,
  X,
} from "lucide-react";
import { businesses as biz } from "./data";
export async function request(path, data) {
  const res = await fetch("/api/" + path, {
    method: data ? "POST" : "GET",
    cache: "no-store",
    headers: { "Content-Type": "application/json", "X-Directorcrix": "1" },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!res.headers.get("content-type")?.includes("application/json"))
    throw Error(
      res.status === 404
        ? "The account API is missing from this deployment."
        : "The account server returned an unexpected response.",
    );
  const result = await res.json();
  if (!res.ok) throw Object.assign(Error(result.error), { status: res.status });
  return result;
}
export function Dock({ worker, page, nav, menu, toggle, count }) {
  const links = worker
    ? [
        ["Home", House],
        ["Jobs", BriefcaseBusiness],
        ["Report", PenLine],
        ["History", History],
      ]
    : [
        ["Home", House],
        ["Jobs", BriefcaseBusiness],
        ["Daily reports", ClipboardList],
        ["Team", UsersRound],
      ];
  const index = links.findIndex(([p]) => p === page);
  return (
    <nav
      className={"dock " + (worker ? "staffdock" : "")}
      aria-label="Main navigation"
      style={{ "--index": menu || index < 0 ? 4 : index }}
    >
      <i />
      {[...links, ["More", Ellipsis]].map(([p, Icon], i) => (
        <button
          key={p}
          aria-current={
            (menu || index < 0 ? 4 : index) === i ? "page" : undefined
          }
          onClick={() => {
            if (i === 4) toggle(!menu);
            else {
              toggle(false);
              nav(p);
            }
          }}
        >
          <Icon />
          {p === "Daily reports" ? "Reports" : p}
          {p === "Daily reports" && count > 0 && <b>{count}</b>}
        </button>
      ))}
    </nav>
  );
}
function SignIn({ refresh }) {
  const [activate, choose] = state(false),
    [message, say] = state(""),
    [busy, lock] = state(false);
  return (
    <div className="sign">
      <section>
        <div className="identity">
          <Aperture /> Directorcrix
        </div>
        <h1>{activate ? "Activate account" : "Welcome back"}</h1>
        <p>
          {activate
            ? "Enter your one-time code and choose your own password."
            : "Sign in to your workspace."}
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            lock(true);
            say("");
            try {
              await request(
                "login",
                Object.fromEntries(new FormData(e.target)),
              );
              await refresh();
            } catch (e) {
              say(e.message);
            } finally {
              lock(false);
            }
          }}
        >
          <label>
            Username
            <input
              name="login"
              required
              autoComplete="username"
              autoCapitalize="none"
              spellCheck="false"
            />
          </label>
          {activate && (
            <label>
              Activation code
              <input type="password" name="code" required autoComplete="off" />
            </label>
          )}
          <label>
            {activate ? "Choose password" : "Password"}
            <input
              name="password"
              type="password"
              minLength={activate ? 12 : 1}
              required
              autoComplete={activate ? "new-password" : "current-password"}
            />
          </label>
          {activate && (
            <small>
              Use at least 12 characters. Codes expire after 24 hours.
            </small>
          )}
          {message && <p role="alert">{message}</p>}
          <button disabled={busy} className="white">
            {activate ? "Activate and sign in" : "Sign in"}
          </button>
        </form>
        <button
          onClick={() => {
            choose(!activate);
            say("");
          }}
        >
          {activate
            ? "Back to sign in"
            : "First time or resetting? Activate account"}
        </button>
      </section>
    </div>
  );
}
export function ChangePassword() {
  const [message, say] = state(""),
    [busy, lock] = state(false);
  return (
    <details style={{ marginTop: 20 }}>
      <summary style={{ cursor: "pointer" }}>Change password</summary>
      <form
        style={{ maxWidth: 420, marginTop: 14 }}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const { current, password, confirm } = Object.fromEntries(
            new FormData(form),
          );
          if (password !== confirm) return say("New passwords do not match.");
          lock(true);
          try {
            await request("password", { current, password });
            form.reset();
            say("Password changed. Other sessions have been signed out.");
          } catch (err) {
            say(err.message);
          } finally {
            lock(false);
          }
        }}
      >
        <label>
          Current password
          <input
            type="password"
            name="current"
            autoComplete="current-password"
            required
          />
        </label>
        <label>
          New password · 12 characters minimum
          <input
            type="password"
            name="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={256}
            required
          />
        </label>
        <label>
          Confirm new password
          <input
            type="password"
            name="confirm"
            autoComplete="new-password"
            required
          />
        </label>
        <button className="white" disabled={busy}>
          Update password
        </button>
        <small role="status">{message}</small>
      </form>
    </details>
  );
}
export function Access({ workers, account, refresh }) {
  const [code, show] = state(""),
    [msg, say] = state("");
  async function action(w, login, revoke) {
    if (
      (revoke || account.accounts.some((a) => a.id === w.id)) &&
      !confirm("End this worker’s current access?")
    )
      return;
    try {
      show("");
      say("");
      const res = await request("access", { id: w.id, login, revoke });
      if (res.code) show({ name: w.title, login, code: res.code });
      await refresh();
    } catch (e) {
      say(e.message);
    }
  }
  return (
    <section>
      <h3>Worker logins</h3>
      <p>
        Create an individual username for each active worker. Share their code
        privately.
      </p>
      {workers
        .filter((w) => w.status === "Active")
        .map((w) => {
          const a = account.accounts.find((a) => a.id === w.id);
          return (
            <form
              className="access"
              key={w.id}
              onSubmit={(e) => {
                e.preventDefault();
                action(w, e.target.elements.login.value, false);
              }}
            >
              <strong>
                {w.title}
                <small>
                  {biz[w.b]} ·{" "}
                  {a
                    ? a.active
                      ? "Active login"
                      : "Activation pending"
                    : "No login"}
                </small>
              </strong>
              <input
                aria-label={"Username for " + w.title}
                name="login"
                defaultValue={a?.login || ""}
                placeholder="Username"
                minLength={3}
                required
                autoCapitalize="none"
              />
              <button>{a ? "Reset login" : "Create login"}</button>
              {a && (
                <button type="button" onClick={() => action(w, "", true)}>
                  Revoke
                </button>
              )}
            </form>
          );
        })}
      {msg && <p>{msg}</p>}
      {code && (
        <div className="shade modal">
          <section>
            <div className="head">
              <h2>{code.name}</h2>
              <button onClick={() => show("")}>
                <X />
              </button>
            </div>
            <p>Username · {code.login}</p>
            <p>One-time activation code · expires in 24 hours</p>
            <input
              aria-label="Activation code"
              readOnly
              value={code.code}
              onClick={(e) => e.target.select()}
            />
            <p>Save this code now. Reset the login if you lose it.</p>
            <button onClick={() => show("")}>Done</button>
          </section>
        </div>
      )}
    </section>
  );
}
function Worker({ account: a, refresh, logout }) {
  const [page, go] = state("Home"),
    [menu, toggle] = state(false),
    [busy, lock] = state(false),
    [msg, say] = state("");
  const jobs = a.rows
    .filter((r) => r.kind === "Job" && r.status !== "Cancelled")
    .sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time));
  const reports = a.rows.filter((r) => r.kind === "Report"),
    submitted = reports.some((r) => r.date === a.today);
  function nav(p) {
    go(p);
    say("");
    window.scrollTo(0, 0);
  }
  function list(rows) {
    return rows.length ? (
      rows.map((r) => (
        <section key={r.id}>
          <div className="head">
            <small>
              {r.date} · {r.time}
            </small>
            <small>{r.status}</small>
          </div>
          <h3>{r.title}</h3>
          <p>{r.location || r.notes}</p>
          {r.kind === "Report" && (
            <small>
              {r.hours} hours {r.issue ? "· Flagged for review" : ""}
            </small>
          )}
        </section>
      ))
    ) : (
      <section>No entries yet</section>
    );
  }
  return (
    <main className="worker">
      <div className="identity">
        <Aperture />
        Directorcrix <small>{biz[a.b]}</small>
      </div>
      <div className="screen" key={page}>
        <h1>
          {page === "Home"
            ? "Hello, " + a.name
            : page === "Report"
              ? "Daily report"
              : page === "History"
                ? "Report history"
                : "My jobs"}
        </h1>
        {msg && <p role="status">{msg}</p>}
        {page === "Home" && (
          <>
            <section className="hero">
              <small>
                {a.today} · {biz[a.b]}
              </small>
              <h2>
                {submitted ? "Report submitted" : "Your daily report is due"}
              </h2>
              <button
                className="white"
                onClick={() => nav(submitted ? "History" : "Report")}
              >
                {submitted ? "View report" : "Write report"}
              </button>
            </section>
            <h3>Today’s jobs</h3>
            {list(jobs.filter((r) => r.date === a.today))}
          </>
        )}
        {page === "Jobs" && list(jobs)}
        {page === "History" && list(reports)}
        {page === "Report" &&
          (submitted ? (
            <section>
              <CheckCircle2 /> You’ve reported today.
              <p>See History for the review status.</p>
            </section>
          ) : (
            <section>
              <small>
                {a.today} · {biz[a.b]}
              </small>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const d = Object.fromEntries(new FormData(e.target));
                  lock(true);
                  try {
                    await request("report", {
                      ...d,
                      hours: Number(d.hours),
                      issue: !!d.issue,
                    });
                    await refresh();
                    nav("History");
                    say("Daily report submitted.");
                  } catch (e) {
                    say(e.message);
                  } finally {
                    lock(false);
                  }
                }}
              >
                <label>
                  Related job
                  <select name="job">
                    <option value="">General update</option>
                    {jobs.map((r) => (
                      <option value={r.id} key={r.id}>
                        {r.title} · {r.date}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Work completed
                  <input name="title" maxLength={180} required />
                </label>
                <label>
                  Hours worked
                  <input
                    name="hours"
                    required
                    type="number"
                    min="0"
                    max="24"
                    step=".25"
                    inputMode="decimal"
                  />
                </label>
                <label>
                  Results and next steps
                  <textarea name="notes" maxLength={4000} required />
                </label>
                <label>
                  <input type="checkbox" name="issue" /> Needs owner attention
                </label>
                <button className="white" disabled={busy}>
                  Submit report
                </button>
              </form>
            </section>
          ))}
      </div>
      {menu && (
        <>
          <div className="shade" onClick={() => toggle(false)} />
          <section className="sheet">
            <h2>{a.name}</h2>
            <p>
              {biz[a.b]} · {a.login}
            </p>
            <button onClick={logout}>
              <LogOut /> Sign out
            </button>
          </section>
        </>
      )}
      <Dock worker {...{ page, nav, menu, toggle }} />
    </main>
  );
}
export function Accounts({ Owner }) {
  const [account, set] = state(undefined),
    [msg, say] = state("");
  async function refresh() {
    try {
      set(await request("me"));
      say("");
    } catch (e) {
      if (e.status === 401) {
        set(null);
        say("");
      } else
        say(
          e instanceof TypeError
            ? "Unable to reach the account server. Check your connection."
            : e.message,
        );
    }
  }
  async function logout() {
    await request("logout", {});
    location.reload();
  }
  useEffect(() => {
    refresh();
  }, []);
  useEffect(() => {
    if (!account) return;
    const timer = setInterval(refresh, 10000);
    return () => clearInterval(timer);
  }, [!!account]);
  return (
    <>
      {msg && (
        <div className={account ? "" : "sign"}>
          <section role="alert">
            <h2>Directorcrix</h2>
            <p>{msg}</p>
            <button onClick={refresh}>Retry</button>
          </section>
        </div>
      )}
      {account === undefined ? null : !account ? (
        <SignIn refresh={refresh} />
      ) : account.owner ? (
        <Owner key={account.login} {...{ account, refresh, logout }} />
      ) : (
        <Worker {...{ account, refresh, logout }} />
      )}
    </>
  );
}
