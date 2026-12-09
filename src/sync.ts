// Đồng bộ qua tài khoản (Firebase Auth email/mật khẩu + Firestore).
// Dữ liệu chính vẫn lưu trên máy; khi đăng nhập, app đẩy thay đổi lên và nghe thay đổi từ máy khác.
// Firestore: users/{uid}/items/{e_<id>|n_<id>} và users/{uid}/meta/settings.
import type { AppData } from './model.ts';
import { FIREBASE_CONFIG } from './firebase-config.ts';
import {
  collectPush, markPushed, applyRemote, applyRemoteSettings, stampDirty,
  type RemoteItem, type RemoteSettings, type PushPlan,
} from './sync-engine.ts';

export type SyncPhase = 'off' | 'signed-out' | 'unverified' | 'connecting' | 'syncing' | 'ok' | 'offline' | 'error';

export interface SyncStatus {
  phase: SyncPhase;
  email?: string;
  message?: string;
  lastSync?: number;
}

type FB = {
  app: typeof import('firebase/app');
  auth: typeof import('firebase/auth');
  fs: typeof import('firebase/firestore');
};

/** Ghi nhớ máy có đang đăng nhập không, để lần mở sau biết có cần nạp Firebase ngay. */
const SESSION_KEY = 'lichviet.cloudSession';

const VI_ERRORS: Record<string, string> = {
  'auth/invalid-email': 'Email không hợp lệ.',
  'auth/missing-email': 'Hãy nhập email.',
  'auth/missing-password': 'Hãy nhập mật khẩu.',
  'auth/invalid-credential': 'Sai email hoặc mật khẩu.',
  'auth/invalid-login-credentials': 'Sai email hoặc mật khẩu.',
  'auth/wrong-password': 'Sai email hoặc mật khẩu.',
  'auth/user-not-found': 'Chưa có tài khoản với email này.',
  'auth/email-already-in-use': 'Email này đã có tài khoản, hãy đăng nhập.',
  'auth/weak-password': 'Mật khẩu cần ít nhất 6 ký tự.',
  'auth/network-request-failed': 'Không có kết nối mạng.',
  'auth/too-many-requests': 'Thử quá nhiều lần, vui lòng đợi một lát rồi thử lại.',
  'auth/wrong-current-password': 'Mật khẩu hiện tại không đúng.',
  'auth/requires-recent-login': 'Vui lòng đăng xuất rồi đăng nhập lại, sau đó đổi mật khẩu.',
  'auth/user-disabled': 'Tài khoản này đã bị khóa.',
  'auth/too-many-requests-verify': 'Vừa gửi email rồi, vui lòng đợi vài phút rồi gửi lại.',
  'auth/operation-not-allowed': 'Dự án Firebase chưa bật đăng nhập bằng Email/Password.',
  'auth/configuration-not-found': 'Dự án Firebase chưa bật Authentication (Email/Password).',
  'permission-denied': 'Máy chủ từ chối truy cập (kiểm tra luật bảo mật Firestore).',
  'unavailable': 'Không kết nối được máy chủ.',
};

export function viError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  if (code.startsWith('auth/api-key-not-valid') || code === 'auth/invalid-api-key') return 'Cấu hình Firebase của app không đúng (API key).';
  if (code === 'auth/unauthorized-domain') return 'Dự án Firebase chưa cho phép tên miền này.';
  return VI_ERRORS[code] ?? (err instanceof Error ? err.message : String(err));
}

export class CloudSync {
  readonly available = !!FIREBASE_CONFIG;
  status: SyncStatus = { phase: FIREBASE_CONFIG ? 'signed-out' : 'off' };
  private fb?: FB;
  private loading?: Promise<void>;
  private auth?: import('firebase/auth').Auth;
  private db?: import('firebase/firestore').Firestore;
  private uid?: string;
  private unsubs: (() => void)[] = [];
  private pushTimer?: number;
  private verifyTimer?: number;
  private pushing = false;
  private again = false;
  private getData: () => AppData;
  private onRemoteChange: () => void;
  private persist: () => void;
  private onStatus: (s: SyncStatus) => void;

  constructor(opts: { getData: () => AppData; onRemoteChange: () => void; persist: () => void; onStatus: (s: SyncStatus) => void }) {
    this.getData = opts.getData;
    this.onRemoteChange = opts.onRemoteChange;
    this.persist = opts.persist;
    this.onStatus = opts.onStatus;
  }

  private set(s: Partial<SyncStatus>) {
    this.status = { ...this.status, ...s };
    this.onStatus(this.status);
  }

  /**
   * Khởi động đồng bộ. Firebase (~750 KB) chỉ được nạp khi máy đang có phiên đăng nhập;
   * chưa đăng nhập thì để dành tới lúc người dùng gõ email hoặc bấm Đăng nhập / Tạo tài khoản,
   * cho app mở nhanh hơn.
   */
  async init() {
    if (!FIREBASE_CONFIG) return;
    window.addEventListener('online', () => { this.reconnect(); this.schedulePush(500); });
    // Điện thoại: app chạy nền thì hệ điều hành tạm dừng WebView, kết nối nghe thay đổi bị treo
    // và chỉ tự nối lại sau một lúc. Quay lại app (ẩn hơn 3 giây) thì ép nối lại ngay để tải phần mới.
    let hiddenAt = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      if (hiddenAt && Date.now() - hiddenAt > 3000) { this.reconnect(); this.schedulePush(300); }
      hiddenAt = 0;
    });
    // Capacitor còn bắn sự kiện 'resume' khi app quay lại (phòng khi WebView không đổi visibility).
    document.addEventListener('resume', () => { this.reconnect(); this.schedulePush(300); });
    // Người dùng bấm liên kết xác thực trong email rồi quay lại app: tự kiểm tra lại.
    window.addEventListener('focus', () => { if (this.status.phase === 'unverified') this.checkVerified().catch(() => {}); });
    const d = this.getData();
    if (d.sync) this.set({ phase: 'connecting', email: d.sync.email });
    // SESSION_KEY: '1' có phiên, '0' không có; chưa từng ghi (bản cũ) thì nạp để kiểm tra một lần.
    if (d.sync || localStorage.getItem(SESSION_KEY) !== '0') await this.load();
  }

  /** Nạp Firebase một lần (gọi lại nhiều lần vẫn chỉ nạp một lần). */
  load(): Promise<void> {
    this.loading ??= (async () => {
      const [app, auth, fs] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
      this.fb = { app, auth, fs };
      const fbApp = app.initializeApp(FIREBASE_CONFIG!);
      this.auth = auth.initializeAuth(fbApp, { persistence: [auth.indexedDBLocalPersistence, auth.browserLocalPersistence] });
      this.db = fs.initializeFirestore(fbApp, { localCache: fs.memoryLocalCache() });
      this.auth.languageCode = 'vi';
      await new Promise<void>((ready) => {
        auth.onAuthStateChanged(this.auth!, (user) => {
          try { localStorage.setItem(SESSION_KEY, user ? '1' : '0'); } catch { /* bỏ qua */ }
          if (!user) this.stop(false);
          else if (!user.emailVerified) this.waitVerify(user.email ?? undefined);
          else this.start(user.uid, user.email ?? undefined);
          ready();
        });
      });
    })().catch((err) => { this.loading = undefined; throw err; });
    return this.loading;
  }

  async signIn(email: string, password: string) {
    await this.load();
    await this.fb!.auth.signInWithEmailAndPassword(this.auth!, email.trim(), password);
  }

  async signUp(email: string, password: string) {
    await this.load();
    const cred = await this.fb!.auth.createUserWithEmailAndPassword(this.auth!, email.trim(), password);
    await this.fb!.auth.sendEmailVerification(cred.user);
  }

  /** Gửi lại email xác thực cho tài khoản đang đăng nhập (chưa xác thực). */
  async resendVerification() {
    const user = this.auth?.currentUser;
    if (!this.fb || !user) throw new Error('Chưa đăng nhập');
    try {
      await this.fb.auth.sendEmailVerification(user);
    } catch (err) {
      if ((err as { code?: string })?.code === 'auth/too-many-requests') throw Object.assign(new Error(), { code: 'auth/too-many-requests-verify' });
      throw err;
    }
  }

  /** Hỏi lại máy chủ xem email đã được xác thực chưa; đã xác thực thì bắt đầu đồng bộ. */
  async checkVerified(): Promise<boolean> {
    const user = this.auth?.currentUser;
    if (!this.fb || !user) return false;
    await this.fb.auth.reload(user);
    if (!user.emailVerified) return false;
    await user.getIdToken(true); // lấy lại token có email_verified để luật Firestore cho phép
    this.start(user.uid, user.email ?? undefined);
    return true;
  }

  private waitVerify(email?: string) {
    this.stop(true);
    window.clearInterval(this.verifyTimer);
    this.verifyTimer = window.setInterval(() => {
      if (this.status.phase !== 'unverified') { window.clearInterval(this.verifyTimer); return; }
      this.checkVerified().catch(() => {});
    }, 8000);
    this.set({ phase: 'unverified', email, message: undefined, lastSync: undefined });
  }

  async resetPassword(email: string) {
    await this.load();
    await this.fb!.auth.sendPasswordResetEmail(this.auth!, email.trim());
  }

  /** Đổi mật khẩu khi đang đăng nhập: xác nhận lại mật khẩu hiện tại rồi đặt mật khẩu mới. */
  async changePassword(current: string, next: string) {
    const user = this.auth?.currentUser;
    if (!this.fb || !user || !user.email) throw new Error('Chưa đăng nhập');
    const { EmailAuthProvider, reauthenticateWithCredential, updatePassword } = this.fb.auth;
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, current));
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/invalid-login-credentials') {
        throw Object.assign(new Error(), { code: 'auth/wrong-current-password' });
      }
      throw err;
    }
    await updatePassword(user, next);
  }

  /** Email của tài khoản đang đăng nhập (để gửi email đặt lại mật khẩu). */
  get email(): string | undefined {
    return this.auth?.currentUser?.email ?? this.status.email;
  }

  async signOut() {
    if (!this.fb || !this.auth) return;
    await this.flush();
    await this.fb.auth.signOut(this.auth);
  }

  /** Báo có thay đổi trên máy: đóng dấu thời gian rồi hẹn đẩy lên. */
  localChanged() {
    if (!this.uid) return;
    const d = this.getData();
    if (d.sync) stampDirty(d, d.sync);
    this.schedulePush(1500);
  }

  syncNow() {
    this.reconnect();
    this.schedulePush(0);
  }

  /** Dữ liệu trên máy vừa khớp với máy chủ: cập nhật giờ đồng bộ. */
  private markSeen() {
    const d = this.getData();
    if (!d.sync) return;
    d.sync.lastSync = Date.now();
    this.persist();
    // Đang đẩy dở thì để push() tự báo trạng thái; lỗi khác (vd. quyền truy cập) thì giữ nguyên thông báo lỗi.
    if (this.pushing || this.status.phase === 'error') { this.status.lastSync = d.sync.lastSync; return; }
    this.set({ phase: 'ok', message: undefined, lastSync: d.sync.lastSync });
  }

  /** Ngắt rồi mở lại kết nối Firestore: các listener tải ngay thay đổi đang chờ trên máy chủ. */
  private reconnecting = false;
  private async reconnect() {
    if (!this.uid || !this.db || !this.fb || this.reconnecting) return;
    this.reconnecting = true;
    try {
      await this.fb.fs.disableNetwork(this.db);
      await this.fb.fs.enableNetwork(this.db);
    } catch { /* bỏ qua: lần sau thử lại */ } finally {
      this.reconnecting = false;
    }
  }

  private start(uid: string, email?: string) {
    window.clearInterval(this.verifyTimer);
    if (this.uid === uid) return;
    this.stop(true);
    this.uid = uid;
    const data = this.getData();
    // Tài khoản khác lần trước (hoặc lần đầu): bắt đầu lại, dữ liệu sẵn có trên máy sẽ được gộp lên tài khoản.
    if (!data.sync || data.sync.uid !== uid) data.sync = { uid, email, hashes: {} };
    data.sync.email = email;
    this.persist();
    this.set({ phase: 'syncing', email, message: undefined, lastSync: data.sync.lastSync });
    const { fs } = this.fb!;
    const items = fs.collection(this.db!, 'users', uid, 'items');
    // includeMetadataChanges: biết được lúc dữ liệu trên máy đã khớp với máy chủ (fromCache = false)
    // để ghi giờ đồng bộ, kể cả khi chỉ nhận thay đổi từ máy khác hoặc không có gì mới.
    this.unsubs.push(fs.onSnapshot(items, { includeMetadataChanges: true }, (snap) => {
      const d = this.getData();
      if (!d.sync || d.sync.uid !== uid) return;
      const changes = snap.docChanges();
      if (changes.length) {
        const remote = changes.filter((c) => c.type !== 'removed').map((c) => ({ id: c.doc.id, ...c.doc.data() }) as RemoteItem);
        stampDirty(d, d.sync);
        const changed = applyRemote(d, d.sync, remote);
        this.persist();
        if (changed) this.onRemoteChange();
        this.schedulePush(300);
      }
      if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) this.markSeen();
    }, (err) => this.set({ phase: 'error', message: viError(err) })));
    this.unsubs.push(fs.onSnapshot(fs.doc(this.db!, 'users', uid, 'meta', 'settings'), (snap) => {
      const d = this.getData();
      if (!d.sync || d.sync.uid !== uid || !snap.exists()) return;
      stampDirty(d, d.sync);
      if (applyRemoteSettings(d, d.sync, snap.data() as RemoteSettings)) { this.persist(); this.onRemoteChange(); }
    }, (err) => this.set({ phase: 'error', message: viError(err) })));
  }

  private stop(switching: boolean) {
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
    window.clearTimeout(this.pushTimer);
    if (!switching) window.clearInterval(this.verifyTimer);
    this.uid = undefined;
    if (!switching) {
      const d = this.getData();
      if (d.sync) { d.sync = undefined; this.persist(); }
      // Đang ở trạng thái chưa đăng nhập rồi thì không vẽ lại thẻ (tránh nháy khi vừa nạp Firebase).
      if (this.status.phase === 'signed-out' && !this.status.email) return;
      this.set({ phase: 'signed-out', email: undefined, message: undefined, lastSync: undefined });
    }
  }

  private schedulePush(delay: number) {
    if (!this.uid) return;
    window.clearTimeout(this.pushTimer);
    this.pushTimer = window.setTimeout(() => this.push(), delay);
  }

  private async flush() {
    window.clearTimeout(this.pushTimer);
    if (this.uid) await this.push();
  }

  private async push() {
    if (!this.uid || !this.db || !this.fb) return;
    if (this.pushing) { this.again = true; return; }
    const d = this.getData();
    if (!d.sync) return;
    const plan = collectPush(d, d.sync);
    if (!plan.upserts.length && !plan.deletes.length && !plan.settings) {
      this.set({ phase: 'ok', message: undefined, lastSync: d.sync.lastSync ?? Date.now() });
      return;
    }
    this.pushing = true;
    this.set({ phase: 'syncing', message: undefined });
    try {
      await this.write(this.uid, plan);
      markPushed(d.sync, plan);
      this.persist();
      this.set({ phase: 'ok', message: undefined, lastSync: d.sync.lastSync });
    } catch (err) {
      const offline = (err as Error)?.message === 'timeout' || !navigator.onLine;
      this.set(offline ? { phase: 'offline', message: 'Đang chờ có mạng để đồng bộ.' } : { phase: 'error', message: viError(err) });
      if (offline) this.schedulePush(30000);
    } finally {
      this.pushing = false;
      if (this.again) { this.again = false; this.schedulePush(200); }
    }
  }

  private async write(uid: string, plan: PushPlan) {
    const { fs } = this.fb!;
    const db = this.db!;
    const ops: ((b: import('firebase/firestore').WriteBatch) => void)[] = [];
    for (const u of plan.upserts) {
      ops.push((b) => b.set(fs.doc(db, 'users', uid, 'items', u.id), { kind: u.kind, updatedAt: u.updatedAt, deleted: false, data: u.data }));
    }
    for (const x of plan.deletes) {
      ops.push((b) => b.set(fs.doc(db, 'users', uid, 'items', x.id), { kind: x.kind, updatedAt: x.updatedAt, deleted: true }));
    }
    if (plan.settings) {
      const st = plan.settings;
      ops.push((b) => b.set(fs.doc(db, 'users', uid, 'meta', 'settings'), st));
    }
    for (let i = 0; i < ops.length; i += 400) {
      const batch = fs.writeBatch(db);
      ops.slice(i, i + 400).forEach((op) => op(batch));
      // Khi mất mạng, Firestore giữ lệnh ghi chờ; không chờ mãi mà báo "đang chờ mạng" và thử lại sau.
      await Promise.race([batch.commit(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 20000))]);
    }
  }
}
