export type PartType =
  | 'bowling_ball'
  | 'basketball'
  | 'tennis_ball'
  | 'balloon'
  | 'ramp'
  | 'brick_wall'
  | 'fragile_wall'
  | 'basket'
  | 'crate'
  | 'seesaw'
  | 'trampoline'
  | 'conveyor'
  | 'fan'
  | 'bellows'
  | 'boxing_glove'
  | 'scissors'
  | 'pulley'
  | 'candle'
  | 'dynamite'
  | 'rocket'
  | 'laser'
  | 'mirror'
  | 'button_switch'
  | 'cat'
  | 'mouse'
  | 'cheese';

export type PartCategory = 'balls' | 'structure' | 'machines' | 'fire_optics' | 'critters';

export type BackgroundTheme = 'blueprint' | 'workshop' | 'brick_lab' | 'observatory';

export type DifficultyTier = 'tutorial' | 'easy' | 'medium' | 'hard' | 'genius' | 'sandbox';

export interface PartSpec {
  type: PartType;
  name: string;
  cnName: string;
  category: PartCategory;
  width: number;
  height: number;
  radius?: number;
  dynamic: boolean;
  mass: number;
  restitution: number;
  friction: number;
  /** Per-second rolling damping rate on flat surfaces (lower = rolls farther) */
  rollingFriction?: number;
  /** Per-second aerodynamic drag coefficient */
  airDrag?: number;
  gravityScale: number;
  canFlip: boolean;
  canResize: boolean;
  minWidth?: number;
  maxWidth?: number;
  /** Whether this part can be wired as a signal sender or receiver */
  wireRole?: 'sender' | 'receiver';
  /** Whether this part accepts rope attachment */
  ropeAnchor?: boolean;
  description: string;
}

export interface PartBlueprint {
  id: string;
  type: PartType;
  x: number;
  y: number;
  width?: number;
  height?: number;
  /** 1 = right/normal, -1 = left/flipped */
  flipX?: 1 | -1;
  /** Rotation in degrees (used by ramps/mirrors; ramps use angle or flipX) */
  angle?: number;
  locked?: boolean;
  /** Initial active/powered state for fans, conveyors, lasers */
  powered?: boolean;
  /** Wire channel ID (optional matching or explicit wire list) */
  channel?: string;
  /** Custom label or tag for objectives */
  tag?: string;
}

export interface RopeLink {
  id: string;
  aId: string;
  bId: string;
  /** Optional pulley part IDs the rope routes through in order */
  pulleyIds?: string[];
  /** Length is computed on start if omitted */
  length?: number;
  locked?: boolean;
}

export interface WireLink {
  id: string;
  fromId: string;
  toId: string;
  locked?: boolean;
}

export type ObjectiveKind =
  | 'ball_in_goal'
  | 'pop_all_balloons'
  | 'press_all_buttons'
  | 'destroy_all_fragile'
  | 'mouse_eat_cheese'
  | 'ignite_all_rockets'
  | 'ignite_all_dynamite';

export interface LevelObjective {
  kind: ObjectiveKind;
  description: string;
  /** Optional filter for ball_in_goal */
  ballType?: 'bowling_ball' | 'basketball' | 'tennis_ball' | 'any';
  goalTag?: string;
  count?: number;
}

export interface InventoryItem {
  type: PartType;
  count: number; // -1 for unlimited (sandbox)
}

export interface HintPlacement {
  type: PartType;
  x: number;
  y: number;
  width?: number;
  flipX?: 1 | -1;
  angle?: number;
  note?: string;
}

export interface LevelDefinition {
  id: string;
  code: string;
  title: string;
  cnTitle: string;
  tier: DifficultyTier;
  theme: BackgroundTheme;
  gravity?: number; // default 620 px/s^2
  briefing: string;
  professorTip: string;
  objectives: LevelObjective[];
  parts: PartBlueprint[];
  ropes?: RopeLink[];
  wires?: WireLink[];
  inventory: InventoryItem[];
  hints?: HintPlacement[];
  parParts?: number;
}

export interface RuntimePart {
  id: string;
  type: PartType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  radius: number;
  flipX: 1 | -1;
  angle: number; // radians
  angularVel: number;
  locked: boolean;
  powered: boolean;
  tag?: string;

  // Dynamic gameplay state
  destroyed: boolean;
  activated: boolean; // switch pressed, glove fired, scissors snapped, bellows squished, rocket ignited
  triggerTimer: number;
  fuseTimer: number; // >0 means burning fuse
  cooldown: number;
  spinPhase: number; // visual rotation for wheels/fans/conveyors
  inGoalId?: string;
  scared?: boolean; // mouse scared by cat
  facing: 1 | -1;
  /** Stored initial anchor for tethered/seesaw/static parts */
  homeX: number;
  homeY: number;
  seesawAngle: number;
  seesawVel: number;
  /** Brief immunity from seesaw plank collisions right after being catapulted */
  plankGrace: number;
  gloveExtend: number; // 0..1
  bellowsPress: number; // 0..1
  scissorsSnap: number; // 0..1
  buttonDepth: number; // 0..1
  rocketFuel: number;
}

export interface RuntimeRope {
  id: string;
  aId: string;
  bId: string;
  pulleyIds: string[];
  length: number;
  cut: boolean;
  locked: boolean;
}

export interface RuntimeWire {
  id: string;
  fromId: string;
  toId: string;
  locked: boolean;
  energized: boolean;
}

export interface LaserSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'spark' | 'smoke' | 'fire' | 'confetti' | 'wind' | 'debris' | 'pop';
}

export interface SimEvent {
  type:
    | 'bounce'
    | 'heavy_hit'
    | 'spring'
    | 'snip'
    | 'punch'
    | 'explosion'
    | 'pop'
    | 'switch'
    | 'ignite'
    | 'rocket'
    | 'bellows'
    | 'goal'
    | 'meow'
    | 'squeak'
    | 'victory';
  intensity?: number;
}

export const WORLD_WIDTH = 960;
export const WORLD_HEIGHT = 560;
export const DEFAULT_GRAVITY = 640;

export const PART_SPECS: Record<PartType, PartSpec> = {
  bowling_ball: {
    type: 'bowling_ball',
    name: 'Bowling Ball',
    cnName: '保龄球',
    category: 'balls',
    width: 38,
    height: 38,
    radius: 19,
    dynamic: true,
    mass: 8.0,
    restitution: 0.16,
    friction: 0.04,
    rollingFriction: 0.14,
    airDrag: 0.08,
    gravityScale: 1.0,
    canFlip: false,
    canResize: false,
    ropeAnchor: true,
    description: '沉重低弹、惯性极强且滚动阻力极小，擅长长距离滚行并压垮跷跷板与机关。',
  },
  basketball: {
    type: 'basketball',
    name: 'Basketball',
    cnName: '篮球',
    category: 'balls',
    width: 36,
    height: 36,
    radius: 18,
    dynamic: true,
    mass: 2.2,
    restitution: 0.66,
    friction: 0.11,
    rollingFriction: 0.34,
    airDrag: 0.13,
    gravityScale: 1.0,
    canFlip: false,
    canResize: false,
    ropeAnchor: true,
    description: '弹性适中的橡胶球，中等滚动摩擦，适合斜坡滚落、连续弹跳与强风推进。',
  },
  tennis_ball: {
    type: 'tennis_ball',
    name: 'Tennis Ball',
    cnName: '网球',
    category: 'balls',
    width: 24,
    height: 24,
    radius: 12,
    dynamic: true,
    mass: 0.75,
    restitution: 0.76,
    friction: 0.18,
    rollingFriction: 0.52,
    airDrag: 0.16,
    gravityScale: 1.0,
    canFlip: false,
    canResize: false,
    ropeAnchor: true,
    description: '轻盈且弹性良好，毛毡表面摩擦略高，极易被风扇、风箱吹飞或弹上高台。',
  },
  balloon: {
    type: 'balloon',
    name: 'Balloon',
    cnName: '氦气球',
    category: 'balls',
    width: 34,
    height: 38,
    radius: 17,
    dynamic: true,
    mass: 0.5,
    restitution: 0.45,
    friction: 0.05,
    rollingFriction: 0.4,
    airDrag: 1.8,
    gravityScale: -0.45,
    canFlip: false,
    canResize: false,
    ropeAnchor: true,
    description: '充满氦气向上漂浮，可拉动滑轮绳索；遇火焰、剪刀、激光或火箭会爆破。',
  },
  ramp: {
    type: 'ramp',
    name: 'Wooden Ramp',
    cnName: '木质斜坡',
    category: 'structure',
    width: 150,
    height: 16,
    dynamic: false,
    mass: 0,
    restitution: 0.35,
    friction: 0.05,
    gravityScale: 0,
    canFlip: true,
    canResize: true,
    minWidth: 70,
    maxWidth: 280,
    description: '倾斜木板，可直接用鼠标拖动斜坡两端圆柄自由调节长短与倾斜角度，用于引导球体滚动。',
  },
  brick_wall: {
    type: 'brick_wall',
    name: 'Brick Wall',
    cnName: '砖块平台',
    category: 'structure',
    width: 140,
    height: 24,
    dynamic: false,
    mass: 0,
    restitution: 0.25,
    friction: 0.14,
    gravityScale: 0,
    canFlip: false,
    canResize: true,
    minWidth: 40,
    maxWidth: 360,
    description: '坚固不可破坏的支撑平台或阻挡墙。',
  },
  fragile_wall: {
    type: 'fragile_wall',
    name: 'Cracked Brick',
    cnName: '脆弱砖墙',
    category: 'structure',
    width: 34,
    height: 84,
    dynamic: false,
    mass: 0,
    restitution: 0.2,
    friction: 0.15,
    gravityScale: 0,
    canFlip: false,
    canResize: false,
    description: '有裂纹的砖墙，会被炸药爆炸或火箭直接轰碎。',
  },
  basket: {
    type: 'basket',
    name: 'Basketball Hoop',
    cnName: '目标篮筐',
    category: 'structure',
    width: 68,
    height: 54,
    dynamic: false,
    mass: 0,
    restitution: 0.3,
    friction: 0.2,
    gravityScale: 0,
    canFlip: false,
    canResize: false,
    description: '目标收集篮筐，将指定球体投入即可达成条件。',
  },
  crate: {
    type: 'crate',
    name: 'Target Box',
    cnName: '目标木箱',
    category: 'structure',
    width: 78,
    height: 58,
    dynamic: false,
    mass: 0,
    restitution: 0.22,
    friction: 0.3,
    gravityScale: 0,
    canFlip: false,
    canResize: false,
    description: '经典 TIM2 目标木箱，球体滚入或落入其中即可得分通关。',
  },
  seesaw: {
    type: 'seesaw',
    name: 'Teeter-Totter',
    cnName: '跷跷板',
    category: 'machines',
    width: 156,
    height: 44,
    dynamic: false,
    mass: 0,
    restitution: 0.25,
    friction: 0.1,
    gravityScale: 0,
    canFlip: true,
    canResize: false,
    description: '经典杠杆装置：重物砸下一侧时，另一侧会猛力将物体弹射向高空！',
  },
  trampoline: {
    type: 'trampoline',
    name: 'Trampoline',
    cnName: '弹簧垫',
    category: 'machines',
    width: 82,
    height: 28,
    dynamic: false,
    mass: 0,
    restitution: 1.38,
    friction: 0.04,
    gravityScale: 0,
    canFlip: false,
    canResize: false,
    description: '高能弹簧床，可大幅反弹下落球体（支持 30° 轻倾放置或水平弹射）。',
  },
  conveyor: {
    type: 'conveyor',
    name: 'Conveyor Belt',
    cnName: '传送带',
    category: 'machines',
    width: 160,
    height: 26,
    dynamic: false,
    mass: 0,
    restitution: 0.2,
    friction: 0.1,
    gravityScale: 0,
    canFlip: true,
    canResize: true,
    minWidth: 90,
    maxWidth: 280,
    wireRole: 'receiver',
    description: '通电运转时持续向箭头方向传送物体；翻转可切换传输方向。',
  },
  fan: {
    type: 'fan',
    name: 'Electric Fan',
    cnName: '电风扇',
    category: 'machines',
    width: 52,
    height: 56,
    dynamic: false,
    mass: 0,
    restitution: 0.3,
    friction: 0.15,
    gravityScale: 0,
    canFlip: true,
    canResize: false,
    wireRole: 'receiver',
    description: '通电后吹出强力水平气流，轻松推动网球、篮球与气球。',
  },
  bellows: {
    type: 'bellows',
    name: 'Bellows',
    cnName: '鼓风风箱',
    category: 'machines',
    width: 66,
    height: 44,
    dynamic: false,
    mass: 0,
    restitution: 0.25,
    friction: 0.2,
    gravityScale: 0,
    canFlip: true,
    canResize: false,
    description: '被上方球体压下时，从喷嘴瞬间喷出一股强力高速气流。',
  },
  boxing_glove: {
    type: 'boxing_glove',
    name: 'Boxing Glove',
    cnName: '弹簧拳击手套',
    category: 'machines',
    width: 68,
    height: 44,
    dynamic: false,
    mass: 0,
    restitution: 0.4,
    friction: 0.1,
    gravityScale: 0,
    canFlip: true,
    canResize: false,
    wireRole: 'receiver',
    description: '侧面/背部受撞击或接通电流时瞬间弹出，将前方物体猛击飞出。',
  },
  scissors: {
    type: 'scissors',
    name: 'Scissors',
    cnName: '机关剪刀',
    category: 'machines',
    width: 56,
    height: 36,
    dynamic: false,
    mass: 0,
    restitution: 0.3,
    friction: 0.1,
    gravityScale: 0,
    canFlip: true,
    canResize: false,
    description: '手柄受撞击时合拢剪刃，立即剪断经过刀口的绳索或扎破气球。',
  },
  pulley: {
    type: 'pulley',
    name: 'Pulley',
    cnName: '定滑轮',
    category: 'machines',
    width: 34,
    height: 34,
    radius: 15,
    dynamic: false,
    mass: 0,
    restitution: 0.3,
    friction: 0.05,
    gravityScale: 0,
    canFlip: false,
    canResize: false,
    ropeAnchor: true,
    description: '悬挂在空中的滑轮，改变绳索拉力的传递方向。',
  },
  candle: {
    type: 'candle',
    name: 'Candle',
    cnName: '点燃的蜡烛',
    category: 'fire_optics',
    width: 26,
    height: 48,
    dynamic: false,
    mass: 0,
    restitution: 0.2,
    friction: 0.2,
    gravityScale: 0,
    canFlip: false,
    canResize: false,
    description: '持续燃烧的明火源，可点燃火箭/炸药引信、烧断绳索或烫破气球。',
  },
  dynamite: {
    type: 'dynamite',
    name: 'Dynamite',
    cnName: '炸药包',
    category: 'fire_optics',
    width: 44,
    height: 32,
    dynamic: false,
    mass: 0,
    restitution: 0.2,
    friction: 0.2,
    gravityScale: 0,
    canFlip: false,
    canResize: false,
    description: '被火焰或激光点燃后短暂延时爆炸，炸毁附近脆弱砖墙并产生强大冲击波。',
  },
  rocket: {
    type: 'rocket',
    name: 'Rocket',
    cnName: '冲天火箭',
    category: 'fire_optics',
    width: 30,
    height: 58,
    dynamic: false,
    mass: 1.5,
    restitution: 0.2,
    friction: 0.1,
    gravityScale: 0,
    canFlip: false,
    canResize: false,
    description: '引信被火焰、激光或通电触发后垂直升空，撞破气球、剪断障碍或击碎砖墙！',
  },
  laser: {
    type: 'laser',
    name: 'Laser Beam',
    cnName: '激光发射器',
    category: 'fire_optics',
    width: 56,
    height: 34,
    dynamic: false,
    mass: 0,
    restitution: 0.3,
    friction: 0.15,
    gravityScale: 0,
    canFlip: true,
    canResize: false,
    wireRole: 'receiver',
    description: 'TIM2 招牌零件！通电后发射红色激光，可经反射镜折返并直接点燃引信或击破气球。',
  },
  mirror: {
    type: 'mirror',
    name: '45° Mirror',
    cnName: '激光反射镜',
    category: 'fire_optics',
    width: 44,
    height: 44,
    dynamic: false,
    mass: 0,
    restitution: 0.4,
    friction: 0.1,
    gravityScale: 0,
    canFlip: true,
    canResize: false,
    description: '45° 光学镜片，将激光束精准转向 90°；选中后可直接拖两端圆柄旋转，或轻点镜面一键切换「/」与「\\」。',
  },
  button_switch: {
    type: 'button_switch',
    name: 'Electric Switch',
    cnName: '电源按钮',
    category: 'machines',
    width: 48,
    height: 26,
    dynamic: false,
    mass: 0,
    restitution: 0.2,
    friction: 0.2,
    gravityScale: 0,
    canFlip: false,
    canResize: false,
    wireRole: 'sender',
    description: '被球体、老鼠或重物压下时接通相连电路，开启风扇、传送带、激光或拳击手套。',
  },
  cat: {
    type: 'cat',
    name: 'Mort the Cat',
    cnName: '小猫莫特',
    category: 'critters',
    width: 52,
    height: 42,
    dynamic: true,
    mass: 3.0,
    restitution: 0.15,
    friction: 0.25,
    gravityScale: 1.0,
    canFlip: true,
    canResize: false,
    ropeAnchor: true,
    description: 'TIM2 明星小猫！落地后会向附近的小老鼠扑去，吓得老鼠撒腿狂奔。',
  },
  mouse: {
    type: 'mouse',
    name: 'Squeak the Mouse',
    cnName: '小老鼠吱吱',
    category: 'critters',
    width: 40,
    height: 28,
    dynamic: true,
    mass: 1.1,
    restitution: 0.2,
    friction: 0.2,
    gravityScale: 1.0,
    canFlip: true,
    canResize: false,
    description: '嗅到奶酪或被小猫惊吓时会全速奔跑，可一路撞倒机关或踩下电源按钮。',
  },
  cheese: {
    type: 'cheese',
    name: 'Swiss Cheese',
    cnName: '瑞士奶酪',
    category: 'critters',
    width: 38,
    height: 30,
    dynamic: false,
    mass: 0,
    restitution: 0.2,
    friction: 0.2,
    gravityScale: 0,
    canFlip: false,
    canResize: false,
    description: '散发香味吸引小老鼠吱吱奔跑而来。',
  },
};
