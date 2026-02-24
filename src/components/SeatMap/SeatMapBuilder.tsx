import React, { useEffect, useRef, useState } from 'react';
import { SeatMapEngine, SpatialItem } from '../../lib/SeatMapEngine';
import { Venue, Section, Point } from '../../types';
import { Save, MousePointer, PenTool, Grid, Download, Plus, Trash2 } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { generateRectangularSection, generateCircularSection, RectangularParams, CircularParams } from '../../lib/generator';

export const SeatMapBuilder: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SeatMapEngine | null>(null);
  const [venue, setVenue] = useState<Venue>({
    id: uuidv4(),
    name: 'New Venue',
    width: 4000,
    height: 3000,
    sections: []
  });
  
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [sectionType, setSectionType] = useState<'rect' | 'circle'>('rect');
  
  // Wizard Params
  const [rectParams, setRectParams] = useState<RectangularParams>({
    rows: 10,
    seatsPerRow: 20,
    rowSpacing: 20,
    seatSpacing: 14
  });
  
  const [circleParams, setCircleParams] = useState<CircularParams>({
    rows: 10,
    innerRadius: 300,
    startAngle: 180,
    endAngle: 360,
    rowSpacing: 20,
    seatSpacing: 14
  });

  useEffect(() => {
    if (canvasRef.current && !engineRef.current) {
      engineRef.current = new SeatMapEngine(canvasRef.current);
      engineRef.current.mode = 'edit'; // Enable edit mode
      engineRef.current.loadVenue(venue);
      
      engineRef.current.onClick = (item) => {
        if (item && item.type === 'section') {
          setSelectedSectionId(item.id);
        } else {
          setSelectedSectionId(null);
        }
      };
    }
  }, []);

  // Update engine when venue changes
  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.loadVenue(venue);
    }
  }, [venue]);

  const handleCreateSection = () => {
    // Center of venue
    const cx = venue.width / 2;
    const cy = venue.height / 2;
    
    let newSection: Section;
    
    if (sectionType === 'rect') {
      newSection = generateRectangularSection(rectParams, cx - (rectParams.seatsPerRow * rectParams.seatSpacing) / 2, cy - (rectParams.rows * rectParams.rowSpacing) / 2);
    } else {
      newSection = generateCircularSection(circleParams, cx, cy);
    }
    
    setVenue(prev => ({
      ...prev,
      sections: [...prev.sections, newSection]
    }));
    
    setWizardOpen(false);
    setWizardStep(1);
    setSelectedSectionId(newSection.id);
  };
  
  const handleDeleteSection = () => {
    if (!selectedSectionId) return;
    setVenue(prev => ({
      ...prev,
      sections: prev.sections.filter(s => s.id !== selectedSectionId)
    }));
    setSelectedSectionId(null);
  };

  const handleDownload = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(venue));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "venue.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  return (
    <div className="flex h-screen bg-neutral-950 text-white font-sans">
      {/* Sidebar */}
      <div className="w-80 border-r border-white/10 bg-neutral-900 p-6 flex flex-col gap-6 overflow-y-auto">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Venue Builder</h1>
          <p className="text-sm text-gray-400">Design your seating chart</p>
        </div>
        
        <div className="flex flex-col gap-3">
          <button 
            onClick={() => setWizardOpen(true)}
            className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white py-3 rounded-xl font-bold transition-all shadow-lg shadow-emerald-900/20"
          >
            <Plus size={20} /> Add New Section
          </button>
        </div>

        {wizardOpen && (
          <div className="bg-white/5 border border-white/10 rounded-xl p-4 animate-in fade-in slide-in-from-left-4">
            <h3 className="font-bold mb-4 text-emerald-400">New Section Wizard</h3>
            
            {wizardStep === 1 && (
              <div className="space-y-4">
                <p className="text-sm text-gray-300">What shape is this section?</p>
                <div className="grid grid-cols-2 gap-2">
                  <button 
                    onClick={() => setSectionType('rect')}
                    className={`p-4 rounded-lg border ${sectionType === 'rect' ? 'border-emerald-500 bg-emerald-500/10' : 'border-white/10 hover:bg-white/5'} transition-colors`}
                  >
                    <div className="w-full h-8 border-2 border-current mb-2 rounded-sm opacity-50"></div>
                    <span className="text-sm font-medium">Rectangle</span>
                  </button>
                  <button 
                    onClick={() => setSectionType('circle')}
                    className={`p-4 rounded-lg border ${sectionType === 'circle' ? 'border-emerald-500 bg-emerald-500/10' : 'border-white/10 hover:bg-white/5'} transition-colors`}
                  >
                    <div className="w-full h-8 border-2 border-current mb-2 rounded-full opacity-50"></div>
                    <span className="text-sm font-medium">Curved</span>
                  </button>
                </div>
                <button onClick={() => setWizardStep(2)} className="w-full bg-white text-black py-2 rounded-lg font-bold mt-2">Next</button>
              </div>
            )}

            {wizardStep === 2 && sectionType === 'rect' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs uppercase text-gray-500 font-bold">Rows</label>
                  <input type="number" value={rectParams.rows} onChange={e => setRectParams({...rectParams, rows: +e.target.value})} className="w-full bg-black/50 border border-white/10 rounded p-2" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs uppercase text-gray-500 font-bold">Seats per Row</label>
                  <input type="number" value={rectParams.seatsPerRow} onChange={e => setRectParams({...rectParams, seatsPerRow: +e.target.value})} className="w-full bg-black/50 border border-white/10 rounded p-2" />
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setWizardStep(1)} className="flex-1 bg-white/10 py-2 rounded-lg">Back</button>
                  <button onClick={handleCreateSection} className="flex-1 bg-emerald-600 py-2 rounded-lg font-bold">Create</button>
                </div>
              </div>
            )}

            {wizardStep === 2 && sectionType === 'circle' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs uppercase text-gray-500 font-bold">Rows</label>
                  <input type="number" value={circleParams.rows} onChange={e => setCircleParams({...circleParams, rows: +e.target.value})} className="w-full bg-black/50 border border-white/10 rounded p-2" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs uppercase text-gray-500 font-bold">Inner Radius</label>
                  <input type="number" value={circleParams.innerRadius} onChange={e => setCircleParams({...circleParams, innerRadius: +e.target.value})} className="w-full bg-black/50 border border-white/10 rounded p-2" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs uppercase text-gray-500 font-bold">Start Angle</label>
                    <input type="number" value={circleParams.startAngle} onChange={e => setCircleParams({...circleParams, startAngle: +e.target.value})} className="w-full bg-black/50 border border-white/10 rounded p-2" />
                  </div>
                  <div>
                    <label className="text-xs uppercase text-gray-500 font-bold">End Angle</label>
                    <input type="number" value={circleParams.endAngle} onChange={e => setCircleParams({...circleParams, endAngle: +e.target.value})} className="w-full bg-black/50 border border-white/10 rounded p-2" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setWizardStep(1)} className="flex-1 bg-white/10 py-2 rounded-lg">Back</button>
                  <button onClick={handleCreateSection} className="flex-1 bg-emerald-600 py-2 rounded-lg font-bold">Create</button>
                </div>
              </div>
            )}
          </div>
        )}

        {selectedSectionId && (
          <div className="p-4 bg-white/5 rounded-xl border border-white/10">
            <h3 className="font-bold mb-2">Selected Section</h3>
            <p className="text-xs text-gray-400 mb-4">ID: {selectedSectionId.slice(0, 8)}...</p>
            <p className="text-xs text-gray-400 mb-4">Drag to move on canvas</p>
            
            <button 
              onClick={handleDeleteSection}
              className="w-full flex items-center justify-center gap-2 bg-red-500/20 text-red-400 hover:bg-red-500/30 py-2 rounded-lg transition-colors"
            >
              <Trash2 size={16} /> Delete Section
            </button>
          </div>
        )}

        <div className="mt-auto">
          <button 
            onClick={handleDownload}
            className="w-full flex items-center justify-center gap-2 bg-white text-black py-3 rounded-xl font-bold hover:bg-gray-200 transition-colors"
          >
            <Download size={18} /> Export JSON
          </button>
        </div>
      </div>

      {/* Canvas Area */}
      <div className="flex-1 relative bg-black">
        <canvas 
          ref={canvasRef} 
          className="block w-full h-full touch-none cursor-grab active:cursor-grabbing"
        />
        <div className="absolute top-4 left-4 pointer-events-none text-white/30 text-sm">
          Builder Mode • Drag sections to position
        </div>
      </div>
    </div>
  );
};
