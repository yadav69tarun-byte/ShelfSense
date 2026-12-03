import { useState } from 'react';
import { switchAccountMode } from './api';
import { BuyerWorkspace } from './components/BuyerWorkspace';
import { LoginView } from './components/LoginView';
import { RegisterView } from './components/RegisterView';
import { SellerWorkspace } from './components/SellerWorkspace';
import type { AccountRole, AuthSession, BusinessProfile } from './types';

type AuthScreen = 'register' | 'login';

export default function App() {
  const [authScreen, setAuthScreen] = useState<AuthScreen>('register');
  const [session, setSession] = useState<AuthSession | null>(null);
  const [welcomeNotice, setWelcomeNotice] = useState<string | null>(null);
  const [switchingMode, setSwitchingMode] = useState(false);

  const handleRegistrationSuccess = (newSession: AuthSession) => {
    setSession(newSession);
    setWelcomeNotice(
      `Account created for ${newSession.business.name}. You can switch between Seller and Buyer modes anytime in the sidebar.`,
    );
  };

  const handleLoginSuccess = (loggedInSession: AuthSession) => {
    setSession(loggedInSession);
    setWelcomeNotice(null);
  };

  const handleSwitchMode = async (nextMode: AccountRole) => {
    if (!session || session.user.role === nextMode || switchingMode) return;
    setSwitchingMode(true);
    try {
      const res = await switchAccountMode(session.token, nextMode);
      setSession((prev) =>
        prev
          ? {
              ...prev,
              user: res.user,
            }
          : null,
      );
      setWelcomeNotice(null);
    } catch {
      // Fallback to local state transition if offline
      setSession((prev) =>
        prev
          ? {
              ...prev,
              user: { ...prev.user, role: nextMode },
            }
          : null,
      );
    } finally {
      setSwitchingMode(false);
    }
  };

  const handleUpdateBusiness = (updatedBusiness: BusinessProfile) => {
    setSession((prev) =>
      prev
        ? {
            ...prev,
            business: updatedBusiness,
          }
        : null,
    );
  };

  const handleSignOut = () => {
    setSession(null);
    setWelcomeNotice(null);
    setAuthScreen('login');
  };

  if (!session) {
    if (authScreen === 'login') {
      return (
        <LoginView
          onSuccess={handleLoginSuccess}
          onNavigateRegister={() => setAuthScreen('register')}
        />
      );
    }
    return (
      <RegisterView
        onSuccess={handleRegistrationSuccess}
        onNavigateLogin={() => setAuthScreen('login')}
      />
    );
  }

  if (session.user.role === 'SELLER') {
    return (
      <SellerWorkspace
        session={session}
        welcomeNotice={welcomeNotice}
        onDismissNotice={() => setWelcomeNotice(null)}
        onSwitchMode={handleSwitchMode}
        switchingMode={switchingMode}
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
      switchingMode={switchingMode}
      onUpdateBusiness={handleUpdateBusiness}
      onSignOut={handleSignOut}
    />
  );
}
