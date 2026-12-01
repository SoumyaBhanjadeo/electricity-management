import { useState } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { cssInterop } from 'nativewind';
import Header from '../components/Header';
import BottomNav from '../components/BottomNav';
import HomeScreen from './HomeScreen';
import EquipmentListScreen from './EquipmentListScreen';
import EquipmentFormScreen from './EquipmentFormScreen';
import EquipmentDetailScreen from './EquipmentDetailScreen';
import ReportsScreen from './ReportsScreen';
import MapScreen from './MapScreen';
import CreateSurveyorScreen from './CreateSurveyorScreen';
import ProfileScreen from './ProfileScreen';

cssInterop(SafeAreaView, { className: 'style' });

export default function DashboardScreen({ session, onSignOut }) {
  const isAdmin = session.role === 'admin';
  const [tab, setTab] = useState('home');
  const [openAssetId, setOpenAssetId] = useState(null);
  const [formMode, setFormMode] = useState(null);
  const [editingEquipment, setEditingEquipment] = useState(null);
  const [captureLocation, setCaptureLocation] = useState(null);
  const [openedFromMap, setOpenedFromMap] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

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
    setFormMode(null);
    setEditingEquipment(null);
    setCaptureLocation(null);
    setOpenedFromMap(false);
    setProfileOpen(false);
  }

  function openMapRecord(assetId) {
    setProfileOpen(false);
    setFormMode(null);
    setEditingEquipment(null);
    setCaptureLocation(null);
    setOpenedFromMap(true);
    setOpenAssetId(assetId);
    setTab('equipment');
  }

  function startMapCapture(point) {
    setProfileOpen(false);
    setEditingEquipment(null);
    setOpenAssetId(null);
    setCaptureLocation(point);
    setFormMode('add');
    setOpenedFromMap(true);
    setTab('equipment');
  }

  function goBack() {
    if (formMode === 'edit') {
      setFormMode(null);
      setEditingEquipment(null);
      return;
    }
    if (formMode) {
      setFormMode(null);
      setCaptureLocation(null);
      if (openedFromMap) {
        setOpenedFromMap(false);
        setTab('map');
      }
      return;
    }
    setOpenAssetId(null);
    if (openedFromMap) {
      setOpenedFromMap(false);
      setTab('map');
    }
  }

  let body = <HomeScreen session={session} />;
  if (profileOpen) {
    body = <ProfileScreen session={session} onSignOut={onSignOut} />;
  } else if (tab === 'equipment' && formMode) {
    body = (
      <EquipmentFormScreen
        equipment={formMode === 'edit' ? editingEquipment : null}
        location={formMode === 'add' ? captureLocation : null}
        surveyorName={session.username}
        onSaved={(assetId) => {
          setFormMode(null);
          setEditingEquipment(null);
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
        onEdit={(record) => {
          setEditingEquipment(record);
          setFormMode('edit');
        }}
        onDeleted={() => {
          setOpenAssetId(null);
          if (openedFromMap) {
            setOpenedFromMap(false);
            setTab('map');
          }
        }}
      />
    );
  } else if (tab === 'equipment') {
    body = (
      <EquipmentListScreen
        canUpload={isAdmin}
        onOpen={setOpenAssetId}
        onAdd={() => {
          setEditingEquipment(null);
          setCaptureLocation(null);
          setOpenedFromMap(false);
          setFormMode('add');
        }}
      />
    );
  } else if (tab === 'reports') {
    body = <ReportsScreen />;
  } else if (tab === 'map') {
    body = <MapScreen onOpenRecord={openMapRecord} onStartCapture={startMapCapture} />;
  } else if (tab === 'surveyors' && isAdmin) {
    body = <CreateSurveyorScreen />;
  }

  return (
    <SafeAreaView className="flex-1 bg-ink" edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <Header
        username={session.username}
        onOpenProfile={() => setProfileOpen(true)}
        title={
          profileOpen
            ? undefined
            : formMode === 'edit'
              ? 'Edit equipment'
              : formMode === 'add'
                ? 'Add equipment'
                : tab === 'equipment' && openAssetId
                  ? 'Equipment'
                  : undefined
        }
        onBack={
          profileOpen
            ? () => setProfileOpen(false)
            : formMode || (tab === 'equipment' && openAssetId)
              ? goBack
              : undefined
        }
      />
      <View className="flex-1">{body}</View>
      <BottomNav tabs={tabs} active={tab} onChange={changeTab} />
    </SafeAreaView>
  );
}
