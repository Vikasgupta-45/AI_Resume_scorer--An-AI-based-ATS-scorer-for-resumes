import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import Navbar from './components/Navbar';
import AuthModal from './components/AuthModal';
import Home from './pages/Home';
import Resources from './pages/Resources';
import Scorer from './pages/Scorer';
import History from './pages/History';

export default function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('signin');
  const [backendStatus, setBackendStatus] = useState('checking');

  // Initialize Supabase session on load
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setUser(session.user);
        setAccessToken(session.access_token);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        setUser(session.user);
        setAccessToken(session.access_token);
      } else {
        setUser(null);
        setAccessToken(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Monitor backend health
  useEffect(() => {
    const checkBackend = async () => {
      const backendUrl = import.meta.env.VITE_BACKEND_URL || 'https://ats-vikas.duckdns.org';
      try {
        const res = await fetch(`${backendUrl}/api/v1/health`);
        if (res.ok) {
          const data = await res.json();
          if (data.status === 'healthy') {
            setBackendStatus('online');
            return;
          }
        }
        setBackendStatus('offline');
      } catch (e) {
        console.error("Backend health check failed:", e);
        setBackendStatus('offline');
      }
    };

    checkBackend();
    const interval = setInterval(checkBackend, 20000); // Check every 20 seconds
    return () => clearInterval(interval);
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setAccessToken(null);
    setActiveTab('home');
  };

  const handleAuthSuccess = (authUser, token) => {
    setUser(authUser);
    setAccessToken(token);
    setActiveTab('scorer'); // Auto-navigate to scorer after successful sign in
  };

  const handleOpenAuth = (mode = 'signin') => {
    setAuthMode(mode);
    setAuthOpen(true);
  };

  return (
    <div className="app-layout">
      {/* Top Navigation */}
      <Navbar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        user={user}
        onSignOut={handleSignOut}
        onOpenAuth={handleOpenAuth}
        backendStatus={backendStatus}
      />

      {/* Main Content Area */}
      <main className="main-content">
        {activeTab === 'home' && (
          <Home 
            setActiveTab={setActiveTab} 
            user={user} 
            onOpenAuth={handleOpenAuth} 
          />
        )}
        
        {activeTab === 'resources' && <Resources />}
        
        {activeTab === 'scorer' && (
          user ? (
            <Scorer accessToken={accessToken} />
          ) : (
            <div className="page-container text-center py-5">
              <h3>Access Denied</h3>
              <p className="text-secondary mt-2">Please sign in to access the ATS Resume Scorer tool.</p>
              <button className="btn btn-primary mt-4" onClick={() => handleOpenAuth('signin')}>
                Sign In
              </button>
            </div>
          )
        )}
        
        {activeTab === 'history' && (
          user ? (
            <History accessToken={accessToken} />
          ) : (
            <div className="page-container text-center py-5">
              <h3>Access Denied</h3>
              <p className="text-secondary mt-2">Please sign in to view your history.</p>
              <button className="btn btn-primary mt-4" onClick={() => handleOpenAuth('signin')}>
                Sign In
              </button>
            </div>
          )
        )}
      </main>

      {/* Footer */}
      <footer className="main-footer">
        <p>© {new Date().getFullYear()} ATS Resume Scorer. Privacy-first resume evaluation.</p>
      </footer>

      {/* Authentication Modal */}
      <AuthModal 
        isOpen={authOpen} 
        initialMode={authMode}
        onClose={() => setAuthOpen(false)} 
        onAuthSuccess={handleAuthSuccess}
      />
    </div>
  );
}
