import { useState, useEffect, useCallback } from "react";
import { BrowserRouter, Routes, Route, NavLink, useNavigate, useParams, Navigate } from "react-router-dom";
import Dashboard from "./components/Dashboard";
import AddJob from "./components/AddJob";
import JobDetail from "./components/JobDetail";
import ResumeSetup from "./components/ResumeSetup";
import Settings from "./components/Settings";
import Scout from "./components/Scout";
import { EMPTY_RESUME, normalizeResumeData, resumeDataToText, hasResumeData } from "./lib/resumeData";
import { loadCorrectionPairs, addCorrectionPair as appendPair } from "./lib/correctionPairs";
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

function JobDetailRoute({
  applications, resumeData, masterResumeText, jobResumes, generatingResumes,
  setJobResume, updateApplication, deleteApplication, addCorrectionPair,
}) {
  const { id } = useParams();
  const navigate = useNavigate();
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
      addCorrectionPair={addCorrectionPair}
    />
  );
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
  const [correctionPairs, setCorrectionPairs] = useState(loadCorrectionPairs);

  const addCorrectionPair = useCallback((pair) => {
    setCorrectionPairs((prev) => appendPair(prev, pair));
  }, []);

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

  useEffect(() => {
    localStorage.setItem("coop_correction_pairs", JSON.stringify(correctionPairs));
  }, [correctionPairs]);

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

  return (
    <div className="app">
      <nav className="topnav">
        <NavLink className="topnav-logo" to="/dashboard">CoopHunt</NavLink>
        <div className="topnav-links">
          <NavLink className={({ isActive }) => `topnav-item${isActive ? " active" : ""}`} to="/dashboard">
            Applications
          </NavLink>
          <NavLink className={({ isActive }) => `topnav-item${isActive ? " active" : ""}`} to="/resume">
            Resume
            {!hasResume && <span style={{ marginLeft: 6, width: 6, height: 6, borderRadius: "50%", background: "var(--yellow)", display: "inline-block" }} />}
          </NavLink>
          <NavLink className={({ isActive }) => `topnav-item${isActive ? " active" : ""}`} to="/scout">
            Scout
          </NavLink>
          <NavLink className={({ isActive }) => `topnav-item${isActive ? " active" : ""}`} to="/settings">
            Settings
          </NavLink>
        </div>
        <button className="topnav-add-btn" onClick={() => navigate("/add")}>+ Add Job</button>
      </nav>

      <div className="app-body">
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={
              <Dashboard
                applications={applications}
                jobResumes={jobResumes}
                onSelectJob={(id) => navigate(`/detail/${id}`)}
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
            <Route path="/detail/:id" element={
              <JobDetailRoute
                applications={applications}
                resumeData={resumeData}
                masterResumeText={masterResumeText}
                jobResumes={jobResumes}
                generatingResumes={generatingResumes}
                setJobResume={setJobResume}
                updateApplication={updateApplication}
                deleteApplication={deleteApplication}
                addCorrectionPair={addCorrectionPair}
              />
            } />
            <Route path="/resume" element={
              <ResumeSetup resumeData={resumeData} onChange={setResumeData} />
            } />
            <Route path="/scout" element={
              <Scout applications={applications} onScoutAdd={addScoutJob} resumeData={resumeData} />
            } />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </div>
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
