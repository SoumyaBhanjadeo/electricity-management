import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import './global.css';
import SplashScreen from './src/screens/SplashScreen';
import LoginScreen from './src/screens/LoginScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import { getSession, logout } from './src/services/auth';

export default function App() {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      const saved = await getSession();
      if (!active) {
        return;
      }
      setSession(saved);
      setReady(true);
    }, 1200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  let screen = <SplashScreen />;
  if (ready && !session) {
    screen = <LoginScreen onSuccess={setSession} />;
  }
  if (ready && session) {
    screen = (
      <DashboardScreen
        session={session}
        onSignOut={async () => {
          await logout();
          setSession(null);
        }}
      />
    );
  }

  return <SafeAreaProvider>{screen}</SafeAreaProvider>;
}
