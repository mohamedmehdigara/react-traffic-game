import React, { useEffect } from 'react';
import { create } from 'zustand';
import styled, { keyframes, css } from 'styled-components';

// --- ZUSTAND STORE ---
const useTrafficStore = create((set, get) => ({
  score: 0,
  combo: 1,
  anger: 0,
  status: 'playing',
  lights: { northSouth: 'green', eastWest: 'red' },
  cars: [],
  spawnRate: 3000,

  toggleNS: () => {
    const { lights } = get();
    if (lights.northSouth === 'yellow' || lights.eastWest === 'yellow') return;
    if (lights.northSouth === 'green') {
      set((s) => ({ lights: { ...s.lights, northSouth: 'yellow' } }));
      setTimeout(() => set((s) => ({ lights: { northSouth: 'red', eastWest: 'green' } })), 1500);
    }
  },

  toggleEW: () => {
    const { lights } = get();
    if (lights.northSouth === 'yellow' || lights.eastWest === 'yellow') return;
    if (lights.eastWest === 'green') {
      set((s) => ({ lights: { ...s.lights, eastWest: 'yellow' } }));
      setTimeout(() => set((s) => ({ lights: { eastWest: 'red', northSouth: 'green' } })), 1500);
    }
  },

  spawnCar: () => {
    if (get().status !== 'playing') return;
    const directions = ['north', 'south', 'east', 'west'];
    const lane = directions[Math.floor(Math.random() * directions.length)];
    const isAmbulance = Math.random() < 0.07;
    
    const newCar = {
      id: Math.random(),
      lane,
      progress: -5,
      anger: 0,
      isAmbulance,
      speed: isAmbulance ? 2.2 : 1.1 + Math.random() * 0.4,
      variant: Math.floor(Math.random() * 3),
    };
    set((state) => ({ cars: [...state.cars, newCar] }));
  },

  tick: () => set((state) => {
    if (state.status !== 'playing') return state;

    let globalAngerChange = -0.02; 
    const sortedCars = [...state.cars].sort((a, b) => b.progress - a.progress);
    
    const nextCars = sortedCars.map((car, index) => {
      const isNS = car.lane === 'north' || car.lane === 'south';
      const light = isNS ? state.lights.northSouth : state.lights.eastWest;
      
      // Stop detection logic
      const carAhead = sortedCars.find((o, i) => o.lane === car.lane && o.progress > car.progress && i !== index);
      const isBlockedByCar = carAhead && (carAhead.progress - car.progress) < 10;
      const isAtStop = car.progress >= 34 && car.progress < 38;
      const isBlockedByLight = isAtStop && (light === 'red' || light === 'yellow');

      if (isBlockedByLight || isBlockedByCar) {
        const gain = car.isAmbulance ? 1.0 : 0.12;
        globalAngerChange += gain * 0.4;
        return { ...car, anger: Math.min(car.anger + gain, 100) };
      }

      const speedBoost = (light === 'green' && car.progress > 30 && car.progress < 50) ? 0.6 : 0;
      return { ...car, progress: car.progress + car.speed + speedBoost, anger: Math.max(0, car.anger - 0.05) };
    }).filter(c => c.progress < 110);

    const cleared = state.cars.length - nextCars.length;
    const newScore = state.score + (cleared * 10 * Math.floor(state.combo));
    const newCombo = cleared > 0 ? state.combo + 0.2 : Math.max(1, state.combo - 0.02);
    const finalAnger = Math.max(0, Math.min(state.anger + globalAngerChange, 100));

    return { 
      cars: nextCars, 
      anger: finalAnger, 
      score: newScore,
      combo: newCombo,
      status: finalAnger >= 100 ? 'riot' : 'playing',
      spawnRate: Math.max(800, 3000 - (newScore / 20))
    };
  }),

  reset: () => set({ score: 0, combo: 1, anger: 0, cars: [], status: 'playing', lights: { northSouth: 'green', eastWest: 'red' }})
}));

// --- STYLING ---
const shake = keyframes`
  0% { transform: translate(0,0); } 25% { transform: translate(1px, 1px); } 75% { transform: translate(-1px, -1px); }
`;

const AppContainer = styled.div`
  width: 100vw; height: 100vh; background: #121212;
  display: flex; align-items: center; justify-content: center;
  font-family: 'Inter', sans-serif; overflow: hidden;
`;

const RoadBox = styled.div`
  position: relative; width: 600px; height: 600px; background: #2c3e50;
  border: 10px solid #1a1a1a; box-shadow: 0 0 40px rgba(0,0,0,0.6);
`;

const Car = styled.div.attrs(props => ({
  style: {
    backgroundColor: props.isAmbulance ? '#fff' : `hsl(${130 - props.anger * 1.3}, 75%, 50%)`,
    ...getCoordinates(props.lane, props.progress),
    width: props.lane === 'north' || props.lane === 'south' ? '28px' : '45px',
    height: props.lane === 'north' || props.lane === 'south' ? '45px' : '28px',
  }
}))`
  position: absolute; border-radius: 4px; z-index: 10;
  border: 1px solid rgba(0,0,0,0.2); box-shadow: 0 2px 4px rgba(0,0,0,0.4);
  ${props => props.anger > 60 && css`animation: ${shake} 0.1s infinite;`}
  &::after { content: '${props => props.isAmbulance ? '🚑' : ''}'; display: block; text-align: center; line-height: 28px; }
`;

const LightTrigger = styled.div`
  position: absolute; background: #000; padding: 6px; border-radius: 8px;
  display: flex; flex-direction: column; gap: 4px; cursor: pointer; z-index: 100;
  top: ${p => p.y}; left: ${p => p.x}; border: 2px solid #333;
`;

const Bulb = styled.div`
  width: 20px; height: 20px; border-radius: 50%;
  background: ${p => p.active ? p.color : '#222'};
  box-shadow: ${p => p.active ? `0 0 15px ${p.color}` : 'none'};
`;

const UI = styled.div`
  position: absolute; top: 20px; left: 20px; color: white;
  background: rgba(0,0,0,0.8); padding: 20px; border-radius: 12px; width: 220px;
`;

function getCoordinates(lane, progress) {
  const p = `${progress}%`;
  const invP = `${100 - progress}%`;
  switch (lane) {
    case 'north': return { left: '265px', top: p, transform: 'rotate(180deg)' };
    case 'south': return { left: '305px', top: invP };
    case 'east':  return { top: '305px', left: p };
    case 'west':  return { top: '265px', left: invP, transform: 'rotate(180deg)' };
    default: return {};
  }
}

export default function App() {
  const s = useTrafficStore();

  useEffect(() => {
    const tickInterval = setInterval(s.tick, 40);
    return () => clearInterval(tickInterval);
  }, [s.tick]);

  useEffect(() => {
    const spawnInterval = setInterval(s.spawnCar, s.spawnRate);
    return () => clearInterval(spawnInterval);
  }, [s.spawnCar, s.spawnRate]);

  return (
    <AppContainer>
      <UI>
        <h3 style={{margin: '0 0 10px 0'}}>TRAFFIC OPS</h3>
        <div style={{fontSize: '28px', color: '#f1c40f'}}>${s.score}</div>
        <div style={{fontSize: '12px', marginTop: '10px'}}>COMBO: {s.combo.toFixed(1)}x</div>
        <div style={{fontSize: '12px', marginTop: '10px'}}>CITY PATIENCE:</div>
        <div style={{width: '100%', height: '8px', background: '#333', borderRadius: '4px', marginTop: '5px', overflow: 'hidden'}}>
          <div style={{width: `${s.anger}%`, height: '100%', background: s.anger > 75 ? '#ff4757' : '#2ecc71', transition: 'width 0.3s'}} />
        </div>
      </UI>

      <RoadBox>
        <LightTrigger x="180px" y="140px" onClick={s.toggleNS}>
          <Bulb color="#ff4757" active={s.lights.northSouth === 'red'} />
          <Bulb color="#f1c40f" active={s.lights.northSouth === 'yellow'} />
          <Bulb color="#2ecc71" active={s.lights.northSouth === 'green'} />
        </LightTrigger>

        <LightTrigger x="380px" y="380px" onClick={s.toggleEW}>
          <Bulb color="#ff4757" active={s.lights.eastWest === 'red'} />
          <Bulb color="#f1c40f" active={s.lights.eastWest === 'yellow'} />
          <Bulb color="#2ecc71" active={s.lights.eastWest === 'green'} />
        </LightTrigger>

        {s.cars.map(c => <Car key={c.id} {...c} />)}
      </RoadBox>

      {s.status !== 'playing' && (
        <div style={{position:'absolute', inset:0, background:'rgba(0,0,0,0.95)', color:'white', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', zIndex:1000}}>
          <h1 style={{fontSize: '48px'}}>GRIDLOCK</h1>
          <p>The city patience has run out.</p>
          <button onClick={s.reset} style={{marginTop:'20px', padding:'12px 30px', cursor:'pointer', background:'#2ecc71', border:'none', color:'white', borderRadius:'6px', fontWeight:'bold'}}>RETRY</button>
        </div>
      )}
    </AppContainer>
  );
}