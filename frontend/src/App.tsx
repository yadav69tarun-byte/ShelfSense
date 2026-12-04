import { useEffect, useState } from 'react';
import {
  logout,
  restoreSession,
  subscribeToAuthChanges,
} from './api';
import { BuyerWorkspace } from './components/BuyerWorkspace';
import { CapabilityOnboarding } from './components/CapabilityOnboarding';
import { LoginView } from './components/LoginView';
import { RegisterView } from './components/RegisterView';
import { SellerWorkspace } from './components/SellerWorkspace';
import type { AuthSession, BusinessProfile, WorkspaceMode } from './types';

type AuthScreen = 'register' | 'login';

function initialWorkspace(
  business: BusinessProfile,
): WorkspaceMode | null {
  if (business.canSell) return 'SELLER';
  if (business.canBuy) return 'BUYER';
  return null;
}

export default function App() {
  const [authScreen, setAuthScreen] = useState<AuthScreen>('register');
  const [session, setSession] = useState<AuthSession | null>(null);
  const [activeMode, setActiveMode] = useState<WorkspaceMode | null>(null);
  const [welcomeNotice, setWelcomeNotice] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [restoringSession, setRestoringSession] = useState(true);

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeToAuthChanges((change) => {
      if (change.type === 'refreshed') {
        setSession((current) =>
          current ? { ...current, accessToken: change.accessToken } : current,
        );
      } else {
        setSession(null);
        setAuthScreen('login');
        setAuthError('Your session has expired. Please sign in again.');
      }
    });

    restoreSession()
      .then((restoredSession) => {
        if (active && restoredSession) {
          setSession(restoredSession);
          setActiveMode(initialWorkspace(restoredSession.business));
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setAuthScreen('login');
          setAuthError(
            error instanceof Error
              ? error.message
              : 'Unable to restore your session.',
          );
        }
      })
      .finally(() => {
        if (active) setRestoringSession(false);
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const handleRegistrationSuccess = (newSession: AuthSession) => {
    setSession(newSession);
    setActiveMode(initialWorkspace(newSession.business));
    setAuthError(null);
    setWelcomeNotice(
      `Account created for ${newSession.business.name}. Buying and selling access follows this business's enabled capabilities.`,
    );
  };

  const handleLoginSuccess = (loggedInSession: AuthSession) => {
    setSession(loggedInSession);
    setActiveMode(initialWorkspace(loggedInSession.business));
    setAuthError(null);
    setWelcomeNotice(null);
  };

  const handleSwitchMode = (nextMode: WorkspaceMode) => {
    if (!session) return;
    const allowed =
      nextMode === 'SELLER'
        ? session.business.canSell
        : session.business.canBuy;
    if (allowed) setActiveMode(nextMode);
  };

  const handleUpdateBusiness = (updatedBusiness: BusinessProfile) => {
    setSession((current) =>
      current ? { ...current, business: updatedBusiness } : null,
    );
    if (!updatedBusiness.canBuy && !updatedBusiness.canSell) {
      setActiveMode(null);
      return;
    }
    if (activeMode === null) {
      setActiveMode(initialWorkspace(updatedBusiness));
      return;
    }
    if (activeMode === 'SELLER' && !updatedBusiness.canSell) {
      setActiveMode('BUYER');
    } else if (activeMode === 'BUYER' && !updatedBusiness.canBuy) {
      setActiveMode(updatedBusiness.canSell ? 'SELLER' : null);
    }
  };

  const handleSignOut = async () => {
    try {
      await logout();
      setAuthError(null);
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? `This tab was signed out, but the server could not confirm logout: ${error.message}`
          : 'This tab was signed out, but the server could not confirm logout.',
      );
    } finally {
      setSession(null);
      setWelcomeNotice(null);
      setAuthScreen('login');
      setActiveMode(null);
    }
  };

  if (restoringSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-on-surface">
        <p className="font-body text-[14px]">Restoring your session...</p>
      </div>
    );
  }

  if (!session) {
    if (authScreen === 'login') {
      return (
        <LoginView
          initialError={authError}
          onSuccess={handleLoginSuccess}
          onNavigateRegister={() => {
            setAuthError(null);
            setAuthScreen('register');
          }}
        />
      );
    }
    return (
      <RegisterView
        onSuccess={handleRegistrationSuccess}
        onNavigateLogin={() => {
          setAuthError(null);
          setAuthScreen('login');
        }}
      />
    );
  }

  if (activeMode === null) {
    return (
      <CapabilityOnboarding
        session={session}
        onUpdateBusiness={handleUpdateBusiness}
        onSignOut={handleSignOut}
      />
    );
  }

  if (activeMode === 'SELLER') {
    return (
      <SellerWorkspace
        session={session}
        welcomeNotice={welcomeNotice}
        onDismissNotice={() => setWelcomeNotice(null)}
        onSwitchMode={handleSwitchMode}
        onUpdateBusiness={handleUpdateBusiness}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <BuyerWorkspace
      session={session}
      welcomeNotice={welcomeNotice}
      onDismissNotice={() => setWelcomeNotice(null)}
      onSwitchMode={handleSwitchMode}
      onUpdateBusiness={handleUpdateBusiness}
      onSignOut={handleSignOut}
    />
  );
}
