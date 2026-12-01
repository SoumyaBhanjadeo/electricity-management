import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Toast from 'react-native-toast-message';
import { createEquipment, getEquipment, updateEquipment } from '../services/equipmentService';

const ASSET_TYPES = ['pole', 'valve', 'manhole', 'transformer'];
const STATUSES = ['active', 'decommissioned', 'proposed'];
const CODE_PATTERN = /^[A-Z]{2}-\d{4}$/;
const MEASUREMENTS = {
  pole: [
    { key: 'height_m', label: 'Height (m)', placeholder: '11', number: true },
    { key: 'material', label: 'Material', placeholder: 'steel' },
  ],
  transformer: [
    { key: 'rating_kva', label: 'Rating (kVA)', placeholder: '500', number: true },
    { key: 'cooling', label: 'Cooling', placeholder: 'oil' },
  ],
  valve: [
    { key: 'bore_mm', label: 'Bore (mm)', placeholder: '150', number: true },
    { key: 'type', label: 'Valve type', placeholder: 'gate' },
  ],
  manhole: [
    { key: 'depth_m', label: 'Depth (m)', placeholder: '2.5', number: true },
    { key: 'cover_type', label: 'Cover', placeholder: 'cast iron' },
  ],
};

function formatCode(raw) {
  const letters = raw.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2);
  const digits = raw.replace(/[^0-9]/g, '').slice(0, 4);
  if (letters.length < 2) {
    return letters;
  }
  if (!digits && !raw.includes('-')) {
    return letters;
  }
  return `${letters}-${digits}`;
}

function dateText(value) {
  if (!value) {
    return new Date().toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
}

function coordinateText(value) {
  if (value == null || value === '') {
    return '';
  }
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return String(value);
  }
  return String(Math.round(number * 1e6) / 1e6);
}

export default function EquipmentFormScreen({ equipment, surveyorName, onSaved, location }) {
  const editing = Boolean(equipment);
  const [assetId, setAssetId] = useState(equipment?.asset_id || '');
  const [name, setName] = useState(equipment?.name || '');
  const [assetType, setAssetType] = useState(equipment?.asset_type || 'pole');
  const [status, setStatus] = useState(equipment?.status || 'active');
  const [latitude, setLatitude] = useState(coordinateText(equipment?.latitude ?? location?.latitude));
  const [longitude, setLongitude] = useState(coordinateText(equipment?.longitude ?? location?.longitude));
  const [elevation, setElevation] = useState(equipment?.elevation_m == null ? '' : String(equipment.elevation_m));
  const [measurements, setMeasurements] = useState({});
  const [measurementError, setMeasurementError] = useState('');
  const [surveyedOn, setSurveyedOn] = useState(dateText(equipment?.surveyed_on));
  const [conditionScore, setConditionScore] = useState(
    equipment?.condition_score == null ? '' : String(equipment.condition_score),
  );
  const [error, setError] = useState('');
  const [codeError, setCodeError] = useState('');
  const [checkingCode, setCheckingCode] = useState(false);
  const [saving, setSaving] = useState(false);
  const codeCheck = useRef(0);

  function onCodeChange(text) {
    const next = formatCode(text);
    setAssetId(next);
    setCodeError('');
    if (!CODE_PATTERN.test(next)) {
      return;
    }
    const requestId = codeCheck.current + 1;
    codeCheck.current = requestId;
    setCheckingCode(true);
    getEquipment(next)
      .then(() => {
        if (codeCheck.current === requestId) {
          setCodeError('This code is already used. Enter a different one.');
        }
      })
      .catch((err) => {
        if (codeCheck.current !== requestId) {
          return;
        }
        if (!/does not exist/i.test(err.message || '')) {
          setCodeError(err.message || 'Could not check this code.');
        }
      })
      .finally(() => {
        if (codeCheck.current === requestId) {
          setCheckingCode(false);
        }
      });
  }

  async function codeIsFree(code) {
    try {
      await getEquipment(code);
      setCodeError('This code is already used. Enter a different one.');
      return false;
    } catch (err) {
      if (/does not exist/i.test(err.message || '')) {
        setCodeError('');
        return true;
      }
      setCodeError(err.message || 'Could not check this code.');
      return false;
    }
  }

  function formBody() {
    const body = {
      name: name.trim(),
      asset_type: assetType,
      latitude: Number(latitude),
      longitude: Number(longitude),
      status,
      surveyor: editing ? equipment.surveyor || surveyorName : surveyorName,
      surveyed_on: surveyedOn,
      condition_score: Number(conditionScore),
    };
    if (elevation.trim()) {
      body.elevation_m = Number(elevation);
    }
    return body;
  }

  function measurementDetails() {
    const details = {};
    for (const field of MEASUREMENTS[assetType]) {
      const raw = String(measurements[field.key] || '').trim();
      if (!raw) {
        return { error: `Enter the ${field.label.toLowerCase()}.` };
      }
      if (field.number && Number.isNaN(Number(raw))) {
        return { error: `${field.label} must be a number.` };
      }
      details[field.key] = field.number ? Number(raw) : raw;
    }
    return { details };
  }

  async function onSave() {
    setError('');
    const code = assetId.trim().toUpperCase();
    if (!CODE_PATTERN.test(code)) {
      setCodeError('Use two uppercase letters, a hyphen, and four digits. Example: PL-0101.');
      return;
    }
    const attributesForCreate = editing ? null : measurementDetails();
    if (attributesForCreate?.error) {
      setMeasurementError(attributesForCreate.error);
      return;
    }
    setMeasurementError('');
    setSaving(true);
    try {
      if (editing) {
        const updated = await updateEquipment(equipment.asset_id, formBody());
        Toast.show({
          type: 'success',
          text1: 'Equipment updated',
        });
        onSaved(updated.asset_id);
        return;
      }
      const free = await codeIsFree(code);
      if (!free) {
        return;
      }
      const created = await createEquipment({
        asset_id: code,
        ...formBody(),
        attribute_json: attributesForCreate.details,
      });
      Toast.show({
        type: 'success',
        text1: 'Equipment added',
      });
      onSaved(created.asset_id);
    } catch (err) {
      setError(err.message || 'Could not save equipment.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView className="flex-1 bg-ink" contentContainerClassName="p-5">
      <Field
        label="Code"
        value={assetId}
        onChangeText={editing ? undefined : onCodeChange}
        placeholder="PL-0101"
        autoCapitalize="characters"
        maxLength={7}
        editable={!editing}
        hint={
          editing
            ? 'The code cannot be changed.'
            : 'Two uppercase letters, a hyphen, and four digits. Each code should be unique.'
        }
        status={!editing && checkingCode ? 'Checking this code…' : ''}
        error={codeError}
      />
      <Field label="Name" value={name} onChangeText={setName} placeholder="Enter the name of the equipment" />
      <Label>Type</Label>
      <ChoiceRow options={ASSET_TYPES} selected={assetType} onSelect={setAssetType} />
      <Label>Status</Label>
      <ChoiceRow options={STATUSES} selected={status} onSelect={setStatus} />
      {editing
        ? null
        : MEASUREMENTS[assetType].map((field) => (
            <Field
              key={field.key}
              label={field.label}
              value={measurements[field.key] || ''}
              onChangeText={(text) => {
                setMeasurementError('');
                setMeasurements((current) => ({ ...current, [field.key]: text }));
              }}
              placeholder={`Enter the ${field.label.toLowerCase()}`}
              keyboardType={field.number ? 'decimal-pad' : 'default'}
            />
          ))}
      {editing || !measurementError ? null : (
        <Text className="mb-3 text-sm text-blush">{measurementError}</Text>
      )}
      <Field
        label="Elevation (m)"
        value={elevation}
        onChangeText={setElevation}
        placeholder="Enter the elevation of the equipment"
        keyboardType="decimal-pad"
        required={false}
      />
      <Field
        label="Latitude"
        value={latitude}
        onChangeText={setLatitude}
        placeholder="Enter the latitude of the equipment"
        hint={location ? 'Taken from where you held the map.' : undefined}
      />
      <Field label="Longitude" value={longitude} onChangeText={setLongitude} placeholder="Enter the longitude of the equipment" />
      <Field label="Survey date" value={surveyedOn} onChangeText={setSurveyedOn} placeholder="Enter the survey date of the equipment" />
      <Field label="Condition score (0-10)" value={conditionScore} onChangeText={setConditionScore} placeholder="Enter a number between 0 and 10" />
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

function Label({ children, required = true }) {
  return (
    <Text className="mb-2 text-sm text-line">
      {children}
      {required ? <Text className="text-red-500"> *</Text> : null}
    </Text>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  hint,
  status,
  error,
  autoCapitalize = 'none',
  maxLength,
  editable = true,
  keyboardType = 'default',
  required = true,
  multiline = false,
}) {
  return (
    <View className="mb-3">
      <Label required={required}>{label}</Label>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#8A8A8A"
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        maxLength={maxLength}
        editable={editable}
        keyboardType={keyboardType}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        className={`rounded-xl px-3.5 py-3 text-white ${multiline ? 'min-h-24' : ''} ${editable ? 'bg-panel' : 'bg-ink border border-panel'}`}
      />
      {hint ? <Text className="mt-1.5 text-xs text-mist">{hint}</Text> : null}
      {status ? <Text className="mt-1.5 text-sm text-mist">{status}</Text> : null}
      {error ? <Text className="mt-1.5 text-sm text-blush">{error}</Text> : null}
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
