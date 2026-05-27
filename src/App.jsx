import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, NavLink, useNavigate, useParams, Navigate } from "react-router-dom";
import Dashboard from "./components/Dashboard";
import AddJob from "./components/AddJob";
import JobDetail from "./components/JobDetail";
import ResumeSetup from "./components/ResumeSetup";
import Settings from "./components/Settings";
import Scout from "./components/Scout";
import { EMPTY_RESUME, normalizeResumeData, resumeDataToText, hasResumeData } from "./lib/resumeData";
import { generateJobResume } from "./lib/resumeAI";
import "./index.css";

const STORAGE_KEY = "coop_applications";
const RESUME_KEY = "coop_master_resume"; // legacy plain-text resume
const RESUME_DATA_KEY = "coop_resume_data";
const JOB_RESUMES_KEY = "coop_job_resumes";

function readExtensionHandoff() {
  const params = new URLSearchParams(window.location.search);
  const encoded = params.get("addJob");
  if (!encoded) return null;
  try {
    const data = JSON.parse(decodeURIComponent(escape(atob(encoded))));
    window.history.replaceState({}, "", window.location.pathname);
    return data;
  } catch {
    return null;
  }
}

function loadResumeData() {
  try {
    const raw = localStorage.getItem(RESUME_DATA_KEY);
    if (raw) return normalizeResumeData(JSON.parse(raw));
  } catch { /* fall through */ }
  const legacy = localStorage.getItem(RESUME_KEY);
  if (legacy && legacy.trim()) {
    return {
      ...EMPTY_RESUME,
      profile: { ...EMPTY_RESUME.profile, summary: legacy },
    };
  }
  return { ...EMPTY_RESUME };
}

function loadJobResumes() {
  try {
    const raw = localStorage.getItem(JOB_RESUMES_KEY);
    if (raw) return JSON.parse(raw) || {};
  } catch { /* ignore */ }
  return {};
}

function AppInner() {
  const navigate = useNavigate();
  const [prefillData, setPrefillData] = useState(readExtensionHandoff);
  const [applications, setApplications] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
    catch { return []; }
  });
  const [resumeData, setResumeData] = useState(loadResumeData);
  const [jobResumes, setJobResumes] = useState(loadJobResumes);
  const [generatingResumes, setGeneratingResumes] = useState(new Set());

  useEffect(() => {
    if (prefillData) navigate("/add");
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(applications));
  }, [applications]);

  useEffect(() => {
    localStorage.setItem(RESUME_DATA_KEY, JSON.stringify(resumeData));
  }, [resumeData]);

  useEffect(() => {
    localStorage.setItem(JOB_RESUMES_KEY, JSON.stringify(jobResumes));
  }, [jobResumes]);

  const setJobResume = (jobId, value) => {
    setJobResumes((prev) => {
      const next = { ...prev };
      if (value == null) delete next[jobId];
      else next[jobId] = value;
      return next;
    });
  };

  const addScoutJob = (jobData) => {
    addApplication({ ...jobData, source: "scout", reviewed: false });
  };

  const addApplication = (app) => {
    const newApp = {
      ...app,
      id: Date.now().toString(),
      addedAt: new Date().toISOString(),
      status: "saved",
      notes: "",
      tailoredBullets: "",
      coverLetter: "",
      coverLetterScore: null,
      coverLetterPasses: null,
      logoUrl: app.logoUrl || "",
      companyResearch: "",
      descriptionDigest: "",
      coldEmail: "",
      linkedinDM: "",
      hiringTeam: app.hiringTeam || [],
      hiringManagerName: "",
      hiringManagerUrl: "",
      workAuth: app.workAuth || "",
      compensation: app.compensation || "",
      gpa: app.gpa || "",
    };
    setApplications((prev) => [newApp, ...prev]);
    navigate(`/detail/${newApp.id}`);

    if (hasResumeData(resumeData)) {
      setGeneratingResumes((prev) => new Set([...prev, newApp.id]));
      generateJobResume(resumeData, newApp)
        .then((result) => setJobResume(newApp.id, result))
        .catch(console.error)
        .finally(() =>
          setGeneratingResumes((prev) => {
            const n = new Set(prev);
            n.delete(newApp.id);
            return n;
          })
        );
    }
  };

  const updateApplication = (id, updates) => {
    setApplications((prev) =>
      prev.map((app) => (app.id === id ? { ...app, ...updates } : app))
    );
  };

  const deleteApplication = (id) => {
    setApplications((prev) => prev.filter((app) => app.id !== id));
    setJobResume(id, null);
    navigate("/dashboard");
  };

  const hasResume = hasResumeData(resumeData);
  const masterResumeText = resumeDataToText(resumeData);

  function JobDetailRoute() {
    const { id } = useParams();
    const job = applications.find((a) => a.id === id);
    if (!job) return <Navigate to="/dashboard" replace />;
    return (
      <JobDetail
        job={job}
        resumeData={resumeData}
        masterResume={masterResumeText}
        jobResume={jobResumes[job.id] || null}
        isAutoGenerating={generatingResumes.has(job.id)}
        onSaveJobResume={(value) => setJobResume(job.id, value)}
        onUpdate={(updates) => updateApplication(job.id, updates)}
        onDelete={() => deleteApplication(job.id)}
        onBack={() => navigate("/dashboard")}
      />
    );
  }

  return (
    <div className="app">
      <nav className="sidebar">
        <div className="logo">
          <span className="logo-icon">⚡</span>
          <span className="logo-text">CoopHunt</span>
        </div>
        <div className="nav-links">
          <NavLink className={({ isActive }) => `nav-item${isActive ? " active" : ""}`} to="/dashboard">
            <span className="nav-icon">◈</span> Dashboard
          </NavLink>
          <NavLink className={({ isActive }) => `nav-item${isActive ? " active" : ""}`} to="/add">
            <span className="nav-icon">＋</span> Add Job
          </NavLink>
          <NavLink className={({ isActive }) => `nav-item${isActive ? " active" : ""}`} to="/resume">
            <span className="nav-icon">◎</span> My Resume
            {!hasResume && <span className="badge">!</span>}
          </NavLink>
          <NavLink className={({ isActive }) => `nav-item${isActive ? " active" : ""}`} to="/scout">
            <span className="nav-icon">◉</span> Scout
          </NavLink>
          <NavLink className={({ isActive }) => `nav-item${isActive ? " active" : ""}`} to="/settings">
            <span className="nav-icon">⚙</span> Settings
          </NavLink>
        </div>
        <div className="sidebar-stats">
          <div className="stat-pill">
            <span>{applications.length}</span> total
          </div>
          <div className="stat-pill applied">
            <span>{applications.filter((a) => a.status === "applied").length}</span> applied
          </div>
          <div className="stat-pill interview">
            <span>{applications.filter((a) => ["interview", "offer"].includes(a.status)).length}</span> interviews
          </div>
        </div>
      </nav>

      <main className="main-content">
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={
            <Dashboard
              applications={applications}
              onSelectJob={(id) => navigate(`/detail/${id}`)}
              onAddJob={() => navigate("/add")}
              onDeleteJob={(id) => deleteApplication(id)}
            />
          } />
          <Route path="/add" element={
            <AddJob
              onAdd={addApplication}
              onCancel={() => { navigate("/dashboard"); setPrefillData(null); }}
              prefilled={prefillData}
            />
          } />
          <Route path="/detail/:id" element={<JobDetailRoute />} />
          <Route path="/resume" element={
            <ResumeSetup resumeData={resumeData} onChange={setResumeData} />
          } />
          <Route path="/scout" element={
            <Scout applications={applications} onScoutAdd={addScoutJob} />
          } />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppInner />
    </BrowserRouter>
  );
}
