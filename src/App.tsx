/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { SeatMap } from './components/SeatMap/SeatMap';
import { SeatMapBuilder } from './components/SeatMap/SeatMapBuilder';

export default function App() {
  const [mode, setMode] = useState<'view' | 'build'>('view');

  return (
    <div className="w-full h-screen bg-neutral-950 text-white relative">
      {mode === 'view' ? <SeatMap /> : <SeatMapBuilder />}
      
      <div className="absolute top-4 right-4 z-50 bg-black/50 backdrop-blur rounded-lg p-1 border border-white/10 flex gap-1">
        <button 
          onClick={() => setMode('view')}
          className={`px-3 py-1 rounded text-sm font-medium transition-colors ${mode === 'view' ? 'bg-white text-black' : 'text-gray-400 hover:text-white'}`}
        >
          View
        </button>
        <button 
          onClick={() => setMode('build')}
          className={`px-3 py-1 rounded text-sm font-medium transition-colors ${mode === 'build' ? 'bg-white text-black' : 'text-gray-400 hover:text-white'}`}
        >
          Build
        </button>
      </div>
    </div>
  );
}
