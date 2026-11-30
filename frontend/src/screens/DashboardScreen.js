import { useState } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { cssInterop } from 'nativewind';
import Header from '../components/Header';
import BottomNav from '../components/BottomNav';
import HomeScreen from './HomeScreen';
import EquipmentListScreen from './EquipmentListScreen';
import AddEquipmentScreen from './AddEquipmentScreen';
import EquipmentDetailScreen from './EquipmentDetailScreen';
import ReportsScreen from './ReportsScreen';
import MapScreen from './MapScreen';
import CreateSurveyorScreen from './CreateSurveyorScreen';

cssInterop(SafeAreaView, { className: 'style' });

export default function DashboardScreen({ session, onSignOut }) {
  const isAdmin = session.role === 'admin';
  const [tab, setTab] = useState('home');
  const [openAssetId, setOpenAssetId] = useState(null);
  const [addingEquipment, setAddingEquipment] = useState(false);

  const tabs = [
    { key: 'home', label: 'Home' },
    { key: 'equipment', label: 'Equipment' },
    { key: 'reports', label: 'Reports' },
    { key: 'map', label: 'Map' },
  ];
  if (isAdmin) {
    tabs.push({ key: 'surveyors', label: 'Surveyors' });
  }

  function changeTab(next) {
    setTab(next);
    setOpenAssetId(null);
    setAddingEquipment(false);
  }

  let body = <HomeScreen session={session} />;
  if (tab === 'equipment' && addingEquipment) {
    body = (
      <AddEquipmentScreen
        surveyorName={session.username}
        onCancel={() => setAddingEquipment(false)}
        onCreated={(assetId) => {
          setAddingEquipment(false);
          setOpenAssetId(assetId);
        }}
      />
    );
  } else if (tab === 'equipment' && openAssetId) {
    body = (
      <EquipmentDetailScreen
        assetId={openAssetId}
        isAdmin={isAdmin}
        surveyorName={session.username}
        onBack={() => setOpenAssetId(null)}
        onDeleted={() => setOpenAssetId(null)}
      />
    );
  } else if (tab === 'equipment') {
    body = (
      <EquipmentListScreen
        onOpen={setOpenAssetId}
        onAdd={() => setAddingEquipment(true)}
      />
    );
  } else if (tab === 'reports') {
    body = <ReportsScreen />;
  } else if (tab === 'map') {
    body = <MapScreen />;
  } else if (tab === 'surveyors' && isAdmin) {
    body = <CreateSurveyorScreen />;
  }

  return (
    <SafeAreaView className="flex-1 bg-ink" edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <Header username={session.username} onSignOut={onSignOut} />
      <View className="flex-1">{body}</View>
      <BottomNav tabs={tabs} active={tab} onChange={changeTab} />
    </SafeAreaView>
  );
}
