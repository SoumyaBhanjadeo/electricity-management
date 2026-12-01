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
import { deleteEquipment } from '../services/equipmentService';
import { getAsset, listLocalInspections } from '../db/database';
import { queueCheck } from '../sync/syncEngine';

const CONDITION_WORDS = {
  GOOD: 'Good',
  FAIR: 'Fair',
  POOR: 'Poor',
  CRITICAL: 'Needs repair',
};

function conditionText(score, band) {
  if (score == null) {
    return 'Not checked yet';
  }
  const word = CONDITION_WORDS[band] || band;
  return word ? `${score} out of 10 · ${word}` : `${score} out of 10`;
}

export default function EquipmentDetailScreen({ assetId, isAdmin, surveyorName, onEdit, onDeleted }) {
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
        getAsset(assetId),
        listLocalInspections(assetId),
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
      await queueCheck(assetId, {
        surveyed_on: surveyedOn,
        surveyor: surveyorName,
        condition_score: Number(conditionScore),
      });
      await load();
    } catch (err) {
      setError(err.message || 'Could not save this check.');
    } finally {
      setSaving(false);
    }
  }

  function onDelete() {
    Alert.alert(
      'Delete equipment',
      `Delete ${assetId} and every check recorded for it?`,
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
      {equipment ? (
        <View className="mb-4 rounded-xl bg-panel p-4">
          <Text className="text-xl font-bold text-white">{equipment.name}</Text>
          <Text className="mt-1 text-mist">{equipment.asset_id}</Text>
          <Text className="mt-1 capitalize text-white">{equipment.asset_type} · {equipment.status}</Text>
          <Text className="mt-1 text-mist">
            {equipment.latitude}, {equipment.longitude}
          </Text>
          <Text className="mt-1 text-gold">
            Latest condition: {conditionText(equipment.condition_score, equipment.condition_band)}
          </Text>
          <Pressable
            onPress={() => onEdit(equipment)}
            className="mt-4 items-center rounded-lg border border-gold py-2.5"
          >
            <Text className="font-bold text-gold">Edit</Text>
          </Pressable>
        </View>
      ) : null}

      <Text className="mb-1 text-lg font-bold text-white">Earlier checks</Text>
      <Text className="mb-3 text-mist">
        Each card is one visit. It shows the day it was checked, who checked it, and the condition score.
      </Text>
      {inspections.length === 0 ? <Text className="mb-3 text-mist">No one has checked this equipment yet.</Text> : null}
      {inspections.map((visit) => (
        <View key={visit.id} className="mb-2 rounded-xl bg-panel p-3">
          <Text className="text-white">Checked on {visit.surveyed_on}</Text>
          <Text className="mt-1 text-mist">By {visit.surveyor}</Text>
          <Text className="mt-1 text-gold">{conditionText(visit.condition_score, visit.condition_band)}</Text>
        </View>
      ))}

      <Text className="mb-1 mt-4 text-lg font-bold text-white">Record a new check</Text>
      <Text className="mb-3 text-mist">
        After you look at this equipment, enter the date and a score from 0 (very bad) to 10 (excellent).
      </Text>
      <Text className="mb-2 text-sm text-line">Date checked</Text>
      <TextInput
        value={surveyedOn}
        onChangeText={setSurveyedOn}
        placeholder="2026-09-01"
        placeholderTextColor="#8A8A8A"
        className="mb-3 rounded-xl bg-panel px-3.5 py-3 text-white"
      />
      <Text className="mb-2 text-sm text-line">Condition score (0-10)</Text>
      <TextInput
        value={conditionScore}
        onChangeText={setConditionScore}
        placeholder="8"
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
        {saving ? <ActivityIndicator color="#1A1A1A" /> : <Text className="font-bold text-ink">Save this check</Text>}
      </Pressable>

      {isAdmin ? (
        <Pressable onPress={onDelete} className="mt-4 min-h-12 items-center justify-center rounded-xl border border-blush">
          <Text className="font-bold text-blush">Delete equipment</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}
