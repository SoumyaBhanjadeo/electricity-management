import { Pressable, Text, View } from 'react-native';

const TABS = [
  { key: 'home', label: 'Home' },
  { key: 'assets', label: 'Assets' },
  { key: 'map', label: 'Map' },
];

export default function BottomNav({ active, onChange }) {
  return (
    <View className="flex-row border-t border-panel bg-ink py-2.5">
      {TABS.map((tab) => {
        const selected = tab.key === active;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onChange(tab.key)}
            className="min-h-11 flex-1 items-center justify-center"
          >
            <Text className={`text-sm font-semibold ${selected ? 'text-gold' : 'text-slate'}`}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
