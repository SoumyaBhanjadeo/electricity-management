import { useState } from 'react';
import { Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { cssInterop } from 'nativewind';
import Header from '../components/Header';
import BottomNav from '../components/BottomNav';

cssInterop(SafeAreaView, { className: 'style' });

export default function DashboardScreen({ session, onSignOut }) {
  const [tab, setTab] = useState('home');

  return (
    <SafeAreaView className="flex-1 bg-foam" edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <Header username={session.username} onSignOut={onSignOut} />
      <View className="flex-1">
        {tab === 'home' ? (
          <View className="flex-1 items-center justify-center p-6">
            <Text className="text-[28px] font-bold text-white">Signed in</Text>
            <Text className="mt-4 text-xl text-white">{session.username}</Text>
            <Text className="mt-1 text-base capitalize text-gold">{session.role}</Text>
          </View>
        ) : null}
        {tab === 'assets' ? (
          <View className="flex-1 items-center justify-center p-6">
            <Text className="text-[28px] font-bold text-white">Assets</Text>
            <Text className="mt-2 text-center text-base text-mist">
              Field equipment from the survey records.
            </Text>
          </View>
        ) : null}
        {tab === 'map' ? (
          <View className="flex-1 items-center justify-center p-6">
            <Text className="text-[28px] font-bold text-white">Map</Text>
            <Text className="mt-2 text-center text-base text-mist">
              Equipment locations for the current survey.
            </Text>
          </View>
        ) : null}
      </View>
      <BottomNav active={tab} onChange={setTab} />
    </SafeAreaView>
  );
}
