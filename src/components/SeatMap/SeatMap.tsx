import React, { useEffect, useRef, useState } from 'react';
import { SeatMapEngine, SpatialItem } from '../../lib/SeatMapEngine';
import { generateStadiumVenue } from '../../lib/generator';
import { Venue, Seat, Section } from '../../types';
import { Plus, Minus, Info } from 'lucide-react';
import clsx from 'clsx';

export const SeatMap: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SeatMapEngine | null>(null);
  const [venue, setVenue] = useState<Venue | null>(null);
  const [loading, setLoading] = useState(true);
  const [hoveredItem, setHoveredItem] = useState<SpatialItem | null>(null);
  const [selectedSeats, setSelectedSeats] = useState<Set<string>>(new Set());

  useEffect(() => {
    // Fetch data from API
    fetch('/api/venue/1')
      .then(res => res.json())
      .then(data => {
        setVenue(data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load venue:', err);
        setLoading(false);
      });
  }, []);

  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (canvasRef.current && !engineRef.current) {
      engineRef.current = new SeatMapEngine(canvasRef.current);
      
      engineRef.current.onHover = (item, x, y) => {
        setHoveredItem(item);
        setTooltipPos({ x, y });
      };

      engineRef.current.onClick = (item) => {
        if (item && item.type === 'seat') {
          const seat = item.data as Seat;
          if (seat.status === 'available' || seat.status === 'selected') {
            const newStatus = seat.status === 'available' ? 'selected' : 'available';
            
            // Update engine immediately for responsiveness
            engineRef.current?.updateSeatStatus(seat.id, newStatus);
            
            setSelectedSeats(prev => {
              const next = new Set(prev);
              if (newStatus === 'selected') {
                next.add(seat.id);
              } else {
                next.delete(seat.id);
              }
              return next;
            });
          }
        } else if (item && item.type === 'section') {
           // Zoom into section?
           console.log('Clicked section', item.id);
        }
      };
    }

    if (engineRef.current && venue) {
      engineRef.current.loadVenue(venue);
    }

    return () => {
      // Cleanup if necessary
    };
  }, [venue]);

  const handleZoomIn = () => engineRef.current?.zoomIn();
  const handleZoomOut = () => engineRef.current?.zoomOut();

  const [renderMode, setRenderMode] = useState<'status' | 'heatmap'>('status');

  const toggleRenderMode = () => {
    const newMode = renderMode === 'status' ? 'heatmap' : 'status';
    setRenderMode(newMode);
    if (engineRef.current) {
      engineRef.current.renderMode = newMode;
    }
  };

  return (
    <div className="relative w-full h-screen bg-black overflow-hidden font-sans">
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center z-50 bg-black/50 text-white backdrop-blur-sm">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-emerald-500 mr-3"></div>
          <span className="text-lg font-medium">Loading Venue Data...</span>
        </div>
      )}
      
      <canvas 
        ref={canvasRef} 
        className="block w-full h-full touch-none cursor-grab active:cursor-grabbing"
      />
      
      {/* HUD Overlay */}
      <div className="absolute top-6 left-6 pointer-events-none">
        <div className="bg-black/80 text-white p-6 rounded-2xl backdrop-blur-md border border-white/10 shadow-2xl max-w-sm">
          <h1 className="text-2xl font-bold tracking-tight mb-1">{venue?.name || 'Loading...'}</h1>
          <p className="text-sm text-gray-400 font-mono mb-4">
            {venue ? `${venue.sections.length} Sections • ${(venue.sections.length * 15 * 20).toLocaleString()} Seats` : '...'}
          </p>
          
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-gray-500 uppercase tracking-wider font-semibold">
              <span className="w-3 h-3 rounded-full bg-emerald-500"></span> Available
              <span className="w-3 h-3 rounded-full bg-yellow-400 ml-2"></span> Reserved
              <span className="w-3 h-3 rounded-full bg-red-500 ml-2"></span> Sold
            </div>
          </div>
          
          <button 
            onClick={toggleRenderMode}
            className="mt-4 w-full py-2 px-4 bg-white/10 hover:bg-white/20 border border-white/10 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2"
          >
            {renderMode === 'status' ? 'Show Price Heatmap' : 'Show Availability'}
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="absolute bottom-8 right-8 flex flex-col gap-2">
        <button 
          onClick={handleZoomIn}
          className="p-3 bg-white text-black rounded-full shadow-lg hover:bg-gray-200 transition-colors active:scale-95"
        >
          <Plus size={24} />
        </button>
        <button 
          onClick={handleZoomOut}
          className="p-3 bg-white text-black rounded-full shadow-lg hover:bg-gray-200 transition-colors active:scale-95"
        >
          <Minus size={24} />
        </button>
      </div>

      {/* Tooltip */}
      {hoveredItem && (
        <div 
          className="absolute pointer-events-none transform -translate-x-1/2 -translate-y-full mb-4 px-4 py-2 bg-white text-black text-sm rounded-lg shadow-xl whitespace-nowrap z-10 border border-gray-200"
          style={{ 
            left: tooltipPos.x,
            top: tooltipPos.y - 10
          }}
        >
          {hoveredItem.type === 'section' && (
            <div>
              <div className="font-bold">{(hoveredItem.data as Section).name}</div>
              <div className="text-xs text-gray-500">Tier {(hoveredItem.data as Section).priceTier}</div>
            </div>
          )}
          {hoveredItem.type === 'seat' && (
            <div>
              <div className="font-bold">Row {(hoveredItem.data as Seat).rowId.split('-')[1] || '?'}, Seat {(hoveredItem.data as Seat).label}</div>
              <div className="text-xs text-gray-500">${(hoveredItem.data as Seat).price}</div>
              <div className={clsx(
                "text-xs font-semibold mt-1",
                (hoveredItem.data as Seat).status === 'available' ? 'text-emerald-600' : 
                (hoveredItem.data as Seat).status === 'reserved' ? 'text-yellow-600' : 'text-red-600'
              )}>
                {(hoveredItem.data as Seat).status.toUpperCase()}
              </div>
            </div>
          )}
        </div>
      )}
      
      {/* Selection Summary */}
      {selectedSeats.size > 0 && (
        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 bg-emerald-600 text-white px-8 py-4 rounded-full shadow-2xl flex items-center gap-4 animate-in slide-in-from-bottom-4 fade-in duration-300">
          <div className="font-bold text-lg">{selectedSeats.size} seats selected</div>
          <button className="bg-white text-emerald-700 px-4 py-2 rounded-full text-sm font-bold hover:bg-emerald-50 transition-colors">
            Checkout
          </button>
        </div>
      )}
    </div>
  );
};
