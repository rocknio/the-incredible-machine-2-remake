import './styles.css';
import { soundEngine } from './audio/sfx';
import { TimSimulation } from './engine/simulation';
import {
  BackgroundTheme,
  DEFAULT_GRAVITY,
  DifficultyTier,
  LevelDefinition,
  PART_SPECS,
  PartBlueprint,
  PartCategory,
  PartType,
  RuntimePart,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './engine/types';
import { CAMPAIGN_LEVELS, FREEFORM_WORKSHOP_LEVEL } from './levels/levels';
import { renderPartIconDataUrl } from './render/partSprites';
import { RenderOverlayState, renderSimulation } from './render/renderer';
import { loadProgress, ProgressData, recordLevelWin, saveProgress } from './storage/progress';

const TIER_LABELS: Record<Exclude<DifficultyTier, 'sandbox'>, { title: string; subtitle: string }> = {
  tutorial: { title: 'Tutorial · 教学工坊', subtitle: '掌握重力、跷跷板、剪刀滑轮与风力弹跳' },
  easy: { title: 'Easy · 初级机关', subtitle: '火药火箭、传送带电路、弹簧拳套与氦气浮力' },
  medium: { title: 'Medium · 中级机械', subtitle: 'TIM2 招牌激光、猫鼠追逐、工厂调度与鼓风箱' },
  hard: { title: 'Hard · 高级谜题', subtitle: '多镜激光迷宫与滑轮配重反直觉机关' },
  genius: { title: 'Genius · 天才挑战', subtitle: '多阶段超长鲁布·戈德堡连锁反应' },
};

const CATEGORY_LABELS: Array<{ id: 'all' | PartCategory; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'balls', label: '球/气球' },
  { id: 'structure', label: '木板/目标' },
  { id: 'machines', label: '机械/电路' },
  { id: 'fire_optics', label: '激光/火药' },
  { id: 'critters', label: '猫鼠' },
];

const iconUrlCache = new Map<PartType, string>();
function getIconUrl(type: PartType): string {
  const existing = iconUrlCache.get(type);
  if (existing) return existing;
  const url = renderPartIconDataUrl(type);
  iconUrlCache.set(type, url);
  return url;
}

class Tim2App {
  private root: HTMLElement;
  private sim: TimSimulation;
  private progress: ProgressData;
  private currentLevel: LevelDefinition;

  // Editor & interactive state
  private selectedPartId: string | null = null;
  private hoveredPartId: string | null = null;
  private hoveredRampHandle: { partId: string; end: 'left' | 'right' } | null = null;
  private draggingRampHandle: {
    partId: string;
    end: 'left' | 'right';
    anchorX: number;
    anchorY: number;
    pointerId: number;
  } | null = null;
  private hoveredMirrorHandle: { partId: string; end: 'left' | 'right' } | null = null;
  private draggingMirrorHandle: {
    partId: string;
    end: 'left' | 'right';
    pointerId: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null = null;
  private tapFlipCandidate: {
    partId: string;
    pointerId: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null = null;
  private activeDragPointerId: number | null = null;
  private armedPartType: PartType | null = null;
  private draggingPartId: string | null = null;
  private dragOffsetX = 0;
  private dragOffsetY = 0;
  private draggingNewType: PartType | null = null;
  private pointerWorld: { x: number; y: number } | null = null;
  private showHints = false;
  private showTipBanner = true;
  private tipExpanded = false;
  private connectingMode: 'wire' | 'rope' | null = null;
  private connectSourceId: string | null = null;
  private sandboxCategory: 'all' | PartCategory = 'all';
  private winModalShown = false;
  private nextIdCounter = 1;

  // Timing
  private rafId = 0;
  private lastFrameMs = 0;
  private animTime = 0;

  // DOM refs
  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private canvasStage!: HTMLElement;
  private canvasFrame!: HTMLElement;
  private levelCodeEl!: HTMLElement;
  private levelTitleEl!: HTMLElement;
  private levelSubEl!: HTMLElement;
  private runBtn!: HTMLButtonElement;
  private hintBtn!: HTMLButtonElement;
  private resetBtn!: HTMLButtonElement;
  private bgmBtn!: HTMLButtonElement;
  private muteBtn!: HTMLButtonElement;
  private sandboxBar!: HTMLElement;
  private themeSelect!: HTMLSelectElement;
  private gravitySelect!: HTMLSelectElement;
  private wireModeBtn!: HTMLButtonElement;
  private ropeModeBtn!: HTMLButtonElement;
  private objectiveListEl!: HTMLElement;
  private timerEl!: HTMLElement;
  private partsUsedEl!: HTMLElement;
  private partsGridEl!: HTMLElement;
  private partsBinSubEl!: HTMLElement;
  private categoryTabsEl!: HTMLElement;
  private inspectorTitleEl!: HTMLElement;
  private inspectorDescEl!: HTMLElement;
  private partToolbarEl!: HTMLElement;
  private tipBannerEl!: HTMLElement;
  private tipBannerTextEl!: HTMLElement;
  private tipExpandBtn!: HTMLButtonElement;

  // Modals
  private titleModalEl!: HTMLElement;
  private titleProgressEl!: HTMLElement;
  private levelsModalEl!: HTMLElement;
  private levelsBodyEl!: HTMLElement;
  private victoryModalEl!: HTMLElement;
  private victoryBodyEl!: HTMLElement;

  constructor(root: HTMLElement) {
    this.root = root;
    this.progress = loadProgress();
    soundEngine.muted = this.progress.muted;
    soundEngine.bgmMuted = this.progress.bgmMuted;

    const initialLevel =
      CAMPAIGN_LEVELS.find((l) => l.id === this.progress.lastLevelId) ?? CAMPAIGN_LEVELS[0];
    this.currentLevel = this.cloneLevel(initialLevel);
    this.sim = new TimSimulation(this.currentLevel);

    this.buildDom();
    this.bindEvents();
    this.loadLevel(this.currentLevel, false);
    this.updateTitleProgress();
    this.installPlaytestBridge();

    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  private cloneLevel(level: LevelDefinition): LevelDefinition {
    return {
      ...level,
      objectives: level.objectives.map((o) => ({ ...o })),
      parts: level.parts.map((p) => ({ ...p })),
      ropes: level.ropes?.map((r) => ({ ...r, pulleyIds: r.pulleyIds ? [...r.pulleyIds] : [] })),
      wires: level.wires?.map((w) => ({ ...w })),
      inventory: level.inventory.map((i) => ({ ...i })),
      hints: level.hints?.map((h) => ({ ...h })),
    };
  }

  private buildDom(): void {
    this.root.innerHTML = `
      <div class="tim-shell">
        <header class="tim-topbar">
          <div class="topbar-left">
            <button class="sierra-btn" id="btn-levels" data-testid="btn-levels" title="关卡列表">关卡</button>
            <button class="sierra-btn" id="btn-sandbox" data-testid="btn-sandbox" title="进入自由工坊">自由工坊</button>
            <div class="level-plaque">
              <span class="level-code" id="level-code">T-01</span>
              <div class="level-title-wrap">
                <span class="level-title" id="level-title">滚球入箱</span>
                <span class="level-sub" id="level-sub">Dropping the Ball</span>
              </div>
            </div>
          </div>

          <div class="topbar-center">
            <button class="sierra-btn btn-go" id="btn-run" data-testid="btn-run" title="运行 / 停止 (Space)">▶ 启动机关</button>
            <button class="sierra-btn" id="btn-reset" data-testid="btn-reset" title="清空我放置的零件 (R)">↺ 清空零件</button>
            <button class="sierra-btn" id="btn-hint" data-testid="btn-hint" title="蒂姆教授蓝图提示 (H)">💡 提示</button>
          </div>

          <div class="topbar-right">
            <button class="sierra-btn btn-small" id="btn-prev" data-testid="btn-prev" title="上一关">◀</button>
            <button class="sierra-btn btn-small" id="btn-next" data-testid="btn-next" title="下一关">▶</button>
            <button class="sierra-btn btn-small" id="btn-bgm" data-testid="btn-bgm" title="背景音乐开关">🎵</button>
            <button class="sierra-btn btn-small" id="btn-mute" data-testid="btn-mute" title="全部声音开关">🔊</button>
            <button class="sierra-btn btn-small" id="btn-home" data-testid="btn-home" title="返回标题">🏠</button>
          </div>
        </header>

        <div class="tim-workspace">
          <div class="stage-column">
            <div class="sandbox-bar" id="sandbox-bar" style="display:none;">
              <div class="sandbox-group">
                <span class="sandbox-label">工坊连线:</span>
                <button class="sierra-btn btn-small" id="btn-wire-mode" data-testid="btn-wire-mode">⚡ 连电线</button>
                <button class="sierra-btn btn-small" id="btn-rope-mode" data-testid="btn-rope-mode">🪢 挂绳索</button>
              </div>
              <div class="sandbox-group">
                <span class="sandbox-label">背景:</span>
                <select class="sandbox-select" id="select-theme" data-testid="select-theme">
                  <option value="workshop">木质工坊</option>
                  <option value="blueprint">蓝图绘图纸</option>
                  <option value="brick_lab">砖砌实验室</option>
                  <option value="observatory">天文星象馆</option>
                </select>
              </div>
              <div class="sandbox-group">
                <span class="sandbox-label">重力:</span>
                <select class="sandbox-select" id="select-gravity" data-testid="select-gravity">
                  <option value="640">地球 (1.0G)</option>
                  <option value="240">月球 (0.38G)</option>
                  <option value="960">重重力 (1.5G)</option>
                </select>
              </div>
            </div>

            <div class="tim-tip-banner" id="tip-banner" data-testid="tip-banner">
              <div class="tim-tip-text" id="tip-banner-text" title="点击展开或收起完整提示"></div>
              <div class="tim-tip-actions">
                <button class="tim-tip-toggle" id="tip-banner-expand" data-testid="tip-banner-expand" title="展开 / 收起">展开</button>
                <button class="tim-tip-close" id="tip-banner-close" data-testid="tip-banner-close" title="隐藏提示栏">✕</button>
              </div>
            </div>

            <div class="canvas-stage" id="canvas-stage">
              <div class="canvas-frame" id="canvas-frame">
                <canvas class="sim-canvas" id="sim-canvas" width="${WORLD_WIDTH}" height="${WORLD_HEIGHT}"></canvas>

                <div class="part-toolbar hidden" id="part-toolbar"></div>
              </div>
            </div>

            <footer class="objective-strip">
              <div class="objective-list" id="objective-list"></div>
              <div class="telemetry-pills">
                <span id="parts-used">已放: 0</span>
                <span id="sim-timer">0.00s</span>
              </div>
            </footer>
          </div>

          <aside class="parts-bin">
            <div class="parts-bin-header">
              <span class="parts-bin-title">零件工具箱</span>
              <span class="parts-bin-sub" id="parts-bin-sub">拖放或点选放置</span>
            </div>
            <div class="category-tabs" id="category-tabs" style="display:none;"></div>
            <div class="parts-grid" id="parts-grid"></div>
            <div class="parts-inspector">
              <div class="inspector-title" id="inspector-title">操作说明</div>
              <div class="inspector-desc" id="inspector-desc">从零件箱拖拽或点击零件放到画板，选中可翻转/拉伸，按 Space 或点击「启动机关」运行！</div>
            </div>
          </aside>
        </div>
      </div>

      <!-- Title Modal -->
      <div class="modal-backdrop" id="modal-title" data-testid="modal-title">
        <div class="sierra-modal title-modal">
          <div class="modal-header">
            <span class="modal-title">SIERRA · 1994 WORKSHOP EDITION</span>
            <button class="sierra-btn btn-small" id="btn-close-title">✕</button>
          </div>
          <div class="modal-body">
            <div class="title-hero">
              <span class="title-eyebrow">JEFF TUNNELL PRODUCTIONS TRIBUTE</span>
              <h1 class="title-main">The Incredible Machine 2</h1>
              <div class="title-cn">不可思议的机器 2 · 经典机关工坊复刻版</div>
              <p class="title-desc">
                搭建荒诞精巧的鲁布·戈德堡连锁机关！自由组合 26 种 TIM2 经典零件——保龄球、跷跷板、滑轮绳索、电风扇、鼓风箱、激光反射镜、炸药火箭、小猫莫特与小老鼠吱吱，挑战 ${CAMPAIGN_LEVELS.length} 个分层战役关卡或无限自由工坊。
              </p>
              <div class="title-actions">
                <button class="sierra-btn btn-go" id="btn-start-campaign" data-testid="btn-start-campaign">▶ 开始战役关卡</button>
                <button class="sierra-btn btn-brass" id="btn-open-levels" data-testid="btn-open-levels">📋 选择关卡 (${CAMPAIGN_LEVELS.length}关)</button>
                <button class="sierra-btn" id="btn-start-sandbox" data-testid="btn-start-sandbox">🛠 自由工坊</button>
              </div>
              <div class="title-progress" id="title-progress"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Level Select Modal -->
      <div class="modal-backdrop hidden" id="modal-levels" data-testid="modal-levels">
        <div class="sierra-modal">
          <div class="modal-header">
            <span class="modal-title">关卡蓝图档案 · Campaign Puzzles</span>
            <button class="sierra-btn btn-small" id="btn-close-levels">关闭</button>
          </div>
          <div class="modal-body" id="levels-body"></div>
          <div class="modal-footer">
            <button class="sierra-btn btn-brass" id="btn-levels-sandbox">🛠 进入自由工坊</button>
            <button class="sierra-btn" id="btn-levels-close-2">返回画板</button>
          </div>
        </div>
      </div>

      <!-- Victory Modal -->
      <div class="modal-backdrop hidden" id="modal-victory" data-testid="modal-victory">
        <div class="sierra-modal victory-modal">
          <div class="modal-header">
            <span class="modal-title">🎉 机关运行成功！</span>
          </div>
          <div class="modal-body" id="victory-body"></div>
          <div class="modal-footer">
            <button class="sierra-btn" id="btn-victory-replay" data-testid="btn-victory-replay">↺ 留在当前关</button>
            <button class="sierra-btn btn-go" id="btn-victory-next" data-testid="btn-victory-next">下一关 ▶</button>
          </div>
        </div>
      </div>
    `;

    this.canvas = this.root.querySelector('#sim-canvas')!;
    this.ctx = this.canvas.getContext('2d')!;
    this.canvasStage = this.root.querySelector('#canvas-stage')!;
    this.canvasFrame = this.root.querySelector('#canvas-frame')!;
    this.levelCodeEl = this.root.querySelector('#level-code')!;
    this.levelTitleEl = this.root.querySelector('#level-title')!;
    this.levelSubEl = this.root.querySelector('#level-sub')!;
    this.runBtn = this.root.querySelector('#btn-run')!;
    this.hintBtn = this.root.querySelector('#btn-hint')!;
    this.resetBtn = this.root.querySelector('#btn-reset')!;
    this.bgmBtn = this.root.querySelector('#btn-bgm')!;
    this.muteBtn = this.root.querySelector('#btn-mute')!;
    this.sandboxBar = this.root.querySelector('#sandbox-bar')!;
    this.themeSelect = this.root.querySelector('#select-theme')!;
    this.gravitySelect = this.root.querySelector('#select-gravity')!;
    this.wireModeBtn = this.root.querySelector('#btn-wire-mode')!;
    this.ropeModeBtn = this.root.querySelector('#btn-rope-mode')!;
    this.objectiveListEl = this.root.querySelector('#objective-list')!;
    this.timerEl = this.root.querySelector('#sim-timer')!;
    this.partsUsedEl = this.root.querySelector('#parts-used')!;
    this.partsGridEl = this.root.querySelector('#parts-grid')!;
    this.partsBinSubEl = this.root.querySelector('#parts-bin-sub')!;
    this.categoryTabsEl = this.root.querySelector('#category-tabs')!;
    this.inspectorTitleEl = this.root.querySelector('#inspector-title')!;
    this.inspectorDescEl = this.root.querySelector('#inspector-desc')!;
    this.partToolbarEl = this.root.querySelector('#part-toolbar')!;
    this.tipBannerEl = this.root.querySelector('#tip-banner')!;
    this.tipBannerTextEl = this.root.querySelector('#tip-banner-text')!;
    this.tipExpandBtn = this.root.querySelector('#tip-banner-expand')!;

    this.titleModalEl = this.root.querySelector('#modal-title')!;
    this.titleProgressEl = this.root.querySelector('#title-progress')!;
    this.levelsModalEl = this.root.querySelector('#modal-levels')!;
    this.levelsBodyEl = this.root.querySelector('#levels-body')!;
    this.victoryModalEl = this.root.querySelector('#modal-victory')!;
    this.victoryBodyEl = this.root.querySelector('#victory-body')!;

    this.renderCategoryTabs();
    this.updateMuteButton();
    this.updateBgmButton();
  }

  private renderCategoryTabs(): void {
    this.categoryTabsEl.innerHTML = CATEGORY_LABELS.map(
      (c) => `<button class="cat-tab ${c.id === this.sandboxCategory ? 'active' : ''}" data-cat="${c.id}">${c.label}</button>`
    ).join('');
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => this.fitCanvas());

    // Unlock audio & start calm ambient BGM on the player's very first interaction
    const unlockOnce = (): void => {
      soundEngine.unlock();
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });

    // Auto-pause BGM when app/tab goes to background and resume when returning
    document.addEventListener('visibilitychange', () => {
      soundEngine.setPageHidden(document.hidden);
    });
    window.addEventListener('blur', () => soundEngine.setPageHidden(true));
    window.addEventListener('focus', () => soundEngine.setPageHidden(document.hidden));

    // Top bar actions
    this.runBtn.addEventListener('click', () => this.toggleRun());
    this.resetBtn.addEventListener('click', () => this.clearPlayerParts());
    this.hintBtn.addEventListener('click', () => this.toggleHints());
    this.bgmBtn.addEventListener('click', () => this.toggleBgm());
    this.muteBtn.addEventListener('click', () => this.toggleMute());

    this.root.querySelector('#btn-levels')!.addEventListener('click', () => {
      soundEngine.unlock();
      soundEngine.playUiClick();
      this.openLevelsModal();
    });
    this.root.querySelector('#btn-sandbox')!.addEventListener('click', () => {
      soundEngine.unlock();
      soundEngine.playUiClick();
      this.enterSandbox();
    });
    this.root.querySelector('#btn-home')!.addEventListener('click', () => {
      soundEngine.playUiClick();
      this.updateTitleProgress();
      this.titleModalEl.classList.remove('hidden');
    });
    this.root.querySelector('#btn-prev')!.addEventListener('click', () => this.stepCampaignLevel(-1));
    this.root.querySelector('#btn-next')!.addEventListener('click', () => this.stepCampaignLevel(1));

    this.root.querySelector('#tip-banner-close')!.addEventListener('click', () => {
      this.showTipBanner = false;
      this.tipExpanded = false;
      this.tipBannerEl.classList.add('hidden');
      this.tipBannerEl.classList.remove('expanded');
      this.fitCanvas();
    });

    const toggleTipExpand = (): void => {
      this.tipExpanded = !this.tipExpanded;
      this.tipBannerEl.classList.toggle('expanded', this.tipExpanded);
      this.tipExpandBtn.textContent = this.tipExpanded ? '收起' : '展开';
      this.fitCanvas();
    };
    this.tipExpandBtn.addEventListener('click', toggleTipExpand);
    this.tipBannerTextEl.addEventListener('click', toggleTipExpand);

    // Title modal buttons
    this.root.querySelector('#btn-close-title')!.addEventListener('click', () => {
      soundEngine.unlock();
      soundEngine.playUiClick();
      this.titleModalEl.classList.add('hidden');
    });
    this.root.querySelector('#btn-start-campaign')!.addEventListener('click', () => {
      soundEngine.unlock();
      soundEngine.playUiClick();
      this.titleModalEl.classList.add('hidden');
      if (this.currentLevel.tier === 'sandbox') {
        const target = CAMPAIGN_LEVELS.find((l) => l.id === this.progress.lastLevelId) ?? CAMPAIGN_LEVELS[0];
        this.loadLevel(this.cloneLevel(target), true);
      }
    });
    this.root.querySelector('#btn-open-levels')!.addEventListener('click', () => {
      soundEngine.unlock();
      soundEngine.playUiClick();
      this.titleModalEl.classList.add('hidden');
      this.openLevelsModal();
    });
    this.root.querySelector('#btn-start-sandbox')!.addEventListener('click', () => {
      soundEngine.unlock();
      soundEngine.playUiClick();
      this.titleModalEl.classList.add('hidden');
      this.enterSandbox();
    });

    // Levels modal buttons
    this.root.querySelector('#btn-close-levels')!.addEventListener('click', () => {
      soundEngine.playUiClick();
      this.levelsModalEl.classList.add('hidden');
    });
    this.root.querySelector('#btn-levels-close-2')!.addEventListener('click', () => {
      soundEngine.playUiClick();
      this.levelsModalEl.classList.add('hidden');
    });
    this.root.querySelector('#btn-levels-sandbox')!.addEventListener('click', () => {
      soundEngine.playUiClick();
      this.levelsModalEl.classList.add('hidden');
      this.enterSandbox();
    });

    // Victory modal buttons
    this.root.querySelector('#btn-victory-replay')!.addEventListener('click', () => {
      soundEngine.playUiClick();
      this.victoryModalEl.classList.add('hidden');
      this.stopSimulation();
    });
    this.root.querySelector('#btn-victory-next')!.addEventListener('click', () => {
      soundEngine.playUiClick();
      this.victoryModalEl.classList.add('hidden');
      this.stepCampaignLevel(1);
    });

    // Sandbox controls
    this.themeSelect.addEventListener('change', () => {
      this.currentLevel.theme = this.themeSelect.value as BackgroundTheme;
      this.sim.level.theme = this.currentLevel.theme;
      soundEngine.playUiClick();
    });
    this.gravitySelect.addEventListener('change', () => {
      const g = Number(this.gravitySelect.value) || DEFAULT_GRAVITY;
      this.currentLevel.gravity = g;
      this.sim.level.gravity = g;
      this.sim.gravity = g;
      soundEngine.playUiClick();
    });
    this.wireModeBtn.addEventListener('click', () => this.toggleConnectMode('wire'));
    this.ropeModeBtn.addEventListener('click', () => this.toggleConnectMode('rope'));

    this.categoryTabsEl.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('.cat-tab');
      if (!btn) return;
      this.sandboxCategory = (btn.dataset.cat as 'all' | PartCategory) ?? 'all';
      soundEngine.playUiClick();
      this.renderCategoryTabs();
      this.renderPartsBin();
    });

    // Canvas pointer events
    this.canvas.addEventListener('pointerdown', (e) => this.onCanvasPointerDown(e));
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.sim.running || !this.selectedPartId) return;
        const bp = this.sim.blueprintParts.find((p) => p.id === this.selectedPartId && !p.locked);
        if (bp && bp.type === 'ramp') {
          e.preventDefault();
          const step = e.deltaY > 0 ? 3 : -3;
          this.rotateSelectedRamp(step);
        }
      },
      { passive: false }
    );
    window.addEventListener('pointermove', (e) => this.onWindowPointerMove(e));
    window.addEventListener('pointerup', (e) => this.onWindowPointerUp(e));
    window.addEventListener('pointercancel', (e) => this.onWindowPointerUp(e));

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (!this.titleModalEl.classList.contains('hidden')) {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          this.titleModalEl.classList.add('hidden');
        }
        return;
      }
      if (!this.levelsModalEl.classList.contains('hidden')) {
        if (e.code === 'Escape') this.levelsModalEl.classList.add('hidden');
        return;
      }
      if (!this.victoryModalEl.classList.contains('hidden')) {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          this.victoryModalEl.classList.add('hidden');
          this.stepCampaignLevel(1);
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        this.toggleRun();
      } else if (e.key === 'h' || e.key === 'H') {
        this.toggleHints();
      } else if (e.key === 'r' || e.key === 'R') {
        if (!this.sim.running) this.clearPlayerParts();
        else this.stopSimulation();
      } else if (e.key === 'f' || e.key === 'F') {
        if (!this.sim.running && this.selectedPartId) this.flipSelectedPart();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (!this.sim.running && this.selectedPartId) {
          e.preventDefault();
          this.deleteSelectedPart();
        }
      } else if (e.key === 'Escape') {
        this.armedPartType = null;
        this.connectingMode = null;
        this.connectSourceId = null;
        this.selectedPartId = null;
        this.updateSandboxToolButtons();
        this.renderPartsBin();
        this.updatePartToolbar();
      }
    });
  }

  private fitCanvas(): void {
    const rect = this.canvasStage.getBoundingClientRect();
    const availW = Math.max(240, rect.width - 16);
    const availH = Math.max(160, rect.height - 16);
    const aspect = WORLD_WIDTH / WORLD_HEIGHT;

    let displayW = availW;
    let displayH = displayW / aspect;
    if (displayH > availH) {
      displayH = availH;
      displayW = displayH * aspect;
    }

    this.canvas.style.width = `${Math.floor(displayW)}px`;
    this.canvas.style.height = `${Math.floor(displayH)}px`;
    this.updatePartToolbar();
  }

  private clientToWorld(clientX: number, clientY: number): { x: number; y: number; inside: boolean } {
    const rect = this.canvas.getBoundingClientRect();
    const rx = (clientX - rect.left) / Math.max(1, rect.width);
    const ry = (clientY - rect.top) / Math.max(1, rect.height);
    return {
      x: rx * WORLD_WIDTH,
      y: ry * WORLD_HEIGHT,
      inside: rx >= 0 && rx <= 1 && ry >= 0 && ry <= 1,
    };
  }

  private worldToFramePx(wx: number, wy: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (wx / WORLD_WIDTH) * rect.width,
      y: (wy / WORLD_HEIGHT) * rect.height,
    };
  }

  private loadLevel(level: LevelDefinition, persistSelection: boolean): void {
    this.currentLevel = this.cloneLevel(level);
    this.sim.loadLevel(this.currentLevel);
    this.selectedPartId = null;
    this.hoveredPartId = null;
    this.armedPartType = null;
    this.draggingPartId = null;
    this.draggingNewType = null;
    this.connectingMode = null;
    this.connectSourceId = null;
    this.showHints = false;
    this.showTipBanner = true;
    this.tipExpanded = false;
    this.winModalShown = false;

    if (persistSelection && level.tier !== 'sandbox') {
      this.progress.lastLevelId = level.id;
      saveProgress(this.progress);
    }

    this.levelCodeEl.textContent = level.code;
    this.levelTitleEl.textContent = level.cnTitle;
    this.levelSubEl.textContent = level.title;

    const isSandbox = level.tier === 'sandbox';
    this.sandboxBar.style.display = isSandbox ? 'flex' : 'none';
    this.categoryTabsEl.style.display = isSandbox ? 'flex' : 'none';
    this.hintBtn.style.display = isSandbox ? 'none' : 'inline-flex';
    this.themeSelect.value = level.theme;
    this.gravitySelect.value = String(level.gravity ?? DEFAULT_GRAVITY);

    this.tipBannerTextEl.innerHTML = `<strong>目标：</strong>${level.briefing}`;
    this.tipBannerEl.classList.remove('hidden', 'expanded', 'is-hint');
    this.tipExpandBtn.textContent = '展开';
    soundEngine.setSimRunning(false);

    this.updateRunButton();
    this.updateHintButton();
    this.updateSandboxToolButtons();
    this.renderPartsBin();
    this.renderObjectives();
    this.updatePartToolbar();
    this.fitCanvas();
  }

  private enterSandbox(): void {
    this.loadLevel(this.cloneLevel(FREEFORM_WORKSHOP_LEVEL), false);
  }

  private stepCampaignLevel(delta: number): void {
    soundEngine.playUiClick();
    const idx = CAMPAIGN_LEVELS.findIndex((l) => l.id === this.currentLevel.id);
    if (idx < 0) {
      this.loadLevel(this.cloneLevel(CAMPAIGN_LEVELS[0]), true);
      return;
    }
    const nextIdx = (idx + delta + CAMPAIGN_LEVELS.length) % CAMPAIGN_LEVELS.length;
    this.loadLevel(this.cloneLevel(CAMPAIGN_LEVELS[nextIdx]), true);
  }

  private getRemainingCount(type: PartType): number {
    const item = this.currentLevel.inventory.find((i) => i.type === type);
    if (!item) return 0;
    if (item.count < 0) return Infinity;
    const placed = this.sim.blueprintParts.filter((p) => !p.locked && p.type === type).length;
    return Math.max(0, item.count - placed);
  }

  private getPlayerPlacedCount(): number {
    return this.sim.blueprintParts.filter((p) => !p.locked).length;
  }

  private renderPartsBin(): void {
    const isSandbox = this.currentLevel.tier === 'sandbox';
    const items = this.currentLevel.inventory.filter((item) => {
      if (!isSandbox) return true;
      if (this.sandboxCategory === 'all') return true;
      return PART_SPECS[item.type].category === this.sandboxCategory;
    });

    this.partsBinSubEl.textContent = isSandbox ? '全 26 种无限零件' : `剩余可用零件`;
    this.partsGridEl.innerHTML = '';

    for (const item of items) {
      const spec = PART_SPECS[item.type];
      const rem = this.getRemainingCount(item.type);
      const depleted = rem <= 0;
      const card = document.createElement('div');
      card.className = `part-card${depleted ? ' depleted' : ''}${this.armedPartType === item.type ? ' armed' : ''}`;
      card.dataset.partType = item.type;
      card.dataset.testid = `part-card-${item.type}`;
      card.innerHTML = `
        <span class="part-card-count">${item.count < 0 ? '∞' : `×${rem}`}</span>
        <img class="part-card-img" src="${getIconUrl(item.type)}" alt="${spec.cnName}" />
        <div class="part-card-name">${spec.cnName}</div>
      `;

      card.addEventListener('pointerenter', () => {
        this.showInspector(item.type);
      });

      card.addEventListener('pointerdown', (e) => {
        if (this.sim.running || depleted) return;
        soundEngine.unlock();
        e.preventDefault();
        this.showInspector(item.type);
        this.armedPartType = this.armedPartType === item.type ? null : item.type;
        this.draggingNewType = item.type;
        this.connectingMode = null;
        this.connectSourceId = null;
        this.updateSandboxToolButtons();
        this.renderPartsBin();
      });

      this.partsGridEl.appendChild(card);
    }

    this.partsUsedEl.textContent = `已放: ${this.getPlayerPlacedCount()}`;
  }

  private showInspector(type: PartType): void {
    const spec = PART_SPECS[type];
    this.inspectorTitleEl.textContent = `${spec.cnName} (${spec.name})`;
    this.inspectorDescEl.textContent = spec.description;
  }

  private renderObjectives(): void {
    if (this.sim.objectiveStatuses.length === 0) {
      this.objectiveListEl.innerHTML = `<span class="obj-pill">🛠 自由搭建模式 — 点击「启动机关」测试你的连锁装置</span>`;
      return;
    }
    this.objectiveListEl.innerHTML = this.sim.objectiveStatuses
      .map(
        (o) =>
          `<span class="obj-pill ${o.completed ? 'done' : ''}">${o.completed ? '✅' : '🎯'} ${o.description}</span>`
      )
      .join('');
  }

  private toggleRun(): void {
    soundEngine.unlock();
    if (this.sim.running) {
      this.stopSimulation();
    } else {
      this.startSimulation();
    }
  }

  private startSimulation(): void {
    this.selectedPartId = null;
    this.armedPartType = null;
    this.draggingPartId = null;
    this.draggingNewType = null;
    this.connectingMode = null;
    this.connectSourceId = null;
    this.winModalShown = false;

    this.sim.start();
    soundEngine.setSimRunning(true);
    soundEngine.playStart();
    this.updateRunButton();
    this.updateSandboxToolButtons();
    this.renderPartsBin();
    this.renderObjectives();
    this.updatePartToolbar();
    this.canvas.classList.add('mode-running');
  }

  private stopSimulation(): void {
    this.sim.stop();
    this.winModalShown = false;
    soundEngine.setSimRunning(false);
    soundEngine.playStop();
    this.updateRunButton();
    this.renderObjectives();
    this.updatePartToolbar();
    this.canvas.classList.remove('mode-running');
  }

  private updateRunButton(): void {
    if (this.sim.running) {
      this.runBtn.textContent = '■ 停止复位';
      this.runBtn.classList.remove('btn-go');
      this.runBtn.classList.add('btn-stop');
    } else {
      this.runBtn.textContent = '▶ 启动机关';
      this.runBtn.classList.remove('btn-stop');
      this.runBtn.classList.add('btn-go');
    }
    this.resetBtn.disabled = this.sim.running;
  }

  private clearPlayerParts(): void {
    if (this.sim.running) return;
    soundEngine.playRemove();
    this.sim.blueprintParts = this.sim.blueprintParts.filter((p) => p.locked);
    this.sim.blueprintRopes = this.sim.blueprintRopes.filter((r) => r.locked);
    this.sim.blueprintWires = this.sim.blueprintWires.filter((w) => w.locked);
    this.selectedPartId = null;
    this.sim.stop();
    this.renderPartsBin();
    this.updatePartToolbar();
  }

  private toggleHints(): void {
    soundEngine.unlock();
    soundEngine.playUiClick();
    this.showHints = !this.showHints;
    this.updateHintButton();
    if (this.showHints) {
      this.showTipBanner = true;
      this.tipExpanded = true;
      this.tipBannerTextEl.innerHTML = `<strong>💡 提示：</strong>${this.currentLevel.professorTip}`;
      this.tipBannerEl.classList.remove('hidden');
      this.tipBannerEl.classList.add('expanded', 'is-hint');
      this.tipExpandBtn.textContent = '收起';
    } else {
      this.tipExpanded = false;
      this.tipBannerTextEl.innerHTML = `<strong>目标：</strong>${this.currentLevel.briefing}`;
      this.tipBannerEl.classList.remove('expanded', 'is-hint');
      this.tipExpandBtn.textContent = '展开';
    }
    this.fitCanvas();
  }

  private updateHintButton(): void {
    this.hintBtn.classList.toggle('active', this.showHints);
  }

  private toggleBgm(): void {
    soundEngine.unlock();
    soundEngine.bgmMuted = !soundEngine.bgmMuted;
    this.progress.bgmMuted = soundEngine.bgmMuted;
    saveProgress(this.progress);
    this.updateBgmButton();
    if (!soundEngine.muted) {
      soundEngine.playUiClick();
    }
  }

  private updateBgmButton(): void {
    const off = soundEngine.bgmMuted || soundEngine.muted;
    this.bgmBtn.textContent = off ? '🎵×' : '🎵';
    this.bgmBtn.classList.toggle('active', !off);
    this.bgmBtn.title = soundEngine.bgmMuted ? '开启舒缓背景音乐' : '关闭背景音乐';
  }

  private toggleMute(): void {
    soundEngine.muted = !soundEngine.muted;
    this.progress.muted = soundEngine.muted;
    saveProgress(this.progress);
    this.updateMuteButton();
    this.updateBgmButton();
    if (!soundEngine.muted) {
      soundEngine.unlock();
      soundEngine.playUiClick();
    }
  }

  private updateMuteButton(): void {
    this.muteBtn.textContent = soundEngine.muted ? '🔇' : '🔊';
  }

  private toggleConnectMode(mode: 'wire' | 'rope'): void {
    if (this.sim.running) return;
    soundEngine.playUiClick();
    if (this.connectingMode === mode) {
      this.connectingMode = null;
      this.connectSourceId = null;
    } else {
      this.connectingMode = mode;
      this.connectSourceId = null;
      this.armedPartType = null;
      this.selectedPartId = null;
      this.renderPartsBin();
      this.updatePartToolbar();
      this.inspectorTitleEl.textContent = mode === 'wire' ? '⚡ 连电线模式' : '🪢 挂绳索模式';
      this.inspectorDescEl.textContent =
        mode === 'wire'
          ? '先点击一个「电源按钮」，再点击「风扇 / 传送带 / 激光 / 拳击手套」即可连通电路。'
          : '依次点击两个可拴绳零件（如氦气球、球体、滑轮、平台或小猫）即可连接绳索。';
    }
    this.updateSandboxToolButtons();
  }

  private updateSandboxToolButtons(): void {
    this.wireModeBtn.classList.toggle('active', this.connectingMode === 'wire');
    this.ropeModeBtn.classList.toggle('active', this.connectingMode === 'rope');
  }

  // ---------- Pointer / Canvas Interaction ----------
  private getRampEndpoints(p: { x: number; y: number; width: number; angle: number }): {
    leftX: number;
    leftY: number;
    rightX: number;
    rightY: number;
  } {
    const hw = p.width / 2;
    const c = Math.cos(p.angle);
    const s = Math.sin(p.angle);
    return {
      leftX: p.x - c * hw,
      leftY: p.y - s * hw,
      rightX: p.x + c * hw,
      rightY: p.y + s * hw,
    };
  }

  private hitTestRampHandle(
    wx: number,
    wy: number,
    isTouch = false
  ): { partId: string; end: 'left' | 'right' } | null {
    // Check selected ramp first, then any unlocked ramp
    const candidates = [...this.sim.parts]
      .filter((p) => !p.destroyed && !p.locked && p.type === 'ramp')
      .sort((a, b) => (a.id === this.selectedPartId ? 1 : 0) - (b.id === this.selectedPartId ? 1 : 0));

    // Scale touch hit radius inversely with canvas CSS scale so fingers always get ~24px CSS radius
    const rect = this.canvas.getBoundingClientRect();
    const cssScale = Math.max(0.35, rect.width / WORLD_WIDTH);
    const touchRadiusSelected = Math.min(46, Math.max(28, 24 / cssScale));
    const touchRadiusOther = Math.min(38, Math.max(22, 19 / cssScale));

    for (let i = candidates.length - 1; i >= 0; i--) {
      const p = candidates[i];
      const ends = this.getRampEndpoints(p);
      const isSelected = p.id === this.selectedPartId;
      // Cap hit radius to at most 40% of ramp length so the center region remains draggable for moving
      const maxForLength = Math.max(16, p.width * 0.4);
      const baseRadius = isTouch
        ? isSelected
          ? touchRadiusSelected
          : touchRadiusOther
        : isSelected
          ? 20
          : 15;
      const hitRadius = Math.min(baseRadius, maxForLength);

      const dLeft = Math.hypot(wx - ends.leftX, wy - ends.leftY);
      const dRight = Math.hypot(wx - ends.rightX, wy - ends.rightY);
      if (dLeft <= hitRadius || dRight <= hitRadius) {
        return { partId: p.id, end: dLeft <= dRight ? 'left' : 'right' };
      }
    }
    return null;
  }

  private getMirrorHandlePoints(p: RuntimePart): {
    leftX: number;
    leftY: number;
    rightX: number;
    rightY: number;
  } {
    const handleDist = Math.max(30, p.width * 0.72);
    const c = Math.cos(p.angle);
    const s = Math.sin(p.angle);
    return {
      leftX: p.x - c * handleDist,
      leftY: p.y - s * handleDist,
      rightX: p.x + c * handleDist,
      rightY: p.y + s * handleDist,
    };
  }

  private hitTestMirrorHandle(
    wx: number,
    wy: number,
    isTouch = false
  ): { partId: string; end: 'left' | 'right' } | null {
    // Only test the currently selected mirror on touch (or selected/hovered mirrors on pointer)
    // so unselected mirrors can still be easily picked up & dragged from anywhere.
    const candidates = [...this.sim.parts]
      .filter((p) => !p.destroyed && !p.locked && p.type === 'mirror' && (!isTouch || p.id === this.selectedPartId))
      .sort((a, b) => (a.id === this.selectedPartId ? 1 : 0) - (b.id === this.selectedPartId ? 1 : 0));

    const rect = this.canvas.getBoundingClientRect();
    const cssScale = Math.max(0.35, rect.width / WORLD_WIDTH);
    const touchRadius = Math.min(34, Math.max(22, 20 / cssScale));

    for (let i = candidates.length - 1; i >= 0; i--) {
      const p = candidates[i];
      const ends = this.getMirrorHandlePoints(p);
      const isSelected = p.id === this.selectedPartId;
      const hitRadius = isTouch ? touchRadius : isSelected ? 18 : 13;

      const dLeft = Math.hypot(wx - ends.leftX, wy - ends.leftY);
      const dRight = Math.hypot(wx - ends.rightX, wy - ends.rightY);
      if (dLeft <= hitRadius || dRight <= hitRadius) {
        return { partId: p.id, end: dLeft <= dRight ? 'left' : 'right' };
      }
    }
    return null;
  }

  private hitTestPart(wx: number, wy: number): PartBlueprint | null {
    // Check top-most (reverse draw order: dynamic first, unlocked preferred)
    for (let i = this.sim.parts.length - 1; i >= 0; i--) {
      const p = this.sim.parts[i];
      if (p.destroyed) continue;
      if (p.type === 'ramp') {
        const dx = wx - p.x;
        const dy = wy - p.y;
        const c = Math.cos(-p.angle);
        const s = Math.sin(-p.angle);
        const lx = dx * c - dy * s;
        const ly = dx * s + dy * c;
        const hw = p.width / 2 + 10;
        const hh = Math.max(18, p.height / 2 + 10);
        if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) {
          return this.sim.blueprintParts.find((bp) => bp.id === p.id) ?? null;
        }
        continue;
      }
      const hw = Math.max(22, p.width / 2 + 8);
      const hh = Math.max(22, p.height / 2 + 8);
      if (Math.abs(wx - p.x) <= hw && Math.abs(wy - p.y) <= hh) {
        return this.sim.blueprintParts.find((bp) => bp.id === p.id) ?? null;
      }
    }
    return null;
  }

  private clampToBoard(x: number, y: number, type: PartType, width?: number): { x: number; y: number } {
    const spec = PART_SPECS[type];
    const hw = (width ?? spec.width) / 2;
    const hh = spec.height / 2;
    return {
      x: Math.round(Math.max(hw + 6, Math.min(WORLD_WIDTH - hw - 6, x))),
      y: Math.round(Math.max(hh + 6, Math.min(WORLD_HEIGHT - hh - 10, y))),
    };
  }

  private placeNewPart(type: PartType, wx: number, wy: number): PartBlueprint | null {
    if (this.getRemainingCount(type) <= 0) return null;
    const pos = this.clampToBoard(wx, wy, type);
    const id = `player_${type}_${this.nextIdCounter++}`;
    const bp: PartBlueprint = {
      id,
      type,
      x: pos.x,
      y: pos.y,
      flipX: 1,
      locked: false,
      powered:
        this.currentLevel.tier === 'sandbox' && (type === 'fan' || type === 'conveyor' || type === 'laser')
          ? true
          : type === 'fan' || type === 'conveyor' || type === 'laser'
            ? true
            : undefined,
    };
    this.sim.blueprintParts.push(bp);
    this.sim.stop();
    this.selectedPartId = id;
    soundEngine.playPlace();
    this.showInspector(type);
    this.renderPartsBin();
    this.updatePartToolbar();
    return bp;
  }

  private onCanvasPointerDown(e: PointerEvent): void {
    soundEngine.unlock();
    if (this.sim.running) return;
    if (e.pointerType === 'touch') {
      e.preventDefault();
    }
    const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
    const pt = this.clientToWorld(e.clientX, e.clientY);
    this.pointerWorld = { x: pt.x, y: pt.y };

    // Connecting wire / rope mode
    if (this.connectingMode) {
      const hit = this.hitTestPart(pt.x, pt.y);
      if (!hit) {
        this.connectSourceId = null;
        return;
      }
      if (!this.connectSourceId) {
        this.connectSourceId = hit.id;
        soundEngine.playUiClick();
      } else if (this.connectSourceId !== hit.id) {
        this.completeConnection(this.connectSourceId, hit.id);
        this.connectSourceId = null;
      }
      return;
    }

    // Check ramp endpoint handles first (even on touch, generous hit radius)
    const handleHit = !this.armedPartType ? this.hitTestRampHandle(pt.x, pt.y, isTouch) : null;
    if (handleHit) {
      const runtimePart = this.sim.getPart(handleHit.partId);
      const bp = this.sim.blueprintParts.find((p) => p.id === handleHit.partId);
      if (runtimePart && bp && !bp.locked) {
        const ends = this.getRampEndpoints(runtimePart);
        this.selectedPartId = bp.id;
        this.showInspector(bp.type);
        this.draggingRampHandle = {
          partId: bp.id,
          end: handleHit.end,
          anchorX: handleHit.end === 'left' ? ends.rightX : ends.leftX,
          anchorY: handleHit.end === 'left' ? ends.rightY : ends.leftY,
          pointerId: e.pointerId,
        };
        this.activeDragPointerId = e.pointerId;
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if synthetic event has no active pointer
        }
        soundEngine.playUiClick();
        // Hide floating toolbar during handle drag so fingers never accidentally tap buttons
        this.partToolbarEl.classList.add('hidden');
        return;
      }
    }

    // Check mirror rotation handles (drag with finger/mouse to rotate or tap handle to flip / and \)
    const mirrorHandleHit = !this.armedPartType ? this.hitTestMirrorHandle(pt.x, pt.y, isTouch) : null;
    if (mirrorHandleHit) {
      const bp = this.sim.blueprintParts.find((p) => p.id === mirrorHandleHit.partId);
      if (bp && !bp.locked) {
        this.selectedPartId = bp.id;
        this.showInspector(bp.type);
        this.draggingMirrorHandle = {
          partId: bp.id,
          end: mirrorHandleHit.end,
          pointerId: e.pointerId,
          startX: pt.x,
          startY: pt.y,
          moved: false,
        };
        this.activeDragPointerId = e.pointerId;
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        soundEngine.playUiClick();
        this.partToolbarEl.classList.add('hidden');
        return;
      }
    }

    const hit = this.hitTestPart(pt.x, pt.y);
    if (this.armedPartType && (!hit || hit.locked)) {
      const placed = this.placeNewPart(this.armedPartType, pt.x, pt.y);
      if (placed) {
        this.draggingPartId = placed.id;
        this.activeDragPointerId = e.pointerId;
        this.dragOffsetX = 0;
        this.dragOffsetY = 0;
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        // Disarm after placing so the user can immediately drag/flip/resize the placed part,
        // and clicking the part card again reliably arms the next copy.
        this.armedPartType = null;
        this.renderPartsBin();
      }
      return;
    }

    if (hit) {
      const wasAlreadySelected = this.selectedPartId === hit.id;
      this.showInspector(hit.type);
      this.selectedPartId = hit.id;
      if (!hit.locked) {
        this.draggingPartId = hit.id;
        this.activeDragPointerId = e.pointerId;
        this.dragOffsetX = hit.x - pt.x;
        this.dragOffsetY = hit.y - pt.y;
        // Tapping an already-selected mirror without dragging flips it between / and \
        this.tapFlipCandidate =
          wasAlreadySelected && hit.type === 'mirror'
            ? {
                partId: hit.id,
                pointerId: e.pointerId,
                startX: pt.x,
                startY: pt.y,
                moved: false,
              }
            : null;
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
      }
      soundEngine.playUiClick();
      this.updatePartToolbar();
    } else {
      this.selectedPartId = null;
      this.tapFlipCandidate = null;
      this.updatePartToolbar();
    }
  }

  private onWindowPointerMove(e: PointerEvent): void {
    const pt = this.clientToWorld(e.clientX, e.clientY);
    this.pointerWorld = pt.inside ? { x: pt.x, y: pt.y } : null;

    if (this.sim.running) return;

    if (this.draggingRampHandle) {
      if (e.pointerId !== this.draggingRampHandle.pointerId) return;
      if (e.pointerType === 'touch') e.preventDefault();
      const { partId, end, anchorX, anchorY } = this.draggingRampHandle;
      const bp = this.sim.blueprintParts.find((p) => p.id === partId && !p.locked);
      if (bp && bp.type === 'ramp') {
        const spec = PART_SPECS.ramp;
        const minW = spec.minWidth ?? 70;
        const maxW = spec.maxWidth ?? 280;

        // Raw vector from anchor to pointer
        const dx = pt.x - anchorX;
        const dy = pt.y - anchorY;
        const rawLen = Math.hypot(dx, dy);
        const clampedWidth = Math.round(Math.max(minW, Math.min(maxW, rawLen)));

        // If user pulls handle past the anchor horizontally, seamlessly mirror handle end
        let effectiveEnd = end;
        let vx = end === 'right' ? dx : -dx;
        let vy = end === 'right' ? dy : -dy;
        if (vx < -12) {
          effectiveEnd = end === 'right' ? 'left' : 'right';
          this.draggingRampHandle.end = effectiveEnd;
          vx = -vx;
          vy = -vy;
        }
        if (vx < 18) vx = 18;

        const rawAngleDeg = (Math.atan2(vy, vx) * 180) / Math.PI;
        const clampedAngleDeg = Math.max(-65, Math.min(65, Math.round(rawAngleDeg)));
        const angleRad = (clampedAngleDeg * Math.PI) / 180;

        const c = Math.cos(angleRad);
        const s = Math.sin(angleRad);
        const newCenterX =
          effectiveEnd === 'right' ? anchorX + (c * clampedWidth) / 2 : anchorX - (c * clampedWidth) / 2;
        const newCenterY =
          effectiveEnd === 'right' ? anchorY + (s * clampedWidth) / 2 : anchorY - (s * clampedWidth) / 2;

        const clampedPos = this.clampToBoard(newCenterX, newCenterY, 'ramp', clampedWidth);
        bp.x = clampedPos.x;
        bp.y = clampedPos.y;
        bp.width = clampedWidth;
        bp.angle = clampedAngleDeg;
        bp.flipX = clampedAngleDeg >= 0 ? 1 : -1;

        this.sim.stop();
      }
      return;
    }

    if (this.draggingMirrorHandle) {
      if (e.pointerId !== this.draggingMirrorHandle.pointerId) return;
      if (e.pointerType === 'touch') e.preventDefault();
      const { partId, end, startX, startY } = this.draggingMirrorHandle;
      if (!this.draggingMirrorHandle.moved && Math.hypot(pt.x - startX, pt.y - startY) > 6) {
        this.draggingMirrorHandle.moved = true;
      }
      if (!this.draggingMirrorHandle.moved) return;

      const bp = this.sim.blueprintParts.find((p) => p.id === partId && !p.locked);
      if (bp && bp.type === 'mirror') {
        const dx = pt.x - bp.x;
        const dy = pt.y - bp.y;
        if (Math.hypot(dx, dy) > 8) {
          let rawDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
          if (end === 'left') rawDeg += 180;
          // Normalize mirror line orientation into [-90, 90] degrees (mirror reflects both faces)
          while (rawDeg > 90) rawDeg -= 180;
          while (rawDeg < -90) rawDeg += 180;

          // Generous magnetic snap around canonical -45° (/) and +45° (\), plus 0° / ±90°
          let snappedDeg = Math.round(rawDeg);
          for (const target of [-45, 45]) {
            if (Math.abs(rawDeg - target) <= 18) {
              snappedDeg = target;
              break;
            }
          }
          if (snappedDeg !== -45 && snappedDeg !== 45) {
            for (const target of [-90, 0, 90]) {
              if (Math.abs(rawDeg - target) <= 8) {
                snappedDeg = target;
                break;
              }
            }
          }

          bp.angle = snappedDeg;
          bp.flipX = snappedDeg <= 0 ? 1 : -1;
          this.sim.stop();
        }
      }
      return;
    }

    if (this.draggingPartId) {
      if (this.activeDragPointerId !== null && e.pointerId !== this.activeDragPointerId) return;
      if (e.pointerType === 'touch') e.preventDefault();
      if (
        this.tapFlipCandidate &&
        this.tapFlipCandidate.pointerId === e.pointerId &&
        !this.tapFlipCandidate.moved
      ) {
        const moveDist = Math.hypot(pt.x - this.tapFlipCandidate.startX, pt.y - this.tapFlipCandidate.startY);
        if (moveDist <= 7) {
          // Small finger tremor while tapping an already-selected mirror: don't shift its position yet
          return;
        }
        this.tapFlipCandidate.moved = true;
      }
      const bp = this.sim.blueprintParts.find((p) => p.id === this.draggingPartId);
      if (bp && !bp.locked) {
        const clamped = this.clampToBoard(pt.x + this.dragOffsetX, pt.y + this.dragOffsetY, bp.type, bp.width);
        bp.x = clamped.x;
        bp.y = clamped.y;
        this.sim.stop();
        this.partToolbarEl.classList.add('hidden');
      }
      return;
    }

    if (!this.draggingNewType && pt.inside && e.pointerType !== 'touch') {
      const hHit = this.hitTestRampHandle(pt.x, pt.y, false);
      const mHit = hHit ? null : this.hitTestMirrorHandle(pt.x, pt.y, false);
      this.hoveredRampHandle = hHit;
      this.hoveredMirrorHandle = mHit;
      if (hHit || mHit) {
        this.hoveredPartId = (hHit ?? mHit)!.partId;
        this.canvas.style.cursor = 'grab';
      } else {
        const hit = this.hitTestPart(pt.x, pt.y);
        this.hoveredPartId = hit ? hit.id : null;
        this.canvas.style.cursor = hit && !hit.locked ? 'move' : 'default';
      }
    } else {
      this.hoveredRampHandle = null;
      this.hoveredMirrorHandle = null;
      this.hoveredPartId = null;
      this.canvas.style.cursor = 'default';
    }
  }

  private onWindowPointerUp(e: PointerEvent): void {
    const wasDragging = Boolean(this.draggingPartId || this.draggingRampHandle || this.draggingMirrorHandle);
    const mirrorHandleTap =
      this.draggingMirrorHandle &&
      this.draggingMirrorHandle.pointerId === e.pointerId &&
      !this.draggingMirrorHandle.moved;
    const mirrorBodyTap =
      this.tapFlipCandidate &&
      this.tapFlipCandidate.pointerId === e.pointerId &&
      !this.tapFlipCandidate.moved;

    if (this.draggingNewType) {
      const pt = this.clientToWorld(e.clientX, e.clientY);
      const newType = this.draggingNewType;
      this.draggingNewType = null;
      if (pt.inside && !this.sim.running) {
        this.placeNewPart(newType, pt.x, pt.y);
        this.armedPartType = null;
        this.renderPartsBin();
      }
    }
    if (this.activeDragPointerId !== null && e.pointerId === this.activeDragPointerId) {
      try {
        if (this.canvas.hasPointerCapture(e.pointerId)) {
          this.canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      this.activeDragPointerId = null;
    }
    this.draggingPartId = null;
    this.draggingRampHandle = null;
    this.draggingMirrorHandle = null;
    this.tapFlipCandidate = null;
    if (mirrorHandleTap || mirrorBodyTap) {
      this.flipSelectedPart();
    } else if (wasDragging) {
      this.updatePartToolbar();
    }
  }

  private completeConnection(aId: string, bId: string): void {
    if (this.connectingMode === 'wire') {
      const partA = this.sim.blueprintParts.find((p) => p.id === aId);
      const partB = this.sim.blueprintParts.find((p) => p.id === bId);
      if (!partA || !partB) return;
      const specA = PART_SPECS[partA.type];
      const specB = PART_SPECS[partB.type];
      let fromId = aId;
      let toId = bId;
      if (specB.wireRole === 'sender' && specA.wireRole === 'receiver') {
        fromId = bId;
        toId = aId;
      }
      // Make receiver start unpowered so the button actually turns it on
      const recv = this.sim.blueprintParts.find((p) => p.id === toId);
      if (recv) recv.powered = false;
      this.sim.blueprintWires.push({
        id: `wire_${this.nextIdCounter++}`,
        fromId,
        toId,
        locked: false,
      });
      this.sim.stop();
      soundEngine.playPlace();
    } else if (this.connectingMode === 'rope') {
      this.sim.blueprintRopes.push({
        id: `rope_${this.nextIdCounter++}`,
        aId,
        bId,
        pulleyIds: [],
        locked: false,
      });
      this.sim.stop();
      soundEngine.playPlace();
    }
  }

  // ---------- Contextual Floating Part Toolbar ----------
  private updatePartToolbar(): void {
    if (this.sim.running || !this.selectedPartId) {
      this.partToolbarEl.classList.add('hidden');
      return;
    }
    const bp = this.sim.blueprintParts.find((p) => p.id === this.selectedPartId);
    if (!bp) {
      this.partToolbarEl.classList.add('hidden');
      return;
    }
    const spec = PART_SPECS[bp.type];
    const w = bp.width ?? spec.width;
    const h = bp.height ?? spec.height;
    const rotVert =
      bp.type === 'ramp'
        ? Math.abs(Math.sin(((bp.angle ?? (bp.flipX === -1 ? -16 : 16)) * Math.PI) / 180)) * (w / 2)
        : 0;
    const screen = this.worldToFramePx(bp.x, bp.y - h / 2 - rotVert - 18);
    const frameW = this.canvas.getBoundingClientRect().width;
    const frameH = this.canvas.getBoundingClientRect().height;
    const toolbarHalfW = Math.min(frameW / 2 - 8, bp.type === 'ramp' ? 165 : 110);
    const clampedX = Math.max(toolbarHalfW + 6, Math.min(frameW - toolbarHalfW - 6, screen.x));
    // If placing above would clip or collide with top edge / tip banner, flip below the part
    let placeBelow = false;
    let clampedY = screen.y;
    if (clampedY < 46) {
      const below = this.worldToFramePx(bp.x, bp.y + h / 2 + rotVert + 30);
      if (below.y + 38 < frameH) {
        placeBelow = true;
        clampedY = below.y;
      } else {
        clampedY = 46;
      }
    }

    this.partToolbarEl.style.left = `${clampedX}px`;
    this.partToolbarEl.style.top = `${clampedY}px`;
    this.partToolbarEl.classList.toggle('below', placeBelow);

    if (bp.locked) {
      this.partToolbarEl.innerHTML = `<span class="part-toolbar-name">🔒 ${spec.cnName} (固定零件)</span>`;
      this.partToolbarEl.classList.remove('hidden');
      return;
    }

    const buttons: string[] = [`<span class="part-toolbar-name">${spec.cnName}</span>`];
    if (spec.canFlip) {
      const flipLabel = bp.type === 'mirror' ? (bp.flipX === -1 ? '翻转 /' : '翻转 \\') : '⇄ 翻转';
      buttons.push(`<button class="sierra-btn btn-small" data-act="flip" data-testid="part-flip">${flipLabel}</button>`);
    }
    if (spec.canResize) {
      buttons.push(`<button class="sierra-btn btn-small" data-act="shrink" data-testid="part-shrink">－短</button>`);
      buttons.push(`<button class="sierra-btn btn-small" data-act="grow" data-testid="part-grow">＋长</button>`);
    }
    if (bp.type === 'ramp') {
      buttons.push(`<button class="sierra-btn btn-small" data-act="rot-ccw" data-testid="part-rot-ccw" title="逆时针微调角度">↶ -5°</button>`);
      buttons.push(`<button class="sierra-btn btn-small" data-act="rot-cw" data-testid="part-rot-cw" title="顺时针微调角度">↷ +5°</button>`);
    }
    if (bp.type === 'fan' || bp.type === 'conveyor' || bp.type === 'laser') {
      const on = bp.powered !== false;
      buttons.push(
        `<button class="sierra-btn btn-small" data-act="power" data-testid="part-power">${on ? '⚡通电' : '⚡待机'}</button>`
      );
    }
    buttons.push(`<button class="sierra-btn btn-small" data-act="delete" data-testid="part-delete">🗑</button>`);

    this.partToolbarEl.innerHTML = buttons.join('');
    this.partToolbarEl.classList.remove('hidden');

    this.partToolbarEl.querySelectorAll<HTMLButtonElement>('button').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const act = btn.dataset.act;
        if (act === 'flip') this.flipSelectedPart();
        else if (act === 'shrink') this.resizeSelectedPart(-24);
        else if (act === 'grow') this.resizeSelectedPart(24);
        else if (act === 'rot-ccw') this.rotateSelectedRamp(-5);
        else if (act === 'rot-cw') this.rotateSelectedRamp(5);
        else if (act === 'power') this.toggleSelectedPower();
        else if (act === 'delete') this.deleteSelectedPart();
      });
    });
  }

  private rotateSelectedRamp(deltaDeg: number): void {
    const bp = this.sim.blueprintParts.find((p) => p.id === this.selectedPartId && !p.locked);
    if (!bp || bp.type !== 'ramp') return;
    const curDeg = bp.angle ?? (bp.flipX === -1 ? -16 : 16);
    const nextDeg = Math.max(-65, Math.min(65, Math.round(curDeg + deltaDeg)));
    bp.angle = nextDeg;
    bp.flipX = nextDeg >= 0 ? 1 : -1;
    this.sim.stop();
    soundEngine.playUiClick();
    this.updatePartToolbar();
  }

  private flipSelectedPart(): void {
    const bp = this.sim.blueprintParts.find((p) => p.id === this.selectedPartId && !p.locked);
    if (!bp || !PART_SPECS[bp.type].canFlip) return;
    bp.flipX = bp.flipX === -1 ? 1 : -1;
    if (bp.type === 'ramp') {
      const curDeg = bp.angle ?? (bp.flipX === 1 ? -16 : 16);
      bp.angle = -curDeg;
    } else if (bp.type === 'mirror') {
      bp.angle = bp.flipX === 1 ? -45 : 45;
    } else if (bp.angle !== undefined) {
      bp.angle = -bp.angle;
    }
    this.sim.stop();
    soundEngine.playUiClick();
    this.updatePartToolbar();
  }

  private resizeSelectedPart(delta: number): void {
    const bp = this.sim.blueprintParts.find((p) => p.id === this.selectedPartId && !p.locked);
    if (!bp) return;
    const spec = PART_SPECS[bp.type];
    if (!spec.canResize) return;
    const cur = bp.width ?? spec.width;
    bp.width = Math.max(spec.minWidth ?? 60, Math.min(spec.maxWidth ?? 300, cur + delta));
    this.sim.stop();
    soundEngine.playUiClick();
    this.updatePartToolbar();
  }

  private toggleSelectedPower(): void {
    const bp = this.sim.blueprintParts.find((p) => p.id === this.selectedPartId && !p.locked);
    if (!bp) return;
    bp.powered = !(bp.powered !== false);
    this.sim.stop();
    soundEngine.playUiClick();
    this.updatePartToolbar();
  }

  private deleteSelectedPart(): void {
    if (!this.selectedPartId) return;
    const idx = this.sim.blueprintParts.findIndex((p) => p.id === this.selectedPartId && !p.locked);
    if (idx < 0) return;
    const removedId = this.sim.blueprintParts[idx].id;
    this.sim.blueprintParts.splice(idx, 1);
    this.sim.blueprintRopes = this.sim.blueprintRopes.filter((r) => r.aId !== removedId && r.bId !== removedId);
    this.sim.blueprintWires = this.sim.blueprintWires.filter((w) => w.fromId !== removedId && w.toId !== removedId);
    this.selectedPartId = null;
    this.sim.stop();
    soundEngine.playRemove();
    this.renderPartsBin();
    this.updatePartToolbar();
  }

  // ---------- Modals ----------
  private updateTitleProgress(): void {
    const solvedCount = CAMPAIGN_LEVELS.filter((l) => this.progress.records[l.id]?.solved).length;
    this.titleProgressEl.innerHTML = `
      <span>战役进度：<strong>${solvedCount} / ${CAMPAIGN_LEVELS.length}</strong> 关已破解</span>
      <span>支持键盘 Space 运行 · F 翻转 · H 提示</span>
    `;
  }

  private openLevelsModal(): void {
    const tiers: Array<Exclude<DifficultyTier, 'sandbox'>> = ['tutorial', 'easy', 'medium', 'hard', 'genius'];
    this.levelsBodyEl.innerHTML = tiers
      .map((tier) => {
        const levels = CAMPAIGN_LEVELS.filter((l) => l.tier === tier);
        const solvedInTier = levels.filter((l) => this.progress.records[l.id]?.solved).length;
        const meta = TIER_LABELS[tier];
        return `
          <section class="tier-section">
            <h3 class="tier-heading">
              <span>${meta.title} <small style="font-weight:400;color:#c2b49a;">— ${meta.subtitle}</small></span>
              <span>${solvedInTier}/${levels.length}</span>
            </h3>
            <div class="level-grid">
              ${levels
                .map((lvl) => {
                  const rec = this.progress.records[lvl.id];
                  const isCurrent = this.currentLevel.id === lvl.id;
                  return `
                    <button class="level-card ${rec?.solved ? 'solved' : ''} ${isCurrent ? 'current' : ''}" data-level-id="${lvl.id}" data-testid="level-card-${lvl.code}">
                      <div class="level-card-top">
                        <span class="level-code">${lvl.code}</span>
                        <span>${rec?.solved ? '✅ 已通关' : '待破解'}</span>
                      </div>
                      <div class="level-card-title">${lvl.cnTitle}</div>
                      <div class="level-card-en">${lvl.title}</div>
                      <div class="level-card-meta">${
                        rec?.solved ? `最佳 ${rec.bestTime.toFixed(1)}s · ${rec.bestParts} 件` : `标准零件数: ${lvl.parParts ?? lvl.inventory.length}`
                      }</div>
                    </button>
                  `;
                })
                .join('')}
            </div>
          </section>
        `;
      })
      .join('');

    this.levelsBodyEl.querySelectorAll<HTMLButtonElement>('.level-card').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.levelId;
        const found = CAMPAIGN_LEVELS.find((l) => l.id === id);
        if (found) {
          soundEngine.playUiClick();
          this.levelsModalEl.classList.add('hidden');
          this.loadLevel(this.cloneLevel(found), true);
        }
      });
    });

    this.levelsModalEl.classList.remove('hidden');
  }

  private showVictoryModal(): void {
    const partsUsed = this.getPlayerPlacedCount();
    this.progress = recordLevelWin(this.progress, this.currentLevel.id, this.sim.elapsed, partsUsed);
    const idx = CAMPAIGN_LEVELS.findIndex((l) => l.id === this.currentLevel.id);
    const hasNext = idx >= 0 && idx < CAMPAIGN_LEVELS.length - 1;
    const nextBtn = this.root.querySelector<HTMLButtonElement>('#btn-victory-next')!;
    nextBtn.textContent = hasNext ? `下一关 (${CAMPAIGN_LEVELS[idx + 1].code}) ▶` : '回到第一关 ↺';

    this.victoryBodyEl.innerHTML = `
      <div style="text-align:center;">
        <div style="font-size:15px;font-weight:800;color:#f6eedc;">${this.currentLevel.code} · ${this.currentLevel.cnTitle}</div>
        <div style="font-size:12px;color:#c2b49a;margin-top:4px;">所有目标条件均已精准达成，蒂姆教授为你点赞！</div>
      </div>
      <div class="victory-stats">
        <div class="stat-box">
          <div class="stat-label">运行耗时</div>
          <div class="stat-value">${this.sim.elapsed.toFixed(2)}s</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">使用零件</div>
          <div class="stat-value">${partsUsed} 件</div>
        </div>
      </div>
    `;
    this.victoryModalEl.classList.remove('hidden');
  }

  // ---------- Main Frame Loop ----------
  private loop = (nowMs: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;
    this.animTime += dt;

    if (this.sim.running) {
      this.sim.step(dt);
      const events = this.sim.drainEvents();
      for (const ev of events) {
        soundEngine.playEvent(ev);
      }
      this.renderObjectives();
      this.timerEl.textContent = `${this.sim.elapsed.toFixed(2)}s`;

      if (this.sim.won && !this.winModalShown && this.sim.winTimer > 0.65) {
        this.winModalShown = true;
        this.showVictoryModal();
      }
    } else {
      this.timerEl.textContent = `0.00s`;
    }

    const overlay: RenderOverlayState = {
      selectedPartId: this.selectedPartId,
      hoveredPartId: this.hoveredPartId,
      hoveredRampHandle: this.hoveredRampHandle,
      draggingRampHandle: this.draggingRampHandle
        ? { partId: this.draggingRampHandle.partId, end: this.draggingRampHandle.end }
        : null,
      hoveredMirrorHandle: this.hoveredMirrorHandle,
      draggingMirrorHandle: this.draggingMirrorHandle
        ? { partId: this.draggingMirrorHandle.partId, end: this.draggingMirrorHandle.end }
        : null,
      showHints: this.showHints,
      hints: this.currentLevel.hints,
      connectingMode: this.connectingMode,
      connectSourceId: this.connectSourceId,
      pointerWorld: this.pointerWorld,
      ghostPart:
        !this.sim.running && (this.draggingNewType || this.armedPartType) && this.pointerWorld
          ? {
              type: (this.draggingNewType ?? this.armedPartType)!,
              x: this.pointerWorld.x,
              y: this.pointerWorld.y,
              valid: this.getRemainingCount((this.draggingNewType ?? this.armedPartType)!) > 0,
            }
          : null,
    };

    renderSimulation(this.ctx, this.sim, this.animTime, overlay);
    this.rafId = requestAnimationFrame(this.loop);
  };

  // ---------- Minimal Playtest Bridge ----------
  private installPlaytestBridge(): void {
    const app = this;
    (globalThis as unknown as Record<string, unknown>).__OHMYGAME_PLAYTEST__ = {
      snapshot() {
        return {
          levelCode: app.currentLevel.code,
          levelId: app.currentLevel.id,
          tier: app.currentLevel.tier,
          titleModalOpen: !app.titleModalEl.classList.contains('hidden'),
          levelsModalOpen: !app.levelsModalEl.classList.contains('hidden'),
          victoryModalOpen: !app.victoryModalEl.classList.contains('hidden'),
          showHints: app.showHints,
          tipBannerVisible: !app.tipBannerEl.classList.contains('hidden'),
          tipBannerExpanded: app.tipExpanded,
          bgmMuted: soundEngine.bgmMuted,
          muted: soundEngine.muted,
          playerPlacedCount: app.getPlayerPlacedCount(),
          sim: app.sim.getSnapshot(),
        };
      },
      reset() {
        app.stopSimulation();
        app.clearPlayerParts();
      },
      setSeed(seed: number) {
        app.sim.setSeed(seed);
      },
      step(milliseconds: number) {
        const steps = Math.max(1, Math.round(milliseconds / (1000 / 60)));
        for (let i = 0; i < steps; i++) {
          app.sim.step(1 / 60);
        }
        app.renderObjectives();
        app.timerEl.textContent = `${app.sim.elapsed.toFixed(2)}s`;
        if (app.sim.won && !app.winModalShown) {
          app.winModalShown = true;
          app.showVictoryModal();
        }
      },
    };
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
  }
}

const mount = document.getElementById('app');
if (mount) {
  new Tim2App(mount);
}
