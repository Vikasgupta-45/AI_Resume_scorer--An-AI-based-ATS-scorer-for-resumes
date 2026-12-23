import { useState } from 'react';
import { 
  FileUp, FileText, CheckCircle2, AlertCircle, AlertTriangle, 
  Download, Loader2, RefreshCw, Layers, Sparkles
} from 'lucide-react';

export default function Scorer({ accessToken }) {
  const [analysisMode, setAnalysisMode] = useState('general');
  const [resumeFile, setResumeFile] = useState(null);
  const [jdText, setJdText] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [rewritingIssues, setRewritingIssues] = useState({});
  const [rewrittenBullets, setRewrittenBullets] = useState({});
  const [rewriteErrors, setRewriteErrors] = useState({});
  
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [pdfUrl, setPdfUrl] = useState(null);
  
  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setResumeFile(e.target.files[0]);
      setError(null);
    }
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
    setRewritingIssues({});
    setRewrittenBullets({});
    setRewriteErrors({});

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

  const handleRewrite = async (item, idx, event) => {
    event.stopPropagation();
    const id = `feedback_${idx}`;
    setRewritingIssues(prev => ({ ...prev, [id]: true }));
    setRewriteErrors(prev => ({ ...prev, [id]: null }));

    const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000';
    const formData = new FormData();
    formData.append('resume', resumeFile);
    formData.append('issue_title', item.issue_title || '');
    formData.append('issue_location', item.where_it_appears || '');
    formData.append('issue_guidance', item.how_to_fix || '');

    try {
      const response = await fetch(`${backendUrl}/api/v1/rewrite-bullet`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${accessToken}` },
        body: formData,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.detail || `Server returned status ${response.status}`);
      }
      setRewrittenBullets(prev => ({ ...prev, [id]: data.rewritten_bullet }));
    } catch (err) {
      console.error(err);
      setRewriteErrors(prev => ({ ...prev, [id]: err.message || 'Could not rewrite this bullet.' }));
    } finally {
      setRewritingIssues(prev => ({ ...prev, [id]: false }));
    }
  };

  const handleCopyRewrite = async (id) => {
    try {
      await navigator.clipboard.writeText(rewrittenBullets[id]);
    } catch (err) {
      console.error(err);
      setRewriteErrors(prev => ({ ...prev, [id]: 'Could not copy to clipboard. Select and copy the text instead.' }));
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
    const strengths = strengthDetails
      .map((item) => `  - ${item.title}: ${item.description}`)
      .join('\n');
    const categorizedSkills = Object.entries(unvalidatedByCategory)
      .map(([category, skills]) => `  ${category}: ${skills.join(', ')}`)
      .join('\n');
    const fixes = detailedFeedback.map((item) => {
      const { before, after } = getExampleBullets(item);
      return [
        `  [${item.severity_level}] ${item.issue_title}`,
        `  What's wrong: ${item.explanation}`,
        `  Why ATS cares: ${item.ats_impact || 'May reduce parsing or relevance.'}`,
        before ? `  Before:\n    ${before}` : '',
        after ? `  After / example:\n    ${after}` : '',
      ].filter(Boolean).join('\n');
    }).join('\n\n');
    const topTerms = (metrics.top_terms || [])
      .map(({ term, count, kind }) => `${term} (${kind}, ${count})`)
      .join(', ');
    const summary = [
      `ATS Score: ${score}/100`,
      '',
      'STRENGTHS:',
      strengths || '  No strengths available.',
      '',
      'UNVALIDATED SKILLS BY CATEGORY:',
      categorizedSkills || '  All listed skills have supporting evidence.',
      '',
      'TOP UNVALIDATED SKILLS TO ADD WITH REAL EXPERIENCE:',
      quickActionSkills.length ? `  ${quickActionSkills.join(', ')}` : '  None identified.',
      '',
      'METRICS:',
      `  Word count: ${metrics.word_count ?? 'Not available'} (ideal range: 400–700)`,
      `  Quantified bullets: ${metrics.quantified_bullets ?? 0}`,
      `  Top keywords / action verbs: ${topTerms || 'Not available'}`,
      '',
      'ACTIONABLE FIXES:',
      fixes || '  No issues detected.',
      '',
      'Use only verified claims and replace every metric placeholder with a real result.',
    ].join('\n');
    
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

  const componentScores = result?.component_scores || {};
  const sectionHealth = result?.section_health || {};
  const metrics = result?.metrics || {};
  const skillValidation = result?.skill_validation_details || {};
  const detailedFeedback = Array.isArray(result?.detailed_feedback) ? result.detailed_feedback : [];
  const fallbackStrengths = [
    componentScores.formatting > 0 && {
      title: componentScores.formatting >= 20 ? 'Perfect Layout & Formatting' : 'Resume Structure Detected',
      description: `Earned ${Number(componentScores.formatting).toFixed(0)}/20 points for formatting and layout.`,
    },
    componentScores.content > 0 && {
      title: 'Content Quality',
      description: `Earned ${Number(componentScores.content).toFixed(0)}/25 points for content quality.`,
    },
    componentScores.keywords > 0 && {
      title: 'Keyword Coverage',
      description: `Earned ${Number(componentScores.keywords).toFixed(0)}/25 points for keywords and skills.`,
    },
  ].filter(Boolean);
  const strengthDetails = Array.isArray(result?.strength_details) && result.strength_details.length
    ? result.strength_details
    : fallbackStrengths;
  const unvalidatedByCategory = skillValidation.unvalidated_by_category
    || (skillValidation.unvalidated?.length ? { Other: skillValidation.unvalidated } : {});
  const quickActionSkills = skillValidation.quick_action_skills || [];
  const highIssues = detailedFeedback.filter((item) => item.severity_level?.toLowerCase() === 'high');
  const fixGroups = [
    { key: 'high', title: 'HIGH', items: detailedFeedback.filter((item) => item.severity_level?.toLowerCase() === 'high') },
    { key: 'moderate', title: 'MODERATE', items: detailedFeedback.filter((item) => ['moderate', 'medium'].includes(item.severity_level?.toLowerCase())) },
    { key: 'quick', title: 'QUICK WIN', items: detailedFeedback.filter((item) => ['low', 'info', 'quick win'].includes(item.severity_level?.toLowerCase())) },
  ].filter((group) => group.items.length);
  const getExampleBullets = (item) => {
    const example = item.example_improvement || '';
    const match = example.match(/Before:\s*([\s\S]*?)\s*After:\s*([\s\S]*)/i);
    return {
      before: item.before_bullet || (match ? match[1].trim() : ''),
      after: item.after_bullet || (match ? match[2].trim() : example),
    };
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

            {result.warnings?.length > 0 && (
              <div className="alert alert-warning mt-3" role="status">
                <AlertTriangle size={18} />
                <div>{result.warnings.map((warning, idx) => <p key={idx}>{warning}</p>)}</div>
              </div>
            )}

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

            <details className="card parsed-resume-card mt-4">
              <summary>View Parsed ATS Text &amp; Section Check</summary>
              <div className="parsed-section-health mt-3">
                {['Contact Info', 'Summary', 'Education', 'Experience', 'Projects', 'Skills'].map((section) => (
                  <div className={`section-health-item ${sectionHealth[section] ? 'is-detected' : 'is-missing'}`} key={section}>
                    {sectionHealth[section] ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                    <span>{section}</span>
                    <strong>{sectionHealth[section] ? 'Detected' : 'Not detected'}</strong>
                  </div>
                ))}
              </div>
              <p className="text-xs text-secondary mt-3">
                Preview is limited to the first 12,000 characters and is not saved in analysis history.
              </p>
              <pre className="parsed-text-preview mt-2">{result.parsed_text_preview || 'No extracted text preview is available.'}</pre>
            </details>

            <section className="card impact-metrics-card mt-4">
              <h3>Quantified Impact &amp; Keyword Density</h3>
              <div className="impact-metrics-grid mt-3">
                <div className="impact-metric">
                  <span className="stat-label">Total Word Count</span>
                  <strong>{metrics.word_count ?? 0}</strong>
                  <span className="text-xs text-secondary">
                    {(metrics.word_count ?? 0) >= 400 && (metrics.word_count ?? 0) <= 700
                      ? 'Within the 400-700 word guideline'
                      : 'Suggested range: 400-700 words'}
                  </span>
                </div>
                <div className="impact-metric">
                  <span className="stat-label">Quantified Bullets</span>
                  <strong>{metrics.quantified_bullets ?? 0}</strong>
                  <span className="text-xs text-secondary">Bullets containing numbers or measurable results</span>
                </div>
                <div className="impact-metric impact-keywords">
                  <span className="stat-label">Top Keywords / Action Verbs</span>
                  {metrics.top_terms?.length ? (
                    <div className="tag-container mt-2">
                      {metrics.top_terms.map(({ term, count, kind }) => (
                        <span className="tag tag-info" key={`${term}-${kind}`} title={`${kind}: ${count} occurrence(s)`}>
                          {term} <small>×{count}</small>
                        </span>
                      ))}
                    </div>
                  ) : <span className="text-xs text-secondary mt-2">No repeated terms detected.</span>}
                </div>
              </div>
            </section>

            {/* Strengths & Quick Issues */}
            <div className="grid grid-2 mt-4">
              {/* Strengths */}
              <div className="card strengths-card">
                <h3 className="text-success d-flex align-center"><CheckCircle2 size={20} className="mr-2" /> Strengths</h3>
                <div className="insight-list mt-3">
                  {strengthDetails.length ? strengthDetails.map((strength, idx) => (
                    <div className="insight-row" key={`${strength.title}-${idx}`}>
                      <span className="insight-icon success"><CheckCircle2 size={15} /></span>
                      <div>
                        <strong>{strength.title}</strong>
                        <p>{strength.description || 'Detected in the parsed resume.'}</p>
                      </div>
                    </div>
                  )) : (
                    <p className="text-muted">Strength details are not available for this analysis.</p>
                  )}
                </div>
              </div>

              {/* Critical Issues */}
              <div className="card issues-card">
                <h3 className="text-danger d-flex align-center"><AlertTriangle size={20} className="mr-2" /> Critical Issues</h3>
                <div className="insight-list mt-3">
                  {highIssues.length ? highIssues.map((issue, idx) => (
                    <div className="insight-row" key={`${issue.issue_title}-${idx}`}>
                      <span className="insight-icon danger"><AlertTriangle size={15} /></span>
                      <div>
                        <strong>{issue.issue_title}</strong>
                        <p>{issue.explanation || issue.how_to_fix}</p>
                      </div>
                    </div>
                  )) : (
                    <div className="insight-row">
                      <span className="insight-icon success"><CheckCircle2 size={15} /></span>
                      <div><strong>No high-severity issues</strong><p>Your analysis found no critical items.</p></div>
                    </div>
                  )}
                </div>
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
                    <h5 className="text-success font-semibold">Validated Skills (Evidence found)</h5>
                    <div className="validated-skills-list mt-2">
                      {result.skill_validation_details.validated && result.skill_validation_details.validated.length > 0 ? (
                        result.skill_validation_details.validated.map((item, idx) => (
                          <div key={idx} className="validated-skill-item">
                            <div className="validated-name"><strong>{item.skill}</strong></div>
                            {(item.evidence || []).map((evidence, evidenceIdx) => (
                              <div className="skill-evidence-snippet" key={`${evidence.source}-${evidenceIdx}`}>
                                <span className="text-xs text-secondary">Found in {evidence.source}:</span>
                                <blockquote>{evidence.snippet}</blockquote>
                              </div>
                            ))}
                            {!item.evidence?.length && item.projects?.length > 0 && (
                              <span className="validated-projects text-secondary text-xs">
                                Supporting section(s): {item.projects.join(', ')}
                              </span>
                            )}
                          </div>
                        ))
                      ) : (
                        <span className="text-muted">No validated skills found.</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h5 className="text-warning font-semibold">Unvalidated Skills (Lacking Context)</h5>
                    <p className="text-xs text-secondary mt-1">These skills are listed in your skills section but were not found in your project or experience bullets.</p>
                    {Object.keys(unvalidatedByCategory).length ? (
                      <div className="unvalidated-category-list mt-2">
                        {Object.entries(unvalidatedByCategory).map(([category, skills]) => (
                          <div className="unvalidated-category" key={category}>
                            <strong>{category}</strong>
                            <div className="tag-container mt-1">
                              {skills.map((skill) => <span key={`${category}-${skill}`} className="tag tag-warning">{skill}</span>)}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : <span className="text-muted">All skills are validated! Great job.</span>}
                  </div>
                </div>
                {quickActionSkills.length > 0 && (
                  <div className="skill-action-hint mt-4">
                    <strong>Quick action: add evidence for these first</strong>
                    <p className="text-xs mt-1">Work these skills naturally into project or experience bullets only where you have real experience.</p>
                    <div className="tag-container mt-2">
                      {quickActionSkills.slice(0, 5).map((skill) => <span className="tag tag-warning" key={skill}>{skill}</span>)}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Detailed Feedback Expanders */}
            <div className="card detailed-feedback-card mt-4">
              <h3>Actionable Fixes &amp; AI Bullet Rewriter</h3>
              <p className="text-secondary mt-1">Review the ATS impact, apply a safe example, or request a local rewrite. Rewrite suggestions never invent metrics.</p>
              <div className="fix-groups mt-3">
                {fixGroups.length ? fixGroups.map((group) => (
                  <section className={`fix-group fix-group-${group.key}`} key={group.key}>
                    <h4>{group.title}</h4>
                    {group.items.map((item) => {
                      const idx = detailedFeedback.indexOf(item);
                      const id = `feedback_${idx}`;
                      const example = getExampleBullets(item);
                      return (
                        <article className="action-fix-card" key={`${item.issue_title}-${idx}`}>
                          <div className="action-fix-heading">
                            <span className="severity-icon"><AlertTriangle size={16} /></span>
                            <div>
                              <span className={`badge badge-${group.key === 'high' ? 'danger' : group.key === 'moderate' ? 'warning' : 'info'}`}>
                                {group.title}
                              </span>
                              <h5>{item.issue_title}</h5>
                            </div>
                            <button
                              type="button"
                              className="btn btn-secondary ai-rewrite-button"
                              onClick={(event) => handleRewrite(item, idx, event)}
                              disabled={rewritingIssues[id]}
                              aria-label={`AI rewrite for ${item.issue_title}`}
                            >
                              {rewritingIssues[id] ? <Loader2 className="spinner" size={15} /> : <Sparkles size={15} />}
                              <span>{rewritingIssues[id] ? 'Rewriting...' : 'AI Rewrite'}</span>
                            </button>
                          </div>
                          <div className="action-fix-content">
                            <p><strong>What's wrong:</strong> {item.explanation || item.how_to_fix}</p>
                            <p><strong>Why it matters for ATS:</strong> {item.ats_impact || 'May reduce parsing accuracy or relevance.'}</p>
                            {item.where_it_appears && <p><strong>Where:</strong> {item.where_it_appears}</p>}
                            <p><strong>How to fix:</strong> {item.how_to_fix}</p>
                            {(example.before || example.after) && (
                              <div className="fix-example">
                                <strong>Before vs. example after</strong>
                                {example.before && <pre><span>Before</span>{example.before}</pre>}
                                {example.after && <pre><span>After / safe template</span>{example.after}</pre>}
                                <small>Examples are templates; replace placeholders only with verified facts and metrics.</small>
                              </div>
                            )}
                            {item.action_items?.length > 0 && (
                              <ul className="bullet-list-sm mt-2">
                                {item.action_items.map((action, actionIdx) => <li key={actionIdx}>{action}</li>)}
                              </ul>
                            )}
                            {rewriteErrors[id] && <div className="alert alert-danger mt-3" role="alert">{rewriteErrors[id]}</div>}
                            {rewrittenBullets[id] && (
                              <div className="ai-rewrite-result mt-3">
                                <div className="d-flex align-center justify-between">
                                  <strong>Local rewrite / template suggestion</strong>
                                  <button type="button" className="btn btn-secondary" onClick={() => handleCopyRewrite(id)}>
                                    Copy bullet
                                  </button>
                                </div>
                                <pre className="example-code mt-2">{rewrittenBullets[id]}</pre>
                                <p className="text-xs text-secondary mt-1">Verify every claim and replace metric placeholders with real results before using it.</p>
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </section>
                )) : <p className="text-success font-medium">No warnings or improvements detected in this scan.</p>}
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
