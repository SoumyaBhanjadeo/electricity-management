import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

export default function SplashScreen() {
  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={styles.content}>
        <View style={styles.mark}>
          <Text style={styles.bolt}>⚡</Text>
        </View>
        <Text style={styles.title}>Electricity Management</Text>
        <Text style={styles.subtitle}>Field assets and inspections</Text>
      </View>
      <ActivityIndicator color="#F5C542" size="small" style={styles.loader} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0E2A47',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  mark: {
    width: 88,
    height: 88,
    borderRadius: 22,
    backgroundColor: '#16385F',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  bolt: {
    fontSize: 42,
    lineHeight: 50,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 8,
    color: '#B7C7D9',
    fontSize: 16,
    textAlign: 'center',
  },
  loader: {
    position: 'absolute',
    bottom: 56,
  },
});
