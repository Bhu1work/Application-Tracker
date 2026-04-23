import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App.jsx";
import "./index.css";
import { Toaster } from "react-hot-toast";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <HashRouter>
      <App />
      <Toaster position="bottom-right" toastOptions={{ className: "bg-slate-900 text-slate-100 border border-slate-700" }} />
    </HashRouter>
  </React.StrictMode>
);
