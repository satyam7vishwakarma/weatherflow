import { FaGithub as Github } from "react-icons/fa";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  Cloud, Sun, Moon, CloudRain, CloudSnow,
  CloudLightning, CloudSun, CloudFog, Search,
  MapPin, LocateFixed, Wind, Droplets, Eye,
  Sunrise, Sunset, Thermometer, Heart,
  RefreshCw, Gauge, Umbrella,
  ChevronRight, Activity, X, LoaderCircle
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area,
  XAxis, YAxis, Tooltip, CartesianGrid
} from "recharts";
import "./App.css";

type City = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string;
};

type Weather = {
  timezone: string;
  current: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    is_day: number;
    weather_code: number;
    wind_speed_10m: number;
    surface_pressure: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    weather_code: number[];
    precipitation_probability: number[];
    visibility: number[];
    uv_index: number[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    sunrise: string[];
    sunset: string[];
    precipitation_probability_max: number[];
  };
};

type AirQuality = {
  us_aqi: number;
  pm2_5: number;
};

const initialCity: City = {
  id: 1275339,
  name: "Mumbai",
  latitude: 19.076,
  longitude: 72.8777,
  country: "India"
};

const quickCities: City[] = [
  initialCity,
  { id: 2643743, name: "London", latitude: 51.51, longitude: -0.13, country: "United Kingdom" },
  { id: 5128581, name: "New York", latitude: 40.71, longitude: -74.01, country: "United States" },
  { id: 1850147, name: "Tokyo", latitude: 35.68, longitude: 139.69, country: "Japan" },
  { id: 292223, name: "Dubai", latitude: 25.2, longitude: 55.27, country: "UAE" }
];

function getCondition(code: number) {
  if (code === 0) return "Clear sky";
  if (code <= 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code <= 48) return "Foggy";
  if (code <= 57) return "Drizzle";
  if (code <= 67) return "Rainy";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Rain showers";
  if (code <= 86) return "Snow showers";
  return "Thunderstorm";
}

function WeatherIcon({
  code, day = true, size = 32
}: {
  code: number; day?: boolean; size?: number;
}) {
  const props = { size, strokeWidth: 1.5 };

  if (code === 0) {
    return day
      ? <Sun {...props} color="#facc15" />
      : <Moon {...props} color="#c4b5fd" />;
  }
  if (code <= 2) return <CloudSun {...props} color="#fbbf24" />;
  if (code === 3) return <Cloud {...props} color="#a5b4fc" />;
  if (code <= 48) return <CloudFog {...props} color="#94a3b8" />;
  if (code >= 95) return <CloudLightning {...props} color="#c4b5fd" />;
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) {
    return <CloudSnow {...props} color="#e0f2fe" />;
  }
  return <CloudRain {...props} color="#60a5fa" />;
}

function readStorage<T,>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch {
    return fallback;
  }
}

function App() {
  const [city, setCity] = useState<City>(
    () => readStorage("wf-city", initialCity)
  );
  const [favorites, setFavorites] = useState<City[]>(
    () => readStorage("wf-favorites", [])
  );
  const [unit, setUnit] = useState<"C" | "F">(
    () => readStorage("wf-unit", "C")
  );
  const [dark, setDark] = useState(
    () => readStorage("wf-dark", true)
  );

  const [weather, setWeather] = useState<Weather | null>(null);
  const [air, setAir] = useState<AirQuality | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<City[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  const temperature = (value: number) =>
    Math.round(unit === "F" ? value * 1.8 + 32 : value);

  useEffect(() => {
    localStorage.setItem("wf-city", JSON.stringify(city));
    localStorage.setItem("wf-favorites", JSON.stringify(favorites));
    localStorage.setItem("wf-unit", JSON.stringify(unit));
    localStorage.setItem("wf-dark", JSON.stringify(dark));
  }, [city, favorites, unit, dark]);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setWeather(null);
    setAir(null);
    setError("");

    const params = new URLSearchParams({
      latitude: String(city.latitude),
      longitude: String(city.longitude),
      current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,surface_pressure",
      hourly: "temperature_2m,weather_code,precipitation_probability,visibility,uv_index",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max",
      timezone: "auto",
      forecast_days: "7"
    });

    async function loadWeather() {
      try {
        const response = await fetch(
          `https://api.open-meteo.com/v1/forecast?${params}`,
          { signal: controller.signal }
        );

        if (!response.ok) throw new Error("Weather API unavailable");

        const data: Weather = await response.json();

        if (!controller.signal.aborted) setWeather(data);
      } catch {
        if (!controller.signal.aborted) {
          setError("Unable to load weather. Check your connection and try again.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    async function loadAir() {
      try {
        const response = await fetch(
          `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${city.latitude}&longitude=${city.longitude}&current=us_aqi,pm2_5&timezone=auto`,
          { signal: controller.signal }
        );

        if (!response.ok) return;

        const data = await response.json();
        if (!controller.signal.aborted) setAir(data.current);
      } catch {
        // Air quality is optional.
      }
    }

    void loadWeather();
    void loadAir();

    return () => controller.abort();
  }, [city, refresh]);

  useEffect(() => {
    const controller = new AbortController();

    if (query.trim().length < 2) {
      setResults([]);
      setSearching(false);
      setSearchError("");
      return;
    }

    setSearching(true);
    setSearchError("");

    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query.trim())}&count=6&language=en&format=json`,
          { signal: controller.signal }
        );

        if (!response.ok) throw new Error("Search failed");

        const data = await response.json();

        if (!controller.signal.aborted) {
          setResults(data.results || []);
          setSearchError(data.results?.length ? "" : "No cities found");
        }
      } catch {
        if (!controller.signal.aborted) {
          setSearchError("Search unavailable. Try again.");
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 400);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  function chooseCity(value: City) {
    setCity(value);
    setQuery("");
    setResults([]);
    setLocationError("");
  }

  function locate() {
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported.");
      return;
    }

    setLocating(true);
    setLocationError("");

    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const { latitude, longitude, accuracy } = coords;

        let detectedCity: City = {
          id: 0,
          name: "My Location",
          latitude,
          longitude
        };

        let warning = "";

        try {
          const params = new URLSearchParams({
            latitude: String(latitude),
            longitude: String(longitude),
            localityLanguage: "en"
          });

          const response = await fetch(
            "https://api.bigdatacloud.net/data/reverse-geocode-client?" + params,
            { signal: AbortSignal.timeout(10000) }
          );

          if (!response.ok) {
            throw new Error("Geocoding unavailable");
          }

          const data = await response.json();

          detectedCity = {
            ...detectedCity,
            name: data.locality || data.city || "My Location",
            admin1: data.principalSubdivision || "",
            country: data.countryName || ""
          };

        } catch {
          warning = "Coordinates detected, but city name is unavailable.";
        }

        chooseCity(detectedCity);

        if (accuracy > 1000) {
          warning += " Your device returned an approximate location. Search your city manually if needed.";
        }

        setLocationError(warning.trim());
        setLocating(false);
      },
      (error) => {
        setLocating(false);

        if (error.code === 1) {
          setLocationError(
            "Location permission denied. Allow location access in your browser."
          );
        } else {
          setLocationError(
            "Unable to detect location. Enable device location or search your city."
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0
      }
    );
  }

  const isFavorite = favorites.some(
    item => item.latitude === city.latitude &&
      item.longitude === city.longitude
  );

  function toggleFavorite() {
    setFavorites(previous =>
      isFavorite
        ? previous.filter(item =>
          item.latitude !== city.latitude ||
          item.longitude !== city.longitude)
        : [...previous, city]
    );
  }

  const hourly = weather?.hourly;
  const current = weather?.current;
  const daily = weather?.daily;

  const hourIndex = hourly && current
    ? Math.max(0, hourly.time.findIndex(
        time => time >= current.time.slice(0, 13) + ":00"
      ))
    : 0;

  const chartData = hourly
    ? hourly.time.slice(hourIndex, hourIndex + 24).map((time, i) => ({
        time: time.slice(11, 16),
        temperature: temperature(hourly.temperature_2m[hourIndex + i])
      }))
    : [];

  const aqi = air?.us_aqi;
  const aqiLabel = aqi == null ? "Unavailable"
    : aqi <= 50 ? "Good"
    : aqi <= 100 ? "Moderate"
    : aqi <= 150 ? "Unhealthy for sensitive groups"
    : aqi <= 200 ? "Unhealthy"
    : aqi <= 300 ? "Very unhealthy"
    : "Hazardous";

  const metrics = current && hourly && daily ? [
    { title: "Humidity", value: `${current.relative_humidity_2m}%`, icon: Droplets, detail: "Relative humidity" },
    { title: "Wind speed", value: `${current.wind_speed_10m} km/h`, icon: Wind, detail: "At 10 meters" },
    { title: "Visibility", value: `${(hourly.visibility[hourIndex] / 1000).toFixed(1)} km`, icon: Eye, detail: "Estimated visibility" },
    { title: "UV index", value: String(hourly.uv_index[hourIndex]), icon: Sun, detail: "Current forecast" },
    { title: "Pressure", value: `${Math.round(current.surface_pressure)} hPa`, icon: Gauge, detail: "Surface pressure" },
    { title: "Rain chance", value: `${hourly.precipitation_probability[hourIndex]}%`, icon: Umbrella, detail: "Hourly probability" },
    { title: "Sunrise", value: daily.sunrise[0].slice(11, 16), icon: Sunrise, detail: "Local time" },
    { title: "Sunset", value: daily.sunset[0].slice(11, 16), icon: Sunset, detail: "Local time" }
  ] : [];

  return (
    <div className={`app ${dark ? "dark" : "light"}`}>
      <header className="navbar">
        <a href="./" className="brand">
          <div className="brand-icon"><CloudSun size={27} /></div>
          <div>
            <strong>Weather<span>Flow</span></strong>
            <small>LIVE WEATHER INTELLIGENCE</small>
          </div>
        </a>

        <div className="nav-actions">
          <button
            className="icon-button"
            aria-label="Refresh weather"
            title="Refresh weather"
            onClick={() => setRefresh(x => x + 1)}
          >
            <RefreshCw size={19} className={loading ? "spin" : ""} />
          </button>
          <button
            className="icon-button"
            aria-label="Toggle theme"
            onClick={() => setDark(x => !x)}
          >
            {dark ? <Sun size={21} /> : <Moon size={21} />}
          </button>
          <div className="unit-switch">
            <button className={unit === "C" ? "active" : ""} onClick={() => setUnit("C")}>C</button>
            <button className={unit === "F" ? "active" : ""} onClick={() => setUnit("F")}>F</button>
          </div>
        </div>
      </header>

      <main className="container">
        <section className="intro">
          <div>
            <span className="eyebrow">YOUR DAILY WEATHER COMPANION</span>
            <h1>Weather at a glance.</h1>
            <p>Explore real-time conditions and plan your day ahead.</p>
          </div>
          <button className="primary" onClick={locate} disabled={locating}>
            {locating ? <LoaderCircle size={18} className="spin" /> : <LocateFixed size={18} />}
            My location
          </button>
        </section>

        {locationError && <p className="notice">{locationError}</p>}

        <div className="search-wrap">
          <div className="search-box">
            <Search size={21} />
            <input
              aria-label="Search city"
              placeholder="Search any city worldwide..."
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
            {searching && <LoaderCircle className="spin" size={20} />}
            {query && <button aria-label="Clear search" onClick={() => setQuery("")}><X size={19} /></button>}
          </div>
          {query.length >= 2 && (results.length > 0 || searchError) && (
            <div className="search-results">
              {searchError && <p>{searchError}</p>}
              {results.map(item => (
                <button key={item.id} onClick={() => chooseCity(item)}>
                  <MapPin size={17} />
                  <span>
                    <strong>{item.name}</strong>
                    <small>{[item.admin1, item.country].filter(Boolean).join(", ")}</small>
                  </span>
                  <ChevronRight size={17} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="quick-cities">
          {quickCities.map(item => (
            <button key={item.id}
              className={city.id === item.id ? "active" : ""}
              onClick={() => chooseCity(item)}>
              <MapPin size={14} />{item.name}
            </button>
          ))}
        </div>

        {favorites.length > 0 && (
          <section className="favorites">
            <h3><Heart size={17} /> Favourite cities</h3>
            <div className="quick-cities">
              {favorites.map(item => (
                <div className="favorite-chip" key={`${item.latitude}-${item.longitude}`}>
                  <button onClick={() => chooseCity(item)}>{item.name}</button>
                  <button aria-label={`Remove ${item.name}`}
                    onClick={() => setFavorites(previous => previous.filter(
                      value => value.latitude !== item.latitude ||
                      value.longitude !== item.longitude
                    ))}>
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {loading && (
          <div className="panel loading">
            <LoaderCircle className="spin" size={36} />
            <h3>Fetching latest weather...</h3>
          </div>
        )}

        {error && (
          <div className="panel loading">
            <Cloud size={44} />
            <p>{error}</p>
            <button className="primary" onClick={() => setRefresh(x => x + 1)}>Try again</button>
          </div>
        )}

        {weather && current && daily && hourly && (
          <motion.div
            key={`${city.latitude}-${city.longitude}-${refresh}`}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="main-grid">
              <section className={`weather-hero ${current.is_day ? "day" : "night"}`}>
                <div className="orb" />
                <div className="hero-top">
                  <div>
                    <span className="live-label"><i /> CURRENT CONDITIONS</span>
                    <h2><MapPin size={25} /> {city.name}</h2>
                    <p>{[city.admin1, city.country].filter(Boolean).join(", ") || "Detected location"}</p>
                  </div>
                  <button className="hero-button" aria-label="Toggle favourite" onClick={toggleFavorite}>
                    <Heart size={24} fill={isFavorite ? "#fb7185" : "none"} color={isFavorite ? "#fb7185" : "white"} />
                  </button>
                </div>

                <div className="hero-center">
                  <div>
                    <div className="temperature">{temperature(current.temperature_2m)}<sup>&deg;{unit}</sup></div>
                    <h3>{getCondition(current.weather_code)}</h3>
                    <p>Feels like {temperature(current.apparent_temperature)}&deg;{unit}</p>
                  </div>
                  <motion.div animate={{ y: [0, -9, 0] }}
                    transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}>
                    <WeatherIcon code={current.weather_code} day={Boolean(current.is_day)} size={120} />
                  </motion.div>
                </div>

                <div className="hero-bottom">
                  <span><Thermometer size={17} /> High {temperature(daily.temperature_2m_max[0])}&deg;</span>
                  <span><Thermometer size={17} /> Low {temperature(daily.temperature_2m_min[0])}&deg;</span>
                  <span>Local time: {current.time.slice(11, 16)}</span>
                </div>
              </section>

              <section className="panel forecast">
                <div className="section-heading">
                  <h3>7-day forecast</h3>
                  <CloudSun size={22} />
                </div>

                {daily.time.map((date, i) => (
                  <div className="forecast-row" key={date}>
                    <strong>{i === 0 ? "Today" : new Date(`${date}T12:00:00`).toLocaleDateString("en-US", { weekday: "short" })}</strong>
                    <WeatherIcon code={daily.weather_code[i]} size={27} />
                    <small>{daily.precipitation_probability_max[i]}%</small>
                    <span>{temperature(daily.temperature_2m_min[i])}&deg;</span>
                    <div className="temp-bar"><i /></div>
                    <strong>{temperature(daily.temperature_2m_max[i])}&deg;</strong>
                  </div>
                ))}
              </section>
            </div>

            <section className="panel hourly">
              <div className="section-heading">
                <div>
                  <h3>Hourly temperature</h3>
                  <p>Next 24 hours</p>
                </div>
                <Activity size={23} />
              </div>

              <div className="chart">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 12, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="temperatureGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#818cf8" stopOpacity={0.45} />
                        <stop offset="100%" stopColor="#818cf8" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 5" stroke={dark ? "#243044" : "#dbe2ef"} vertical={false} />
                    <XAxis dataKey="time" tick={{ fill: "#8797ae", fontSize: 11 }} interval={3} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "#8797ae", fontSize: 11 }} domain={["dataMin - 3", "dataMax + 3"]} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ background: dark ? "#172033" : "#ffffff", border: "1px solid #64748b", borderRadius: 12, color: dark ? "#fff" : "#111827" }} />
                    <Area type="monotone" dataKey="temperature" name={`Temperature (${unit})`} stroke="#818cf8" strokeWidth={3} fill="url(#temperatureGradient)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="hourly-list">
                {hourly.time.slice(hourIndex, hourIndex + 12).map((time, i) => (
                  <div className="hour-item" key={time}>
                    <small>{i === 0 ? "Now" : time.slice(11, 16)}</small>
                    <WeatherIcon code={hourly.weather_code[hourIndex + i]} size={27} />
                    <strong>{temperature(hourly.temperature_2m[hourIndex + i])}&deg;</strong>
                  </div>
                ))}
              </div>
            </section>

            <h2 className="section-title">Weather highlights</h2>

            <div className="metrics-grid">
              {metrics.map(({ title, value, icon: Icon, detail }, i) => (
                <motion.article className="panel metric" key={title}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.045 }}>
                  <div><span>{title}</span><Icon size={21} /></div>
                  <strong>{value}</strong>
                  <p>{detail}</p>
                </motion.article>
              ))}
            </div>

            <section className="panel air-quality">
              <div>
                <div className="section-heading"><h3>Air quality</h3><Wind size={22} /></div>
                <div className="aqi-value">{aqi ?? "--"} <small>US AQI</small></div>
                <p>{aqiLabel}</p>
                <p>PM2.5: {air?.pm2_5 ?? "--"} micrograms/m3</p>
              </div>
              <div className="air-scale-wrap">
                <div className="air-scale" />
                <div className="air-labels"><span>Good</span><span>Moderate</span><span>Hazardous</span></div>
              </div>
            </section>
          </motion.div>
        )}

        <footer>
          <div>
            <strong>WeatherFlow</strong>
            <p>Built by Satyam Vishwakarma</p>
            <p>Weather data: <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a></p>
          </div>
          <a href="https://github.com/satyam7vishwakarma" target="_blank" rel="noreferrer"><Github size={20} /> GitHub</a>
        </footer>
      </main>
    </div>
  );
}

export default App;