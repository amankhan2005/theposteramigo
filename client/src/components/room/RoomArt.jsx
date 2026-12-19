import { ROOM } from '../../config/room';

/**
 * The drawn room behind the true-size wall, in inches: 0,0 is the middle of the top edge of the monitor, y goes down.
 * A warm wall, wooden slats on the right, a shelf on the left, a desk with a 34-inch curved ultrawide monitor.
 * Flat colours only. It is drawn much wider than any view, so the view can move without reaching an edge.
 */
const C = {
  wall: '#EDE3D0', wallShade: '#E4D8C2', slat: '#B07F52', slatDark: '#93673F', wood: '#A9784B', woodTop: '#BE8D5E', woodEdge: '#8A5F38',
  floor: '#C79F76', floorLine: '#B78D64', black: '#151515', screen: '#23262B', screenLight: '#2E333A', stand: '#3A3A3A',
  pot: '#F4EFE6', potShade: '#E3DCCF', leaf: '#5F7F4E', leafDark: '#4B6A3D', book1: '#D9B24C', book2: '#2F4858', book3: '#C2643D', lamp: '#F6EBD3', metal: '#2B2B2B',
};

const { w: MW, h: MH, standH } = ROOM.monitor;
const DESK_Y = MH + standH; // top of the desk
const FLOOR_Y = DESK_Y + 29;

function Slats() {
  const slats = [];
  for (let x = 44; x < 120; x += 2.2) slats.push(<rect key={x} x={x} y={-120} width={1.5} height={FLOOR_Y + 120} fill={Math.round(x / 2.2) % 3 ? C.slat : C.slatDark} />);
  return <g>{slats}<rect x={43} y={-120} width={80} height={FLOOR_Y + 120} fill={C.slatDark} opacity=".25" /></g>;
}

function Plant({ x, y, scale = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {[[-6, -14, -25], [-2, -17, -8], [3, -16, 12], [6, -12, 30], [0, -19, 2], [-5, -11, -40], [5, -9, 42]].map(([dx, dy, turn], i) => (
        <ellipse key={i} cx={dx / 2} cy={dy / 2 - 2} rx={1.5} ry={dy / -2.2} fill={i % 2 ? C.leafDark : C.leaf} transform={`rotate(${turn} ${dx / 2} ${dy / 2 - 2 - dy / 4})`} />
      ))}
      <path d="M-4 -2 h8 l-1 7 h-6 z" fill={C.pot} />
      <path d="M-4 -2 h8 v1.2 h-8 z" fill={C.potShade} />
    </g>
  );
}

export default function RoomArt() {
  return (
    <g aria-hidden="true">
      <rect x={-200} y={-200} width={400} height={FLOOR_Y + 200} fill={C.wall} />
      {/* A soft band of light from the window on the left */}
      <path d="M-200 -200 L-120 -200 L-30 60 L-200 60 Z" fill="#F4ECDD" opacity=".55" />
      <Slats />
      <rect x={-200} y={FLOOR_Y} width={400} height={60} fill={C.floor} />
      {Array.from({ length: 12 }, (_, i) => <line key={i} x1={-200} x2={200} y1={FLOOR_Y + 3 + i * 4} y2={FLOOR_Y + 3 + i * 4} stroke={C.floorLine} strokeWidth=".25" />)}
      <rect x={-200} y={FLOOR_Y - 2.5} width={400} height={2.5} fill={C.wallShade} />

      {/* Floating shelf on the left with books and a small plant */}
      <g>
        <rect x={-74} y={-4} width={26} height={1.4} fill={C.woodTop} />
        <rect x={-74} y={-2.6} width={26} height={0.6} fill={C.woodEdge} />
        <rect x={-72} y={-11} width={1.6} height={7} fill={C.book1} />
        <rect x={-70.2} y={-12} width={1.4} height={8} fill={C.book2} />
        <rect x={-68.6} y={-10.5} width={1.8} height={6.5} fill={C.book3} />
        <rect x={-66.4} y={-9} width={1.2} height={5} fill={C.book2} transform="rotate(14 -66.4 -4)" />
        <Plant x={-55} y={-5} scale={0.7} />
      </g>

      {/* Desk */}
      <rect x={-36} y={DESK_Y + 1.5} width={2} height={FLOOR_Y - DESK_Y - 1.5} fill={C.woodEdge} />
      <rect x={34} y={DESK_Y + 1.5} width={2} height={FLOOR_Y - DESK_Y - 1.5} fill={C.woodEdge} />
      <rect x={-38} y={DESK_Y} width={76} height={1.6} rx={0.3} fill={C.wood} />
      <rect x={-38} y={DESK_Y} width={76} height={0.45} fill={C.woodTop} />
      <ellipse cx={0} cy={DESK_Y + 2.6} rx={30} ry={1.2} fill="#000" opacity=".08" />

      {/* Monitor: a wide screen that bends towards you */}
      <ellipse cx={0} cy={DESK_Y - 0.1} rx={6} ry={0.7} fill={C.stand} />
      <rect x={-1.2} y={MH - 1} width={2.4} height={standH + 1} fill={C.stand} />
      <path d={`M${-MW / 2} 0.9 Q0 -0.9 ${MW / 2} 0.9 L${MW / 2} ${MH - 0.4} Q0 ${MH + 0.9} ${-MW / 2} ${MH - 0.4} Z`} fill={C.black} />
      <path d={`M${-MW / 2 + 0.5} 1.35 Q0 -0.35 ${MW / 2 - 0.5} 1.35 L${MW / 2 - 0.5} ${MH - 1.3} Q0 ${MH - 0.1} ${-MW / 2 + 0.5} ${MH - 1.3} Z`} fill={C.screen} />
      <path d={`M${-MW / 2 + 0.5} 1.35 Q0 -0.35 ${MW / 2 - 0.5} 1.35 L${MW / 2 - 0.5} 4 Q0 2.4 ${-MW / 2 + 0.5} 4 Z`} fill={C.screenLight} opacity=".6" />

      {/* Keyboard and mouse */}
      <rect x={-9} y={DESK_Y - 0.55} width={18} height={0.55} rx={0.2} fill={C.metal} />
      <ellipse cx={13} cy={DESK_Y - 0.3} rx={1.2} ry={0.45} fill={C.metal} />

      {/* Plant on the left of the desk, lamp on the right */}
      <Plant x={-29} y={DESK_Y - 5} />
      <g>
        <rect x={27.6} y={DESK_Y - 14} width={0.5} height={14} fill={C.metal} />
        <ellipse cx={27.85} cy={DESK_Y - 0.2} rx={2.6} ry={0.5} fill={C.metal} />
        <path d={`M23.6 ${DESK_Y - 14} h8.5 l-1.6 -5.5 h-5.3 z`} fill={C.lamp} />
      </g>
    </g>
  );
}

export const DESK = { top: DESK_Y, floor: FLOOR_Y, halfWidth: 38 };
