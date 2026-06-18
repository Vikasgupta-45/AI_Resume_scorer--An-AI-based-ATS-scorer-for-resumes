import React from 'react';
import { Target, BookOpen, History, Award, LogOut, User, Activity } from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab, user, onSignOut, onOpenAuth, backendStatus }) {
  return (
    <nav className="navbar">
      <div className="navbar-container">
        <div className="navbar-brand">
          <div className="navbar-logo" onClick={() => setActiveTab('home')}>
            <Target className="logo-icon" size={22} />
            <span>ATS Resume Scorer</span>
          </div>
          
          {/* Backend Connection Status Badge */}
          <div className={`backend-status-badge ${backendStatus}`} title={`FastAPI Connection Status: ${backendStatus}`}>
            <span className="badge-dot"></span>
            <span className="badge-label">
              {backendStatus === 'online' ? 'Connected' : backendStatus === 'checking' ? 'Checking connection...' : 'Offline'}
            </span>
          </div>
        </div>
        
        <div className="navbar-links">
          <button 
            className={`nav-link ${activeTab === 'home' ? 'active' : ''}`}
            onClick={() => setActiveTab('home')}
          >
            <Award size={18} />
            <span>Home</span>
          </button>
          
          <button 
            className={`nav-link ${activeTab === 'resources' ? 'active' : ''}`}
            onClick={() => setActiveTab('resources')}
          >
            <BookOpen size={18} />
            <span>Resources</span>
          </button>
          
          {user && (
            <>
              <button 
                className={`nav-link ${activeTab === 'scorer' ? 'active' : ''}`}
                onClick={() => setActiveTab('scorer')}
              >
                <Target size={18} />
                <span>ATS Scorer</span>
              </button>
              
              <button 
                className={`nav-link ${activeTab === 'history' ? 'active' : ''}`}
                onClick={() => setActiveTab('history')}
              >
                <History size={18} />
                <span>History</span>
              </button>
            </>
          )}
        </div>
        
        <div className="navbar-auth">
          {user ? (
            <div className="user-profile">
              <span className="user-email" title={user.email}>
                <User size={16} />
                {user.email}
              </span>
              <button className="btn btn-secondary btn-sm" onClick={onSignOut}>
                <LogOut size={16} />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="nav-auth-group">
              <button className="btn btn-secondary btn-sm" onClick={() => onOpenAuth('signin')}>
                <span>Sign In</span>
              </button>
              <button className="btn btn-primary btn-sm" onClick={() => onOpenAuth('signup')}>
                <span>Sign Up</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
