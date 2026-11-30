import { ActivityIndicator, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import ImageBackground from '../components/ImageBackground';

const appIcon = require('../../assets/electricity_app_icon.webp');

export default function SplashScreen() {
  return (
    <View className="flex-1 items-center justify-center bg-ink">
      <StatusBar style="light" />
      <View className="items-center px-8">
        <ImageBackground
          source={appIcon}
          resizeMode="contain"
          className="mb-7 h-44 w-44"
        />
        <Text className="text-center text-[28px] font-bold text-white">Electricity Management</Text>
        <Text className="mt-2 text-center text-base text-mist">Field assets and inspections</Text>
      </View>
      <ActivityIndicator color="#F5C542" size="small" className="absolute bottom-14" />
    </View>
  );
}
