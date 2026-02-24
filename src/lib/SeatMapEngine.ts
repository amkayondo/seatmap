import { Venue, Section, Row, Seat, Point, BoundingBox } from '../types';
import RBush from 'rbush';

export interface SpatialItem {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  id: string;
  type: 'section' | 'seat';
  data: Section | Seat;
}

export class SeatMapEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private venue: Venue | null = null;
  private spatialIndex: RBush<SpatialItem>;
  
  // Viewport state
  private transform = { x: 0, y: 0, k: 1 };
  private targetTransform = { x: 0, y: 0, k: 1 };
  private width = 0;
  private height = 0;
  
  // Interaction state
  private isDragging = false;
  private lastMouse = { x: 0, y: 0 };
  private hoverItem: SpatialItem | null = null;
  private selectedSectionId: string | null = null;
  private isDraggingSection = false;
  
  // Inertia
  private velocity = { x: 0, y: 0 };
  private friction = 0.9;
  
  // Configuration
  public mode: 'view' | 'edit' = 'view';
  private readonly SEAT_RADIUS = 4;
  private readonly LOD_THRESHOLDS = {
    SEAT: 0.8, // Zoom level where individual seats appear
    ROW: 0.4   // Zoom level where rows appear
  };

  // Callbacks
  public onHover: (item: SpatialItem | null, x: number, y: number) => void = () => {};
  public onClick: (item: SpatialItem | null) => void = () => {};

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.spatialIndex = new RBush();
    
    this.resize();
    window.addEventListener('resize', this.resize.bind(this));
    
    // Event listeners
    this.canvas.addEventListener('mousedown', this.handleMouseDown.bind(this));
    this.canvas.addEventListener('mousemove', this.handleMouseMove.bind(this));
    this.canvas.addEventListener('mouseup', this.handleMouseUp.bind(this));
    this.canvas.addEventListener('click', this.handleClick.bind(this));
    this.canvas.addEventListener('wheel', this.handleWheel.bind(this), { passive: false });
    
    this.loop();
  }

  public updateSeatStatus(seatId: string, status: 'available' | 'reserved' | 'sold' | 'selected') {
    // Find item in index (this is slow, better to have a map)
    // For MVP we can just iterate or keep a separate map
    // Optimization: Maintain a Map<id, SpatialItem>
    
    // For now, let's just redraw. The state should be managed externally and re-passed?
    // No, that's too slow to reload everything.
    // We need to mutate the data in place.
    
    // Since we don't have a direct map, let's just search the spatial index? No, that's spatial.
    // We'll iterate sections -> rows -> seats.
    if (!this.venue) return;
    
    for (const section of this.venue.sections) {
      for (const row of section.rows) {
        const seat = row.seats.find(s => s.id === seatId);
        if (seat) {
          seat.status = status;
          return; // Found and updated
        }
      }
    }
  }

  public zoomIn() {
    this.targetTransform.k = Math.min(5, this.targetTransform.k * 1.5);
    // Zoom to center
    const cx = this.width / 2;
    const cy = this.height / 2;
    this.targetTransform.x = cx - (cx - this.targetTransform.x) * 1.5;
    this.targetTransform.y = cy - (cy - this.targetTransform.y) * 1.5;
  }

  public zoomOut() {
    this.targetTransform.k = Math.max(0.05, this.targetTransform.k / 1.5);
    const cx = this.width / 2;
    const cy = this.height / 2;
    this.targetTransform.x = cx - (cx - this.targetTransform.x) / 1.5;
    this.targetTransform.y = cy - (cy - this.targetTransform.y) / 1.5;
  }

  private handleClick(e: MouseEvent) {
    if (this.isDragging) return; // Ignore clicks if dragging
    if (this.hoverItem) {
      this.onClick(this.hoverItem);
    }
  }

  public loadVenue(venue: Venue) {
    this.venue = venue;
    this.spatialIndex.clear();
    
    const items: SpatialItem[] = [];
    
    // Index sections
    venue.sections.forEach(section => {
      items.push({
        minX: section.bounds.minX,
        minY: section.bounds.minY,
        maxX: section.bounds.maxX,
        maxY: section.bounds.maxY,
        id: section.id,
        type: 'section',
        data: section
      });

      // Index seats
      section.rows.forEach(row => {
        row.seats.forEach(seat => {
          items.push({
            minX: seat.x - this.SEAT_RADIUS,
            minY: seat.y - this.SEAT_RADIUS,
            maxX: seat.x + this.SEAT_RADIUS,
            maxY: seat.y + this.SEAT_RADIUS,
            id: seat.id,
            type: 'seat',
            data: seat
          });
        });
      });
    });

    this.spatialIndex.load(items);
    this.fitToVenue();
  }

  private resize() {
    const parent = this.canvas.parentElement;
    if (parent) {
      this.width = parent.clientWidth;
      this.height = parent.clientHeight;
      this.canvas.width = this.width;
      this.canvas.height = this.height;
      // No need to call draw() here as loop handles it
    }
  }

  private fitToVenue() {
    if (!this.venue) return;
    
    const padding = 50;
    const vWidth = this.venue.width;
    const vHeight = this.venue.height;
    
    const scaleX = (this.width - padding * 2) / vWidth;
    const scaleY = (this.height - padding * 2) / vHeight;
    const scale = Math.min(scaleX, scaleY);
    
    this.targetTransform = {
      x: (this.width - vWidth * scale) / 2,
      y: (this.height - vHeight * scale) / 2,
      k: scale
    };
    
    // Snap to target initially
    this.transform = { ...this.targetTransform };
  }

  // --- Interaction Handlers ---

  private handleMouseDown(e: MouseEvent) {
    this.lastMouse = { x: e.clientX, y: e.clientY };
    this.velocity = { x: 0, y: 0 }; // Stop inertia

    if (this.mode === 'edit' && this.hoverItem && this.hoverItem.type === 'section') {
      this.isDraggingSection = true;
      this.selectedSectionId = this.hoverItem.id;
      this.onClick(this.hoverItem); // Notify selection
    } else {
      this.isDragging = true;
    }
  }

  private handleMouseMove(e: MouseEvent) {
    const dx = e.clientX - this.lastMouse.x;
    const dy = e.clientY - this.lastMouse.y;

    if (this.isDraggingSection && this.selectedSectionId && this.venue) {
      // Move the section
      // We need to convert screen delta to world delta
      const worldDx = dx / this.transform.k;
      const worldDy = dy / this.transform.k;

      const section = this.venue.sections.find(s => s.id === this.selectedSectionId);
      if (section) {
        // Update all points in the section
        // 1. Polygon
        section.polygon.forEach(p => { p.x += worldDx; p.y += worldDy; });
        // 2. Center
        section.center.x += worldDx;
        section.center.y += worldDy;
        // 3. Bounds
        section.bounds.minX += worldDx;
        section.bounds.maxX += worldDx;
        section.bounds.minY += worldDy;
        section.bounds.maxY += worldDy;
        // 4. Rows & Seats
        section.rows.forEach(row => {
          row.curve.forEach(p => { p.x += worldDx; p.y += worldDy; });
          row.seats.forEach(s => { s.x += worldDx; s.y += worldDy; });
        });
        
        // Re-index spatial tree? 
        // For performance, maybe just re-index on mouse up. 
        // But for visual feedback we need to redraw.
        // Since we are mutating the object reference that is INSIDE the spatial index...
        // RBush doesn't auto-update. We need to remove and re-insert.
        // For dragging, maybe we just draw it offset and update data on mouse up?
        // For MVP, let's just mutate and accept that hit testing might be slightly off during drag.
      }
      this.lastMouse = { x: e.clientX, y: e.clientY };
      // Force redraw loop will pick it up
      
    } else if (this.isDragging) {
      this.targetTransform.x += dx;
      this.targetTransform.y += dy;
      this.transform.x += dx;
      this.transform.y += dy;
      
      this.velocity = { x: dx, y: dy }; // Track velocity for inertia
      this.lastMouse = { x: e.clientX, y: e.clientY };
    } else {
      // Hover logic
      const rect = this.canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left - this.transform.x) / this.transform.k;
      const y = (e.clientY - rect.top - this.transform.y) / this.transform.k;
      
      // Query spatial index for hover
      const searchRadius = 10 / this.transform.k;
      const candidates = this.spatialIndex.search({
        minX: x - searchRadius,
        minY: y - searchRadius,
        maxX: x + searchRadius,
        maxY: y + searchRadius
      });

      let found: SpatialItem | null = null;
      
      // Prioritize seats if zoomed in
      if (this.transform.k > this.LOD_THRESHOLDS.SEAT) {
        // Find closest seat
        let minDist = Infinity;
        candidates.filter(c => c.type === 'seat').forEach(c => {
          const seat = c.data as Seat;
          const dist = Math.hypot(seat.x - x, seat.y - y);
          if (dist < (this.SEAT_RADIUS + 2) && dist < minDist) {
            minDist = dist;
            found = c;
          }
        });
      } else {
        // Find section
        found = candidates.find(c => c.type === 'section') || null;
      }

      if (found !== this.hoverItem) {
        this.hoverItem = found;
        this.canvas.style.cursor = found ? 'pointer' : 'default';
        const rect = this.canvas.getBoundingClientRect();
        this.onHover(found, e.clientX - rect.left, e.clientY - rect.top);
      } else if (found) {
        // Update position even if item hasn't changed
        const rect = this.canvas.getBoundingClientRect();
        this.onHover(found, e.clientX - rect.left, e.clientY - rect.top);
      } else {
        this.onHover(null, 0, 0);
      }
    }
  }

  private handleMouseUp() {
    if (this.isDraggingSection) {
      this.isDraggingSection = false;
      // Re-index spatial tree to ensure hit testing works at new location
      if (this.venue) {
        this.loadVenue(this.venue);
      }
    }
    this.isDragging = false;
  }

  private handleWheel(e: WheelEvent) {
    e.preventDefault();
    const zoomIntensity = 0.1;
    const delta = e.deltaY > 0 ? (1 - zoomIntensity) : (1 + zoomIntensity);
    
    const rect = this.canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Calculate new scale
    const newScale = Math.max(0.05, Math.min(5, this.targetTransform.k * delta));
    
    // Calculate new position to keep mouse point stable
    const newX = mouseX - (mouseX - this.targetTransform.x) * (newScale / this.targetTransform.k);
    const newY = mouseY - (mouseY - this.targetTransform.y) * (newScale / this.targetTransform.k);
    
    this.targetTransform = {
      x: newX,
      y: newY,
      k: newScale
    };
  }

  // --- Rendering ---

  private loop() {
    this.update();
    this.draw();
    requestAnimationFrame(this.loop.bind(this));
  }

  private update() {
    // Smooth zoom interpolation
    const lerp = (start: number, end: number, t: number) => start + (end - start) * t;
    
    this.transform.k = lerp(this.transform.k, this.targetTransform.k, 0.1);
    this.transform.x = lerp(this.transform.x, this.targetTransform.x, 0.1);
    this.transform.y = lerp(this.transform.y, this.targetTransform.y, 0.1);

    // Apply inertia if not dragging
    if (!this.isDragging && (Math.abs(this.velocity.x) > 0.1 || Math.abs(this.velocity.y) > 0.1)) {
      this.velocity.x *= this.friction;
      this.velocity.y *= this.friction;
      
      this.targetTransform.x += this.velocity.x;
      this.targetTransform.y += this.velocity.y;
    }
  }

  public screenToWorld(x: number, y: number): { x: number, y: number } {
    return {
      x: (x - this.transform.x) / this.transform.k,
      y: (y - this.transform.y) / this.transform.k
    };
  }

  // Temporary overlay for builder
  public tempPoints: Point[] = [];

  private draw() {
    if (!this.ctx || !this.venue) return;

    // Clear background
    this.ctx.fillStyle = '#050505'; // Deep black for high contrast
    this.ctx.fillRect(0, 0, this.width, this.height);

    this.ctx.save();
    this.ctx.translate(this.transform.x, this.transform.y);
    this.ctx.scale(this.transform.k, this.transform.k);

    // ... existing rendering code ...
    // Get visible bounds in world coordinates
    const visibleMinX = -this.transform.x / this.transform.k;
    const visibleMinY = -this.transform.y / this.transform.k;
    const visibleMaxX = (this.width - this.transform.x) / this.transform.k;
    const visibleMaxY = (this.height - this.transform.y) / this.transform.k;

    // Query visible items
    const visibleItems = this.spatialIndex.search({
      minX: visibleMinX,
      minY: visibleMinY,
      maxX: visibleMaxX,
      maxY: visibleMaxY
    });

    // LOD Rendering
    if (this.transform.k < this.LOD_THRESHOLDS.ROW) {
      // Render Sections
      this.renderSections(visibleItems.filter(i => i.type === 'section'));
    } else if (this.transform.k < this.LOD_THRESHOLDS.SEAT) {
      // Render Rows
      this.renderRows(visibleItems.filter(i => i.type === 'section'));
      this.renderSectionOutlines(visibleItems.filter(i => i.type === 'section'));
    } else {
      // Render Seats
      this.renderSeats(visibleItems.filter(i => i.type === 'seat'));
      // Also render section outlines for context
      this.renderSectionOutlines(visibleItems.filter(i => i.type === 'section'));
    }

    // Render Temp Points (Builder Mode)
    if (this.tempPoints.length > 0) {
      this.ctx.strokeStyle = '#f43f5e';
      this.ctx.lineWidth = 2 / this.transform.k;
      this.ctx.beginPath();
      this.ctx.moveTo(this.tempPoints[0].x, this.tempPoints[0].y);
      for (let i = 1; i < this.tempPoints.length; i++) {
        this.ctx.lineTo(this.tempPoints[i].x, this.tempPoints[i].y);
      }
      this.ctx.stroke();
      
      // Draw points
      this.ctx.fillStyle = '#f43f5e';
      this.tempPoints.forEach(p => {
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, 4 / this.transform.k, 0, Math.PI * 2);
        this.ctx.fill();
      });
      
      // Close loop preview
      if (this.tempPoints.length > 2) {
        this.ctx.strokeStyle = 'rgba(244, 63, 94, 0.3)';
        this.ctx.beginPath();
        this.ctx.moveTo(this.tempPoints[this.tempPoints.length - 1].x, this.tempPoints[this.tempPoints.length - 1].y);
        this.ctx.lineTo(this.tempPoints[0].x, this.tempPoints[0].y);
        this.ctx.stroke();
      }
    }

    this.ctx.restore();
    
    // Debug overlay
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    this.ctx.font = '12px monospace';
    this.ctx.fillText(`Zoom: ${this.transform.k.toFixed(2)}`, 10, 20);
    this.ctx.fillText(`Visible Items: ${visibleItems.length}`, 10, 40);
  }

  private renderSections(items: SpatialItem[]) {
    items.forEach(item => {
      const section = item.data as Section;
      const isHovered = this.hoverItem?.id === section.id;
      
      this.ctx.beginPath();
      if (section.polygon.length > 0) {
        this.ctx.moveTo(section.polygon[0].x, section.polygon[0].y);
        for (let i = 1; i < section.polygon.length; i++) {
          this.ctx.lineTo(section.polygon[i].x, section.polygon[i].y);
        }
        this.ctx.closePath();
      }

      // Heatmap coloring
      let fillStyle = '';
      if (this.renderMode === 'heatmap') {
        const intensity = section.priceTier / 5;
        // Brighter blue to red gradient
        fillStyle = `hsla(${240 - (intensity * 240)}, 70%, 50%, 0.4)`;
      } else {
        // Status mode: Brighter slate blue
        fillStyle = 'rgba(96, 165, 250, 0.15)';
      }

      this.ctx.fillStyle = isHovered ? 'rgba(34, 197, 94, 0.4)' : fillStyle;
      this.ctx.fill();
      
      // Outline
      this.ctx.strokeStyle = isHovered ? '#4ade80' : 'rgba(96, 165, 250, 0.5)';
      this.ctx.lineWidth = (isHovered ? 4 : 2) / this.transform.k;
      this.ctx.stroke();

      // Label
      this.ctx.fillStyle = '#ffffff';
      this.ctx.font = `bold ${32 / this.transform.k}px Inter, sans-serif`;
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.shadowColor = 'black';
      this.ctx.shadowBlur = 4;
      this.ctx.fillText(section.name, section.center.x, section.center.y);
      this.ctx.shadowBlur = 0;
    });
  }

  private renderSectionOutlines(items: SpatialItem[]) {
     items.forEach(item => {
      const section = item.data as Section;
      this.ctx.beginPath();
      if (section.polygon.length > 0) {
        this.ctx.moveTo(section.polygon[0].x, section.polygon[0].y);
        for (let i = 1; i < section.polygon.length; i++) {
          this.ctx.lineTo(section.polygon[i].x, section.polygon[i].y);
        }
        this.ctx.closePath();
      }
      this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      this.ctx.lineWidth = 2 / this.transform.k;
      this.ctx.stroke();
    });
  }

  private renderRows(items: SpatialItem[]) {
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    this.ctx.lineWidth = 2 / this.transform.k;
    this.ctx.beginPath();
    
    items.forEach(item => {
      const section = item.data as Section;
      section.rows.forEach(row => {
        if (row.curve.length > 0) {
          this.ctx.moveTo(row.curve[0].x, row.curve[0].y);
          for (let i = 1; i < row.curve.length; i++) {
            this.ctx.lineTo(row.curve[i].x, row.curve[i].y);
          }
        }
      });
    });
    
    this.ctx.stroke();
  }

  private renderSeats(items: SpatialItem[]) {
    // Batch rendering by status for performance
    const available: Seat[] = [];
    const reserved: Seat[] = [];
    const sold: Seat[] = [];
    const selected: Seat[] = [];
    
    items.forEach(item => {
      const seat = item.data as Seat;
      if (seat.status === 'available') available.push(seat);
      else if (seat.status === 'reserved') reserved.push(seat);
      else if (seat.status === 'selected') selected.push(seat);
      else sold.push(seat);
    });

    const drawSeatBatch = (seats: Seat[], color: string) => {
      this.ctx.fillStyle = color;
      this.ctx.beginPath();
      seats.forEach(seat => {
        this.ctx.moveTo(seat.x + this.SEAT_RADIUS, seat.y);
        this.ctx.arc(seat.x, seat.y, this.SEAT_RADIUS, 0, Math.PI * 2);
      });
      this.ctx.fill();
    };

    if (this.renderMode === 'heatmap') {
      // Simple heatmap based on price
      // We need to know min/max price. For now assume 0-200.
      const getHeatmapColor = (price: number) => {
        const t = Math.min(1, Math.max(0, price / 200));
        // Blue (cheap) -> Red (expensive)
        const r = Math.floor(t * 255);
        const b = Math.floor((1 - t) * 255);
        return `rgb(${r}, 0, ${b})`;
      };

      // Group by price buckets for performance? Or just iterate?
      // For 50k seats, iterating and setting fillStyle 50k times is slow.
      // Better to batch by price ranges.
      // For MVP, let's just use 5 buckets.
      const buckets: Seat[][] = [[], [], [], [], []];
      items.forEach(item => {
        const seat = item.data as Seat;
        const bucketIndex = Math.min(4, Math.floor(seat.price / 40));
        buckets[bucketIndex].push(seat);
      });

      buckets.forEach((bucket, i) => {
        const price = i * 40 + 20;
        drawSeatBatch(bucket, getHeatmapColor(price));
      });
      
      // Draw selected on top
      const selected = items.filter(i => (i.data as Seat).status === 'selected').map(i => i.data as Seat);
      drawSeatBatch(selected, '#fff'); // White for selected in heatmap

    } else {
      drawSeatBatch(available, '#4ade80'); // Green
      drawSeatBatch(reserved, '#facc15');  // Yellow
      drawSeatBatch(sold, '#ef4444');      // Red
      drawSeatBatch(selected, '#3b82f6');  // Blue
    }

    // Draw hover highlight
    if (this.hoverItem && this.hoverItem.type === 'seat') {
      const seat = this.hoverItem.data as Seat;
      this.ctx.strokeStyle = 'white';
      this.ctx.lineWidth = 2 / this.transform.k;
      this.ctx.beginPath();
      this.ctx.arc(seat.x, seat.y, this.SEAT_RADIUS + 2, 0, Math.PI * 2);
      this.ctx.stroke();
    }
  }
}
