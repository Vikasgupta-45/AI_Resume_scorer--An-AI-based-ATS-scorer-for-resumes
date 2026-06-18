import React from 'react';
import { Target, Award, Shield, FileText, CheckCircle2, ArrowRight } from 'lucide-react';

export default function Home({ setActiveTab, user, onOpenAuth }) {
  const handleCtaClick = () => {
    if (user) {
      setActiveTab('scorer');
    } else {
      onOpenAuth('signin');
    }
  };

  return (
    <div className="page-container page-home">
      {/* Hero Section */}
      <header className="hero-section animate-fade-in">
        <div className="hero-glow"></div>
        <div className="hero-content">
          <div className="hero-badge animate-slide-up">
            <span>✨ AI-Powered ATS Scorer</span>
          </div>
          <h1 className="hero-title animate-slide-up" style={{ animationDelay: '0.05s' }}>
            Optimize Your Resume for <span className="gradient-text">Applicant Tracking Systems</span>
          </h1>
          <p className="hero-description animate-slide-up" style={{ animationDelay: '0.1s' }}>
            Get instant, actionable feedback on your resume's ATS compatibility with local AI-powered semantic analysis. Make your skills stand out to recruiters.
          </p>
          <div className="hero-cta animate-slide-up" style={{ animationDelay: '0.15s' }}>
            <button className="btn btn-primary btn-lg" onClick={handleCtaClick}>
              <span>🚀 Start Analyzing Your Resume</span>
              <ArrowRight size={20} className="btn-icon-right" />
            </button>
          </div>
        </div>
      </header>

      {/* Features Overview */}
      <section className="section-container">
        <h2 className="section-title text-center animate-slide-up">✨ Key Features</h2>
        <div className="grid grid-3">
          <div className="card feature-card animate-slide-up" style={{ animationDelay: '0.2s' }}>
            <Award className="feature-icon" size={40} />
            <h3 className="feature-title">📊 Comprehensive Scoring</h3>
            <p className="feature-description">Detailed score breakdown across 5 critical ATS criteria:</p>
            <ul className="feature-list">
              <li><CheckCircle2 size={16} /> Formatting & Layout (20%)</li>
              <li><CheckCircle2 size={16} /> Keywords & Skills (25%)</li>
              <li><CheckCircle2 size={16} /> Content Quality (25%)</li>
              <li><CheckCircle2 size={16} /> Skill Validation (15%)</li>
              <li><CheckCircle2 size={16} /> ATS Compatibility (15%)</li>
            </ul>
          </div>

          <div className="card feature-card animate-slide-up" style={{ animationDelay: '0.25s' }}>
            <Target className="feature-icon" size={40} />
            <h3 className="feature-title">🔍 Skill Validation</h3>
            <p className="feature-description">
              Verify that your listed skills are backed by solid evidence in your projects and work experience.
            </p>
            <p className="feature-detail mt-2">
              Our semantic analysis model checks descriptions to make sure your claims look authentic to recruiters.
            </p>
          </div>

          <div className="card feature-card animate-slide-up" style={{ animationDelay: '0.3s' }}>
            <Shield className="feature-icon" size={40} />
            <h3 className="feature-title">🔒 Privacy First</h3>
            <p className="feature-description">
              All parsed resumes are evaluated in a secure local environment.
            </p>
            <p className="feature-detail mt-2">
              Your sensitive personal information, contact details, and resume files are never sent to third-party APIs.
            </p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="section-container border-top pt-5">
        <h2 className="section-title text-center animate-slide-up">🚀 How It Works</h2>
        <div className="grid grid-3 steps-grid">
          <div className="step-card animate-slide-up" style={{ animationDelay: '0.35s' }}>
            <div className="step-number">1</div>
            <h4>Upload Your Resume</h4>
            <p>Upload your resume in PDF, DOC, or DOCX format. Single-column layouts are parsed best by ATS.</p>
          </div>

          <div className="step-card animate-slide-up" style={{ animationDelay: '0.4s' }}>
            <div className="step-number">2</div>
            <h4>AI-Powered Analysis</h4>
            <p>Our backend extracts text, matches skills to projects, and queries local Llama 3 models for suggestions.</p>
          </div>

          <div className="step-card animate-slide-up" style={{ animationDelay: '0.45s' }}>
            <div className="step-number">3</div>
            <h4>Optimize & Export</h4>
            <p>Review your detailed scores, correct the highlighted issues, and export your report as a clean PDF.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
