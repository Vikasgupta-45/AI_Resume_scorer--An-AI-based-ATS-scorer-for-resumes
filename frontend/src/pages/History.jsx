import { useState, useEffect } from 'react';
import { 
  FileText, Calendar, Trash2, Download, Loader2,
  AlertCircle, ChevronUp, Search, Eye
} from 'lucide-react';

function getEntryScore(entry) {
  const score = Number(entry.ats_score ?? entry.analysis_result?.ats_score ?? entry.analysis_result?.ATS_score ?? 0);
  return Number.isFinite(score) ? score : 0;
}

function getEntryTimestamp(entry) {
  const parsed = Date.parse(entry.date || entry.created_at || '');
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeSkills(skills) {
  const normalized = new Map();
  for (const rawSkill of Array.isArray(skills) ? skills : []) {
    const raw = String(rawSkill || '').trim();
    if (!raw) continue;
    const parenthetical = raw.match(/^([^()]+?)\s*\(([^()]*)\)\s*$/);
    const parts = parenthetical
      ? [parenthetical[1], parenthetical[2]]
      : raw.split(/[,;|]|\s+\/\s+/);
    for (const part of parts) {
      const display = part.replace(/[()]/g, '').trim();
      const key = display.toLowerCase().replace(/\s+/g, ' ');
      if (key && !normalized.has(key)) normalized.set(key, display);
    }
  }
  return normalized;
}

function ScoreProgressChart({ history }) {
  const entries = [...history].sort((a, b) => getEntryTimestamp(a) - getEntryTimestamp(b));
  const width = 760;
  const height = 250;
  const padding = { top: 24, right: 24, bottom: 42, left: 42 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const points = entries.map((entry, idx) => {
    const x = entries.length === 1
      ? padding.left + chartWidth / 2
      : padding.left + (idx / (entries.length - 1)) * chartWidth;
    const score = Math.max(0, Math.min(100, getEntryScore(entry)));
    const y = padding.top + ((100 - score) / 100) * chartHeight;
    return { x, y, score, entry, version: idx + 1 };
  });

  return (
    <div className="history-chart-wrap">
      <svg
        className="history-score-chart"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="ATS score history over time"
      >
        {[0, 25, 50, 75, 100].map((score) => {
          const y = padding.top + ((100 - score) / 100) * chartHeight;
          return (
            <g key={score}>
              <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} className="chart-grid-line" />
              <text x={padding.left - 8} y={y + 4} textAnchor="end" className="chart-axis-label">{score}</text>
            </g>
          );
        })}
        {points.length > 1 && (
          <polyline
            points={points.map(({ x, y }) => `${x},${y}`).join(' ')}
            className="history-chart-line"
          />
        )}
        {points.map(({ x, y, score, entry, version }) => {
          const dateValue = entry.date || entry.created_at || '';
          const parsedDate = dateValue ? new Date(dateValue) : null;
          const displayDate = parsedDate && !Number.isNaN(parsedDate.getTime())
            ? parsedDate.toLocaleString()
            : dateValue;
          return (
            <g key={entry.id}>
              <circle cx={x} cy={y} r="5" className="history-chart-point">
                <title>{`${entry.filename || 'Resume'} | ${score.toFixed(0)}/100 | ${displayDate}`}</title>
              </circle>
              <text x={x} y={height - 14} textAnchor="middle" className="chart-axis-label">v{version}</text>
            </g>
          );
        })}
      </svg>
      <p className="text-xs text-secondary">Scans are ordered by date. Compare any two saved reports below.</p>
    </div>
  );
}

export default function History({ accessToken }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [beforeId, setBeforeId] = useState('');
  const [afterId, setAfterId] = useState('');
  const [chartFilename, setChartFilename] = useState('All Resumes');
  const [searchText, setSearchText] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');
  
  // Keep track of which historical items are expanded
  const [expandedItems, setExpandedItems] = useState({});
  const [deletingIds, setDeletingIds] = useState({});
  const [downloadingIds, setDownloadingIds] = useState({});

  useEffect(() => {
    if (accessToken) {
      fetchHistory();
    } else {
      setLoading(false);
    }
  }, [accessToken]);

  const fetchHistory = async () => {
    setLoading(true);
    setError(null);
    const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000';

    try {
      const response = await fetch(`${backendUrl}/api/v1/history`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        }
      });

      if (!response.ok) {
        throw new Error(`Server returned status ${response.status}`);
      }

      const data = await response.json();
      const entries = Array.isArray(data) ? data : [];
      setHistory(entries);
      const chronological = [...entries].sort((a, b) => getEntryTimestamp(a) - getEntryTimestamp(b));
      setBeforeId(chronological[Math.max(0, chronological.length - 2)]?.id || '');
      setAfterId(chronological[chronological.length - 1]?.id || '');
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to load analysis history.");
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = (id) => {
    setExpandedItems(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const handleDelete = async (id, e) => {
    e.stopPropagation(); // Prevent toggling expansion
    if (!window.confirm("Are you sure you want to delete this history entry?")) return;

    setDeletingIds(prev => ({ ...prev, [id]: true }));
    const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000';

    try {
      const response = await fetch(`${backendUrl}/api/v1/history/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        }
      });

      if (!response.ok) throw new Error("Delete failed");

      setHistory(prev => prev.filter(item => item.id !== id));
    } catch (err) {
      console.error(err);
      alert("Failed to delete history item: " + err.message);
    } finally {
      setDeletingIds(prev => ({ ...prev, [id]: false }));
    }
  };

  const handleDownloadPdf = async (id, e) => {
    e.stopPropagation(); // Prevent toggling expansion
    setDownloadingIds(prev => ({ ...prev, [id]: true }));
    const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000';

    try {
      const response = await fetch(`${backendUrl}/api/v1/history/${id}/pdf`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        }
      });

      if (!response.ok) throw new Error("Failed to download PDF");

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      
      const link = document.createElement('a');
      link.href = url;
      link.download = `ats_report_${id}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      alert("Failed to generate PDF: " + err.message);
    } finally {
      setDownloadingIds(prev => ({ ...prev, [id]: false }));
    }
  };

  const formatDate = (isoStr) => {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr;
    return d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getScoreColorClass = (score) => {
    if (score >= 80) return 'text-success';
    if (score >= 60) return 'text-warning';
    return 'text-danger';
  };

  const chronologicalHistory = [...history].sort((a, b) => getEntryTimestamp(a) - getEntryTimestamp(b));
  const beforeEntry = chronologicalHistory.find((entry) => entry.id === beforeId)
    || chronologicalHistory[Math.max(0, chronologicalHistory.length - 2)];
  const afterEntry = chronologicalHistory.find((entry) => entry.id === afterId)
    || chronologicalHistory[chronologicalHistory.length - 1];
  const beforeAnalysis = beforeEntry?.analysis_result || {};
  const afterAnalysis = afterEntry?.analysis_result || {};
  const beforeScore = beforeEntry ? getEntryScore(beforeEntry) : 0;
  const afterScore = afterEntry ? getEntryScore(afterEntry) : 0;
  const scoreDelta = afterScore - beforeScore;
  const componentLabels = [
    ['formatting', 'Formatting & Layout'],
    ['keywords', 'Keywords & Skills'],
    ['content', 'Content Quality'],
    ['skill_validation', 'Skill Validation'],
    ['ats_compatibility', 'ATS Compatibility'],
  ];
  const componentDeltas = componentLabels.map(([key, label]) => ({
    key,
    label,
    delta: Number(afterAnalysis.component_scores?.[key] || 0) - Number(beforeAnalysis.component_scores?.[key] || 0),
  }));
  const beforeSkills = normalizeSkills(beforeAnalysis.skills);
  const afterSkills = normalizeSkills(afterAnalysis.skills);
  const addedSkills = [...afterSkills].filter(([key]) => !beforeSkills.has(key)).map(([, skill]) => skill);
  const removedSkills = [...beforeSkills].filter(([key]) => !afterSkills.has(key)).map(([, skill]) => skill);
  const beforeIssues = new Set(
    (Array.isArray(beforeAnalysis.detailed_feedback) ? beforeAnalysis.detailed_feedback : [])
      .map((issue) => issue.issue_title)
      .filter(Boolean)
  );
  const afterIssues = new Set(
    (Array.isArray(afterAnalysis.detailed_feedback) ? afterAnalysis.detailed_feedback : [])
      .map((issue) => issue.issue_title)
      .filter(Boolean)
  );
  const resolvedIssues = [...beforeIssues].filter((title) => !afterIssues.has(title));
  const newIssues = [...afterIssues].filter((title) => !beforeIssues.has(title));
  const highestScore = history.length ? Math.max(...history.map(getEntryScore)) : 0;
  const averageScore = history.length
    ? history.reduce((total, entry) => total + getEntryScore(entry), 0) / history.length
    : 0;
  const latestChange = chronologicalHistory.length > 1
    ? getEntryScore(chronologicalHistory[chronologicalHistory.length - 1])
      - getEntryScore(chronologicalHistory[chronologicalHistory.length - 2])
    : null;
  const chartHistory = chartFilename === 'All Resumes'
    ? history
    : history.filter((entry) => entry.filename === chartFilename);
  const visibleHistory = history
    .filter((entry) => (entry.filename || '').toLowerCase().includes(searchText.trim().toLowerCase()))
    .sort((a, b) => {
      if (sortOrder === 'highest') return getEntryScore(b) - getEntryScore(a);
      if (sortOrder === 'lowest') return getEntryScore(a) - getEntryScore(b);
      return getEntryTimestamp(b) - getEntryTimestamp(a);
    });

  if (!accessToken) {
    return (
      <div className="page-container text-center py-5">
        <h3>Please sign in to view your history.</h3>
      </div>
    );
  }

  return (
    <div className="page-container page-history animate-fade-in">
      <div className="page-header">
        <h1>📊 Analysis History</h1>
        <p className="subtitle">View and download your past resume ATS scorer reports</p>
      </div>

      {loading && (
        <div className="card text-center py-5">
          <Loader2 className="spinner" size={48} />
          <h3 className="mt-3">Loading history...</h3>
        </div>
      )}

      {error && !loading && (
        <div className="alert alert-danger mt-4">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button className="btn btn-secondary ml-3" onClick={fetchHistory} style={{marginLeft: '12px', fontSize: '0.85rem', padding: '4px 12px'}}>
            Retry
          </button>
        </div>
      )}

      {!loading && !error && history.length === 0 && (
        <div className="card text-center py-5">
          <FileText className="empty-state-icon mx-auto text-muted" size={48} />
          <h3 className="mt-3">No analyses found</h3>
          <p className="text-secondary mt-2">Score a resume first to see it saved in your account history.</p>
        </div>
      )}

      {!loading && !error && history.length > 0 && (
        <div className="history-list mt-4">
          <div className="history-kpi-grid mb-4">
            <div className="history-kpi-card">
              <span>Total Analyses</span>
              <strong>{history.length}</strong>
            </div>
            <div className="history-kpi-card">
              <span>Highest Score</span>
              <strong>{highestScore.toFixed(0)}<small>/100</small></strong>
            </div>
            <div className="history-kpi-card">
              <span>Average Score</span>
              <strong>{averageScore.toFixed(1)}<small>/100</small></strong>
            </div>
            <div className="history-kpi-card">
              <span>Latest Change</span>
              <strong className={latestChange === null ? 'delta-neutral' : latestChange >= 0 ? 'delta-positive' : 'delta-negative'}>
                {latestChange === null ? 'N/A' : `${latestChange > 0 ? '+' : ''}${latestChange.toFixed(1)}`}
              </strong>
              <small>vs. previous scan</small>
            </div>
          </div>

          <section className="card history-progress-card mb-4">
            <h3>📈 Score progress</h3>
            <label className="history-chart-filter mt-3">
              <span>Resume</span>
              <select value={chartFilename} onChange={(event) => setChartFilename(event.target.value)}>
                <option>All Resumes</option>
                {[...new Set(history.map((entry) => entry.filename).filter(Boolean))].sort().map((filename) => (
                  <option value={filename} key={filename}>{filename}</option>
                ))}
              </select>
            </label>
            {chartHistory.length ? <ScoreProgressChart history={chartHistory} /> : (
              <p className="text-secondary mt-3">No scans are available for this resume.</p>
            )}
          </section>

          <section className="card history-comparison-card mb-4">
            <h3>Compare resume versions</h3>
            <p className="text-secondary mt-1">
              Review score, category, skill, and feedback changes between any two saved analyses.
            </p>
            <div className="history-comparison-controls mt-3">
              <label>
                Earlier version
                <select value={beforeEntry?.id || ''} onChange={(event) => setBeforeId(event.target.value)}>
                  {chronologicalHistory.map((entry, idx) => (
                    <option key={entry.id} value={entry.id}>
                      v{idx + 1} — {entry.filename} — {getEntryScore(entry).toFixed(0)}/100
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Later version
                <select value={afterEntry?.id || ''} onChange={(event) => setAfterId(event.target.value)}>
                  {chronologicalHistory.map((entry, idx) => (
                    <option key={entry.id} value={entry.id}>
                      v{idx + 1} — {entry.filename} — {getEntryScore(entry).toFixed(0)}/100
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {beforeEntry && afterEntry && beforeEntry.id !== afterEntry.id ? (
              <div className="history-diff mt-4">
                <div className="history-score-delta">
                  <span>Overall score change</span>
                  <strong className={scoreDelta >= 0 ? 'text-success' : 'text-danger'}>
                    {scoreDelta > 0 ? '+' : ''}{scoreDelta.toFixed(1)} points
                  </strong>
                </div>

                <h5 className="font-semibold mt-3">Category score changes</h5>
                <div className="history-delta-grid mt-2">
                  {componentDeltas.map(({ key, label, delta }) => (
                    <div className="history-category-delta" key={key}>
                      <span className="text-secondary">{label}</span>
                      <strong className={`delta-badge ${delta > 0 ? 'delta-positive' : delta < 0 ? 'delta-negative' : 'delta-neutral'}`}>
                        {delta > 0 ? '+' : ''}{delta.toFixed(1)}
                      </strong>
                    </div>
                  ))}
                </div>

                <div className="grid grid-2 mt-4">
                  <div>
                    <h5 className="text-success font-semibold">Skills added</h5>
                    {addedSkills.length ? <div className="skill-diff-chips">{addedSkills.map((skill) => <span className="skill-diff-chip added" key={skill}>{skill}</span>)}</div> : <p className="text-muted text-sm">No new parsed skills.</p>}
                    <h5 className="text-danger font-semibold mt-3">Issues resolved</h5>
                    {resolvedIssues.length ? <ul className="bullet-list-sm">{resolvedIssues.map((title) => <li key={title}>{title}</li>)}</ul> : <p className="text-muted text-sm">No prior feedback issues were cleared.</p>}
                  </div>
                  <div>
                    <h5 className="text-warning font-semibold">Skills no longer detected</h5>
                    {removedSkills.length ? <div className="skill-diff-chips">{removedSkills.map((skill) => <span className="skill-diff-chip removed" key={skill}>{skill}</span>)}</div> : <p className="text-muted text-sm">No prior skills disappeared.</p>}
                    <h5 className="text-danger font-semibold mt-3">New issues</h5>
                    {newIssues.length ? <ul className="bullet-list-sm">{newIssues.map((title) => <li key={title}>{title}</li>)}</ul> : <p className="text-muted text-sm">No new feedback issues.</p>}
                  </div>
                </div>
                <p className="text-xs text-secondary mt-3">
                  These report differences show score changes alongside detected skills and feedback; they do not prove which edit caused a score change. Original resume text is not stored, so this is not a line-by-line document diff.
                </p>
              </div>
            ) : (
              <p className="text-secondary mt-3">
                {chronologicalHistory.length < 2
                  ? 'Save at least two analyses to compare versions.'
                  : 'Choose two different analyses to compare versions.'}
              </p>
            )}
          </section>

          <div className="history-search-sort card mb-3">
            <label className="history-search-input">
              <span>Search by filename</span>
              <span className="input-with-icon">
                <Search size={16} />
                <input
                  type="search"
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                  placeholder="Filter saved scans..."
                />
              </span>
            </label>
            <label>
              <span>Sort by</span>
              <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
                <option value="newest">Newest</option>
                <option value="highest">Highest Score</option>
                <option value="lowest">Lowest Score</option>
              </select>
            </label>
          </div>

          {visibleHistory.length ? (
          <div className="expanders-list">
            {visibleHistory.map((entry) => {
              const id = entry.id;
              const isExpanded = expandedItems[id];
              const score = getEntryScore(entry);
              const analysis = entry.analysis_result || {};
              const components = analysis.component_scores || {};
              const jdMatch = analysis.jd_comparison || analysis.jd_match_analysis;
              const isDeleting = deletingIds[id];
              const isDownloading = downloadingIds[id];

              return (
                <div key={id} className={`history-entry-card ${isExpanded ? 'open' : ''}`}>
                  <div className="history-entry-row">
                    <div className="history-entry-info">
                      <FileText size={20} className="mr-2 text-primary" />
                      <span className="accordion-title font-semibold">{entry.filename || 'Resume'}</span>
                      <span className={`badge-score ${getScoreColorClass(score)} font-bold ml-3`}>
                        {score.toFixed(0)}/100
                      </span>
                    </div>
                    
                    <div className="history-entry-actions">
                      <span className="history-date text-xs text-secondary d-flex align-center">
                        <Calendar size={14} className="mr-1" />
                        {formatDate(entry.date || entry.created_at)}
                      </span>
                      <button 
                        className="btn btn-secondary history-action-button"
                        aria-expanded={Boolean(isExpanded)}
                        onClick={() => toggleExpand(id)}
                      >
                        {isExpanded ? <ChevronUp size={16} /> : <Eye size={16} />}
                        <span>{isExpanded ? 'Hide' : 'View'}</span>
                      </button>
                      <button
                        className="btn btn-secondary history-action-button"
                        title="Download PDF"
                        onClick={(e) => handleDownloadPdf(id, e)}
                        disabled={isDownloading}
                      >
                        {isDownloading ? <Loader2 className="spinner" size={16} /> : <Download size={16} />}
                        <span>{isDownloading ? 'Downloading' : 'Download PDF'}</span>
                      </button>
                      <button 
                        className="btn btn-secondary history-action-button text-danger"
                        title="Delete entry"
                        onClick={(e) => handleDelete(id, e)}
                        disabled={isDeleting}
                      >
                        {isDeleting ? <Loader2 className="spinner" size={16} /> : <Trash2 size={16} />}
                        <span>{isDeleting ? 'Deleting' : 'Delete'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Accordion Content */}
                  {isExpanded && (
                    <div className="accordion-content animate-slide-down">
                      <div className="grid grid-3-1">
                        {/* Scores Breakdown */}
                        <div className="history-scores-breakdown">
                          <h5 className="font-semibold mb-2">📊 Category Scores</h5>
                          <div className="grid grid-2 gap-2 text-sm">
                            <div className="breakdown-stat-row">
                              <span className="text-secondary">Formatting & Layout:</span>
                              <span className="font-medium">{components.formatting?.toFixed(0)} / 20</span>
                            </div>
                            <div className="breakdown-stat-row">
                              <span className="text-secondary">Keywords & Skills:</span>
                              <span className="font-medium">{components.keywords?.toFixed(0)} / 25</span>
                            </div>
                            <div className="breakdown-stat-row">
                              <span className="text-secondary">Content Quality:</span>
                              <span className="font-medium">{components.content?.toFixed(0)} / 25</span>
                            </div>
                            <div className="breakdown-stat-row">
                              <span className="text-secondary">Skill Validation:</span>
                              <span className="font-medium">{components.skill_validation?.toFixed(0)} / 15</span>
                            </div>
                            <div className="breakdown-stat-row">
                              <span className="text-secondary">ATS Compatibility:</span>
                              <span className="font-medium">{components.ats_compatibility?.toFixed(0)} / 15</span>
                            </div>
                          </div>
                        </div>

                        {/* JD Match Details */}
                        <div className="history-jd-match border-left pl-3">
                          <h5 className="font-semibold mb-2">📋 Job Match</h5>
                          {jdMatch ? (
                            <div>
                              <div className="stat-value text-primary font-bold text-lg">
                                {jdMatch.match_percentage?.toFixed(0)}%
                              </div>
                              <span className="text-secondary text-xs">Job Description Match</span>
                              <div className="text-xs text-secondary mt-1">
                                {jdMatch.matched_keywords?.length || 0} matched | {jdMatch.missing_keywords?.length || 0} missing
                              </div>
                            </div>
                          ) : (
                            <span className="text-muted text-xs">No job description was provided for this scan.</span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          ) : (
            <div className="card text-center py-4">
              <p className="text-secondary">No saved analyses match that filename.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
