export interface Point {
  x: number;
  y: number;
}

export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface Venue {
  id: string;
  name: string;
  width: number;
  height: number;
  sections: Section[];
}

export interface Section {
  id: string;
  name: string;
  polygon: Point[]; // For rendering the section shape
  center: Point;    // For label placement
  bounds: BoundingBox;
  rows: Row[];
  priceTier: number; // 1-5, used for heatmap
}

export interface Row {
  id: string;
  sectionId: string;
  name: string;
  curve: Point[]; // Bezier or line segments for row rendering
  seats: Seat[];
}

export interface Seat {
  id: string;
  rowId: string;
  sectionId: string;
  label: string;
  x: number;
  y: number;
  status: 'available' | 'reserved' | 'sold' | 'selected';
  price: number;
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export type RenderMode = 'section' | 'row' | 'seat';

export interface InteractionState {
  hoveredSectionId: string | null;
  hoveredSeatId: string | null;
  selectedSeatIds: Set<string>;
}
