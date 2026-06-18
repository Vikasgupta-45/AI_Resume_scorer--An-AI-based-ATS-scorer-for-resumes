import React, { useState, useEffect } from 'react';
import { 
  FileText, Award, Calendar, Trash2, Download, Loader2, 
  AlertCircle, ChevronDown, ChevronUp, CheckCircle2 
} from 'lucide-react';

export default function History({ accessToken }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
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
      setHistory(data);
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
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString(undefined, { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return isoStr;
    }
  };

  const getScoreColorClass = (score) => {
    if (score >= 80) return 'text-success';
    if (score >= 60) return 'text-warning';
    return 'text-danger';
  };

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
          <div className="history-summary mb-3">
            <strong>Total analyses:</strong> {history.length}
          </div>

          <div className="expanders-list">
            {history.map((entry, idx) => {
              const id = entry.id;
              const isExpanded = expandedItems[id];
              const score = entry.ats_score || 0;
              const analysis = entry.analysis_result || {};
              const components = analysis.component_scores || {};
              const jdMatch = analysis.jd_comparison || analysis.jd_match_analysis;
              const isDeleting = deletingIds[id];
              const isDownloading = downloadingIds[id];

              return (
                <div key={id} className={`accordion-item ${isExpanded ? 'open' : ''}`}>
                  {/* Accordion Header */}
                  <div className="accordion-header" onClick={() => toggleExpand(id)}>
                    <div className="header-left">
                      <FileText size={20} className="mr-2 text-primary" />
                      <span className="accordion-title font-semibold">{entry.filename}</span>
                      <span className={`badge-score ${getScoreColorClass(score)} font-bold ml-3`}>
                        {score.toFixed(0)}/100
                      </span>
                    </div>
                    
                    <div className="header-right">
                      <span className="history-date text-xs text-secondary mr-3 d-flex align-center">
                        <Calendar size={14} className="mr-1" />
                        {formatDate(entry.date || entry.created_at)}
                      </span>
                      
                      {/* Download PDF button */}
                      <button 
                        className="icon-btn mr-2"
                        title="Download PDF"
                        onClick={(e) => handleDownloadPdf(id, e)}
                        disabled={isDownloading}
                      >
                        {isDownloading ? <Loader2 className="spinner" size={16} /> : <Download size={16} />}
                      </button>

                      {/* Delete button */}
                      <button 
                        className="icon-btn text-danger mr-2"
                        title="Delete entry"
                        onClick={(e) => handleDelete(id, e)}
                        disabled={isDeleting}
                      >
                        {isDeleting ? <Loader2 className="spinner" size={16} /> : <Trash2 size={16} />}
                      </button>
                      
                      {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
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
        </div>
      )}
    </div>
  );
}
