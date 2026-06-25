"use client";

import { useState, useEffect } from "react";

interface StatusChange {
  status: string;
  changedBy: string;
  changedAt: string;
}

interface Task {
  id?: string;
  task: string;
  taskOwner: string;
  taskDeadline: string;
  allocatedBy: string;
  deadline: string;
  createdAt?: string;
  status?: string;
  statusHistory?: StatusChange[];
}

export default function Home() {
  const [activeTab, setActiveTab] = useState<"extract" | "board">("extract");
  const [transcript, setTranscript] = useState("");
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [newTasks, setNewTasks] = useState<Task[]>([]);
  const [allTasks, setAllTasks] = useState<Task[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Authentication states
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUsername, setAuthUsername] = useState<string | null>(null);
  const [authRole, setAuthRole] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [usernameInput, setUsernameInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [expandedTimeline, setExpandedTimeline] = useState<Record<string, boolean>>({});

  const API_BASE = "http://localhost:8080";

  // Load auth token on mount
  useEffect(() => {
    const token = localStorage.getItem("authToken");
    const user = localStorage.getItem("authUsername");
    const role = localStorage.getItem("authRole");
    if (token && user) {
      setAuthToken(token);
      setAuthUsername(user);
      if (role) setAuthRole(role);
    }
  }, []);

  // Fetch all tasks from MongoDB on mount and when tab changes
  const fetchTasks = async (tokenParam?: string) => {
    const activeToken = tokenParam || authToken;
    if (!activeToken) return;

    try {
      const res = await fetch(`${API_BASE}/tasks`, {
        headers: {
          "Authorization": `Bearer ${activeToken}`
        }
      });
      if (res.status === 401) {
        handleLogout();
        return;
      }
      if (!res.ok) throw new Error("Failed to connect to backend api.");
      const data = await res.json();
      setAllTasks(data);
      setError(null);
    } catch (err: any) {
      console.error(err);
      setError("Cannot fetch tasks from the backend. Make sure the Spring Boot server is running on localhost:8080");
    }
  };

  useEffect(() => {
    if (authToken) {
      fetchTasks();
    }
  }, [activeTab, authToken]);

  const loadExampleTranscript = () => {
    const example = 
      "Task: Finalize the blockchain-network deployment | Owner: Developer | Deadline: In two weeks | Allocated: Tech Lead | Goal: Mainnet Release\n" +
      "Task: Create Next.js interactive dashboard | Owner: Nandakishore | Deadline: Tonight at 10 PM | Allocated: Professor | Goal: Capstone Presentation\n" +
      "Task: Integrate Gemini API with Spring Boot backend | Owner: Backend Team | Deadline: Next Monday | Allocated: Manager | Goal: AI Integration";
    setTranscript(example);
  };

  const handleProcessTranscript = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transcript.trim()) return;

    setLoading(true);
    setError(null);
    setSuccess(null);
    setSummary(null);
    setNewTasks([]);

    try {
      const res = await fetch(`${API_BASE}/transcript`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${authToken}`
        },
        body: JSON.stringify({ transcript }),
      });

      if (res.status === 401) {
        handleLogout();
        return;
      }

      if (!res.ok) {
        throw new Error(`Server returned error: ${res.status}`);
      }

      const data = await res.json();
      setSummary(data.summary);
      setNewTasks(data.tasks);
      setSuccess("Successfully processed transcript and stored tasks in MongoDB & Blockchain!");
      setTranscript("");
      // Refresh the global tasks list
      fetchTasks();
    } catch (err: any) {
      console.error(err);
      setError("Failed to process transcript. Ensure the backend server is running on port 8080 and connected to MongoDB.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    try {
      const res = await fetch(`${API_BASE}/tasks/${id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${authToken}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.status === 401) {
        handleLogout();
        return;
      }
      if (res.status === 403) {
        setError("You do not have permission to update task status.");
        return;
      }
      if (!res.ok) throw new Error("Failed to update task status");

      const updatedTask = await res.json();
      
      // Update state locally for responsive UI feedback
      setAllTasks((prev) =>
        prev.map((t) => (t.id === id ? updatedTask : t))
      );
      setSuccess(`Task status updated to "${newStatus}"`);
    } catch (err: any) {
      console.error(err);
      setError("Failed to update task status.");
    }
  };

  const handleDeleteTask = async (id: string) => {
    if (!confirm("Are you sure you want to delete this task?")) return;
    try {
      const res = await fetch(`${API_BASE}/tasks/${id}`, {
        method: "DELETE",
        headers: {
          "Authorization": `Bearer ${authToken}`
        }
      });
      if (res.status === 401) {
        handleLogout();
        return;
      }
      if (!res.ok) throw new Error("Failed to delete task");
      
      // Remove from local state
      setAllTasks((prev) => prev.filter((t) => t.id !== id));
      setSuccess("Task deleted successfully!");
    } catch (err: any) {
      console.error(err);
      setError("Failed to delete task.");
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usernameInput.trim() || !passwordInput.trim()) return;

    setAuthLoading(true);
    setAuthError(null);
    setError(null);
    setSuccess(null);

    try {
      const endpoint = authMode === "signin" ? "/auth/signin" : "/auth/signup";
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: usernameInput,
          password: passwordInput,
        }),
      });

      if (!res.ok) {
        const errMsg = await res.text();
        throw new Error(errMsg || "Authentication failed");
      }

      const data = await res.json();
      localStorage.setItem("authToken", data.token);
      localStorage.setItem("authUsername", data.username);
      localStorage.setItem("authRole", data.role || "USER");
      setAuthToken(data.token);
      setAuthUsername(data.username);
      setAuthRole(data.role || "USER");
      setUsernameInput("");
      setPasswordInput("");
      setSuccess(`Successfully authenticated! Welcome back, ${data.username}!`);
      
      // Fetch tasks immediately using the new token
      fetchTasks(data.token);
    } catch (err: any) {
      console.error(err);
      setAuthError(err.message || "Failed to authenticate");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("authToken");
    localStorage.removeItem("authUsername");
    localStorage.removeItem("authRole");
    setAuthToken(null);
    setAuthUsername(null);
    setAuthRole(null);
    setAllTasks([]);
    setSuccess("Logged out successfully");
  };

  // Filter tasks based on search query
  const filteredTasks = allTasks.filter((t) => {
    const query = searchQuery.toLowerCase();
    return (
      t.task.toLowerCase().includes(query) ||
      t.taskOwner.toLowerCase().includes(query) ||
      t.allocatedBy.toLowerCase().includes(query)
    );
  });

  // Helper to extract unique values for statistics
  const uniqueOwners = Array.from(new Set(allTasks.map((t) => t.taskOwner.toLowerCase()))).length;
  const uniqueAllocators = Array.from(new Set(allTasks.map((t) => t.allocatedBy.toLowerCase()))).length;

  return (
    <>
      {/* Header */}
      <header className="header">
        <div className="logo-container">
          <div className="logo-dot"></div>
          <span className="logo-text">CapFlow AI</span>
        </div>
        {authToken && (
          <nav style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <button 
              className={`nav-link ${activeTab === "extract" ? "active" : ""}`}
              style={{ 
                background: activeTab === "extract" ? "rgba(255, 255, 255, 0.08)" : "transparent",
                border: "none",
                cursor: "pointer",
                color: activeTab === "extract" ? "#fff" : "rgba(255, 255, 255, 0.6)"
              }}
              onClick={() => setActiveTab("extract")}
            >
              Extract Tasks
            </button>
            <button 
              className={`nav-link ${activeTab === "board" ? "active" : ""}`}
              style={{ 
                background: activeTab === "board" ? "rgba(255, 255, 255, 0.08)" : "transparent",
                border: "none",
                cursor: "pointer",
                color: activeTab === "board" ? "#fff" : "rgba(255, 255, 255, 0.6)"
              }}
              onClick={() => setActiveTab("board")}
            >
              Tasks Board ({allTasks.length})
            </button>
            <div style={{ width: "1px", height: "18px", background: "rgba(255,255,255,0.15)", margin: "0 0.5rem" }}></div>
            <span style={{ fontSize: "0.85rem", color: "rgba(255,255,255,0.6)", fontWeight: "500" }}>
              Hi, <span style={{ color: "#c084fc", fontWeight: "600" }}>{authUsername}</span> <span style={{ fontSize: "0.75rem", opacity: 0.7, padding: "0.1rem 0.35rem", borderRadius: "4px", background: "rgba(255,255,255,0.08)", marginLeft: "0.25rem" }}>{authRole}</span>
            </span>
            <button
              onClick={handleLogout}
              className="btn btn-secondary"
              style={{
                width: "auto",
                padding: "0.35rem 0.75rem",
                fontSize: "0.75rem",
                borderRadius: "6px",
                marginLeft: "0.5rem"
              }}
            >
              Logout
            </button>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="container">
        
        {/* Alerts */}
        {error && (
          <div style={{
            background: "rgba(239, 68, 68, 0.12)",
            border: "1px solid rgba(239, 68, 68, 0.25)",
            color: "#fca5a5",
            padding: "1rem",
            borderRadius: "8px",
            marginBottom: "1.5rem",
            display: "flex",
            alignItems: "center",
            gap: "0.75rem",
            fontSize: "0.9rem"
          }}>
            <svg style={{ width: "20px", height: "20px", flexShrink: 0 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div style={{
            background: "rgba(16, 185, 129, 0.12)",
            border: "1px solid rgba(16, 185, 129, 0.25)",
            color: "#6ee7b7",
            padding: "1rem",
            borderRadius: "8px",
            marginBottom: "1.5rem",
            display: "flex",
            alignItems: "center",
            gap: "0.75rem",
            fontSize: "0.9rem"
          }}>
            <svg style={{ width: "20px", height: "20px", flexShrink: 0 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{success}</span>
          </div>
        )}

        {!authToken ? (
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "65vh" }}>
            <div className="glass-card" style={{ width: "100%", maxWidth: "420px", padding: "2.25rem" }}>
              <div style={{ textAlign: "center", marginBottom: "1.75rem" }}>
                <h1 style={{ fontSize: "1.75rem", background: "var(--primary-gradient)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", fontWeight: "800", marginBottom: "0.5rem" }}>
                  {authMode === "signin" ? "Sign In" : "Create Account"}
                </h1>
                <p style={{ fontSize: "0.85rem", color: "rgba(255,255,255,0.5)" }}>
                  {authMode === "signin" ? "Access your secure capstone tasks dashboard" : "Register to start extracting tasks to the blockchain"}
                </p>
              </div>

              {authError && (
                <div style={{
                  background: "rgba(239, 68, 68, 0.1)",
                  border: "1px solid rgba(239, 68, 68, 0.2)",
                  color: "#fca5a5",
                  padding: "0.75rem",
                  borderRadius: "6px",
                  fontSize: "0.8rem",
                  marginBottom: "1.25rem",
                  textAlign: "center"
                }}>
                  {authError}
                </div>
              )}

              <form onSubmit={handleAuthSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="label">Username</label>
                  <input
                    type="text"
                    required
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    placeholder="Enter username"
                    style={{
                      width: "100%",
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: "8px",
                      padding: "0.75rem 1rem",
                      color: "#fff",
                      outline: "none",
                      fontSize: "0.9rem"
                    }}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="label">Password</label>
                  <input
                    type="password"
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter password"
                    style={{
                      width: "100%",
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: "8px",
                      padding: "0.75rem 1rem",
                      color: "#fff",
                      outline: "none",
                      fontSize: "0.9rem"
                    }}
                  />
                </div>

                <button type="submit" className="btn" style={{ marginTop: "0.5rem" }} disabled={authLoading}>
                  {authLoading ? (
                    <div className="spinner"></div>
                  ) : (
                    <span>{authMode === "signin" ? "Sign In" : "Sign Up"}</span>
                  )}
                </button>
              </form>

              <div style={{ textAlign: "center", marginTop: "1.5rem", fontSize: "0.85rem", color: "rgba(255,255,255,0.4)" }}>
                {authMode === "signin" ? (
                  <span>
                    New to CapFlow?{" "}
                    <button
                      onClick={() => { setAuthMode("signup"); setAuthError(null); }}
                      style={{ background: "none", border: "none", color: "#c084fc", fontWeight: "600", cursor: "pointer", textDecoration: "underline" }}
                    >
                      Create an account
                    </button>
                  </span>
                ) : (
                  <span>
                    Already have an account?{" "}
                    <button
                      onClick={() => { setAuthMode("signin"); setAuthError(null); }}
                      style={{ background: "none", border: "none", color: "#c084fc", fontWeight: "600", cursor: "pointer", textDecoration: "underline" }}
                    >
                      Sign In
                    </button>
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>

        {/* Tab 1: Extract Tasks */}
        {activeTab === "extract" && (
          <div className="grid grid-two-cols">
            
            {/* Input Form Column */}
            <div className="glass-card">
              <h2 style={{ fontSize: "1.25rem", marginBottom: "0.5rem" }}>Submit Meeting Transcript</h2>
              <p style={{ fontSize: "0.85rem", color: "rgba(255,255,255,0.5)", marginBottom: "1.5rem" }}>
                Input raw meeting transcript notes. The AI module will automatically summarize the contents and extract action items.
              </p>
              
              <form onSubmit={handleProcessTranscript}>
                <div className="form-group">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                    <label className="label" style={{ marginBottom: 0 }}>Transcript text</label>
                    <button 
                      type="button" 
                      onClick={loadExampleTranscript}
                      className="btn btn-secondary"
                      style={{ padding: "0.35rem 0.75rem", fontSize: "0.75rem", borderRadius: "6px" }}
                    >
                      Pre-fill Example
                    </button>
                  </div>
                  <textarea 
                    className="textarea" 
                    value={transcript}
                    onChange={(e) => setTranscript(e.target.value)}
                    placeholder="Example: नंदकिशोर allocated Developer to review blockchain deployment by Friday..."
                    required
                  ></textarea>
                </div>
                
                <button type="submit" className="btn" disabled={loading || !transcript.trim()}>
                  {loading ? (
                    <>
                      <div className="spinner"></div>
                      <span>Extracting Tasks...</span>
                    </>
                  ) : (
                    <>
                      <svg style={{ width: "20px", height: "20px" }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                      <span>Process & Extract</span>
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Results Column */}
            <div className="glass-card" style={{ display: "flex", flexDirection: "column", minHeight: "350px" }}>
              <h2 style={{ fontSize: "1.25rem", marginBottom: "1rem" }}>Extraction Result</h2>
              
              {loading && (
                <div style={{ 
                  display: "flex", 
                  flexDirection: "column", 
                  alignItems: "center", 
                  justifyContent: "center", 
                  flexGrow: 1,
                  gap: "1rem",
                  color: "rgba(255,255,255,0.6)"
                }}>
                  <div className="spinner" style={{ width: "40px", height: "40px", borderWidth: "3px" }}></div>
                  <p style={{ fontSize: "0.95rem" }}>Calling AI Agent placeholder to parse transcript...</p>
                </div>
              )}

              {!loading && !summary && newTasks.length === 0 && (
                <div style={{ 
                  display: "flex", 
                  flexDirection: "column", 
                  alignItems: "center", 
                  justifyContent: "center", 
                  flexGrow: 1,
                  color: "rgba(255,255,255,0.3)",
                  textAlign: "center",
                  padding: "2rem"
                }}>
                  <svg style={{ width: "48px", height: "48px", marginBottom: "1rem" }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <p style={{ fontSize: "0.95rem", fontWeight: "500" }}>No results yet</p>
                  <p style={{ fontSize: "0.8rem", marginTop: "0.25rem" }}>Submit a transcript on the left to see results here.</p>
                </div>
              )}

              {!loading && (summary || newTasks.length > 0) && (
                <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                  
                  {/* Summary Card */}
                  {summary && (
                    <div style={{ 
                      background: "rgba(168, 85, 247, 0.04)", 
                      border: "1px solid rgba(168, 85, 247, 0.15)", 
                      padding: "1.25rem",
                      borderRadius: "8px"
                    }}>
                      <h3 style={{ fontSize: "0.9rem", color: "#c084fc", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem" }}>
                        Meeting Summary
                      </h3>
                      <p style={{ fontSize: "0.95rem", lineHeight: "1.5", color: "rgba(255,255,255,0.9)" }}>
                        {summary}
                      </p>
                    </div>
                  )}

                  {/* Extracted Tasks list */}
                  {newTasks.length > 0 && (
                    <div>
                      <h3 style={{ fontSize: "0.9rem", color: "#818cf8", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.75rem" }}>
                        Extracted Tasks ({newTasks.length})
                      </h3>
                      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                        {newTasks.map((t, idx) => (
                          <div key={idx} style={{
                            background: "rgba(255, 255, 255, 0.02)",
                            border: "1px solid var(--border-color)",
                            borderRadius: "8px",
                            padding: "1rem"
                          }}>
                            <div className="task-header" style={{ marginBottom: "0.5rem" }}>
                              <span className="task-title" style={{ fontSize: "0.95rem" }}>{t.task}</span>
                            </div>
                            <div className="task-meta">
                              <span className="badge badge-purple">Owner: {t.taskOwner}</span>
                              <span className="badge badge-indigo">Deadline: {t.taskDeadline}</span>
                              {t.allocatedBy && <span className="badge badge-emerald">By: {t.allocatedBy}</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Tasks Board */}
        {activeTab === "board" && (
          <div>
            
            {/* Statistics */}
            <div className="stats-container" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
              <div className="stat-card">
                <div className="stat-label">Total Tasks</div>
                <div className="stat-val">{allTasks.length}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Completed</div>
                <div className="stat-val" style={{ color: "#34d399" }}>
                  {allTasks.filter((t) => t.status === "COMPLETED").length}
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Pending / Other</div>
                <div className="stat-val" style={{ color: "#fca5a5" }}>
                  {allTasks.filter((t) => t.status !== "COMPLETED").length}
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Unique Owners</div>
                <div className="stat-val">{uniqueOwners}</div>
              </div>
            </div>

            {/* List & Filters Card */}
            <div className="glass-card">
              <div style={{ 
                display: "flex", 
                flexDirection: "column", 
                gap: "1rem", 
                justifyContent: "space-between", 
                alignItems: "stretch",
                marginBottom: "1.5rem",
              }}>
                <h2 style={{ fontSize: "1.25rem" }}>All Stored Tasks (MongoDB)</h2>
                
                <div style={{ display: "flex", gap: "0.75rem", width: "100%" }}>
                  <div style={{ position: "relative", flexGrow: 1 }}>
                    <input 
                      type="text" 
                      placeholder="Search tasks, owners, allocators..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      style={{
                        width: "100%",
                        background: "rgba(255,255,255,0.04)",
                        border: "1px solid rgba(255,255,255,0.1)",
                        borderRadius: "8px",
                        padding: "0.6rem 1rem 0.6rem 2.25rem",
                        color: "#fff",
                        outline: "none",
                        fontSize: "0.9rem"
                      }}
                    />
                    <svg 
                      style={{ 
                        position: "absolute", 
                        left: "0.75rem", 
                        top: "50%", 
                        transform: "translateY(-50%)", 
                        width: "16px", 
                        height: "16px", 
                        color: "rgba(255,255,255,0.4)" 
                      }} 
                      fill="none" 
                      viewBox="0 0 24 24" 
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  
                  <button 
                    onClick={() => fetchTasks()} 
                    className="btn btn-secondary"
                    style={{ width: "auto", padding: "0.6rem 1rem" }}
                    title="Sync with database"
                  >
                    <svg style={{ width: "16px", height: "16px" }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 1121.21 15H19" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Tasks List */}
              {filteredTasks.length === 0 ? (
                <div style={{ 
                  textAlign: "center", 
                  padding: "3rem 1rem", 
                  color: "rgba(255,255,255,0.4)",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "0.75rem"
                }}>
                  <svg style={{ width: "40px", height: "40px", color: "rgba(255,255,255,0.2)" }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p style={{ fontSize: "0.95rem", fontWeight: "500" }}>No tasks match your search or exist in DB.</p>
                  {allTasks.length > 0 && <p style={{ fontSize: "0.8rem" }}>Try clearing your search query.</p>}
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column" }}>
                  {filteredTasks.map((t, idx) => (
                    <div 
                      key={t.id || idx} 
                      className="task-item" 
                      style={{ 
                        opacity: t.status === "COMPLETED" ? 0.75 : 1,
                        background: t.status === "COMPLETED" ? "rgba(255, 255, 255, 0.005)" : "transparent"
                      }}
                    >
                      <div className="task-header" style={{ display: "flex", alignItems: "center", gap: "0.75rem", width: "100%" }}>
                        {/* Checkbox button */}
                        <button
                          onClick={() => t.id && handleUpdateStatus(t.id, t.status === "COMPLETED" ? "PENDING" : "COMPLETED")}
                          style={{
                            background: "transparent",
                            border: "none",
                            cursor: "pointer",
                            padding: 0,
                            display: "flex",
                            alignItems: "center",
                            color: t.status === "COMPLETED" ? "#34d399" : "rgba(255,255,255,0.2)",
                            transition: "color 0.2s",
                            flexShrink: 0
                          }}
                          title={t.status === "COMPLETED" ? "Mark as Pending" : "Mark as Completed"}
                        >
                          {t.status === "COMPLETED" ? (
                            <svg style={{ width: "22px", height: "22px" }} viewBox="0 0 24 24" fill="currentColor">
                              <path fillRule="evenodd" d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12zm13.36-1.814a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z" clipRule="evenodd" />
                            </svg>
                          ) : (
                            <svg style={{ width: "22px", height: "22px" }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                              <circle cx={12} cy={12} r={9} />
                            </svg>
                          )}
                        </button>
                        
                        <div style={{ flexGrow: 1, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span 
                            className="task-title"
                            style={{ 
                              textDecoration: t.status === "COMPLETED" ? "line-through" : "none",
                              opacity: t.status === "COMPLETED" ? 0.5 : 1,
                              transition: "all 0.2s"
                            }}
                          >
                            {t.task}
                          </span>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                            {/* Status dropdown */}
                            <select
                              value={t.status || "PENDING"}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val === "ADD_NEW") {
                                  const customStatus = prompt("Enter custom status name:");
                                  if (customStatus && customStatus.trim()) {
                                    t.id && handleUpdateStatus(t.id, customStatus.trim().toUpperCase());
                                  }
                                } else {
                                  t.id && handleUpdateStatus(t.id, val);
                                }
                              }}
                              style={{
                                background: "rgba(255, 255, 255, 0.05)",
                                border: "1px solid rgba(255, 255, 255, 0.1)",
                                borderRadius: "6px",
                                color: "#fff",
                                padding: "0.2rem 0.4rem",
                                fontSize: "0.75rem",
                                cursor: "pointer",
                                outline: "none",
                                flexShrink: 0
                              }}
                            >
                              <option value="PENDING" style={{ background: "#18181b" }}>PENDING</option>
                              <option value="IN_PROGRESS" style={{ background: "#18181b" }}>IN_PROGRESS</option>
                              <option value="COMPLETED" style={{ background: "#18181b" }}>COMPLETED</option>
                              <option value="ADD_NEW" style={{ background: "#18181b", color: "#a855f7" }}>+ Add Status...</option>
                              {t.status && t.status !== "PENDING" && t.status !== "IN_PROGRESS" && t.status !== "COMPLETED" && (
                                <option value={t.status} style={{ background: "#18181b" }}>{t.status}</option>
                              )}
                            </select>

                            {t.createdAt && (
                              <span style={{ fontSize: "0.75rem", color: "rgba(255,255,255,0.25)" }}>
                                {new Date(t.createdAt).toLocaleDateString()} {new Date(t.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            )}
                            
                            {/* Delete button */}
                            <button
                              onClick={() => t.id && handleDeleteTask(t.id)}
                              style={{
                                background: "transparent",
                                border: "none",
                                cursor: "pointer",
                                padding: "0.25rem",
                                color: "rgba(239, 68, 68, 0.4)",
                                display: "flex",
                                alignItems: "center",
                                transition: "color 0.2s"
                              }}
                              className="delete-btn"
                              onMouseEnter={(e) => (e.currentTarget.style.color = "rgba(239, 68, 68, 1)")}
                              onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(239, 68, 68, 0.4)")}
                              title="Delete Task"
                            >
                              <svg style={{ width: "18px", height: "18px" }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        </div>
                      </div>
                      <div className="task-meta" style={{ paddingLeft: "1.85rem", display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                        <span className="badge badge-purple">Owner: {t.taskOwner}</span>
                        <span className="badge badge-indigo">Task Deadline: {t.taskDeadline}</span>
                        {t.allocatedBy && <span className="badge badge-emerald">Allocated By: {t.allocatedBy}</span>}
                        {t.deadline && t.deadline !== t.taskDeadline && (
                          <span className="badge">Project Goal: {t.deadline}</span>
                        )}
                        <span className="badge" style={{ background: "rgba(168,85,247,0.1)", color: "#a855f7" }}>Status: {t.status || "PENDING"}</span>
                        
                        <button
                          onClick={() => {
                            if (!t.id) return;
                            setExpandedTimeline(prev => ({
                              ...prev,
                              [t.id!]: !prev[t.id!]
                            }));
                          }}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "rgba(255, 255, 255, 0.4)",
                            fontSize: "0.75rem",
                            cursor: "pointer",
                            textDecoration: "underline",
                            padding: "0.25rem 0.5rem"
                          }}
                        >
                          {expandedTimeline[t.id || ""] ? "Hide Logs" : "Status History"}
                        </button>
                      </div>

                      {expandedTimeline[t.id || ""] && t.statusHistory && (
                        <div style={{
                          marginLeft: "1.85rem",
                          marginTop: "0.5rem",
                          padding: "0.75rem",
                          background: "rgba(255, 255, 255, 0.01)",
                          borderRadius: "8px",
                          border: "1px solid rgba(255, 255, 255, 0.05)",
                          fontSize: "0.75rem"
                        }}>
                          <div style={{ fontWeight: "600", marginBottom: "0.5rem", color: "rgba(255,255,255,0.7)" }}>Status Transition Log:</div>
                          {t.statusHistory.length === 0 ? (
                            <div style={{ color: "rgba(255,255,255,0.4)" }}>No history recorded.</div>
                          ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                              {t.statusHistory.map((h, hIdx) => (
                                <div key={hIdx} style={{ display: "flex", alignItems: "center", gap: "0.35rem", flexWrap: "wrap" }}>
                                  <span style={{ color: "#a855f7", fontWeight: "600" }}>{h.status}</span>
                                  <span style={{ color: "rgba(255,255,255,0.4)" }}>by</span>
                                  <span style={{ color: "rgba(255,255,255,0.8)" }}>{h.changedBy}</span>
                                  <span style={{ color: "rgba(255,255,255,0.4)" }}>on</span>
                                  <span style={{ color: "rgba(255,255,255,0.6)" }}>
                                    {h.changedAt ? new Date(h.changedAt).toLocaleDateString() : ""} {h.changedAt ? new Date(h.changedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ""}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </>
    )}
      </main>
    </>
  );
}
