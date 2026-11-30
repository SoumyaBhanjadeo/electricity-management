import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { createEquipment } from '../services/equipmentService';

const ASSET_TYPES = ['pole', 'valve', 'manhole', 'transformer'];
const STATUSES = ['active', 'decommissioned', 'proposed'];

export default function AddEquipmentScreen({ surveyorName, onCancel, onCreated }) {
  const [assetId, setAssetId] = useState('');
  const [name, setName] = useState('');
  const [assetType, setAssetType] = useState('pole');
  const [status, setStatus] = useState('active');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [surveyedOn, setSurveyedOn] = useState(new Date().toISOString().slice(0, 10));
  const [conditionScore, setConditionScore] = useState('8');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function onSave() {
    setError('');
    setSaving(true);
    try {
      const created = await createEquipment({
        asset_id: assetId.trim().toUpperCase(),
        name: name.trim(),
        asset_type: assetType,
        latitude: Number(latitude),
        longitude: Number(longitude),
        status,
        surveyor: surveyorName,
        surveyed_on: surveyedOn,
        condition_score: Number(conditionScore),
      });
      onCreated(created.asset_id);
    } catch (err) {
      setError(err.message || 'Could not save equipment.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView className="flex-1 bg-ink" contentContainerClassName="p-5">
      <Pressable onPress={onCancel}>
        <Text className="mb-3 text-gold">Back</Text>
      </Pressable>
      <Text className="mb-4 text-2xl font-bold text-white">Add equipment</Text>
      <Field label="Code" value={assetId} onChangeText={setAssetId} placeholder="PL-0101" />
      <Field label="Name" value={name} onChangeText={setName} placeholder="Steel pole" />
      <Text className="mb-2 text-sm text-line">Type</Text>
      <ChoiceRow options={ASSET_TYPES} selected={assetType} onSelect={setAssetType} />
      <Text className="mb-2 mt-3 text-sm text-line">Status</Text>
      <ChoiceRow options={STATUSES} selected={status} onSelect={setStatus} />
      <Field label="Latitude" value={latitude} onChangeText={setLatitude} placeholder="20.296" />
      <Field label="Longitude" value={longitude} onChangeText={setLongitude} placeholder="85.824" />
      <Field label="Survey date" value={surveyedOn} onChangeText={setSurveyedOn} placeholder="2026-09-01" />
      <Field label="Condition score (0-10)" value={conditionScore} onChangeText={setConditionScore} placeholder="8" />
      {error ? <Text className="mb-3 text-blush">{error}</Text> : null}
      <Pressable
        onPress={onSave}
        disabled={saving}
        className="min-h-12 items-center justify-center rounded-xl bg-gold"
      >
        {saving ? <ActivityIndicator color="#1A1A1A" /> : <Text className="font-bold text-ink">Save</Text>}
      </Pressable>
    </ScrollView>
  );
}

function Field({ label, value, onChangeText, placeholder }) {
  return (
    <View className="mb-3">
      <Text className="mb-2 text-sm text-line">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#8A8A8A"
        autoCapitalize="none"
        className="rounded-xl bg-panel px-3.5 py-3 text-white"
      />
    </View>
  );
}

function ChoiceRow({ options, selected, onSelect }) {
  return (
    <View className="mb-2 flex-row flex-wrap">
      {options.map((option) => (
        <Pressable
          key={option}
          onPress={() => onSelect(option)}
          className={`mb-2 mr-2 rounded-lg px-3 py-2 ${selected === option ? 'bg-gold' : 'bg-panel'}`}
        >
          <Text className={`capitalize ${selected === option ? 'font-bold text-ink' : 'text-white'}`}>
            {option}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
