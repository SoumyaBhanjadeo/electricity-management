import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { createSurveyor } from '../services/auth';

export default function CreateSurveyorScreen() {
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function onCreate() {
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const user = await createSurveyor({ email, username, password });
      setMessage(`${user.username} can now sign in as a surveyor.`);
      setEmail('');
      setUsername('');
      setPassword('');
    } catch (err) {
      setError(err.message || 'Could not create the surveyor.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView className="flex-1 bg-ink" contentContainerClassName="p-5">
      <Text className="text-2xl font-bold text-white">Surveyors</Text>
      <Text className="mb-4 mt-1 text-mist">Create a surveyor. This account cannot delete equipment.</Text>
      <Field label="Email" value={email} onChangeText={setEmail} placeholder="surveyor@example.com" />
      <Field label="Username" value={username} onChangeText={setUsername} placeholder="ravi" />
      <Field label="Password" value={password} onChangeText={setPassword} placeholder="Password" secure />
      {error ? <Text className="mb-3 text-blush">{error}</Text> : null}
      {message ? <Text className="mb-3 text-gold">{message}</Text> : null}
      <Pressable
        onPress={onCreate}
        disabled={saving}
        className="min-h-12 items-center justify-center rounded-xl bg-gold"
      >
        {saving ? <ActivityIndicator color="#1A1A1A" /> : <Text className="font-bold text-ink">Create surveyor</Text>}
      </Pressable>
    </ScrollView>
  );
}

function Field({ label, value, onChangeText, placeholder, secure }) {
  return (
    <View className="mb-3">
      <Text className="mb-2 text-sm text-line">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#8A8A8A"
        autoCapitalize="none"
        secureTextEntry={secure}
        className="rounded-xl bg-panel px-3.5 py-3 text-white"
      />
    </View>
  );
}
