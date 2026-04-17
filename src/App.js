import React, { useEffect, useRef } from 'react';
import { create } from 'zustand';
import styled, { keyframes, css } from 'styled-components';

// --- ZUSTAND STORE ---
const useTrafficStore = create((set, get) => ({
  score: 0,
  combo: 1,
  anger: 0,
  time: 0,
  isRaining: false,
  pedestriansActive: false,
  status: 'playing',
  lights: { northSouth: 'green', eastWest: 'red' },
  cars: [],
  spawnRate: 3000,
  empCooldown: 0,

  toggleNS: () => {
    const { lights } = get();
    if (lights.northSouth !== 'green') return;
    set((s) => ({ lights: { ...s.lights, northSouth: 'yellow' } }));
    setTimeout(() => {
      set((s) => ({ lights: { northSouth: 'red', eastWest: 'green' } }));
    }, 1200);
  },

  toggleEW: () => {
    const { lights } = get();
    if (lights.eastWest !== 'green') return;
    set((s) => ({ lights: { ...s.lights, eastWest: 'yellow' } }));
    setTimeout(() => {
      set((s) => ({ lights: { eastWest: 'red', northSouth: 'green' } }));
    }, 1200);
  },

  useEMP: () => {
    const { score, empCooldown, status } = get();
    if (score < 500 || empCooldown > 0 || status !== 'playing') return;
    set(s => ({
      score: s.score - 500,
      cars: s.cars.filter(c => c.progress < 30 || c.progress > 55),
      anger: Math.max(0, s.anger - 30),
      empCooldown: 400 
    }));
  },

  spawnCar: () => {
    const { status, isRaining, cars } = get();
    if (status !== 'playing' || cars.length > 40) return;
    
    const directions = ['north', 'south', 'east', 'west'];
    const lane = directions[Math.floor(Math.random() * directions.length)];
    const isAmbulance = Math.random() < 0.08;
    
    const newCar = {
      id: Math.random(),
      lane,
      progress: -12,
      anger: 0,
      isAmbulance,
      speed: (isAmbulance ? 2.6 : 1.2 + Math.random() * 0.6) * (isRaining ? 0.75 : 1),
    };
    set((state) => ({ cars: [...state.cars, newCar] }));
  },

  tick: () => set((state) => {
    if (state.status !== 'playing') return state;

    const nextTime = (state.time + 1) % 4800;
    const nextRain = nextTime % 1500 === 0 ? Math.random() > 0.8 : state.isRaining;
    const nextPeds = nextTime % 2000 > 1800; 
    
    let angerDelta = -0.06; 
    const sorted = [...state.cars].sort((a, b) => b.progress - a.progress);
    
    const nextCars = sorted.map((car, idx) => {
      const isNS = car.lane === 'north' || car.lane === 'south';
      const light = isNS ? state.lights.northSouth : state.lights.eastWest;
      
      const ahead = sorted.find((o, i) => o.lane === car.lane && o.progress > car.progress && i !== idx);
      const isBlockedByCar = ahead && (ahead.progress - car.progress) < 14;
      const isAtStop = car.progress >= 31 && car.progress < 37;
      const isBlockedByLight = isAtStop && (light === 'red' || light === 'yellow' || state.pedestriansActive);

      if (isBlockedByLight || isBlockedByCar) {
        const gain = car.isAmbulance ? 1.8 : 0.25;
        angerDelta += gain * 0.4;
        return { ...car, anger: Math.min(car.anger + gain, 100) };
      }

      return { ...car, progress: car.progress + car.speed, anger: Math.max(0, car.anger - 0.2) };
    }).filter(c => c.progress < 115);

    const clearedCount = state.cars.length - nextCars.length;
    const newScore = state.score + (clearedCount * 25 * Math.floor(state.combo));
    const newCombo = clearedCount > 0 ? state.combo + 0.15 : Math.max(1, state.combo - 0.01);
    const finalAnger = Math.max(0, Math.min(state.anger + angerDelta, 100));

    return { 
      cars: nextCars, 
      anger: finalAnger, 
      score: newScore,
      combo: newCombo,
      time: nextTime,
      isRaining: nextRain,
      pedestriansActive: nextPeds,
      empCooldown: Math.max(0, state.empCooldown - 1),
      status: finalAnger >= 100 ? 'riot' : 'playing',
      spawnRate: Math.max(700, 3000 - (newScore / 40))
    };
  }),

  reset: () => set({ score: 0, combo: 1, anger: 0, cars: [], status: 'playing', time: 0, isRaining: false, empCooldown: 0 })
}));

// --- STYLING ---
const GameBox = styled.div`
  width: 100vw; height: 100vh; background: #0f1418;
  display: flex; align-items: center; justify-content: center;
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  color: white; overflow: hidden;
`;

const Dash = styled.div`
  position: absolute; top: 40px; left: 40px; width: 260px;
  background: rgba(0,0,0,0.85); padding: 25px; border-radius: 20px;
  border: 1px solid #333; z-index: 100;
`;

const Stage = styled.div`
  position: relative; width: 600px; height: 600px;
  background: #2c3e50; border: 15px solid #111;
  box-shadow: 0 0 100px rgba(0,0,0,0.5);
`;

const Car = styled.div.attrs(p => ({
  style: {
    backgroundColor: p.isAmbulance ? '#fff' : `hsl(${135 - p.anger * 1.3}, 80%, 50%)`,
    transform: getPos(p.lane, p.progress),
    boxShadow: p.isAmbulance ? '0 0 15px #ff4757' : '0 4px 6px rgba(0,0,0,0.2)'
  }
}))`
  position: absolute; width: 32px; height: 50px; border-radius: 4px; z-index: 10;
  border: 1px solid rgba(0,0,0,0.2); transition: background-color 0.2s;
  ${p => (p.lane === 'east' || p.lane === 'west') && 'width: 50px; height: 32px;'}
  &::after { content: '${p => p.isAmbulance ? '🚑' : ''}'; display: flex; justify-content: center; margin-top: 10px; font-size: 18px;}
`;

function getPos(lane, progress) {
  const p = `${progress}%`;
  const invP = `calc(${100 - progress}% - 50px)`;
  switch (lane) {
    case 'north': return `translate(265px, ${p}) rotate(180deg)`;
    case 'south': return `translate(310px, ${invP})`;
    case 'east':  return `translate(${p}, 310px)`;
    case 'west':  return `translate(${invP}, 265px) rotate(180deg)`;
    default: return '';
  }
}

const Light = styled.div`
  position: absolute; background: #000; padding: 10px; border-radius: 10px;
  display: flex; flex-direction: column; gap: 8px; cursor: pointer;
  top: ${p => p.y}; left: ${p => p.x}; border: 2px solid #444;
`;

const Bulb = styled.div`
  width: 24px; height: 24px; border-radius: 50%;
  background: ${p => p.active ? p.c : '#1a1a1a'};
  box-shadow: ${p => p.active ? `0 0 20px ${p.c}` : 'none'};
`;

export default function App() {
  const s = useTrafficStore();
  const spawnRef = useRef(s.spawnRate);

  useEffect(() => { spawnRef.current = s.spawnRate; }, [s.spawnRate]);

  useEffect(() => {
    const ticker = setInterval(s.tick, 40);
    return () => clearInterval(ticker);
  }, [s.tick]);

  useEffect(() => {
    let spawnTimeout;
    const loop = () => {
      s.spawnCar();
      spawnTimeout = setTimeout(loop, spawnRef.current);
    };
    spawnTimeout = setTimeout(loop, spawnRef.current);
    return () => clearTimeout(spawnTimeout);
  }, [s.spawnCar]);

  return (
    <GameBox>
      <Dash>
        <div style={{fontSize: '11px', opacity: 0.5, letterSpacing: '2px'}}>MONITORING SYSTEM</div>
        <div style={{fontSize: '44px', fontWeight: 'bold', color: '#f1c40f'}}>${s.score}</div>
        <div style={{margin: '15px 0', fontSize: '13px'}}>
          COMBO: {s.combo.toFixed(1)}x <br/>
          {s.pedestriansActive && <span style={{color: '#ff4757'}}>⚠️ PEDESTRIANS IN ROAD</span>}
        </div>
        <div style={{width: '100%', height: '8px', background: '#222', borderRadius: '4px', overflow: 'hidden'}}>
          <div style={{width: `${s.anger}%`, height: '100%', background: s.anger > 75 ? '#ff4757' : '#2ecc71', transition: 'width 0.3s'}} />
        </div>
        <button 
          disabled={s.score < 500 || s.empCooldown > 0} 
          onClick={s.useEMP}
          style={{width:'100%', marginTop:'20px', padding:'12px', background: s.score >= 500 && s.empCooldown === 0 ? '#00d2ff' : '#333', color: 'white', border:'none', borderRadius: '8px', cursor:'pointer', fontWeight:'bold'}}
        >
          {s.empCooldown > 0 ? `EMP READY IN ${Math.ceil(s.empCooldown/25)}s` : 'CLEAR INTERSECTION ($500)'}
        </button>
      </Dash>

      <Stage>
        <Light x="170px" y="140px" onClick={s.toggleNS}>
          <Bulb c="#ff4757" active={s.lights.northSouth === 'red'} />
          <Bulb c="#f1c40f" active={s.lights.northSouth === 'yellow'} />
          <Bulb c="#2ecc71" active={s.lights.northSouth === 'green'} />
        </Light>

        <Light x="400px" y="400px" onClick={s.toggleEW}>
          <Bulb c="#ff4757" active={s.lights.eastWest === 'red'} />
          <Bulb c="#f1c40f" active={s.lights.eastWest === 'yellow'} />
          <Bulb c="#2ecc71" active={s.lights.eastWest === 'green'} />
        </Light>

        {s.cars.map(c => <Car key={c.id} {...c} />)}
      </Stage>

      {s.status === 'riot' && (
        <div style={{position:'absolute', inset:0, background:'rgba(0,0,0,0.95)', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', zIndex:1000}}>
          <h1 style={{fontSize: '72px', color: '#ff4757'}}>GRIDLOCK</h1>
          <p>The city has descended into chaos.</p>
          <div style={{fontSize: '32px', margin: '20px'}}>${s.score}</div>
          <button onClick={s.reset} style={{padding:'15px 50px', background:'#2ecc71', color:'white', border:'none', borderRadius:'50px', cursor:'pointer', fontWeight:'bold'}}>RESTART</button>
        </div>
      )}
    </GameBox>
  );
}