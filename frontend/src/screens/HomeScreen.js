import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { getSummaryReport } from '../services/reportService';

export default function HomeScreen({ session }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setReport(await getSummaryReport());
    } catch (err) {
      setError(err.message || 'Could not load the summary.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <ScrollView className="flex-1 bg-ink" contentContainerClassName="p-5">
      <Text className="text-2xl font-bold text-white">Home</Text>
      <Text className="mt-1 capitalize text-gold">{session.role}</Text>
      {loading ? <ActivityIndicator className="mt-8" color="#F5C542" /> : null}
      {error ? <Text className="mt-4 text-blush">{error}</Text> : null}
      {report ? (
        <View className="mt-6">
          <View className="mb-3 rounded-xl bg-panel p-4">
            <Text className="text-mist">Equipment</Text>
            <Text className="mt-1 text-3xl font-bold text-white">{report.total_assets}</Text>
          </View>
          <View className="mb-3 rounded-xl bg-panel p-4">
            <Text className="text-mist">Inspections</Text>
            <Text className="mt-1 text-3xl font-bold text-white">{report.total_visits}</Text>
          </View>
          {(report.by_asset_type || []).map((row) => (
            <View key={row.asset_type} className="mb-3 rounded-xl bg-panel p-4">
              <Text className="text-base font-bold capitalize text-white">{row.asset_type}</Text>
              <Text className="mt-1 text-mist">Surveyed: {row.total_surveyed}</Text>
              <Text className="text-mist">Average condition: {row.average_condition_score}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}
