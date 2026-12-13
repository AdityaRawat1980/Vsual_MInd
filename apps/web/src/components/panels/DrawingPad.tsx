import { Eraser, Pen } from 'lucide-react';
import { useRef, useState } from 'react';

export interface DrawingStroke {
  points: Array<[number, number]>;
  color: string;
  size: number;
}

interface DrawingPadProps {
  strokes: DrawingStroke[];
  editable: boolean;
  onChange: (strokes: DrawingStroke[]) => void;
}

export function DrawingPad({ strokes, editable, onChange }: DrawingPadProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeStroke, setActiveStroke] = useState<DrawingStroke | null>(null);
  const [penColor, setPenColor] = useState('#E5B84B');

  const getRelativePoint = (clientX: number, clientY: number): [number, number] => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return [0, 0];
    return [
      Math.round((clientX - rect.left) * 10) / 10,
      Math.round((clientY - rect.top) * 10) / 10,
    ];
  };

  const toPathD = (pts: Array<[number, number]>) => {
    if (pts.length === 0) return '';
    return pts.map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ');
  };

  return (
    <div
      className="relative flex h-full w-full flex-col gap-1.5"
      onPointerDown={(e) => {
        if (editable) e.stopPropagation();
      }}
    >
      {editable && (
        <div className="flex items-center justify-between rounded border border-border/70 bg-background/70 px-2 py-1">
          <div className="flex items-center gap-1.5">
            <Pen className="h-3 w-3 text-muted-foreground" />
            {['#E5B84B', '#34D399', '#60A5FA', '#F472B6', '#F8FAFC'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setPenColor(c)}
                aria-label={`Pen color ${c}`}
                className={`h-3.5 w-3.5 rounded-full border ${
                  penColor === c ? 'ring-2 ring-primary' : 'border-border'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => onChange([])}
            className="inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground"
          >
            <Eraser className="h-3 w-3" />
            Clear
          </button>
        </div>
      )}

      <svg
        ref={svgRef}
        className={`min-h-[140px] w-full flex-1 rounded-md border border-border/60 bg-black/20 ${
          editable ? 'cursor-crosshair touch-none' : 'pointer-events-none'
        }`}
        onPointerDown={(e) => {
          if (!editable) return;
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          setActiveStroke({
            points: [getRelativePoint(e.clientX, e.clientY)],
            color: penColor,
            size: 2.2,
          });
        }}
        onPointerMove={(e) => {
          if (!editable || !activeStroke) return;
          e.stopPropagation();
          setActiveStroke({
            ...activeStroke,
            points: [...activeStroke.points, getRelativePoint(e.clientX, e.clientY)],
          });
        }}
        onPointerUp={(e) => {
          if (!editable || !activeStroke) return;
          e.stopPropagation();
          onChange([...strokes, activeStroke]);
          setActiveStroke(null);
        }}
      >
        {strokes.map((stroke, idx) => (
          <path
            key={idx}
            d={toPathD(stroke.points)}
            fill="none"
            stroke={stroke.color}
            strokeWidth={stroke.size}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {activeStroke && (
          <path
            d={toPathD(activeStroke.points)}
            fill="none"
            stroke={activeStroke.color}
            strokeWidth={activeStroke.size}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </div>
  );
}
