import React, { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import styled, { keyframes, css } from 'styled-components';

// --- ZUSTAND STORE: THE CITY ENGINE ---
const useTrafficStore = create((set, get) => ({
  score: 0,
  combo: 1,
  anger: 0,
  time: 0, 
  isRaining: false,
  status: 'playing',
  lights: { northSouth: 'green', eastWest: 'red' },
  cars: [],
  spawnRate: 3000,

  toggleNS: () => {
    const { lights } = get();
    if (lights.northSouth === 'yellow' || lights.eastWest === 'yellow') return;
    if (lights.northSouth === 'green') {
      set((s) => ({ lights: { ...s.lights, northSouth: 'yellow' } }));
      setTimeout(() => set((s) => ({ lights: { northSouth: 'red', eastWest: 'green' } })), 1200);
    }
  },

  toggleEW: () => {
    const { lights } = get();
    if (lights.northSouth === 'yellow' || lights.eastWest === 'yellow') return;
    if (lights.eastWest === 'green') {
      set((s) => ({ lights: { ...s.lights, eastWest: 'yellow' } }));
      setTimeout(() => set((s) => ({ lights: { eastWest: 'red', northSouth: 'green' } })), 1200);
    }
  },

  spawnCar: () => {
    if (get().status !== 'playing') return;
    const directions = ['north', 'south', 'east', 'west'];
    const lane = directions[Math.floor(Math.random() * directions.length)];
    const isAmbulance = Math.random() < 0.08;
    
    const newCar = {
      id: Math.random(),
      lane,
      progress: -10,
      anger: 0,
      isAmbulance,
      speed: (isAmbulance ? 2.2 : 1.1 + Math.random() * 0.4) * (get().isRaining ? 0.8 : 1),
    };
    set((state) => ({ cars: [...state.cars, newCar] }));
  },

  tick: () => set((state) => {
    if (state.status !== 'playing') return state;

    const nextTime = (state.time + 1) % 2400;
    const nextRain = nextTime % 1000 === 0 ? Math.random() > 0.8 : state.isRaining;
    
    let globalAngerChange = -0.05; 
    const sortedCars = [...state.cars].sort((a, b) => b.progress - a.progress);
    
    const nextCars = sortedCars.map((car, index) => {
      const isNS = car.lane === 'north' || car.lane === 'south';
      const light = isNS ? state.lights.northSouth : state.lights.eastWest;
      
      // PRECISE BUMPER LOGIC: Check distance to car in front
      const carAhead = sortedCars.find((o, i) => o.lane === car.lane && o.progress > car.progress && i !== index);
      const dist = carAhead ? carAhead.progress - car.progress : 100;
      
      const isBlockedByCar = dist < 12; // Standard car length buffer
      const isAtStop = car.progress >= 33 && car.progress < 37.5;
      const isBlockedByLight = isAtStop && (light === 'red' || light === 'yellow');

      if (isBlockedByLight || isBlockedByCar) {
        const penalty = car.isAmbulance ? 1.4 : 0.18;
        globalAngerChange += penalty * 0.45;
        return { ...car, anger: Math.min(car.anger + penalty, 100) };
      }

      // Smooth progress with minor speed variations
      return { ...car, progress: car.progress + car.speed, anger: Math.max(0, car.anger - 0.15) };
    }).filter(c => c.progress < 115);

    const cleared = state.cars.length - nextCars.length;
    const newScore = state.score + (cleared * 15 * Math.floor(state.combo));
    const newCombo = cleared > 0 ? state.combo + 0.1 : Math.max(1, state.combo - 0.005);
    const finalAnger = Math.max(0, Math.min(state.anger + globalAngerChange, 100));

    return { 
      cars: nextCars, 
      anger: finalAnger, 
      score: newScore,
      combo: newCombo,
      time: nextTime,
      isRaining: nextRain,
      status: finalAnger >= 100 ? 'riot' : 'playing',
      spawnRate: Math.max(600, 3000 - (newScore / 30))
    };
  }),

  reset: () => set({ score: 0, combo: 1, anger: 0, cars: [], status: 'playing', time: 0, isRaining: false })
}));

// --- STYLED COMPONENTS ---
const pulse = keyframes`
  0% { opacity: 1; } 50% { opacity: 0.5; } 100% { opacity: 1; }
`;

const rainAnim = keyframes`
  from { background-position: 0 0; } to { background-position: 50px 500px; }
`;

const GameContainer = styled.div`
  width: 100vw; height: 100vh;
  background: ${p => p.isNight ? '#0d1117' : '#1e272e'};
  transition: background 5s ease;
  display: flex; align-items: center; justify-content: center;
  font-family: 'JetBrains Mono', monospace; overflow: hidden;
  position: relative;

  ${p => p.isRaining && css`
    &::after {
      content: ''; position: absolute; inset: 0; pointer-events: none;
      background: url('https://www.transparenttextures.com/patterns/carbon-fibre.png');
      opacity: 0.2; animation: ${rainAnim} 0.4s linear infinite; z-index: 200;
    }
  `}
`;

const RoadBox = styled.div`
  position: relative; width: 600px; height: 600px; 
  background: ${p => p.isNight ? '#243447' : '#2c3e50'};
  border: 15px solid #111; box-shadow: 0 0 100px rgba(0,0,0,0.8);
  transition: background 5s ease;
`;

const Car = styled.div.attrs(p => ({
  style: {
    backgroundColor: p.isAmbulance ? '#fff' : `hsl(${130 - p.anger * 1.3}, 85%, ${p.isNight ? '40%' : '55%'})`,
    transform: getTransform(p.lane, p.progress),
    boxShadow: p.isNight ? '0 0 15px rgba(255,255,255,0.3)' : '0 4px 10px rgba(0,0,0,0.3)'
  }
}))`
  position: absolute; width: 32px; height: 52px; border-radius: 4px; z-index: 10;
  display: flex; align-items: center; justify-content: center;
  border: 1px solid rgba(0,0,0,0.2); transition: background-color 0.2s;
  ${p => (p.lane === 'east' || p.lane === 'west') && 'width: 52px; height: 32px;'}
  ${p => p.isAmbulance && css`animation: ${pulse} 0.2s infinite; border: 2px solid #3498db;`}
  
  &::before {
    content: '${p => p.anger > 60 ? '💢' : ''}';
    position: absolute; top: -25px; font-size: 16px;
  }
  &::after { content: '${p => p.isAmbulance ? '🚑' : ''}'; font-size: 20px; }
`;

const SignalGroup = styled.div`
  position: absolute; background: #000; padding: 10px; border-radius: 10px;
  display: flex; flex-direction: column; gap: 8px; cursor: pointer; z-index: 100;
  top: ${p => p.y}; left: ${p => p.x}; border: 3px solid #333;
  &:hover { border-color: #555; transform: scale(1.02); }
  transition: transform 0.1s;
`;

const Bulb = styled.div`
  width: 24px; height: 24px; border-radius: 50%;
  background: ${p => p.on ? p.c : '#1a1a1a'};
  box-shadow: ${p => p.on ? `0 0 25px ${p.c}` : 'none'};
`;

const UI = styled.div`
  position: absolute; top: 40px; left: 40px; color: white;
  background: rgba(0,0,0,0.9); padding: 30px; border-radius: 24px;
  width: 260px; backdrop-filter: blur(10px); border: 1px solid rgba(255,255,255,0.1);
  z-index: 300; box-shadow: 0 20px 40px rgba(0,0,0,0.5);
`;

function getTransform(lane, progress) {
  const p = `${progress}%`;
  const invP = `calc(${100 - progress}% - 52px)`;
  switch (lane) {
    case 'north': return `translate(262px, ${p}) rotate(180deg)`;
    case 'south': return `translate(306px, ${invP})`;
    case 'east':  return `translate(${p}, 306px)`;
    case 'west':  return `translate(${invP}, 262px) rotate(180deg)`;
    default: return '';
  }
}

// --- MAIN APP ---
export default function App() {
  const s = useTrafficStore();
  const isNight = s.time > 1200;

  useEffect(() => {
    const t = setInterval(s.tick, 40);
    const sp = setInterval(s.spawnCar, s.spawnRate);
    return () => { clearInterval(t); clearInterval(sp); };
  }, [s.tick, s.spawnCar, s.spawnRate]);

  return (
    <GameContainer isNight={isNight} isRaining={s.isRaining}>
      <UI>
        <div style={{fontSize: '12px', letterSpacing: '3px', opacity: 0.5, marginBottom: '5px'}}>GRIDLOCK OS</div>
        <div style={{fontSize: '42px', fontWeight: '900', color: '#f1c40f'}}>${s.score.toLocaleString()}</div>
        <div style={{margin: '20px 0', fontSize: '14px'}}>
          <div style={{display:'flex', justifyContent:'space-between', marginBottom: '10px'}}>
            <span>Multiplier</span>
            <span style={{color: '#f1c40f'}}>{s.combo.toFixed(1)}x</span>
          </div>
          <div style={{display:'flex', justifyContent:'space-between'}}>
            <span>Environment</span>
            <span>{s.isRaining ? '🌧️' : '☀️'} {isNight ? '🌙' : '☀️'}</span>
          </div>
        </div>
        <div style={{fontSize: '10px', marginBottom: '8px', opacity: 0.6}}>CITIZEN PATIENCE</div>
        <div style={{width: '100%', height: '10px', background: '#222', borderRadius: '5px', overflow: 'hidden'}}>
          <div style={{width: `${100 - s.anger}%`, height: '100%', background: s.anger > 75 ? '#ff4757' : '#2ecc71', transition: 'width 0.4s'}} />
        </div>
      </UI>

      <RoadBox isNight={isNight}>
        {/* Lights */}
        <SignalGroup x="160px" y="130px" onClick={s.toggleNS}>
          <Bulb c="#ff4757" on={s.lights.northSouth === 'red'} />
          <Bulb c="#f1c40f" on={s.lights.northSouth === 'yellow'} />
          <Bulb c="#2ecc71" on={s.lights.northSouth === 'green'} />
        </SignalGroup>

        <SignalGroup x="400px" y="400px" onClick={s.toggleEW}>
          <Bulb c="#ff4757" on={s.lights.eastWest === 'red'} />
          <Bulb c="#f1c40f" on={s.lights.eastWest === 'yellow'} />
          <Bulb c="#2ecc71" on={s.lights.eastWest === 'green'} />
        </SignalGroup>

        {s.cars.map(c => <Car key={c.id} {...c} isNight={isNight} />)}
      </RoadBox>

      {s.status === 'riot' && (
        <div style={{position:'absolute', inset:0, background:'rgba(0,0,0,0.95)', color:'white', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', zIndex:1000}}>
          <h1 style={{fontSize: '82px', margin: 0, fontWeight: '900'}}>RIOTS</h1>
          <p style={{fontSize: '20px', opacity: 0.7}}>Patience has reached 0%.</p>
          <div style={{fontSize: '48px', margin: '30px 0', color: '#f1c40f'}}>${s.score.toLocaleString()}</div>
          <button onClick={s.reset} style={{padding:'20px 60px', fontSize:'20px', cursor:'pointer', background:'#2ecc71', border:'none', color:'white', borderRadius:'50px', fontWeight:'bold', transition: '0.2s', boxShadow: '0 10px 40px rgba(46, 204, 113, 0.4)'}}>REBOOT SYSTEM</button>
        </div>
      )}
    </GameContainer>
  );
}