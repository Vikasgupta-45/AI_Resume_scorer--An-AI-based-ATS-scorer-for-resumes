import React, { useState } from 'react';
import { Check, X, Code, Briefcase, Palette, FileSpreadsheet } from 'lucide-react';

export default function Resources() {
  const [activeTab, setActiveTab] = useState('tech');

  return (
    <div className="page-container page-resources animate-fade-in">
      <div className="page-header">
        <h1>📚 Resources & Tips</h1>
        <p className="subtitle">Learn how to optimize your resume for applicant tracking systems (ATS)</p>
      </div>

      {/* Do's and Don'ts */}
      <section className="section-container mt-4">
        <h2 className="section-title">🎯 ATS Optimization Tips</h2>
        <div className="grid grid-2">
          <div className="card dos-card">
            <h3 className="dos-title"><Check size={20} className="icon-success" /> Do's</h3>
            <ul className="tips-list">
              <li>Use standard section headings (e.g. <code>EXPERIENCE</code>, <code>EDUCATION</code>, <code>SKILLS</code>).</li>
              <li>Include exact matching keywords from the job description in context.</li>
              <li>Keep layout simple and in a single column (essential for parsers).</li>
              <li>Create a dedicated, easily-readable technical skills section.</li>
              <li>Quantify accomplishments with numbers, percentages, and metrics.</li>
              <li>Use standard web-safe fonts (Arial, Calibri, Times New Roman, Garamond).</li>
              <li>Save and upload your file in clean PDF or DOCX format.</li>
            </ul>
          </div>

          <div className="card donts-card">
            <h3 className="donts-title"><X size={20} className="icon-danger" /> Don'ts</h3>
            <ul className="tips-list">
              <li>Avoid tables, tables within tables, and text boxes (they scramble parse order).</li>
              <li>Do not place essential contact info in the document header or footer fields.</li>
              <li>Avoid graphics, images, logos, charts, or icons.</li>
              <li>Avoid headers that look like columns or multi-column templates.</li>
              <li>Never stuff keywords ungrammatically; the parsing LLM will flag it.</li>
              <li>Don't use abbreviations (like PM, SDE) without spelling them out first.</li>
              <li>Avoid unusual fonts or custom bullet symbols that may confuse UTF-8 encodings.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Common Keywords Section */}
      <section className="section-container border-top pt-5">
        <h2 className="section-title">🔑 Common ATS Keywords by Industry</h2>
        <div className="tabs-container">
          <button
            className={`tab-btn ${activeTab === 'tech' ? 'active' : ''}`}
            onClick={() => setActiveTab('tech')}
          >
            <Code size={16} />
            <span>💻 Tech</span>
          </button>
          <button
            className={`tab-btn ${activeTab === 'business' ? 'active' : ''}`}
            onClick={() => setActiveTab('business')}
          >
            <Briefcase size={16} />
            <span>💼 Business</span>
          </button>
          <button
            className={`tab-btn ${activeTab === 'creative' ? 'active' : ''}`}
            onClick={() => setActiveTab('creative')}
          >
            <Palette size={16} />
            <span>🎨 Creative</span>
          </button>
        </div>

        <div className="tab-content card">
          {activeTab === 'tech' && (
            <div className="keyword-category">
              <h4>Software Development & IT</h4>
              <div className="grid grid-2 mt-3">
                <div>
                  <h5>Skills & Tech</h5>
                  <p>Python, Java, JavaScript, TypeScript, C++, React, Angular, Vue, Django, Spring Boot, FastAPI, Node.js, REST APIs, GraphQL.</p>
                </div>
                <div>
                  <h5>Methodologies & Infrastructure</h5>
                  <p>AWS, Azure, Docker, Kubernetes, CI/CD, Git, Agile, Scrum, Unit Testing, SQL, PostgreSQL, MongoDB, Redis, Microservices.</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'business' && (
            <div className="keyword-category">
              <h4>Business & Administration</h4>
              <div className="grid grid-2 mt-3">
                <div>
                  <h5>Management & Operations</h5>
                  <p>Project Management, Stakeholder Engagement, Strategic Planning, Risk Management, Budgeting, Agile Methodologies, Change Management.</p>
                </div>
                <div>
                  <h5>Finance & Analytics</h5>
                  <p>Data Analysis, Financial Reporting, Market Research, Key Performance Indicators (KPIs), ROI, CRM (Salesforce), Process Optimization.</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'creative' && (
            <div className="keyword-category">
              <h4>Creative & Design</h4>
              <div className="grid grid-2 mt-3">
                <div>
                  <h5>Design Tools</h5>
                  <p>Adobe Photoshop, Adobe Illustrator, Figma, Sketch, Adobe XD, InDesign, Canva, Premiere Pro, After Effects.</p>
                </div>
                <div>
                  <h5>Methodologies & Concepts</h5>
                  <p>UI/UX Design, User Research, Wireframing, Prototyping, Brand Identity, Visual Design, Information Architecture, Typography, Storyboarding.</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Templates Section */}
      <section className="section-container border-top pt-5">
        <h2 className="section-title">📄 ATS-Friendly Resume Templates</h2>
        <div className="alert alert-info">
          <FileSpreadsheet size={18} />
          <span><strong>Coming soon:</strong> Standardized, double-checked, downloadable ATS-optimized DOCX and LaTeX templates.</span>
        </div>
      </section>
    </div>
  );
}
