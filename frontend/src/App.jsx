import { NavLink, Route, Routes } from "react-router-dom";
import { BarChart3, LayoutGrid, List, Search, SlidersHorizontal } from "lucide-react";
import Dashboard from "./pages/Dashboard.jsx";
import Analytics from "./pages/Analytics.jsx";
import Applications from "./pages/Applications.jsx";
import JobMatcher from "./pages/JobMatcher.jsx";
import Settings from "./pages/Settings.jsx";

const linkCls = ({ isActive }) =>
  `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
    isActive
      ? "bg-[#4e79a7] text-white shadow-sm"
      : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
  }`;

export default function App() {
  return (
    <div className="min-h-screen bg-[#eceff3]">
      <header className="sticky top-0 z-40 border-b border-gray-200/80 bg-white/95 shadow-sm backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#4e79a7] text-sm font-bold text-white shadow-sm">
              JT
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Private</div>
              <div className="text-[15px] font-semibold leading-tight text-gray-900">Job application tracker</div>
            </div>
          </div>
          <nav className="flex flex-wrap items-center gap-1" aria-label="Primary">
            <NavLink to="/" end className={linkCls}>
              <LayoutGrid className="h-4 w-4" strokeWidth={2} />
              Dashboard
            </NavLink>
            <NavLink to="/analytics" className={linkCls}>
              <BarChart3 className="h-4 w-4" strokeWidth={2} />
              Analytics
            </NavLink>
            <NavLink to="/applications" className={linkCls}>
              <List className="h-4 w-4" strokeWidth={2} />
              Applications
            </NavLink>
            <NavLink to="/matcher" className={linkCls}>
              <Search className="h-4 w-4" strokeWidth={2} />
              Matcher
            </NavLink>
            <NavLink to="/settings" className={linkCls}>
              <SlidersHorizontal className="h-4 w-4" strokeWidth={2} />
              Settings
            </NavLink>
          </nav>
        </div>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/applications" element={<Applications />} />
          <Route path="/matcher" element={<JobMatcher />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
    </div>
  );
}
