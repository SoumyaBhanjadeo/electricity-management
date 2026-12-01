const BANDS = [
  { id: 'GOOD', label: 'Good', detail: '8–10', color: '#2E9B5A' },
  { id: 'FAIR', label: 'Fair', detail: '5–7', color: '#F5C542' },
  { id: 'POOR', label: 'Poor', detail: '3–4', color: '#E07A2F' },
  { id: 'CRITICAL', label: 'Needs repair', detail: '0–2', color: '#E24B4B' },
  { id: 'UNKNOWN', label: 'Not checked', detail: '', color: '#8A8A8A' },
];

const COLORS = {
  GOOD: '#2E9B5A',
  FAIR: '#F5C542',
  POOR: '#E07A2F',
  CRITICAL: '#E24B4B',
  UNKNOWN: '#8A8A8A',
};

function buildMapHtml({ js, css }) {
  const style = css
    ? `<style>${css}</style>`
    : '<link rel="stylesheet" href="ol.css" />';
  const library = js
    ? `<script>${js}</script>`
    : '<script src="ol.js"></script>';
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  ${style}
  <style>
    html, body, #map { margin: 0; height: 100%; width: 100%; background: #1A1A1A; }
    .ol-zoom { top: 12px; left: 12px; background: #2A2A2A; }
    .ol-zoom button,
    .ol-zoom button:hover,
    .ol-zoom button:focus,
    .ol-zoom button:active {
      background-color: #2A2A2A;
      color: #F5C542;
      outline: none;
      -webkit-tap-highlight-color: transparent;
    }
    .ol-control.basemap { top: 12px; right: 12px; padding: 0; background: transparent; }
    .ol-control.basemap button,
    .ol-control.basemap button:hover,
    .ol-control.basemap button:focus,
    .ol-control.basemap button:active {
      display: block;
      width: 44px;
      height: 44px;
      margin: 0;
      padding: 0;
      border: 2px solid #F5C542;
      border-radius: 4px;
      background-color: #2A2A2A;
      background-size: cover;
      background-position: center;
      color: transparent;
      font-size: 0;
      outline: none;
      -webkit-tap-highlight-color: transparent;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  ${library}
  <script>
    const COLORS = ${JSON.stringify(COLORS)};
    const pointStyles = {};
    const clusterStyles = {};
    let map = null;
    let rawSource = null;
    let fitted = false;
    let tileErrors = 0;

    function post(message) {
      const payload = JSON.stringify(message);
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(payload);
        return;
      }
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(payload, '*');
      }
    }

    function colorFor(band) {
      return COLORS[band] || COLORS.UNKNOWN;
    }

    function pointStyle(color) {
      if (!pointStyles[color]) {
        pointStyles[color] = new ol.style.Style({
          image: new ol.style.Circle({
            radius: 8,
            fill: new ol.style.Fill({ color: color }),
            stroke: new ol.style.Stroke({ color: '#1A1A1A', width: 2 }),
          }),
        });
      }
      return pointStyles[color];
    }

    function clusterStyle(color, count) {
      const key = color + ':' + count;
      if (!clusterStyles[key]) {
        clusterStyles[key] = new ol.style.Style({
          image: new ol.style.Circle({
            radius: 16,
            fill: new ol.style.Fill({ color: color }),
            stroke: new ol.style.Stroke({ color: '#1A1A1A', width: 2 }),
          }),
          text: new ol.style.Text({
            text: String(count),
            fill: new ol.style.Fill({ color: '#1A1A1A' }),
            font: 'bold 12px sans-serif',
          }),
        });
      }
      return clusterStyles[key];
    }

    function worstBand(features) {
      const rank = { CRITICAL: 4, POOR: 3, FAIR: 2, GOOD: 1 };
      let band = 'UNKNOWN';
      let best = 0;
      features.forEach((feature) => {
        const next = feature.get('band') || 'UNKNOWN';
        const score = rank[next] || 0;
        if (score >= best) {
          best = score;
          band = next;
        }
      });
      return band;
    }

    function styleCluster(feature) {
      const members = feature.get('features') || [];
      if (members.length > 1) {
        return clusterStyle(colorFor(worstBand(members)), members.length);
      }
      const only = members[0];
      return pointStyle(colorFor(only ? only.get('band') : 'UNKNOWN'));
    }

    function round6(value) {
      return Math.round(value * 1e6) / 1e6;
    }

    window.onerror = function (message) {
      post({ type: 'error', message: String(message) });
    };

    try {
      rawSource = new ol.source.Vector();
      const clusters = new ol.source.Cluster({
        distance: 48,
        source: rawSource,
      });
      const baseChoices = [
        {
          id: 'streets',
          label: 'Streets',
          preview: 'https://tile.openstreetmap.org/10/731/427.png',
          create: function () { return new ol.source.OSM(); },
        },
        {
          id: 'satellite',
          label: 'Satellite',
          preview: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/10/427/731',
          create: function () {
            return new ol.source.XYZ({
              url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
              maxZoom: 19,
              attributions: 'Tiles © Esri',
            });
          },
        },
      ];
      let baseIndex = 0;
      function watchTiles(source) {
        source.on('tileloaderror', function () {
          tileErrors += 1;
          if (tileErrors === 3) {
            post({ type: 'basemap' });
          }
        });
      }
      const baseLayer = new ol.layer.Tile({ source: baseChoices[0].create() });
      watchTiles(baseLayer.getSource());
      map = new ol.Map({
        target: 'map',
        layers: [
          baseLayer,
          new ol.layer.Vector({ source: clusters, style: styleCluster }),
        ],
        view: new ol.View({
          center: ol.proj.fromLonLat([85.824, 20.296]),
          zoom: 12,
          padding: [16, 16, 120, 16],
        }),
      });

      const baseControl = document.createElement('div');
      baseControl.className = 'ol-control basemap';
      const baseButton = document.createElement('button');
      baseButton.type = 'button';
      function showNextPreview() {
        const next = baseChoices[(baseIndex + 1) % baseChoices.length];
        baseButton.style.backgroundImage = 'url("' + next.preview + '")';
        baseButton.setAttribute('aria-label', 'Show ' + next.label);
      }
      showNextPreview();
      baseButton.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        baseIndex = (baseIndex + 1) % baseChoices.length;
        const source = baseChoices[baseIndex].create();
        watchTiles(source);
        baseLayer.setSource(source);
        showNextPreview();
      });
      baseControl.appendChild(baseButton);
      map.addControl(new ol.control.Control({ element: baseControl }));

      let holdTimer = null;
      let holdPixel = null;
      let activePointers = 0;
      function cancelHold() {
        if (!holdTimer) {
          return;
        }
        clearTimeout(holdTimer);
        holdTimer = null;
      }
      map.on('movestart', cancelHold);
      map.on('pointerdown', function (event) {
        const original = event.originalEvent;
        activePointers += 1;
        if (original && (original.button > 0 || original.touches && original.touches.length > 1)) {
          cancelHold();
          return;
        }
        if (activePointers > 1) {
          cancelHold();
          return;
        }
        if (original && original.target && original.target.closest && original.target.closest('.ol-control')) {
          return;
        }
        holdPixel = event.pixel.slice();
        const coordinate = event.coordinate.slice();
        const resolution = map.getView().getResolution();
        holdTimer = setTimeout(function () {
          holdTimer = null;
          const view = map.getView();
          if (view.getInteracting() || view.getResolution() !== resolution || map.hasFeatureAtPixel(holdPixel)) {
            return;
          }
          const lonLat = ol.proj.toLonLat(coordinate);
          post({
            type: 'capture',
            latitude: round6(lonLat[1]),
            longitude: round6(lonLat[0]),
          });
        }, 600);
      });
      map.on('pointermove', function (event) {
        if (!holdTimer || !holdPixel) {
          return;
        }
        const dx = event.pixel[0] - holdPixel[0];
        const dy = event.pixel[1] - holdPixel[1];
        if (dx * dx + dy * dy > 64) {
          cancelHold();
        }
      });
      function releasePointer() {
        activePointers = Math.max(0, activePointers - 1);
        cancelHold();
      }
      map.on('pointerup', releasePointer);
      map.on('pointercancel', releasePointer);
      map.on('singleclick', function (event) {
        const cluster = map.forEachFeatureAtPixel(event.pixel, function (feature) {
          return feature;
        });
        if (!cluster) {
          return;
        }
        const members = cluster.get('features') || [];
        if (members.length > 1) {
          const extent = ol.extent.createEmpty();
          members.forEach(function (member) {
            ol.extent.extend(extent, member.getGeometry().getExtent());
          });
          map.getView().fit(extent, {
            duration: 250,
            padding: [48, 48, 140, 48],
            maxZoom: map.getView().getZoom() + 2,
          });
          return;
        }
        const asset = members[0];
        if (asset) {
          post({ type: 'open', assetId: asset.get('assetId') });
        }
      });

      window.showPlaces = function (places) {
        try {
          const features = (places || [])
            .filter(function (place) {
              return Number.isFinite(place.longitude) && Number.isFinite(place.latitude);
            })
            .map(function (place) {
              return new ol.Feature({
                geometry: new ol.geom.Point(ol.proj.fromLonLat([place.longitude, place.latitude])),
                name: place.name,
                band: place.band || 'UNKNOWN',
                assetId: place.id,
              });
            });
          rawSource.clear(true);
          rawSource.addFeatures(features);
          if (!fitted && features.length) {
            fitted = true;
            map.getView().fit(rawSource.getExtent(), {
              padding: [48, 48, 140, 48],
              maxZoom: 14,
            });
          }
        } catch (error) {
          post({ type: 'error', message: String(error && error.message ? error.message : error) });
        }
      };

      window.measurePan = function (durationMs) {
        const duration = durationMs || 3000;
        return new Promise(function (resolve) {
          const view = map.getView();
          view.setZoom(14);
          const origin = view.getCenter().slice();
          const started = performance.now();
          let frames = 0;
          let windowStart = started;
          const samples = [];
          function tick(now) {
            frames += 1;
            if (now - windowStart >= 250) {
              samples.push((frames * 1000) / (now - windowStart));
              frames = 0;
              windowStart = now;
            }
            const elapsed = now - started;
            view.setCenter([
              origin[0] + Math.sin(elapsed / 200) * 500,
              origin[1] + Math.cos(elapsed / 260) * 280,
            ]);
            if (elapsed < duration) {
              requestAnimationFrame(tick);
              return;
            }
            samples.sort(function (a, b) { return a - b; });
            const mid = samples.length ? samples[Math.floor((samples.length - 1) / 2)] : 0;
            resolve({
              medianFps: Math.round(mid * 10) / 10,
              minFps: samples.length ? Math.round(samples[0] * 10) / 10 : 0,
              samples: samples.map(function (value) { return Math.round(value * 10) / 10; }),
              zoom: view.getZoom(),
              durationMs: Math.round(elapsed),
            });
          }
          requestAnimationFrame(tick);
        });
      };

      post({ type: 'ready' });
    } catch (error) {
      post({ type: 'error', message: String(error && error.message ? error.message : error) });
    }
  </script>
</body>
</html>`;
}

module.exports = { BANDS, COLORS, buildMapHtml };
