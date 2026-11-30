import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const ICONS = {
  home: 'home',
  equipment: 'flash',
  reports: 'bar-chart',
  map: 'map',
  surveyors: 'people',
};

export default function BottomNav({ tabs, active, onChange }) {
  return (
    <View className="flex-row border-t border-panel bg-ink py-2">
      {tabs.map((tab) => {
        const selected = tab.key === active;
        const name = ICONS[tab.key] || 'ellipse';
        return (
          <Pressable
            key={tab.key}
            onPress={() => onChange(tab.key)}
            accessibilityRole="button"
            accessibilityLabel={tab.label}
            className="min-h-11 flex-1 items-center justify-center"
          >
            <Ionicons
              name={selected ? name : `${name}-outline`}
              size={24}
              color={selected ? '#F5C542' : '#8A8A8A'}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
