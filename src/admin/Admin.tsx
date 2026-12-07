import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { AuthProvider, firstAllowed, pageOf, useAuth, type AdminUser } from "./auth";
import Shell from "./Shell";

export function Guard() {
  const { user, can, isAdmin } = useAuth();
  const loc = useLocation();
  if (loc.pathname.startsWith("/ps-admin/hesap")) return <Outlet />;
  if (user?.require2fa && !user.totp) return <Navigate to="/ps-admin/hesap" replace />;
  const page = pageOf(loc.pathname);
  if (!can(page)) return <Navigate to={firstAllowed(user)} replace />;
  if (
    (loc.pathname.startsWith("/ps-admin/kullanicilar") || loc.pathname.startsWith("/ps-admin/ayarlar/kullanicilar")) &&
    !isAdmin
  ) {
    return <Navigate to={firstAllowed(user)} replace />;
  }
  return <Outlet />;
}

export default function Admin() {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [userName, setUserName] = useState("");
  const [pass, setPass] = useState("");
  const [otp, setOtp] = useState("");
  const [ticket, setTicket] = useState("");
  const [msg, setMsg] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.ps = "1";
    return () => {
      delete document.documentElement.dataset.ps;
    };
  }, []);

  useEffect(() => {
    fetch("/api/me", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setUser(d.ok && d.user ? d.user : null))
      .catch(() => setUser(null))
      .finally(() => setReady(true));
  }, []);

  async function login(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    const username = String(fd.get("username") || userName);
    const password = String(fd.get("password") || pass);
    const r = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ username, password }),
    });
    const d = await r.json();
    if (d.ok && d.needOtp && d.ticket) {
      setTicket(d.ticket);
      setMsg("");
      return;
    }
    if (d.ok && d.user) {
      setUser(d.user);
      setPass("");
      setUserName("");
      setOtp("");
      setTicket("");
    } else setMsg("Kullanıcı adı veya şifre hatalı");
  }

  async function loginOtp(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    const code = String(fd.get("otp") || otp);
    const r = await fetch("/api/login/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ ticket, code }),
    });
    const d = await r.json();
    if (d.ok && d.user) {
      setUser(d.user);
      setPass("");
      setUserName("");
      setOtp("");
      setTicket("");
    } else setMsg("Doğrulama kodu hatalı");
  }

  function logout() {
    fetch("/api/logout", { method: "POST", credentials: "include" }).then(() => setUser(null));
  }

  if (!ready) return <div className="ps-admin" />;

  if (!user) {
    return (
      <div className="ps-admin ps-login">
        {ticket ? (
          <form onSubmit={loginOtp} className="ps-card ps-login-card">
            <h1>Doğrulama</h1>
            <p className="ps-sub">Authenticator kodunu veya yedek kodu gir.</p>
            <input
              name="otp"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="6 haneli kod"
              autoComplete="one-time-code"
              inputMode="numeric"
              autoFocus
            />
            <button type="submit" className="ps-btn ps-btn-dark" style={{ width: "100%", justifyContent: "center" }}>
              Doğrula
            </button>
            {msg && <p className="ps-sub is-warn">{msg}</p>}
            <button type="button" className="ps-out" onClick={() => { setTicket(""); setOtp(""); setMsg(""); }}>
              Geri
            </button>
          </form>
        ) : (
          <form onSubmit={login} className="ps-card ps-login-card">
            <h1>Giriş</h1>
            <input
              name="username"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              placeholder="Kullanıcı adı"
              autoComplete="username"
              autoFocus
            />
            <input
              name="password"
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder="Şifre"
              autoComplete="current-password"
            />
            <button type="submit" className="ps-btn ps-btn-dark" style={{ width: "100%", justifyContent: "center" }}>
              Giriş
            </button>
            {msg && <p className="ps-sub is-warn">{msg}</p>}
            <Link to="/" className="ps-more" style={{ justifyContent: "center" }}>
              Mağazaya dön
            </Link>
          </form>
        )}
      </div>
    );
  }

  return (
    <AuthProvider user={user}>
      <div className="ps-admin ps-shell">
        <Shell onLogout={logout}>
          <Outlet />
        </Shell>
      </div>
    </AuthProvider>
  );
}
