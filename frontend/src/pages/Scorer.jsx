import React, { useState } from 'react';
import { 
  FileUp, FileText, CheckCircle2, AlertCircle, AlertTriangle, 
  Download, Loader2, RefreshCw, Layers, Sparkles, HelpCircle, ChevronDown, ChevronUp 
} from 'lucide-react';

export default function Scorer({ accessToken }) {
  const [analysisMode, setAnalysisMode] = useState('general');
  const [resumeFile, setResumeFile] = useState(null);
  const [jdText, setJdText] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [pdfUrl, setPdfUrl] = useState(null);
  
  // Collapse states for feedback sections
  const [expandedIssues, setExpandedIssues] = useState({});

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setResumeFile(e.target.files[0]);
      setError(null);
    }
  };

  const toggleExpand = (id) => {
    setExpandedIssues(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (!resumeFile) {
      setError("Please select a resume file first.");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setPdfUrl(null);

    const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000';
    const formData = new FormData();
    formData.append('resume', resumeFile);
    formData.append('job_description', analysisMode === 'jd' ? jdText : '');

    try {
      const response = await fetch(`${backendUrl}/api/v1/analyze-resume`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || `Server returned status ${response.status}`);
      }

      const data = await response.json();
      setResult(data);
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to analyze resume. Please check the backend connection.");
    } finally {
      setLoading(false);
    }
  };

  const handleGeneratePdf = async () => {
    if (!result) return;
    setPdfGenerating(true);
    
    const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000';
    
    try {
      const response = await fetch(`${backendUrl}/api/v1/generate-pdf`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(result)
      });

      if (!response.ok) throw new Error("Failed to generate PDF on server");

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      setPdfUrl(url);
    } catch (err) {
      console.error(err);
      alert("Error generating PDF: " + err.message);
    } finally {
      setPdfGenerating(false);
    }
  };

  const handleDownloadTxt = () => {
    if (!result) return;
    
    const score = result.ATS_score || result.ats_score || 0;
    const strengths = (result.strengths || []).map(s => `  - ${s}`).join('\n');
    const issues = (result.detailed_feedback || []).map(i => `  - [${i.severity_level}] ${i.issue_title}: ${i.explanation}`).join('\n');
    
    const summary = `ATS Score: ${score}/100\n\nSTRENGTHS:\n${strengths}\n\nCRITICAL ISSUES:\n${issues}`;
    
    const blob = new Blob([summary], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ats_summary.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Score color resolver
  const getScoreClass = (score) => {
    if (score >= 80) return 'excellent';
    if (score >= 60) return 'good';
    return 'poor';
  };

  return (
    <div className="page-container page-scorer">
      <div className="page-header animate-fade-in">
        <h1>🎯 ATS Resume Scorer</h1>
        <p className="subtitle">Evaluate your resume against standard ATS rules and optional job descriptions</p>
      </div>

      <div className="scorer-layout grid grid-1">
        {/* Upload Form */}
        {!result && !loading && (
          <div className="card form-card animate-slide-up">
            <div className="mode-toggle mb-4">
              <button 
                type="button"
                className={`mode-btn ${analysisMode === 'general' ? 'active' : ''}`}
                onClick={() => setAnalysisMode('general')}
              >
                General ATS Score
              </button>
              <button 
                type="button"
                className={`mode-btn ${analysisMode === 'jd' ? 'active' : ''}`}
                onClick={() => setAnalysisMode('jd')}
              >
                Job Description Comparison
              </button>
            </div>

            <form onSubmit={handleAnalyze} className="analyze-form">
              <div className="upload-section grid grid-2">
                <div className="upload-box-container">
                  <label className="upload-label">📄 Upload Resume</label>
                  <div className="upload-dropzone">
                    <FileUp size={48} className="upload-icon-large" />
                    <span className="dropzone-text">Drag and drop file, or browse</span>
                    <span className="dropzone-sub">Supported: PDF, DOC, DOCX (max 5 MB)</span>
                    <input 
                      type="file" 
                      accept=".pdf,.doc,.docx"
                      onChange={handleFileChange}
                      className="file-input-hidden"
                    />
                  </div>
                  {resumeFile && (
                    <div className="selected-file-badge">
                      <FileText size={18} />
                      <span className="file-name">{resumeFile.name}</span>
                      <span className="file-size">({(resumeFile.size / 1024).toFixed(1)} KB)</span>
                    </div>
                  )}
                </div>

                {analysisMode === 'jd' ? (
                  <div className="jd-box-container">
                    <label htmlFor="jd-input" className="upload-label">📋 Job Description</label>
                    <textarea 
                      id="jd-input"
                      placeholder="Paste the job description text here to run keyword matching and semantic analysis..."
                      value={jdText}
                      onChange={(e) => setJdText(e.target.value)}
                      required={analysisMode === 'jd'}
                      rows={8}
                    />
                  </div>
                ) : (
                  <div className="info-box-container">
                    <label className="upload-label">📋 Job Description</label>
                    <div className="info-box">
                      <Layers size={36} />
                      <p>Switch to <strong>Job Description Comparison</strong> mode if you want to analyze keyword match percentage and skill gaps against a specific role.</p>
                    </div>
                  </div>
                )}
              </div>

              {error && (
                <div className="alert alert-danger mt-4">
                  <AlertCircle size={18} />
                  <span>{error}</span>
                </div>
              )}

              <button type="submit" className="btn btn-primary btn-block btn-lg mt-4" disabled={!resumeFile}>
                <span>🚀 Analyze Resume</span>
              </button>
            </form>
          </div>
        )}

        {/* Loading Spinner */}
        {loading && (
          <div className="card loading-card text-center animate-fade-in py-5">
            <Loader2 className="spinner" size={60} />
            <h3 className="mt-4">Analyzing your resume...</h3>
            <p className="text-secondary mt-2">Evaluating formatting, parsing experience, and validating skills. This can take 10–30 seconds.</p>
          </div>
        )}

        {/* Results Dashboard */}
        {result && !loading && (
          <div className="results-dashboard animate-fade-in">
            <div className="results-header-actions mb-4">
              <button className="btn btn-secondary" onClick={() => setResult(null)}>
                <RefreshCw size={16} />
                <span>Score Another Resume</span>
              </button>
            </div>

            {/* Score Ring & Breakdown */}
            <div className="grid grid-2-1">
              {/* Overall Score */}
              <div className="card score-card text-center d-flex flex-column align-center justify-center">
                <div className={`score-ring score-ring-${getScoreClass(result.ats_score)}`}>
                  <span className="score-num">{result.ats_score?.toFixed(0)}</span>
                  <span className="score-denom">/100</span>
                </div>
                <h2 className={`score-interpretation score-${getScoreClass(result.ats_score)} mt-3`}>
                  {result.interpretation || (result.ats_score >= 80 ? 'Excellent Match' : result.ats_score >= 60 ? 'Good Potential' : 'Needs Improvement')}
                </h2>
                <p className="text-secondary mt-2">Overall ATS compatibility score based on parsed resume structure.</p>
              </div>

              {/* Breakdown */}
              <div className="card breakdown-card">
                <h3>📊 Score Breakdown</h3>
                <div className="breakdown-list mt-3">
                  <div className="breakdown-item">
                    <div className="breakdown-info">
                      <span>Layout & Formatting</span>
                      <span className="font-semibold">{result.component_scores?.formatting?.toFixed(0)} / 20</span>
                    </div>
                    <div className="progress-bar-bg"><div className="progress-bar-fill bg-success" style={{ width: `${(result.component_scores?.formatting / 20) * 100}%` }}></div></div>
                  </div>

                  <div className="breakdown-item">
                    <div className="breakdown-info">
                      <span>Keywords & Skills</span>
                      <span className="font-semibold">{result.component_scores?.keywords?.toFixed(0)} / 25</span>
                    </div>
                    <div className="progress-bar-bg"><div className="progress-bar-fill bg-info" style={{ width: `${(result.component_scores?.keywords / 25) * 100}%` }}></div></div>
                  </div>

                  <div className="breakdown-item">
                    <div className="breakdown-info">
                      <span>Content Quality</span>
                      <span className="font-semibold">{result.component_scores?.content?.toFixed(0)} / 25</span>
                    </div>
                    <div className="progress-bar-bg"><div className="progress-bar-fill bg-primary" style={{ width: `${(result.component_scores?.content / 25) * 100}%` }}></div></div>
                  </div>

                  <div className="breakdown-item">
                    <div className="breakdown-info">
                      <span>Skill Validation</span>
                      <span className="font-semibold">{result.component_scores?.skill_validation?.toFixed(0)} / 15</span>
                    </div>
                    <div className="progress-bar-bg"><div className="progress-bar-fill bg-warning" style={{ width: `${(result.component_scores?.skill_validation / 15) * 100}%` }}></div></div>
                  </div>

                  <div className="breakdown-item">
                    <div className="breakdown-info">
                      <span>ATS Compatibility</span>
                      <span className="font-semibold">{result.component_scores?.ats_compatibility?.toFixed(0)} / 15</span>
                    </div>
                    <div className="progress-bar-bg"><div className="progress-bar-fill bg-danger" style={{ width: `${(result.component_scores?.ats_compatibility / 15) * 100}%` }}></div></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Strengths & Quick Issues */}
            <div className="grid grid-2 mt-4">
              {/* Strengths */}
              <div className="card strengths-card">
                <h3 className="text-success d-flex align-center"><CheckCircle2 size={20} className="mr-2" /> Strengths</h3>
                <ul className="bullet-list mt-3">
                  {result.strengths && result.strengths.length > 0 ? (
                    result.strengths.map((str, idx) => <li key={idx}>{str}</li>)
                  ) : (
                    <li className="text-muted">No specific strengths highlighted.</li>
                  )}
                </ul>
              </div>

              {/* Critical Issues */}
              <div className="card issues-card">
                <h3 className="text-danger d-flex align-center"><AlertTriangle size={20} className="mr-2" /> Critical Issues</h3>
                <ul className="bullet-list mt-3">
                  {result.detailed_feedback && result.detailed_feedback.filter(fb => fb.severity_level.toLowerCase() === 'high').length > 0 ? (
                    result.detailed_feedback
                      .filter(fb => fb.severity_level.toLowerCase() === 'high')
                      .map((fb, idx) => <li key={idx}><strong>{fb.issue_title}</strong>: {fb.how_to_fix}</li>)
                  ) : (
                    <li className="text-success font-medium">🎉 No high-severity issues found! Your resume looks strong.</li>
                  )}
                </ul>
              </div>
            </div>

            {/* JD Match & Keywords (Only if JD comparison resulted) */}
            {result.jd_comparison && (
              <div className="card jd-match-card mt-4">
                <h3 className="d-flex align-center"><Sparkles size={20} className="text-primary mr-2" /> Job Description Match Analysis</h3>
                <div className="grid grid-3 mt-3 text-center">
                  <div className="stat-well">
                    <span className="stat-label">Match Percentage</span>
                    <span className="stat-val text-primary">{result.jd_comparison.match_percentage?.toFixed(0)}%</span>
                  </div>
                  <div className="stat-well">
                    <span className="stat-label">Semantic Similarity</span>
                    <span className="stat-val text-info">{(result.jd_comparison.semantic_similarity * 100)?.toFixed(0)}%</span>
                  </div>
                  <div className="stat-well">
                    <span className="stat-label">Keywords Matched</span>
                    <span className="stat-val text-success">{result.jd_comparison.matched_keywords?.length || 0}</span>
                  </div>
                </div>

                <div className="grid grid-2 mt-4 text-left">
                  <div>
                    <h5 className="text-success font-semibold">✅ Matched Keywords</h5>
                    <div className="tag-container mt-2">
                      {result.jd_comparison.matched_keywords && result.jd_comparison.matched_keywords.length > 0 ? (
                        result.jd_comparison.matched_keywords.map((kw, idx) => <span key={idx} className="tag tag-success">{kw}</span>)
                      ) : (
                        <span className="text-muted">No keywords matched.</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h5 className="text-danger font-semibold">❌ Missing Keywords</h5>
                    <div className="tag-container mt-2">
                      {result.jd_comparison.missing_keywords && result.jd_comparison.missing_keywords.length > 0 ? (
                        result.jd_comparison.missing_keywords.map((kw, idx) => <span key={idx} className="tag tag-danger">{kw}</span>)
                      ) : (
                        <span className="text-muted">No missing keywords found.</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Skill Validation Details */}
            {result.skill_validation_details && (
              <div className="card skill-validation-card mt-4">
                <h3>🔍 Skill Validation Report</h3>
                <p className="text-secondary mt-1">We cross-reference skills listed in your skills section against descriptions of your projects and work history.</p>
                <div className="validation-stats grid grid-3 mt-3 text-center">
                  <div className="stat-well">
                    <span className="stat-label">Total Skills</span>
                    <span className="stat-val">{result.skill_validation_details.total}</span>
                  </div>
                  <div className="stat-well">
                    <span className="stat-label">Validated Skills</span>
                    <span className="stat-val text-success">{result.skill_validation_details.validated_count}</span>
                  </div>
                  <div className="stat-well">
                    <span className="stat-label">Validation Ratio</span>
                    <span className="stat-val text-primary">{result.skill_validation_details.validation_pct}%</span>
                  </div>
                </div>

                <div className="grid grid-2 mt-4 text-left">
                  <div>
                    <h5 className="text-success font-semibold">Validated Skills (Backed by Experience)</h5>
                    <div className="validated-skills-list mt-2">
                      {result.skill_validation_details.validated && result.skill_validation_details.validated.length > 0 ? (
                        result.skill_validation_details.validated.map((item, idx) => (
                          <div key={idx} className="validated-skill-item">
                            <span className="validated-name"><strong>{item.skill}</strong></span>
                            <span className="validated-projects text-secondary text-xs"> — validated in {item.projects?.length} place(s)</span>
                          </div>
                        ))
                      ) : (
                        <span className="text-muted">No validated skills found.</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h5 className="text-warning font-semibold">Unvalidated Skills (Lacking Context)</h5>
                    <p className="text-xs text-secondary mt-1">These skills are listed in your skills section but never referenced in your project or experience bullets.</p>
                    <div className="tag-container mt-2">
                      {result.skill_validation_details.unvalidated && result.skill_validation_details.unvalidated.length > 0 ? (
                        result.skill_validation_details.unvalidated.map((skill, idx) => <span key={idx} className="tag tag-warning">{skill}</span>)
                      ) : (
                        <span className="text-muted">All skills are validated! Great job.</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Detailed Feedback Expanders */}
            <div className="card detailed-feedback-card mt-4">
              <h3>💡 Recommendations & Fixes</h3>
              <div className="expanders-list mt-3">
                {result.detailed_feedback && result.detailed_feedback.length > 0 ? (
                  result.detailed_feedback.map((item, idx) => {
                    const id = `feedback_${idx}`;
                    const isExpanded = expandedIssues[id];
                    const severity = item.severity_level?.toLowerCase();
                    const badgeClass = severity === 'high' ? 'danger' : severity === 'moderate' || severity === 'medium' ? 'warning' : 'info';
                    
                    return (
                      <div key={idx} className={`accordion-item ${isExpanded ? 'open' : ''}`}>
                        <div className="accordion-header" onClick={() => toggleExpand(id)}>
                          <div className="header-left">
                            <span className={`badge badge-${badgeClass} mr-2`}>{item.severity_level}</span>
                            <span className="accordion-title font-semibold">{item.issue_title}</span>
                          </div>
                          <div className="header-right">
                            {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="accordion-content animate-slide-down">
                            <div className="feedback-detail-block">
                              <p className="explanation"><strong>Explanation:</strong> {item.explanation}</p>
                              {item.where_it_appears && <p className="where-appears"><strong>Where it appears:</strong> <code>{item.where_it_appears}</code></p>}
                              <p className="how-to-fix"><strong>How to fix:</strong> {item.how_to_fix}</p>
                              
                              {item.action_items && item.action_items.length > 0 && (
                                <div className="action-items-block mt-3">
                                  <strong>Action Items:</strong>
                                  <ul className="bullet-list-sm mt-1">
                                    {item.action_items.map((action, aIdx) => <li key={aIdx}>{action}</li>)}
                                  </ul>
                                </div>
                              )}

                              {item.example_improvement && (
                                <div className="example-improvement-block mt-3">
                                  <strong>Example Improvement:</strong>
                                  <pre className="example-code mt-1">{item.example_improvement}</pre>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <p className="text-success font-medium">No warnings or improvements detected. Your resume is fully ATS-optimized!</p>
                )}
              </div>
            </div>

            {/* Export Actions */}
            <div className="card export-card mt-4">
              <h3>📥 Export Analysis Report</h3>
              <p className="text-secondary mt-1">Download a copy of the ATS Score report card and fixes for offline review.</p>
              <div className="grid grid-2 mt-3">
                <div className="export-action-container">
                  {pdfUrl ? (
                    <a href={pdfUrl} download="ats_resume_report.pdf" className="btn btn-success btn-block">
                      <Download size={18} className="mr-2" />
                      <span>Download PDF</span>
                    </a>
                  ) : (
                    <button className="btn btn-primary btn-block" onClick={handleGeneratePdf} disabled={pdfGenerating}>
                      {pdfGenerating ? (
                        <>
                          <Loader2 className="spinner mr-2" size={18} />
                          <span>Generating PDF...</span>
                        </>
                      ) : (
                        <>
                          <FileText size={18} className="mr-2" />
                          <span>Generate PDF Report</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="export-action-container">
                  <button className="btn btn-secondary btn-block" onClick={handleDownloadTxt}>
                    <Download size={18} className="mr-2" />
                    <span>Download Summary (.txt)</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
