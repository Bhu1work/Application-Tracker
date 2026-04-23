import { NavLink, Route, Routes } from "react-router-dom";
import Dashboard from "./pages/Dashboard.jsx";
import Applications from "./pages/Applications.jsx";
import JobMatcher from "./pages/JobMatcher.jsx";
import Settings from "./pages/Settings.jsx";

const linkCls = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium ${
    isActive ? "bg-slate-800 text-white" : "text-slate-400 hover:text-white"
  }`;

export default function App() {
  return (
    <div className="min-h-screen bg-slate-950">
      <header className="border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3">
          <div className="text-lg font-bold tracking-tight text-white">Job Tracker</div>
          <nav className="flex flex-wrap gap-1">
            <NavLink to="/" end className={linkCls}>
              Dashboard
            </NavLink>
            <NavLink to="/applications" className={linkCls}>
              Applications
            </NavLink>
            <NavLink to="/matcher" className={linkCls}>
              Matcher
            </NavLink>
            <NavLink to="/settings" className={linkCls}>
              Settings
            </NavLink>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl pb-16">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/applications" element={<Applications />} />
          <Route path="/matcher" element={<JobMatcher />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
    </div>
  );
}
