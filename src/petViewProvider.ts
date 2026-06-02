import * as vscode from 'vscode';

export interface ViewModel {
  name: string;
  stage: number;
  stageName: string;
  level: number;
  xpInLevel: number; // 0..100 progress within the current level
  hunger: number;    // 0..100
  energy: number;    // 0..100
  mood: string;
  statusLine: string;
}

export class PetViewProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'codeagotchi.habitat';

  private view?: vscode.WebviewView;
  private last?: ViewModel;

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly onAction: (action: 'pet' | 'feedSnack') => void,
  ) {}

  resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, 'media')],
    };
    webviewView.webview.html = this.html(webviewView.webview);
    webviewView.webview.onDidReceiveMessage((msg: { type?: string; action?: 'pet' | 'feedSnack' }) => {
      if (msg?.type === 'ready' && this.last) this.post(this.last);
      if (msg?.type === 'action' && msg.action) this.onAction(msg.action);
    });
    if (this.last) this.post(this.last);
  }

  update(vm: ViewModel): void {
    this.last = vm;
    this.post(vm);
  }

  private post(vm: ViewModel): void {
    void this.view?.webview.postMessage({ type: 'state', payload: vm });
  }

  private html(webview: vscode.Webview): string {
    const nonce = makeNonce();
    const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'media', 'styles.css'));
    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'media', 'main.js'));
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link href="${styleUri}" rel="stylesheet">
  <title>Codeagotchi</title>
</head>
<body>
  <div id="particles"></div>
  <div id="pet"></div>
  <div id="name"></div>
  <div id="hunger" class="meter"></div>
  <div id="energy" class="meter"></div>
  <div id="xp" class="meter"></div>
  <div id="status"></div>
  <div class="btns">
    <button id="petBtn">\u{1FAF3} Pet</button>
    <button id="feedBtn">\u{1F36A} Feed snack</button>
  </div>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }
}

function makeNonce(): string {
  let text = '';
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  for (let i = 0; i < 32; i++) text += chars.charAt(Math.floor(Math.random() * chars.length));
  return text;
}
