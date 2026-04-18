import React, { useEffect, useRef } from 'react';
import { create } from 'zustand';
import styled, { keyframes, css } from 'styled-components';

// --- ZUSTAND STORE: THE URBAN CORE ---
const useTrafficStore = create((set, get) => ({
  score: 0,
  anger: 0,
  time: 0,
  status: 'playing',
  lights: { northSouth: 'green', eastWest: 'red' },
  cars: [],
  empCharge: 100,
  
  toggleNS: () => {
    const { lights, status } = get();
    if (status !== 'playing' || lights.northSouth !== 'green') return;
    set((s) => ({ lights: { ...s.lights, northSouth: 'yellow' } }));
    setTimeout(() => set((s) => ({ lights: { northSouth: 'red', eastWest: 'green' } })), 1000);
  },

  toggleEW: () => {
    const { lights, status } = get();
    if (status !== 'playing' || lights.eastWest !== 'green') return;
    set((s) => ({ lights: { ...s.lights, eastWest: 'yellow' } }));
    setTimeout(() => set((s) => ({ lights: { eastWest: 'red', northSouth: 'green' } })), 1000);
  },

  // Strategic Ability: Clear intersection in panic
  triggerEMP: () => {
    const { empCharge, status } = get();
    if (empCharge < 100 || status !== 'playing') return;
    set(s => ({
      empCharge: 0,
      cars: s.cars.filter(c => c.progress < 25 || c.progress > 60),
      score: Math.max(0, s.score - 500)
    }));
  },

  spawnCar: () => {
    const { status, cars } = get();
    if (status !== 'playing' || cars.length > 55) return;
    
    const directions = ['north', 'south', 'east', 'west'];
    const lane = directions[Math.floor(Math.random() * directions.length)];
    const isVIP = Math.random() < 0.05;
    const isEmergency = !isVIP && Math.random() < 0.08;
    
    set((state) => ({ 
      cars: [...state.cars, {
        id: Math.random(),
        lane,
        progress: -15,
        anger: 0,
        isVIP,
        isEmergency,
        speed: (isEmergency ? 3.5 : isVIP ? 1.8 : 1.3 + Math.random() * 0.7),
      }] 
    }));
  },

  tick: () => set((state) => {
    if (state.status !== 'playing') return state;

    const nextTime = (state.time + 1) % 10000;
    let angerDelta = -0.12; 
    const sorted = [...state.cars].sort((a, b) => b.progress - a.progress);
    
    const nextCars = sorted.map((car, idx) => {
      const isNS = car.lane === 'north' || car.lane === 'south';
      const light = isNS ? state.lights.northSouth : state.lights.eastWest;
      
      const ahead = sorted.find((o, i) => o.lane === car.lane && o.progress > car.progress && i !== idx);
      const isBlockedByCar = ahead && (ahead.progress - car.progress) < 16;
      const isAtStop = car.progress >= 30 && car.progress < 36;
      const isBlockedByLight = isAtStop && (light === 'red' || light === 'yellow');

      if (isBlockedByLight || isBlockedByCar) {
        const gain = car.isEmergency ? 2.5 : car.isVIP ? 1.5 : 0.4;
        angerDelta += gain * 0.5;
        return { ...car, anger: Math.min(car.anger + gain, 100) };
      }

      return { ...car, progress: car.progress + car.speed, anger: Math.max(0, car.anger - 0.4) };
    }).filter(c => c.progress < 120);

    const clearedCount = state.cars.length - nextCars.length;
    return { 
      cars: nextCars, 
      anger: Math.max(0, Math.min(state.anger + angerDelta, 100)),
      score: state.score + (clearedCount * 200),
      empCharge: Math.min(100, state.empCharge + 0.1),
      time: nextTime,
      status: state.anger >= 100 ? 'riot' : 'playing'
    };
  }),

  reset: () => set({ score: 0, anger: 0, cars: [], status: 'playing', empCharge: 100 })
}));

// --- STYLED COMPONENTS ---
const HUD = styled.div`
  position: absolute; left: 40px; top: 40px; width: 300px;
  background: rgba(15, 23, 42, 0.9); padding: 25px; border-radius: 12px;
  border: 1px solid #334155; font-family: 'Inter', sans-serif;
`;

const PlayField = styled.div`
  position: relative; width: 660px; height: 660px;
  background: #1e293b; border: 20px solid #0f172a;
  box-shadow: 0 0 100px rgba(0,0,0,0.6);
`;

const Car = styled.div.attrs(p => ({
  style: {
    backgroundColor: p.isEmergency ? '#ef4444' : p.isVIP ? '#f1c40f' : `hsl(${140 - p.anger * 1.4}, 85%, 50%)`,
    transform: getCarPos(p.lane, p.progress),
    boxShadow: p.isVIP ? '0 0 15px #f1c40f' : p.isEmergency ? '0 0 20px #ef4444' : '0 4px 6px rgba(0,0,0,0.3)'
  }
}))`
  position: absolute; width: 38px; height: 60px; border-radius: 5px; z-index: 10;
  ${p => (p.lane === 'east' || p.lane === 'west') && 'width: 60px; height: 38px;'}
  &::after { content: '${p => p.isEmergency ? '🚑' : p.isVIP ? '👑' : ''}'; display: flex; justify-content: center; padding-top: 10px; font-size: 20px;}
`;

function getCarPos(lane, progress) {
  const p = `${progress}%`;
  const invP = `calc(${100 - progress}% - 60px)`;
  switch (lane) {
    case 'north': return `translate(285px, ${p}) rotate(180deg)`;
    case 'south': return `translate(335px, ${invP})`;
    case 'east':  return `translate(${p}, 335px)`;
    case 'west':  return `translate(${invP}, 285px) rotate(180deg)`;
    default: return '';
  }
}

const Control = styled.div`
  position: absolute; background: #000; padding: 12px; border-radius: 12px;
  display: flex; flex-direction: column; gap: 8px; cursor: pointer;
  top: ${p => p.y}; left: ${p => p.x}; border: 2px solid #334155;
`;

const Bulb = styled.div`
  width: 28px; height: 28px; border-radius: 50%;
  background: ${p => p.active ? p.c : '#1e293b'};
  box-shadow: ${p => p.active ? `0 0 25px ${p.c}` : 'none'};
`;

export default function App() {
  const s = useTrafficStore();

  useEffect(() => {
    const t = setInterval(s.tick, 40);
    const sp = setInterval(s.spawnCar, 2200);
    return () => { clearInterval(t); clearInterval(sp); };
  }, [s.tick, s.spawnCar]);

  return (
    <div style={{width:'100vw', height:'100vh', background:'#020617', display:'flex', alignItems:'center', justifyContent:'center'}}>
      <HUD>
        <h1 style={{color:'#fff', margin:0}}>${s.score.toLocaleString()}</h1>
        <div style={{margin:'20px 0'}}>
          <div style={{display:'flex', justifyContent:'space-between', fontSize:'12px', color:'#94a3b8'}}>
            <span>CITIZEN ANGER</span>
            <span style={{color: s.anger > 80 ? '#ef4444' : '#22c55e'}}>{Math.floor(s.anger)}%</span>
          </div>
          <div style={{width:'100%', height:'6px', background:'#0f172a', borderRadius:'10px', marginTop:'5px'}}>
            <div style={{width:`${s.anger}%`, height:'100%', background: s.anger > 75 ? '#ef4444' : '#3b82f6', transition:'width 0.3s'}} />
          </div>
        </div>
        
        <button 
          onClick={s.triggerEMP}
          disabled={s.empCharge < 100}
          style={{
            width:'100%', padding:'15px', borderRadius:'8px', border:'none',
            background: s.empCharge >= 100 ? 'linear-gradient(45deg, #6366f1, #a855f7)' : '#1e293b',
            color:'#fff', fontWeight:'bold', cursor:'pointer'
          }}
        >
          {s.empCharge < 100 ? `RECHARGING EMP (${Math.floor(s.empCharge)}%)` : 'TRIGGER EMP PULSE'}
        </button>
      </HUD>

      <PlayField>
        <Control x="170px" y="130px" onClick={s.toggleNS}>
          <Bulb c="#ef4444" active={s.lights.northSouth === 'red'} />
          <Bulb c="#fbbf24" active={s.lights.northSouth === 'yellow'} />
          <Bulb c="#22c55e" active={s.lights.northSouth === 'green'} />
        </Control>

        <Control x="430px" y="440px" onClick={s.toggleEW}>
          <Bulb c="#ef4444" active={s.lights.eastWest === 'red'} />
          <Bulb c="#fbbf24" active={s.lights.eastWest === 'yellow'} />
          <Bulb c="#22c55e" active={s.lights.eastWest === 'green'} />
        </Control>

        {s.cars.map(c => <Car key={c.id} {...c} />)}
      </PlayField>

      {s.status === 'riot' && (
        <div style={{position:'absolute', inset:0, background:'rgba(2, 6, 23, 0.98)', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', zIndex:1000}}>
          <h1 style={{color:'#ef4444', fontSize:'72px', fontWeight:'900'}}>GRIDLOCK</h1>
          <button onClick={s.reset} style={{padding:'20px 60px', background:'#3b82f6', color:'#fff', border:'none', borderRadius:'50px', cursor:'pointer', fontWeight:'bold', fontSize:'20px'}}>REBOOT CITY</button>
        </div>
      )}
    </div>
  );
}