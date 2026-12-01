import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Asset } from 'expo-asset';
import { Directory, File, Paths } from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getEquipmentLocations } from '../services/mapService';
import { BANDS, buildMapHtml } from '../map/mapPage';

const CACHE_KEY = 'electricity-management.map-places';
const LIBRARY = require('../../assets/map/openlayers.html');
const LIBRARY_CSS = require('../../assets/map/openlayers-css.html');

function placesFrom(collection) {
  return (collection?.features || []).map((feature) => ({
    id: feature.properties?.asset_id || feature.id,
    name: feature.properties?.name || 'Unnamed equipment',
    type: feature.properties?.asset_type || '',
    band: feature.properties?.condition_band || 'UNKNOWN',
    longitude: Number(feature.geometry?.coordinates?.[0]),
    latitude: Number(feature.geometry?.coordinates?.[1]),
  })).filter((place) => Number.isFinite(place.longitude) && Number.isFinite(place.latitude));
}

async function readAsset(moduleId) {
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();
  const uri = asset.localUri || asset.uri;
  const response = await fetch(uri);
  if (!response.ok) {
    throw new Error('Could not read the map library.');
  }
  return response.text();
}

async function prepareMapSource() {
  if (Platform.OS === 'web') {
    const [js, css] = await Promise.all([readAsset(LIBRARY), readAsset(LIBRARY_CSS)]);
    return { html: buildMapHtml({ js, css }) };
  }
  const directory = new Directory(Paths.cache, 'ol-map');
  directory.create({ intermediates: true, idempotent: true });
  await copyAsset(LIBRARY, new File(directory, 'ol.js'));
  await copyAsset(LIBRARY_CSS, new File(directory, 'ol.css'));
  const htmlFile = new File(directory, 'equipment-map.html');
  if (htmlFile.exists) {
    htmlFile.delete();
  }
  htmlFile.create();
  await htmlFile.write(buildMapHtml({}));
  return { uri: htmlFile.uri, allowingReadAccessToURL: directory.uri };
}

async function copyAsset(moduleId, destination) {
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();
  if (!asset.localUri) {
    throw new Error('The map library is not on this phone.');
  }
  const source = new File(asset.localUri);
  if (destination.exists) {
    destination.delete();
  }
  await source.copy(destination);
}

export default function MapScreen({ onOpenRecord, onStartCapture }) {
  const webRef = useRef(null);
  const [places, setPlaces] = useState([]);
  const [serverNote, setServerNote] = useState('');
  const [tileNote, setTileNote] = useState('');
  const [page, setPage] = useState(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);

  const onMessagePayload = useCallback((raw) => {
    let message = null;
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }
    if (!message || typeof message !== 'object') {
      return;
    }
    if (message.type === 'ready') {
      setMapReady(true);
      return;
    }
    if (message.type === 'open' && message.assetId) {
      onOpenRecord(message.assetId);
      return;
    }
    if (message.type === 'capture') {
      onStartCapture({ latitude: message.latitude, longitude: message.longitude });
      return;
    }
    if (message.type === 'basemap') {
      setTileNote('The street map is unavailable. Equipment is still shown.');
      return;
    }
    if (message.type === 'error') {
      setMapFailed(true);
      setServerNote((current) => current || 'The map view stopped. Equipment is listed instead.');
    }
  }, [onOpenRecord, onStartCapture]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      let mapBroken = false;
      try {
        const source = await prepareMapSource();
        if (!cancelled) {
          setPage(source);
        }
      } catch {
        mapBroken = true;
        if (!cancelled) {
          setMapFailed(true);
          setServerNote('The map view could not start. Equipment is listed instead.');
        }
      }
      try {
        const collection = await getEquipmentLocations();
        const next = placesFrom(collection);
        if (cancelled) {
          return;
        }
        setPlaces(next);
        if (!mapBroken) {
          setServerNote('');
        }
        try {
          await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(next));
        } catch {
          // This visit still shows the points. The saved copy is only for a later offline open.
        }
      } catch {
        let saved = null;
        try {
          saved = JSON.parse(await AsyncStorage.getItem(CACHE_KEY));
        } catch {
          saved = null;
        }
        if (cancelled) {
          return;
        }
        if (Array.isArray(saved) && saved.length) {
          setPlaces(saved);
          setServerNote(
            mapBroken
              ? 'The map view could not start. Showing the last saved equipment.'
              : 'Showing the last saved equipment. The server is not reachable.',
          );
        } else {
          setPlaces([]);
          setServerNote(
            mapBroken
              ? 'The map view could not start, and there is no saved equipment yet.'
              : 'The server is not reachable, and there is no saved map yet.',
          );
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      return undefined;
    }
    function onWindowMessage(event) {
      if (typeof event.data === 'string') {
        onMessagePayload(event.data);
      }
    }
    window.addEventListener('message', onWindowMessage);
    return () => window.removeEventListener('message', onWindowMessage);
  }, [onMessagePayload]);

  useEffect(() => {
    if (!mapReady || !webRef.current) {
      return;
    }
    webRef.current.injectJavaScript(`window.showPlaces(${JSON.stringify(places)}); true;`);
  }, [mapReady, places]);

  useEffect(() => {
    if (!page || mapReady || mapFailed) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setMapFailed(true);
      setServerNote((current) => current || 'The map view did not start. Equipment is listed instead.');
    }, 12000);
    return () => clearTimeout(timer);
  }, [page, mapReady, mapFailed]);

  return (
    <View className="flex-1 bg-ink">
      {page && !mapFailed ? (
        <MapCanvas page={page} webRef={webRef} onMessage={onMessagePayload} />
      ) : null}
      {mapFailed ? <PlaceList places={places} /> : null}
      {!mapReady && !mapFailed ? (
        <View className="absolute bottom-0 left-0 right-0 top-0 items-center justify-center bg-ink">
          <ActivityIndicator color="#F5C542" />
        </View>
      ) : null}
      {serverNote ? <Note text={serverNote} /> : null}
      {tileNote ? <Note text={tileNote} top={serverNote ? 56 : 12} /> : null}
      <Legend />
    </View>
  );
}

function MapCanvas({ page, webRef, onMessage }) {
  const hostRef = useRef(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || !page.html || !hostRef.current) {
      return undefined;
    }
    const iframe = document.createElement('iframe');
    iframe.setAttribute('title', 'Equipment map');
    iframe.style.border = '0';
    iframe.style.width = '100%';
    iframe.style.height = '100%';
    iframe.srcdoc = page.html;
    hostRef.current.appendChild(iframe);
    webRef.current = {
      injectJavaScript(code) {
        iframe.contentWindow.eval(code);
      },
    };
    return () => {
      iframe.remove();
      webRef.current = null;
    };
  }, [page, webRef]);

  if (Platform.OS === 'web') {
    return <View ref={hostRef} style={{ flex: 1, backgroundColor: '#1A1A1A' }} />;
  }

  return (
    <WebView
      ref={webRef}
      originWhitelist={['*']}
      source={page.uri ? { uri: page.uri } : { html: page.html }}
      allowingReadAccessToURL={page.allowingReadAccessToURL}
      allowFileAccess
      allowFileAccessFromFileURLs
      allowUniversalAccessFromFileURLs
      javaScriptEnabled
      domStorageEnabled
      cacheEnabled
      bounces={false}
      androidLayerType="hardware"
      setSupportMultipleWindows={false}
      onMessage={(event) => onMessage(event.nativeEvent.data)}
      onError={() => onMessage(JSON.stringify({ type: 'error', message: 'The map view failed to open.' }))}
      style={{ flex: 1, backgroundColor: '#1A1A1A' }}
    />
  );
}

function Note({ text, top = 12 }) {
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', top, left: 64, right: 12 }}
      className="rounded-lg bg-panel px-3 py-2"
    >
      <Text className="text-sm text-white">{text}</Text>
    </View>
  );
}

function Legend() {
  return (
    <View pointerEvents="none" className="absolute bottom-0 left-0 right-0 bg-ink px-4 pb-3 pt-2">
      <Text className="mb-2 text-xs text-mist">Tap a point to open it. Hold empty ground to add equipment.</Text>
      <View className="flex-row flex-wrap">
        {BANDS.map((band) => (
          <View key={band.id} className="mb-1 mr-3 flex-row items-center">
            <View style={{ backgroundColor: band.color }} className="mr-1.5 h-3 w-3 rounded-full" />
            <Text className="text-xs text-white">
              {band.label}{band.detail ? ` ${band.detail}` : ''}
            </Text>
          </View>
        ))}
        <View className="mb-1 flex-row items-center">
          <View className="mr-1.5 h-4 w-4 items-center justify-center rounded-full bg-mist">
            <Text className="text-xs font-bold text-ink">3</Text>
          </View>
          <Text className="text-xs text-white">Several close together. Tap to spread them.</Text>
        </View>
      </View>
    </View>
  );
}

function PlaceList({ places }) {
  return (
    <ScrollView className="flex-1 bg-ink" contentContainerClassName="px-4 pb-36 pt-4">
      {places.length === 0 ? <Text className="text-mist">No equipment to show.</Text> : null}
      {places.map((place) => {
        const band = BANDS.find((item) => item.id === place.band) || BANDS[BANDS.length - 1];
        return (
          <View key={place.id} className="mb-3 flex-row items-center rounded-xl bg-panel p-4">
            <View style={{ backgroundColor: band.color }} className="mr-3 h-3 w-3 rounded-full" />
            <View className="flex-1">
              <Text className="font-bold text-white">{place.name}</Text>
              <Text className="mt-1 text-mist">{place.id} · {band.label}</Text>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}
