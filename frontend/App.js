import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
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

  return (
    <SafeAreaProvider>
      {screen}
      <Toast config={toastConfig} position="top" topOffset={72} />
    </SafeAreaProvider>
  );
}

function SuccessToast({ text1, text2 }) {
  return (
    <View className="mr-4 self-end rounded-xl border-l-4 border-gold bg-panel px-4 py-3">
      <Text className="font-bold text-white">{text1}</Text>
      {text2 ? <Text className="mt-1 text-mist">{text2}</Text> : null}
    </View>
  );
}

const toastConfig = {
  success: SuccessToast,
};
