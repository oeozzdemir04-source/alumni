const OpenMeteoProvider = require('../providers/OpenMeteoProvider');

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const cache = new Map();

const WEATHER_CODE_MAP = {
  0: { label: 'Clear Sky', icon: '☀️' },
  1: { label: 'Mainly Clear', icon: '🌤️' },
  2: { label: 'Partly Cloudy', icon: '⛅' },
  3: { label: 'Overcast', icon: '☁️' },
  45: { label: 'Foggy', icon: '🌫️' },
  48: { label: 'Rime Fog', icon: '🌫️' },
  51: { label: 'Light Drizzle', icon: '🌦️' },
  53: { label: 'Moderate Drizzle', icon: '🌦️' },
  55: { label: 'Dense Drizzle', icon: '🌧️' },
  61: { label: 'Slight Rain', icon: '🌧️' },
  63: { label: 'Moderate Rain', icon: '🌧️' },
  65: { label: 'Heavy Rain', icon: '🌧️' },
  71: { label: 'Light Snow', icon: '❄️' },
  73: { label: 'Moderate Snow', icon: '❄️' },
  75: { label: 'Heavy Snow', icon: '❄️' },
  80: { label: 'Rain Showers', icon: '🌦️' },
  95: { label: 'Thunderstorm', icon: '⛈️' },
};

function describeWeatherCode(code) {
  return WEATHER_CODE_MAP[code] || { label: 'Fair Conditions', icon: '🌡️' };
}

const WeatherService = {
  getStatus() {
    return {
      service: 'WeatherService',
      provider: OpenMeteoProvider.name,
      endpoint: OpenMeteoProvider.baseUrl,
      authRequired: false,
      cachedCities: cache.size,
      purpose: 'Live Beyazıt Campus & Career City weather insights',
    };
  },

  async getCityWeather(cityInput = 'Istanbul') {
    const rawCity = String(cityInput || 'Istanbul').trim();
    if (!rawCity || rawCity.toLowerCase() === 'remote') {
      return {
        city: 'Remote',
        country: 'Global',
        temperature: null,
        condition: 'Remote / Flexible Workplace',
        icon: '🌐',
        source: 'local-info',
      };
    }

    const cacheKey = rawCity.toLowerCase();
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
      return { ...cached.data, cached: true };
    }

    try {
      const geo = await OpenMeteoProvider.geocodeCity(rawCity);
      if (!geo) {
        return {
          city: rawCity,
          error: `City '${rawCity}' not found in Open-Meteo Geocoding API`,
          source: 'open-meteo',
        };
      }

      const current = await OpenMeteoProvider.fetchCurrentWeather(geo.latitude, geo.longitude);
      if (!current) {
        return {
          city: geo.name,
          error: 'Weather metrics unavailable',
          source: 'open-meteo',
        };
      }

      const desc = describeWeatherCode(current.weather_code);
      const payload = {
        city: geo.name,
        country: geo.country,
        latitude: geo.latitude,
        longitude: geo.longitude,
        temperature: current.temperature_2m,
        feelsLike: current.apparent_temperature,
        humidity: current.relative_humidity_2m,
        windSpeed: current.wind_speed_10m,
        weatherCode: current.weather_code,
        condition: desc.label,
        icon: desc.icon,
        observedAt: current.time,
        source: 'open-meteo-live',
        cached: false,
      };

      cache.set(cacheKey, { cachedAt: Date.now(), data: payload });
      return payload;
    } catch (err) {
      // Graceful fallback when offline or API unreachable
      return {
        city: rawCity,
        country: rawCity.toLowerCase() === 'istanbul' ? 'Turkey' : '',
        temperature: 14,
        feelsLike: 13,
        humidity: 68,
        windSpeed: 12,
        condition: 'Partly Cloudy (Offline Fallback)',
        icon: '⛅',
        source: 'fallback',
        warning: err.message,
      };
    }
  },

  async getCampusWeather() {
    return this.getCityWeather('Istanbul');
  },
};

module.exports = WeatherService;
