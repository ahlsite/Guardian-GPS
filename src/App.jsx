import React, { useState, useEffect, useRef } from 'react';
import {
  Shield,
  MapPin,
  Settings as SettingsIcon,
  Bell,
  AlertTriangle,
  Play,
  Square,
  Phone,
  MessageSquare,
  Plus,
  Trash2,
  Volume2,
  Info,
  ExternalLink
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// --- Worker Source ---
const workerSource = `
let timer = null;
self.onmessage = (e) => {
    if (e.data === 'start') {
        if (timer) clearInterval(timer);
        timer = setInterval(() => {
            self.postMessage('tick');
        }, 1000);
    } else if (e.data === 'stop') {
        if (timer) {
            clearInterval(timer);
            timer = null;
        }
    }
};
`;

const createWorker = () => {
  const blob = new Blob([workerSource], { type: 'application/javascript' });
  return new Worker(URL.createObjectURL(blob));
};

// --- App Component ---
const App = () => {
  // State
  const [isTracking, setIsTracking] = useState(false);
  const [position, setPosition] = useState(null);
  const [lastPosition, setLastPosition] = useState(null);
  const [lastMovementTime, setLastMovementTime] = useState(null);
  const [showAlarm, setShowAlarm] = useState(false);
  const [alarmCountdown, setAlarmCountdown] = useState(60);
  const [gpsAcquired, setGpsAcquired] = useState(false);
  const [gpsError, setGpsError] = useState(null);
  const [isSecure, setIsSecure] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  const [showResetToast, setShowResetToast] = useState(false);
  const [alarmStage, setAlarmStage] = useState(1); // 1 = Warning, 2 = Autonomous Countdown
  const [alarmTargetTime, setAlarmTargetTime] = useState(null);

  // Persistent Settings
  const [emergencyContacts, setEmergencyContacts] = useState(['600000000']);
  const [alarmDistance, setAlarmDistance] = useState(10);
  const [inactivityMinutes, setInactivityMinutes] = useState(5);
  const [autoSOS, setAutoSOS] = useState(false);
  const [callMeBotKey, setCallMeBotKey] = useState('');
  const [callMeBotPhone, setCallMeBotPhone] = useState('');
  const [tick, setTick] = useState(0); // Add tick for live UI updates

  const currentThreshold = alarmDistance;
  const inactivityThresholdMs = inactivityMinutes * 60 * 1000;

  // Audio Context for Alarm
  const audioContext = useRef(null);
  const oscillator = useRef(null);

  // Refs
  const watchId = useRef(null);
  const wakeLock = useRef(null);
  const worker = useRef(null);

  // --- Audio Helpers ---
  const initAudio = () => {
    if (!audioContext.current) {
      audioContext.current = new (window.AudioContext || window.webkitAudioContext)();
    }
  };

  const playAlarmSound = () => {
    if (!audioContext.current) initAudio();
    if (oscillator.current) return;

    oscillator.current = audioContext.current.createOscillator();
    const gainNode = audioContext.current.createGain();

    oscillator.current.type = 'sine';
    oscillator.current.frequency.setValueAtTime(880, audioContext.current.currentTime);

    // Modulation for siren effect
    const lfo = audioContext.current.createOscillator();
    lfo.frequency.value = 2;
    const lfoGain = audioContext.current.createGain();
    lfoGain.gain.value = 200;
    lfo.connect(lfoGain);
    lfoGain.connect(oscillator.current.frequency);
    lfo.start();

    gainNode.gain.setValueAtTime(0.5, audioContext.current.currentTime);
    oscillator.current.connect(gainNode);
    gainNode.connect(audioContext.current.destination);

    oscillator.current.start();
  };

  const stopAlarmSound = () => {
    if (oscillator.current) {
      oscillator.current.stop();
      oscillator.current = null;
    }
  };

  // --- Helpers ---
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371e3; // metres
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) *
      Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const requestWakeLock = async () => {
    if ('wakeLock' in navigator) {
      try {
        wakeLock.current = await navigator.wakeLock.request('screen');
        console.log("Wake Lock acquired");
      } catch (err) {
        console.error("Wake Lock error:", err);
      }
    }
  };

  const startTracking = async () => {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError("GPS no soportado en este dispositivo");
      return;
    }

    await requestWakeLock();

    initAudio(); // Initialize audio context on player action

    setIsTracking(true);
    setGpsAcquired(false);
    setLastMovementTime(Date.now());

    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const newPos = { lat: latitude, lng: longitude };
        setPosition(newPos);
        setGpsError(null);

        if (!gpsAcquired) {
          setGpsAcquired(true);
          setLastMovementTime(Date.now());
        }

        if (lastPosition) {
          const dist = calculateDistance(lastPosition.lat, lastPosition.lng, newPos.lat, newPos.lng);
          if (dist > currentThreshold) {
            setLastPosition(newPos);
            setLastMovementTime(Date.now());
            if (showAlarm) stopAlarm();
            else {
              setShowResetToast(true);
              setTimeout(() => setShowResetToast(false), 2000);
            }
          }
        } else {
          setLastPosition(newPos);
        }
      },
      (err) => {
        let msg = "Error de GPS desconocido";
        if (err.code === 1) msg = "Permiso de ubicación denegado";
        else if (err.code === 2) msg = "Buscando señal GPS...";
        else if (err.code === 3) msg = "Buscando señal GPS...";
        setGpsError(msg);
      },
      { enableHighAccuracy: true, timeout: 30000, maximumAge: 0 }
    );
  };

  const stopTracking = () => {
    if (watchId.current) navigator.geolocation.clearWatch(watchId.current);
    if (wakeLock.current) {
      wakeLock.current.release();
      wakeLock.current = null;
    }
    if (worker.current) {
      worker.current.postMessage('stop');
      worker.current.terminate();
      worker.current = null;
    }
    setIsTracking(false);
    setPosition(null);
    setLastPosition(null);
    setGpsError(null);
    stopAlarm();
  };

  const triggerAlarm = async () => {
    const stage1Duration = 60 * 1000;
    const target = Date.now() + stage1Duration;

    setShowAlarm(true);
    setAlarmStage(1);
    setAlarmTargetTime(target);
    setAlarmCountdown(60);
    await requestWakeLock();
    playAlarmSound();

    // Aggressive wake lock re-request every 5 seconds during alarm
    const wakeLockInterval = setInterval(async () => {
      if (showAlarm && !wakeLock.current) {
        await requestWakeLock();
      }
    }, 5000);

    if (!worker.current) {
      worker.current = createWorker();
    }
    worker.current.postMessage('start');
  };

  const sendAutonomousAlert = async () => {
    if (!callMeBotKey || !callMeBotPhone) return;

    const message = `GUARDIAN GPS - EMERGENCIA: El usuario no responde. Posición: https://www.google.com/maps?q=${position.lat},${position.lng}`;
    const url = `https://api.callmebot.com/whatsapp.php?phone=${callMeBotPhone}&text=${encodeURIComponent(message)}&apikey=${callMeBotKey}`;

    try {
      await fetch(url, { mode: 'no-cors' });
      console.log("Autonomous alert sent (Filter 2)");
    } catch (e) {
      console.error("Failed to send autonomous alert", e);
    }
  };

  const stopAlarm = () => {
    setShowAlarm(false);
    setLastMovementTime(Date.now());
    setAlarmTargetTime(null);
    stopAlarmSound();
    if (worker.current && !isTracking) {
      worker.current.postMessage('stop');
    }
  };

  useEffect(() => {
    setIsSecure(window.isSecureContext);
    const saved = localStorage.getItem('guardian_gps_settings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setEmergencyContacts(parsed.emergencyContacts || ['600000000']);
        setAlarmDistance(parsed.alarmDistance || 10);
        setInactivityMinutes(parsed.inactivityMinutes || 5);
        setAutoSOS(parsed.autoSOS || false);
        setCallMeBotKey(parsed.callMeBotKey || '');
        setCallMeBotPhone(parsed.callMeBotPhone || '');
      } catch (e) { console.error("Error loading settings"); }
    }
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(err => console.error(err));
      });
    }

    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'visible' && (isTracking || showAlarm)) {
        await requestWakeLock();
      }
    };

    const handleInteraction = async () => {
      if (isTracking || showAlarm) {
        await requestWakeLock();
      }
    };

    // Aggressive wake lock during alarm
    let alarmWakeLockInterval;
    if (showAlarm) {
      alarmWakeLockInterval = setInterval(async () => {
        if (!wakeLock.current || wakeLock.current.released) {
          await requestWakeLock();
        }
      }, 3000);
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('touchstart', handleInteraction);
    document.addEventListener('click', handleInteraction);

    return () => {
      if (alarmWakeLockInterval) clearInterval(alarmWakeLockInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('touchstart', handleInteraction);
      document.removeEventListener('click', handleInteraction);
    };
  }, [isTracking, showAlarm]);

  // Tick effect to keep UI alive (seconds counter)
  useEffect(() => {
    if (!isTracking) return;

    if (!worker.current) {
      worker.current = createWorker();
      worker.current.onmessage = (e) => {
        if (e.data === 'tick') {
          setTick(t => t + 1);
        }
      };
    }
    worker.current.postMessage('start');

    return () => {
      if (worker.current && !showAlarm) {
        worker.current.postMessage('stop');
      }
    };
  }, [isTracking, showAlarm]);

  // Save settings
  useEffect(() => {
    const settings = { emergencyContacts, alarmDistance, inactivityMinutes, autoSOS, callMeBotKey, callMeBotPhone };
    localStorage.setItem('guardian_gps_settings', JSON.stringify(settings));
  }, [emergencyContacts, alarmDistance, inactivityMinutes, autoSOS, callMeBotKey, callMeBotPhone]);

  // Main logic driven by tick (heartbeat from worker)
  useEffect(() => {
    if (isTracking && !showAlarm) {
      const idleTime = Date.now() - lastMovementTime;
      if (idleTime > inactivityThresholdMs) {
        triggerAlarm();
      }
    }

    if (showAlarm && alarmTargetTime) {
      const remaining = Math.max(0, Math.ceil((alarmTargetTime - Date.now()) / 1000));
      setAlarmCountdown(remaining);

      if (remaining === 0) {
        if (alarmStage === 1) {
          if (autoSOS && callMeBotKey && callMeBotPhone) {
            setAlarmStage(2);
            setAlarmTargetTime(Date.now() + 60000);
          } else {
            if (autoSOS) {
              const firstPhone = emergencyContacts[0];
              if (firstPhone) window.location.href = getSOSLink(firstPhone);
            }
            stopAlarm();
          }
        } else if (alarmStage === 2) {
          sendAutonomousAlert();
          stopAlarm();
        }
      }
    }
  }, [tick, isTracking, showAlarm, lastMovementTime, alarmTargetTime, alarmStage]);

  // Emergency Link Hub
  const getSOSLink = (phone) => {
    const mapsLink = `https://www.google.com/maps?q=${position?.lat},${position?.lng}`;
    const message = `🚨 ALARMA GUARDIAN GPS: He recibido un mensaje de socorro. La persona puede haber sufrido una caída o estar inmóvil. Ubicación: ${mapsLink}`;
    return `sms:${phone}?body=${encodeURIComponent(message)}`;
  };

  return (
    <div className="app-container" style={{ padding: '24px', maxWidth: '500px', margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Shield color="var(--primary)" size={32} />
          <h1 style={{ fontSize: '1.5rem', fontWeight: '700' }}>Guardian GPS</h1>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button onClick={() => setShowInfo(true)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
            <Info size={24} />
          </button>
          <button onClick={() => setShowSettings(!showSettings)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
            <SettingsIcon size={24} />
          </button>
        </div>
      </header>

      <motion.div className="glass-card" style={{ padding: '32px', textAlign: 'center', marginBottom: '24px', position: 'relative' }} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        {!isSecure && (
          <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid #ef4444', padding: '12px', borderRadius: '8px', marginBottom: '20px', color: '#ef4444', fontSize: '0.8rem', fontWeight: '600' }}>
            <AlertTriangle size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />
            ENTORNO NO SEGURO: El GPS requiere HTTPS.
          </div>
        )}
        {gpsError && <div style={{ background: 'rgba(234, 179, 8, 0.1)', border: '1px solid #eab308', padding: '12px', borderRadius: '8px', marginBottom: '20px', color: '#eab308', fontSize: '0.8rem' }}>{gpsError}</div>}
        <div style={{ marginBottom: '24px' }}>
          <div style={{
            width: '80px', height: '80px', borderRadius: '50%',
            background: isTracking ? (gpsAcquired ? 'rgba(34, 197, 94, 0.1)' : 'rgba(234, 179, 8, 0.1)') : 'rgba(239, 68, 68, 0.1)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto',
            border: `2px solid ${!isTracking ? '#ef4444' : (gpsAcquired ? '#22c55e' : (gpsError ? '#ef4444' : '#eab308'))}`
          }}>
            <MapPin size={32} color={!isTracking ? '#ef4444' : (gpsAcquired ? '#22c55e' : (gpsError ? '#ef4444' : '#eab308'))} />
          </div>
          <h2 style={{ marginTop: '16px', fontSize: '1.2rem', color: !isTracking ? '#ef4444' : (gpsAcquired ? '#22c55e' : (gpsError ? '#ef4444' : '#eab308')) }}>
            {!isTracking ? 'Rastreo Detenido' : (gpsAcquired ? 'Rastreo Activo' : (gpsError ? 'Fallo de GPS' : 'Buscando GPS...'))}
          </h2>
          <AnimatePresence>
            {showResetToast && (
              <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} style={{ background: 'rgba(59, 130, 246, 0.2)', border: '1px solid var(--primary)', borderRadius: '20px', padding: '4px 12px', fontSize: '0.7rem', color: 'var(--primary)', position: 'absolute', top: '10px', left: '50%', x: '-50%', fontWeight: 'bold' }}>
                ¡MOVIMIENTO DETECTADO! REINICIANDO
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {position && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '24px' }}>
            <div style={{ textAlign: 'left' }}>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>LATITUD</p>
              <p style={{ fontWeight: '600' }}>{position.lat.toFixed(6)}</p>
            </div>
            <div style={{ textAlign: 'left' }}>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>LONGITUD</p>
              <p style={{ fontWeight: '600' }}>{position.lng.toFixed(6)}</p>
            </div>
          </div>
        )}

        <button className={`glow-btn ${isTracking ? 'stop-btn' : ''}`}
          onClick={() => {
            if (isTracking) {
              if (confirmStop) { stopTracking(); setConfirmStop(false); }
              else { setConfirmStop(true); setTimeout(() => setConfirmStop(false), 3000); }
            } else { startTracking(); }
          }}
          style={{ width: '100%', background: isTracking ? (confirmStop ? '#ef4444' : '#3f3f46') : 'var(--primary)', transition: 'all 0.3s ease' }}
          disabled={!isSecure && !isTracking}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
            {isTracking ? <Square size={20} fill="white" /> : <Play size={20} fill="white" />}
            {isTracking ? (confirmStop ? '¿CONFIRMAR FIN?' : 'Finalizar Ruta') : 'Iniciar Ruta'}
          </div>
        </button>
      </motion.div>

      {isTracking && (
        <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          Tiempo inmóvil: {Math.floor((Date.now() - lastMovementTime) / 1000)}s / {inactivityThresholdMs / 1000}s
          <span style={{ display: 'none' }}>{tick}</span>
        </div>
      )}

      <footer style={{ marginTop: 'auto', paddingTop: '40px', paddingBottom: '24px', textAlign: 'center', opacity: 0.6 }}>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          ahlsite · Ángel Hortigüela Llamo <br />
          © 2026 Guardian GPS
        </p>
      </footer>

      <AnimatePresence>
        {showSettings && (
          <motion.div
            className="glass-card"
            style={{
              position: 'fixed',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              width: 'calc(100% - 48px)',
              maxWidth: '450px',
              maxHeight: '85vh',
              zIndex: 100,
              padding: '24px',
              background: '#18181b',
              border: '1px solid var(--primary)',
              display: 'flex',
              flexDirection: 'column'
            }}
            initial={{ y: 100, x: '-50%', opacity: 0 }}
            animate={{ y: '-50%', x: '-50%', opacity: 1 }}
            exit={{ y: 100, x: '-50%', opacity: 0 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0 }}>Configuración</h3>
              <button onClick={() => setShowSettings(false)} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', borderRadius: '50%', width: '32px', height: '32px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', paddingRight: '4px', marginBottom: '20px' }} className="custom-scrollbar">
              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '10px', letterSpacing: '0.05em' }}>DISTANCIA POR MOVIMIENTO</label>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '20px', background: 'rgba(255,255,255,0.03)', padding: '12px', borderRadius: '16px' }}>
                  <button
                    onClick={() => setAlarmDistance(prev => Math.max(1, prev - 1))}
                    style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', fontSize: '1.2rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >-</button>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{alarmDistance} m</div>
                    <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>Mínimo detectado</div>
                  </div>
                  <button
                    onClick={() => setAlarmDistance(prev => Math.min(100, prev + 1))}
                    style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', fontSize: '1.2rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >+</button>
                </div>
                {alarmDistance < 10 && (
                  <div style={{ marginTop: '10px', fontSize: '0.65rem', color: '#eab308', background: 'rgba(234, 179, 8, 0.1)', padding: '6px 10px', borderRadius: '8px', textAlign: 'center', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <AlertTriangle size={12} />
                    <span>Precisión baja: Menos de 10m puede causar falsas alarmas por margen de error del GPS.</span>
                  </div>
                )}
              </div>

              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '10px' }}>TIEMPO INACTIVIDAD</label>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '20px', background: 'rgba(255,255,255,0.03)', padding: '12px', borderRadius: '16px' }}>
                  <button
                    onClick={() => setInactivityMinutes(prev => Math.max(1, prev - 1))}
                    style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', fontSize: '1.2rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >-</button>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{inactivityMinutes} min</div>
                    <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{inactivityMinutes * 60}s de espera</div>
                  </div>
                  <button
                    onClick={() => setInactivityMinutes(prev => Math.min(60, prev + 1))}
                    style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', fontSize: '1.2rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >+</button>
                </div>
              </div>

              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '10px' }}>
                  RED DE SEGURIDAD (WHATSAPP)
                  <div
                    onClick={() => setAutoSOS(!autoSOS)}
                    style={{
                      width: '44px', height: '24px', borderRadius: '12px', background: autoSOS ? 'var(--primary)' : 'rgba(255,255,255,0.1)',
                      position: 'relative', cursor: 'pointer', transition: 'all 0.3s ease'
                    }}
                  >
                    <div style={{
                      width: '18px', height: '18px', borderRadius: '50%', background: 'white', position: 'absolute', top: '3px',
                      left: autoSOS ? '23px' : '3px', transition: 'all 0.3s ease'
                    }} />
                  </div>
                </label>
                <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
                  Si no detienes la alarma en 2 minutos, se enviará un WhatsApp automático (vía CallMeBot).
                </div>
                {autoSOS && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', background: 'rgba(255,255,255,0.03)', padding: '12px', borderRadius: '12px' }}>
                    <input
                      type="text"
                      placeholder="Teléfono CallMeBot (ej: +34600...)"
                      value={callMeBotPhone}
                      onChange={(e) => setCallMeBotPhone(e.target.value)}
                      style={{ width: '100%', padding: '8px', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--glass-border)', borderRadius: '8px', color: 'white', fontSize: '0.8rem' }}
                    />
                    <input
                      type="password"
                      placeholder="API Key de CallMeBot"
                      value={callMeBotKey}
                      onChange={(e) => setCallMeBotKey(e.target.value)}
                      style={{ width: '100%', padding: '8px', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--glass-border)', borderRadius: '8px', color: 'white', fontSize: '0.8rem' }}
                    />
                    <a href="https://www.callmebot.com/blog/free-api-whatsapp-messages/" target="_blank" rel="noreferrer" style={{ fontSize: '0.65rem', color: 'var(--primary)', textDecoration: 'none' }}>¿Cómo conseguir mi API Key?</a>
                  </div>
                )}
              </div>

              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '10px' }}>CONTACTOS SOS</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {emergencyContacts.map((phone, idx) => (
                    <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <div style={{ position: 'relative', flex: 1 }}>
                        <input
                          type="tel"
                          value={phone}
                          placeholder="Número de teléfono"
                          onChange={(e) => {
                            const newContacts = [...emergencyContacts];
                            newContacts[idx] = e.target.value;
                            setEmergencyContacts(newContacts);
                          }}
                          style={{ width: '100%', padding: '12px 12px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--glass-border)', borderRadius: '12px', color: 'white', fontSize: '0.9rem' }}
                        />
                      </div>
                      <button
                        onClick={() => setEmergencyContacts(emergencyContacts.filter((_, i) => i !== idx))}
                        style={{ width: '42px', height: '42px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: '12px', color: '#ef4444', cursor: 'pointer' }}
                        disabled={emergencyContacts.length <= 1}
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => setEmergencyContacts([...emergencyContacts, ''])}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '12px', background: 'rgba(255,255,255,0.05)', border: '1px dashed var(--glass-border)', borderRadius: '12px', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.85rem' }}
                  >
                    <Plus size={18} /> Añadir Contacto
                  </button>
                </div>
              </div>
            </div>

            <button className="glow-btn" style={{ width: '100%', padding: '14px' }} onClick={() => setShowSettings(false)}>Cerrar y Guardar</button>
          </motion.div>
        )}

      </AnimatePresence>

      <AnimatePresence>
        {showInfo && (
          <motion.div
            className="glass-card"
            style={{
              position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
              width: 'calc(100% - 48px)', maxWidth: '450px', maxHeight: '85vh', zIndex: 200,
              padding: '24px', background: '#0a0a0c', border: '1px solid var(--primary)',
              display: 'flex', flexDirection: 'column'
            }}
            initial={{ scale: 0.9, opacity: 0, x: '-50%', y: '-50%' }}
            animate={{ scale: 1, opacity: 1, x: '-50%', y: '-50%' }}
            exit={{ scale: 0.9, opacity: 0, x: '-50%', y: '-50%' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Shield color="var(--primary)" size={24} />
                <h3 style={{ margin: 0 }}>Sobre Guardian GPS</h3>
              </div>
              <button onClick={() => setShowInfo(false)} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', borderRadius: '50%', width: '32px', height: '32px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', paddingRight: '4px' }} className="custom-scrollbar">
              <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: '16px', padding: '16px', marginBottom: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#ef4444', marginBottom: '8px', fontWeight: 'bold', fontSize: '0.85rem' }}>
                  <AlertTriangle size={18} /> AVISO SOBRE EL 112
                </div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: '1.4' }}>
                  Los servicios de emergencia (112) <strong>NO</strong> aceptan alertas automáticas por internet.
                  En caso de accidente, los avisos automáticos se enviarán a tus <strong>contactos personales</strong> para que ellos gestionen el rescate. Siempre debes intentar llamar al 112 manualmente si puedes.
                </p>
              </div>

              <div style={{ background: 'rgba(255, 255, 255, 0.03)', borderRadius: '16px', padding: '16px', marginBottom: '24px' }}>
                <h4 style={{ color: 'var(--primary)', marginBottom: '10px', fontSize: '0.9rem' }}>¿CÓMO FUNCIONA EL SISTEMA?</h4>
                <ul style={{ paddingLeft: '16px', fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.6' }}>
                  <li><strong>Etapa 1 (1 min):</strong> Suena la alarma. Si estás bien, deténla.</li>
                  <li><strong>Etapa 2 (1 min):</strong> Si no respondes, se activa la "Red de Seguridad" (Modo Guardián).</li>
                  <li><strong>SOS Autónomo:</strong> Tras los 2 minutos totales, se envía un mensaje automático a tus contactos via WhatsApp/Telegram sin que tengas que tocar nada.</li>
                </ul>
              </div>

              <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '15px', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '15px' }}>AUTORÍA Y DESARROLLO</div>
                <div style={{ background: 'var(--primary)', display: 'inline-block', padding: '4px 12px', borderRadius: '100px', fontSize: '0.8rem', fontWeight: 'bold', color: 'white', marginBottom: '10px' }}>ahlsite</div>
                <h2 style={{ fontSize: '1.2rem', marginBottom: '4px' }}>Ángel Hortigüela Llamo</h2>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>© Copyright 2026</p>
              </div>
            </div>

            <button className="glow-btn" style={{ width: '100%', marginTop: 'auto' }} onClick={() => setShowInfo(false)}>Entendido</button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAlarm && (
          <motion.div
            style={{
              position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
              background: alarmStage === 1 ? '#ef4444' : '#1e1b4b', // Red for stage 1, Dark Indigo for stage 2
              zIndex: 1000, display: 'flex', flexDirection: 'column', alignItems: 'center',
              justifyContent: 'center', padding: '40px', textAlign: 'center'
            }}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          >
            {alarmStage === 1 ? (
              <>
                <AlertTriangle size={100} color="white" style={{ marginBottom: '24px' }} />
                <h1 style={{ fontSize: '3rem', fontWeight: '900', color: 'white' }}>¡ALERTA!</h1>
                <p style={{ fontSize: '1.2rem', color: 'white', marginBottom: '40px' }}>Detectada inactividad. SOS en:</p>
              </>
            ) : (
              <>
                <div style={{ animation: 'pulse-warn 1s infinite', background: '#eab308', borderRadius: '50%', padding: '20px', marginBottom: '24px' }}>
                  <Shield size={80} color="white" />
                </div>
                <h1 style={{ fontSize: '2rem', fontWeight: '900', color: '#eab308' }}>MODO GUARDIÁN ACTIVO</h1>
                <p style={{ fontSize: '1.1rem', color: 'white', marginBottom: '40px' }}>Enviando aviso autónomo a tus contactos en:</p>
              </>
            )}

            <div style={{
              fontSize: '5rem', fontWeight: '900', color: 'white',
              background: 'rgba(0,0,0,0.2)', width: '150px', height: '150px',
              borderRadius: '50%', display: 'flex', alignItems: 'center',
              justifyContent: 'center', marginBottom: '40px',
              border: alarmStage === 2 ? '4px solid #eab308' : 'none'
            }}>
              {alarmCountdown}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '16px', width: '100%' }}>
              <button className="glow-btn" style={{ background: 'white', color: alarmStage === 1 ? '#ef4444' : '#1e1b4b', height: '80px', fontSize: '1.5rem' }} onClick={stopAlarm}>ESTOY BIEN</button>

              {alarmCountdown === 0 && alarmStage === 1 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {emergencyContacts.map((phone, idx) => (
                    <a key={idx} href={getSOSLink(phone)} className="glow-btn" style={{ textDecoration: 'none', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
                      <MessageSquare size={24} /> SMS SOS ({phone || `Contacto ${idx + 1}`})
                    </a>
                  ))}
                  <a href="tel:112" className="glow-btn" style={{ textDecoration: 'none', background: '#ef4444', border: '2px solid white', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
                    <Phone size={24} /> LLAMAR 112
                  </a>
                </div>
              )}

              {alarmStage === 2 && (
                <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.8rem' }}>
                  Si no detienes la alarma, se enviará un WhatsApp automático con tu ubicación.
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default App;
