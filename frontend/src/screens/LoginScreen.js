import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import ImageBackground from '../components/ImageBackground';
import { login } from '../services/auth';

const appIcon = require('../../assets/electricity_app_icon.webp');

export default function LoginScreen({ onSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit() {
    if (!username.trim() || !password) {
      setError('Enter your username and password.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const session = await login(username, password);
      onSuccess(session);
    } catch (err) {
      setError(err.message || 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 items-center justify-center bg-ink p-6"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
        <StatusBar style="light" />
        <View className="w-full max-w-[420px] rounded-[20px] bg-panel p-6">
          <View className="flex items-center justify-center">
            <ImageBackground
              source={appIcon}
              resizeMode="contain"
              className="mb-2 h-24 w-24"
            />
            <Text className="mb-6 text-xl font-bold text-mist">Electricity Management</Text>
          </View>

          <Text className="mb-2 text-sm text-line">Username</Text>
          <TextInput
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!submitting}
            className="mb-4 rounded-xl bg-ink px-3.5 py-3 text-base text-white"
            placeholder="Enter your username"
            placeholderTextColor="#8A8A8A"
          />

          <Text className="mb-2 text-sm text-line">Password</Text>
          <View className="mb-4 flex-row items-center rounded-xl bg-ink">
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!passwordVisible}
              editable={!submitting}
              className="flex-1 px-3.5 py-3 text-base text-white"
              placeholder="Enter your password"
              placeholderTextColor="#8A8A8A"
              onSubmitEditing={onSubmit}
            />
            <Pressable
              onPress={() => setPasswordVisible((shown) => !shown)}
              disabled={submitting}
              accessibilityLabel={passwordVisible ? 'Hide password' : 'Show password'}
              className="px-3 py-3"
            >
              <Ionicons
                name={passwordVisible ? 'eye' : 'eye-off'}
                size={16}
                color={passwordVisible ? '#F5C542' : '#C4C4C4'}
              />
            </Pressable>
          </View>

          {error ? <Text className="mb-3 text-sm text-blush">{error}</Text> : null}

          <Pressable
            onPress={onSubmit}
            disabled={submitting}
            className={`mt-1 min-h-12 items-center justify-center rounded-xl bg-gold ${submitting ? 'opacity-70' : ''}`}
          >
            {submitting ? (
              <ActivityIndicator color="#1A1A1A" />
            ) : (
              <Text className="text-base font-bold text-ink">Sign in</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
  );
}
