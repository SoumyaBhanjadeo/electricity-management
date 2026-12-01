import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { uploadEquipmentSheet } from '../services/uploadService';

const SHEET_TYPES = [
  'text/csv',
  'text/comma-separated-values',
  'application/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

function isSheet(name) {
  const lower = (name || '').toLowerCase();
  return lower.endsWith('.csv') || lower.endsWith('.xlsx');
}

function RowCard({ title, detail, note, noteClass }) {
  return (
    <View className="mb-2 rounded-lg bg-ink px-3 py-3">
      <Text className="text-base font-bold text-white">{title}</Text>
      {detail ? <Text className="mt-1 text-mist">{detail}</Text> : null}
      {note ? <Text className={`mt-1 ${noteClass}`}>{note}</Text> : null}
    </View>
  );
}

export default function EquipmentUpload({ onUploaded }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function chooseFile() {
    setError('');
    const picked = await DocumentPicker.getDocumentAsync({
      type: SHEET_TYPES,
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (picked.canceled || !picked.assets || !picked.assets[0]) {
      return;
    }
    const asset = picked.assets[0];
    if (!isSheet(asset.name)) {
      setError('Choose a .csv or .xlsx file.');
      return;
    }

    setBusy(true);
    try {
      const report = await uploadEquipmentSheet(asset);
      setResult(report);
      if (report.rows_accepted > 0 && onUploaded) {
        onUploaded();
      }
    } catch (err) {
      setResult(null);
      setError(err.message || 'The sheet could not be uploaded.');
    } finally {
      setBusy(false);
    }
  }

  const accepted = result?.accepted || [];
  const rejected = result?.rejected || [];

  return (
    <View className="mb-4 rounded-xl bg-panel p-4">
      <Text className="text-base font-bold text-white">Upload equipment</Text>
      <Text className="mt-1 text-mist">
        Use a CSV or Excel sheet. The first row must name the columns: asset id, name, type, latitude, longitude, elevation, survey date, surveyor, status, condition score, and attributes.
      </Text>
      <Pressable
        onPress={chooseFile}
        disabled={busy}
        className="mt-3 flex-row items-center justify-center rounded-lg bg-gold py-3"
      >
        {busy ? (
          <ActivityIndicator color="#1A1A1A" />
        ) : (
          <>
            <Ionicons name="cloud-upload-outline" size={18} color="#1A1A1A" />
            <Text className="ml-2 font-bold text-ink">Choose file</Text>
          </>
        )}
      </Pressable>
      {error ? <Text className="mt-3 text-blush">{error}</Text> : null}
      {result ? (
        <View className="mt-4">
          <Text className="text-white">
            {result.rows_read} rows read · {result.rows_accepted} saved · {result.rows_rejected} rejected
          </Text>
          <Text className="mb-2 mt-4 text-sm font-bold uppercase tracking-wide text-gold">
            Saved
          </Text>
          {accepted.length === 0 ? (
            <Text className="text-mist">Nothing was saved.</Text>
          ) : (
            accepted.map((item) => (
              <RowCard
                key={`saved-${item.asset_id}`}
                title={item.name}
                detail={`${item.asset_id} · ${item.asset_type} · ${item.status}`}
                note={`${item.surveyor} · ${item.surveyed_on} · score ${item.condition_score}`}
                noteClass="text-gold"
              />
            ))
          )}
          <Text className="mb-2 mt-4 text-sm font-bold uppercase tracking-wide text-blush">
            Rejected
          </Text>
          {rejected.length === 0 ? (
            <Text className="text-mist">Nothing was rejected.</Text>
          ) : (
            rejected.map((item, index) => (
              <RowCard
                key={`rejected-${item.asset_id || 'row'}-${index}`}
                title={item.name || item.asset_id || 'Row'}
                detail={[item.asset_id, item.asset_type].filter(Boolean).join(' · ')}
                note={item.rejection_reason}
                noteClass="text-blush"
              />
            ))
          )}
        </View>
      ) : null}
    </View>
  );
}
