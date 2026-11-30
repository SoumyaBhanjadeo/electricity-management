import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { deleteEquipment, getEquipment } from '../services/equipmentService';
import { addInspection, listInspections } from '../services/inspectionService';

export default function EquipmentDetailScreen({ assetId, isAdmin, surveyorName, onBack, onDeleted }) {
  const [equipment, setEquipment] = useState(null);
  const [inspections, setInspections] = useState([]);
  const [surveyedOn, setSurveyedOn] = useState(new Date().toISOString().slice(0, 10));
  const [conditionScore, setConditionScore] = useState('7');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [record, history] = await Promise.all([
        getEquipment(assetId),
        listInspections(assetId),
      ]);
      setEquipment(record);
      setInspections(history);
    } catch (err) {
      setError(err.message || 'Could not load this equipment.');
    } finally {
      setLoading(false);
    }
  }, [assetId]);

  useEffect(() => {
    load();
  }, [load]);

  async function onAddInspection() {
    setSaving(true);
    setError('');
    try {
      await addInspection(assetId, {
        surveyed_on: surveyedOn,
        surveyor: surveyorName,
        condition_score: Number(conditionScore),
      });
      await load();
    } catch (err) {
      setError(err.message || 'Could not add the inspection.');
    } finally {
      setSaving(false);
    }
  }

  function onDelete() {
    Alert.alert(
      'Delete equipment',
      `Delete ${assetId} and its inspections?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteEquipment(assetId);
              onDeleted();
            } catch (err) {
              setError(err.message || 'Could not delete this equipment.');
            }
          },
        },
      ],
    );
  }

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-ink">
        <ActivityIndicator color="#F5C542" />
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-ink" contentContainerClassName="p-5">
      <Pressable onPress={onBack}>
        <Text className="mb-3 text-gold">Back</Text>
      </Pressable>
      {equipment ? (
        <View className="mb-4 rounded-xl bg-panel p-4">
          <Text className="text-xl font-bold text-white">{equipment.name}</Text>
          <Text className="mt-1 text-mist">{equipment.asset_id}</Text>
          <Text className="mt-1 capitalize text-white">{equipment.asset_type} · {equipment.status}</Text>
          <Text className="mt-1 text-mist">
            {equipment.latitude}, {equipment.longitude}
          </Text>
          <Text className="mt-1 text-gold">
            Condition {equipment.condition_score ?? '—'} {equipment.condition_band || ''}
          </Text>
        </View>
      ) : null}

      <Text className="mb-2 text-lg font-bold text-white">Inspections</Text>
      {inspections.length === 0 ? <Text className="mb-3 text-mist">No inspections yet.</Text> : null}
      {inspections.map((visit) => (
        <View key={visit.id} className="mb-2 rounded-xl bg-panel p-3">
          <Text className="text-white">{visit.surveyed_on}</Text>
          <Text className="text-mist">{visit.surveyor}</Text>
          <Text className="text-gold">
            {visit.condition_score} · {visit.condition_band}
          </Text>
        </View>
      ))}

      <Text className="mb-2 mt-4 text-lg font-bold text-white">Add inspection</Text>
      <TextInput
        value={surveyedOn}
        onChangeText={setSurveyedOn}
        placeholder="2026-09-01"
        placeholderTextColor="#8A8A8A"
        className="mb-3 rounded-xl bg-panel px-3.5 py-3 text-white"
      />
      <TextInput
        value={conditionScore}
        onChangeText={setConditionScore}
        placeholder="Score 0-10"
        placeholderTextColor="#8A8A8A"
        keyboardType="number-pad"
        className="mb-3 rounded-xl bg-panel px-3.5 py-3 text-white"
      />
      {error ? <Text className="mb-3 text-blush">{error}</Text> : null}
      <Pressable
        onPress={onAddInspection}
        disabled={saving}
        className="min-h-12 items-center justify-center rounded-xl bg-gold"
      >
        {saving ? <ActivityIndicator color="#1A1A1A" /> : <Text className="font-bold text-ink">Save inspection</Text>}
      </Pressable>

      {isAdmin ? (
        <Pressable onPress={onDelete} className="mt-4 min-h-12 items-center justify-center rounded-xl border border-blush">
          <Text className="font-bold text-blush">Delete equipment</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}
