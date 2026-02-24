import { Venue, Section, Row, Seat, Point, BoundingBox } from '../types';
import { v4 as uuidv4 } from 'uuid';

const SEAT_WIDTH = 10;
const SEAT_SPACING = 14;
const ROW_SPACING = 20;

export interface RectangularParams {
  rows: number;
  seatsPerRow: number;
  rowSpacing: number;
  seatSpacing: number;
}

export interface CircularParams {
  rows: number;
  innerRadius: number;
  startAngle: number; // Degrees
  endAngle: number;   // Degrees
  seatSpacing: number;
  rowSpacing: number;
}

export function generateRectangularSection(params: RectangularParams, startX: number, startY: number): Section {
  const { rows: rowCount, seatsPerRow, rowSpacing, seatSpacing } = params;
  const sectionId = uuidv4();
  const rows: Row[] = [];
  const polygon: Point[] = [];

  const width = seatsPerRow * seatSpacing;
  const height = rowCount * rowSpacing;

  // Generate Rows and Seats
  for (let r = 0; r < rowCount; r++) {
    const rowId = uuidv4();
    const rowY = startY + (r * rowSpacing);
    const seats: Seat[] = [];
    
    for (let s = 0; s < seatsPerRow; s++) {
      const seatX = startX + (s * seatSpacing);
      seats.push({
        id: uuidv4(),
        rowId,
        sectionId,
        label: `${s + 1}`,
        x: seatX,
        y: rowY,
        status: 'available',
        price: 100
      });
    }

    rows.push({
      id: rowId,
      sectionId,
      name: `Row ${r + 1}`,
      curve: [
        { x: startX, y: rowY },
        { x: startX + width, y: rowY }
      ],
      seats
    });
  }

  // Generate Bounds Polygon
  polygon.push({ x: startX - 10, y: startY - 10 });
  polygon.push({ x: startX + width + 10, y: startY - 10 });
  polygon.push({ x: startX + width + 10, y: startY + height + 10 });
  polygon.push({ x: startX - 10, y: startY + height + 10 });

  return {
    id: sectionId,
    name: 'New Section',
    polygon,
    center: { x: startX + width / 2, y: startY + height / 2 },
    bounds: {
      minX: startX - 10,
      minY: startY - 10,
      maxX: startX + width + 10,
      maxY: startY + height + 10
    },
    rows,
    priceTier: 1
  };
}

export function generateCircularSection(params: CircularParams, centerX: number, centerY: number): Section {
  const { rows: rowCount, innerRadius, startAngle: startDeg, endAngle: endDeg, seatSpacing, rowSpacing } = params;
  const sectionId = uuidv4();
  const rows: Row[] = [];
  const polygon: Point[] = [];

  const startRad = (startDeg * Math.PI) / 180;
  const endRad = (endDeg * Math.PI) / 180;

  // Generate Rows
  for (let r = 0; r < rowCount; r++) {
    const rowRadius = innerRadius + (r * rowSpacing);
    const rowId = uuidv4();
    const seats: Seat[] = [];
    
    const arcLength = (endRad - startRad) * rowRadius;
    const seatsInRow = Math.floor(arcLength / seatSpacing);
    const angleStep = (endRad - startRad) / seatsInRow;

    for (let s = 0; s < seatsInRow; s++) {
      const angle = startRad + (s * angleStep) + (angleStep / 2);
      seats.push({
        id: uuidv4(),
        rowId,
        sectionId,
        label: `${s + 1}`,
        x: centerX + Math.cos(angle) * rowRadius,
        y: centerY + Math.sin(angle) * rowRadius,
        status: 'available',
        price: 100
      });
    }

    // Generate Curve for Row
    const curve: Point[] = [];
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
        const a = startRad + (endRad - startRad) * (i / steps);
        curve.push({
            x: centerX + Math.cos(a) * rowRadius,
            y: centerY + Math.sin(a) * rowRadius
        });
    }

    rows.push({
      id: rowId,
      sectionId,
      name: `Row ${r + 1}`,
      curve,
      seats
    });
  }

  // Generate Polygon (Sector)
  const outerRadius = innerRadius + (rowCount * rowSpacing);
  const polySteps = 20;
  
  // Outer Arc
  for (let i = 0; i <= polySteps; i++) {
    const a = startRad + (endRad - startRad) * (i / polySteps);
    polygon.push({
        x: centerX + Math.cos(a) * (outerRadius + 10),
        y: centerY + Math.sin(a) * (outerRadius + 10)
    });
  }
  // Inner Arc (Reverse)
  for (let i = polySteps; i >= 0; i--) {
    const a = startRad + (endRad - startRad) * (i / polySteps);
    polygon.push({
        x: centerX + Math.cos(a) * (innerRadius - 10),
        y: centerY + Math.sin(a) * (innerRadius - 10)
    });
  }

  // Calculate Bounds
  const xs = polygon.map(p => p.x);
  const ys = polygon.map(p => p.y);

  return {
    id: sectionId,
    name: 'New Section',
    polygon,
    center: {
        x: centerX + Math.cos((startRad + endRad) / 2) * ((innerRadius + outerRadius) / 2),
        y: centerY + Math.sin((startRad + endRad) / 2) * ((innerRadius + outerRadius) / 2)
    },
    bounds: {
      minX: Math.min(...xs),
      minY: Math.min(...ys),
      maxX: Math.max(...xs),
      maxY: Math.max(...ys)
    },
    rows,
    priceTier: 1
  };
}

export function generateStadiumVenue(): Venue {
  const sections: Section[] = [];
  const venueWidth = 4000;
  const venueHeight = 3000;
  const centerX = venueWidth / 2;
  const centerY = venueHeight / 2;

  // Generate 4 quadrants of sections
  const tiers = 3;
  const sectionsPerTier = 8;

  for (let t = 0; t < tiers; t++) {
    const radiusStart = 300 + (t * 400);
    const radiusEnd = radiusStart + 300;
    
    for (let s = 0; s < sectionsPerTier; s++) {
      const angleStart = (s * (360 / sectionsPerTier)) * (Math.PI / 180);
      const angleEnd = ((s + 1) * (360 / sectionsPerTier)) * (Math.PI / 180);
      
      // Create section polygon (arc segment approximation)
      const polygon: Point[] = [];
      const steps = 10;
      
      // Outer arc
      for (let i = 0; i <= steps; i++) {
        const angle = angleStart + (angleEnd - angleStart) * (i / steps);
        polygon.push({
          x: centerX + Math.cos(angle) * radiusEnd,
          y: centerY + Math.sin(angle) * radiusEnd
        });
      }
      
      // Inner arc (reverse)
      for (let i = steps; i >= 0; i--) {
        const angle = angleStart + (angleEnd - angleStart) * (i / steps);
        polygon.push({
          x: centerX + Math.cos(angle) * radiusStart,
          y: centerY + Math.sin(angle) * radiusStart
        });
      }

      // Generate rows within the section
      const rows: Row[] = [];
      const rowCount = 15; // Rows per section
      
      for (let r = 0; r < rowCount; r++) {
        const rowRadius = radiusStart + 20 + (r * ROW_SPACING);
        const rowId = uuidv4();
        const seats: Seat[] = [];
        
        // Calculate curve points for rendering the row line
        const curve: Point[] = [];
        const curveSteps = 5;
        for (let i = 0; i <= curveSteps; i++) {
            const angle = angleStart + (angleEnd - angleStart) * (i / curveSteps);
            curve.push({
                x: centerX + Math.cos(angle) * rowRadius,
                y: centerY + Math.sin(angle) * rowRadius
            });
        }
        
        // Calculate seats along the arc
        const arcLength = (angleEnd - angleStart) * rowRadius;
        const seatsInRow = Math.floor((arcLength - 20) / SEAT_SPACING);
        const angleStep = (angleEnd - angleStart) / seatsInRow;
        
        for (let k = 0; k < seatsInRow; k++) {
          const seatAngle = angleStart + (angleStep * k) + (angleStep / 2);
          seats.push({
            id: uuidv4(),
            rowId,
            sectionId: `sec-${t}-${s}`,
            label: `${k + 1}`,
            x: centerX + Math.cos(seatAngle) * rowRadius,
            y: centerY + Math.sin(seatAngle) * rowRadius,
            status: Math.random() > 0.8 ? 'sold' : 'available',
            price: 100 - (t * 20) + (Math.random() * 10)
          });
        }

        rows.push({
          id: rowId,
          sectionId: `sec-${t}-${s}`,
          name: `Row ${r + 1}`,
          curve,
          seats
        });
      }

      // Calculate bounds
      const xs = polygon.map(p => p.x);
      const ys = polygon.map(p => p.y);
      
      sections.push({
        id: `sec-${t}-${s}`,
        name: `Section ${t + 1}0${s + 1}`,
        polygon,
        center: {
            x: centerX + Math.cos((angleStart + angleEnd) / 2) * ((radiusStart + radiusEnd) / 2),
            y: centerY + Math.sin((angleStart + angleEnd) / 2) * ((radiusStart + radiusEnd) / 2)
        },
        bounds: {
          minX: Math.min(...xs),
          minY: Math.min(...ys),
          maxX: Math.max(...xs),
          maxY: Math.max(...ys)
        },
        rows,
        priceTier: t + 1
      });
    }
  }

  return {
    id: 'stadium-1',
    name: 'Mega Stadium',
    width: venueWidth,
    height: venueHeight,
    sections
  };
}
