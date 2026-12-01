import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { getFrequentVisits, getRepairList } from '../services/reportService';

const CONDITION_WORDS = {
  GOOD: 'Good',
  FAIR: 'Fair',
  POOR: 'Poor',
  CRITICAL: 'Needs repair',
};

function conditionText(score, band) {
  const word = CONDITION_WORDS[band] || band;
  return word ? `${score} out of 10 · ${word}` : `${score} out of 10`;
}

export default function ReportsScreen() {
  const [repairs, setRepairs] = useState([]);
  const [frequent, setFrequent] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [repairRows, frequentRows] = await Promise.all([
        getRepairList(),
        getFrequentVisits(),
      ]);
      setRepairs(repairRows);
      setFrequent(frequentRows);
    } catch (err) {
      setError(err.message || 'Could not load reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <ScrollView className="flex-1 bg-ink" contentContainerClassName="p-5">
      <Text className="mb-4 text-2xl font-bold text-white">Reports</Text>
      {loading ? <ActivityIndicator color="#F5C542" /> : null}
      {error ? <Text className="mb-3 text-blush">{error}</Text> : null}

      <Text className="mb-2 text-lg font-bold text-white">Needs repair</Text>
      {repairs.length === 0 && !loading ? <Text className="mb-4 text-mist">None.</Text> : null}
      {repairs.map((item) => (
        <View key={item.asset_id} className="mb-2 rounded-xl bg-panel p-3">
          <Text className="font-bold text-white">{item.name}</Text>
          <Text className="text-mist">{item.asset_id} · {item.asset_type}</Text>
          <Text className="text-gold">
            {conditionText(item.latest_condition_score, item.latest_condition_band)}
          </Text>
        </View>
      ))}

      <Text className="mb-2 mt-4 text-lg font-bold text-white">Visited most often</Text>
      {frequent.map((item) => (
        <View key={item.asset_id} className="mb-2 rounded-xl bg-panel p-3">
          <Text className="font-bold text-white">{item.name}</Text>
          <Text className="text-mist">{item.asset_id} · {item.visit_count} checks</Text>
        </View>
      ))}
    </ScrollView>
  );
}
