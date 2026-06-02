import * as vscode from 'vscode';
import {
  PetState, DecaySpeed, EngineConfig, configForSpeed, defaultState, loadState, STAGE_NAMES,
} from './engine/petState';
import {
  tick, applyStimulus, applyOfflineDecay, computeMood, computeStage, levelFromXp,
} from './engine/petEngine';
import { PetViewProvider, ViewModel } from './petViewProvider';

const STATE_KEY = 'codeagotchi.state';
const TICK_MS = 5000;
const IDLE_MS = 90000;
const TYPE_THROTTLE_MS = 1000;
const ACTION_COOLDOWN_MS = 3000;

let state: PetState;
let cfg: EngineConfig;
let provider: PetViewProvider;
let statusBar: vscode.StatusBarItem;
let context: vscode.ExtensionContext;

let lastActivityAt = 0;
let lastTypeAppliedAt = 0;
let lastActionAt = 0;
let prevStage = 0;

export function activate(ctx: vscode.ExtensionContext): void {
  context = ctx;
  cfg = readConfig();

  const now = Date.now();
  state = loadState(ctx.globalState.get(STATE_KEY), now);
  state = applyOfflineDecay(state, now, cfg);
  prevStage = computeStage(state.xp);
  lastActivityAt = now;

  provider = new PetViewProvider(ctx.extensionUri, onWebviewAction);
  ctx.subscriptions.push(
    vscode.window.registerWebviewViewProvider(PetViewProvider.viewType, provider),
  );

  statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBar.command = 'codeagotchi.showPet';
  ctx.subscriptions.push(statusBar);

  registerCommands(ctx);
  wireEditorEvents(ctx);
  wireDiagnostics(ctx);
  void wireGit(ctx);

  const timer = setInterval(onTick, TICK_MS);
  ctx.subscriptions.push({ dispose: () => clearInterval(timer) });

  ctx.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('codeagotchi')) {
        cfg = readConfig();
        refresh();
      }
    }),
  );

  void maybePromptName();
  refresh();
}

export function deactivate(): void {
  if (state && context) {
    void context.globalState.update(STATE_KEY, tick(state, Date.now(), cfg));
  }
}

function readConfig(): EngineConfig {
  const speed = vscode.workspace.getConfiguration('codeagotchi').get<DecaySpeed>('decaySpeed', 'normal');
  return configForSpeed(speed);
}

function save(): void {
  void context.globalState.update(STATE_KEY, state);
}

async function maybePromptName(): Promise<void> {
  if (state.named) return;
  const name = await vscode.window.showInputBox({
    prompt: 'Your Codeagotchi egg is here! What will you name your pet?',
    placeHolder: 'e.g. Mittens',
    value: '',
  });
  state.name = name && name.trim() ? name.trim() : 'Pixel';
  state.named = true;
  save();
  refresh();
}

function onTick(): void {
  const now = Date.now();
  if (!state.idle && now - lastActivityAt > IDLE_MS) {
    state = applyStimulus(state, 'idleStart', now, cfg);
  }
  state = tick(state, now, cfg);
  save();
  refresh();
}

function feed(kind: 'type' | 'save' | 'commit'): void {
  const now = Date.now();
  if (kind === 'type') {
    if (now - lastTypeAppliedAt < TYPE_THROTTLE_MS) return;
    lastTypeAppliedAt = now;
  }
  if (state.idle) state = applyStimulus(state, 'idleEnd', now, cfg);
  state = applyStimulus(state, kind, now, cfg);
  lastActivityAt = now;
  save();
  refresh();
}

function onWebviewAction(action: 'pet' | 'feedSnack'): void {
  const now = Date.now();
  if (now - lastActionAt < ACTION_COOLDOWN_MS) {
    vscode.window.setStatusBarMessage(`${state.name} needs a moment...`, 1500);
    return;
  }
  lastActionAt = now;
  state = applyStimulus(state, action, now, cfg);
  save();
  refresh();
}

function wireEditorEvents(ctx: vscode.ExtensionContext): void {
  ctx.subscriptions.push(
    vscode.workspace.onDidChangeTextDocument((e) => {
      if (e.document.uri.scheme !== 'file') return;
      if (e.contentChanges.length === 0) return;
      feed('type');
    }),
    vscode.workspace.onDidSaveTextDocument((doc) => {
      if (doc.uri.scheme !== 'file') return;
      feed('save');
    }),
  );
}

function wireDiagnostics(ctx: vscode.ExtensionContext): void {
  const recompute = (): void => {
    const hasError = vscode.languages.getDiagnostics()
      .some(([, diags]) => diags.some((d) => d.severity === vscode.DiagnosticSeverity.Error));
    if (hasError !== state.errorsPresent) {
      state = applyStimulus(state, hasError ? 'errorsPresent' : 'errorsCleared', Date.now(), cfg);
      save();
      refresh();
    }
  };
  ctx.subscriptions.push(vscode.languages.onDidChangeDiagnostics(recompute));
  recompute();
}

async function wireGit(ctx: vscode.ExtensionContext): Promise<void> {
  try {
    const ext = vscode.extensions.getExtension<{ getAPI(v: 1): GitAPI }>('vscode.git');
    if (!ext) return;
    const git = (await ext.activate()).getAPI(1);
    const heads = new Map<string, string | undefined>();
    const track = (repo: GitRepository): void => {
      const key = repo.rootUri.toString();
      heads.set(key, repo.state.HEAD?.commit);
      ctx.subscriptions.push(repo.state.onDidChange(() => {
        const prev = heads.get(key);
        const cur = repo.state.HEAD?.commit;
        if (cur && prev && cur !== prev) feed('commit');
        heads.set(key, cur);
      }));
    };
    git.repositories.forEach(track);
    ctx.subscriptions.push(git.onDidOpenRepository(track));
  } catch {
    // git integration is best-effort; core loop works without it
  }
}

function registerCommands(ctx: vscode.ExtensionContext): void {
  ctx.subscriptions.push(
    vscode.commands.registerCommand('codeagotchi.showPet', () => {
      void vscode.commands.executeCommand('codeagotchi.habitat.focus');
    }),
    vscode.commands.registerCommand('codeagotchi.renamePet', async () => {
      const name = await vscode.window.showInputBox({ prompt: 'Rename your pet', value: state.name });
      if (name && name.trim()) {
        state.name = name.trim();
        state.named = true;
        save();
        refresh();
      }
    }),
    vscode.commands.registerCommand('codeagotchi.pet', () => onWebviewAction('pet')),
    vscode.commands.registerCommand('codeagotchi.hatchNewEgg', async () => {
      const choice = await vscode.window.showWarningMessage(
        `Hatch a new egg? ${state.name} will be replaced and all progress reset.`,
        { modal: true }, 'Hatch New Egg',
      );
      if (choice === 'Hatch New Egg') {
        state = defaultState(Date.now());
        prevStage = 0;
        save();
        await maybePromptName();
        refresh();
      }
    }),
  );
}

function statusLineFor(s: PetState, mood: string): string {
  switch (mood) {
    case 'egg': return 'A mysterious egg... keep coding to hatch it!';
    case 'hungry': return `${s.name} is getting peckish — write some code!`;
    case 'sleepy': return `${s.name} is taking a nap. \u{1F4A4}`;
    case 'worried': return `${s.name} noticed some errors...`;
    case 'loved': return `${s.name} loves you! ♡`;
    case 'hyped': return `${s.name} is on a roll!`;
    case 'sick': return `${s.name} feels neglected. Come back and code!`;
    default: return `${s.name} is happily coding along.`;
  }
}

const STATUS_EMOJI: Record<string, string> = {
  egg: '\u{1F95A}', content: '\u{1F642}', hyped: '\u{1F60E}', sleepy: '\u{1F634}',
  hungry: '\u{1F623}', worried: '\u{1F61F}', loved: '\u{1F970}', sick: '\u{1F912}',
};

function toViewModel(s: PetState, now: number): ViewModel {
  const mood = computeMood(s, now, cfg);
  const stage = computeStage(s.xp);
  return {
    name: s.name,
    stage,
    stageName: STAGE_NAMES[stage],
    level: levelFromXp(s.xp),
    xpInLevel: Math.round(s.xp % 100),
    hunger: Math.round(s.hunger),
    energy: Math.round(s.energy),
    mood,
    statusLine: statusLineFor(s, mood),
  };
}

function refresh(): void {
  const now = Date.now();
  const vm = toViewModel(state, now);
  provider.update(vm);

  const showBar = vscode.workspace.getConfiguration('codeagotchi').get<boolean>('showStatusBar', true);
  if (showBar) {
    statusBar.text = `${STATUS_EMOJI[vm.mood] ?? '\u{1F642}'} ${vm.name} Lv${vm.level}`;
    statusBar.tooltip = `Codeagotchi — Hunger ${vm.hunger}% · Energy ${vm.energy}%`;
    statusBar.show();
  } else {
    statusBar.hide();
  }

  const stage = computeStage(state.xp);
  if (stage > prevStage) {
    const notify = vscode.workspace.getConfiguration('codeagotchi').get<boolean>('milestoneNotifications', true);
    if (notify) {
      void vscode.window.showInformationMessage(`\u{1F389} ${state.name} evolved into a ${STAGE_NAMES[stage]}!`);
    }
  }
  prevStage = stage;
}

// --- Minimal typings for the built-in git extension API we use ---
interface GitAPI {
  repositories: GitRepository[];
  onDidOpenRepository(listener: (repo: GitRepository) => void): vscode.Disposable;
}
interface GitRepository {
  rootUri: vscode.Uri;
  state: {
    HEAD?: { commit?: string };
    onDidChange(listener: () => void): vscode.Disposable;
  };
}
