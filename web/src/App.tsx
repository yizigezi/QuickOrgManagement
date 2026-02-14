import { ComponentType, FormEvent, useEffect, useMemo, useState } from 'react';
import * as ReactNS from 'react';
import { api, clearToken, getToken, setToken, withAccessToken } from './api';
import type { Announcement, ChatMessage, PluginInfo, PluginWebPage, User } from './types';

const CORE_TABS = {
  profile: 'profile',
  announcements: 'announcements',
  chat: 'chat',
  settings: 'settings',
  adminMembers: 'admin-members',
  adminAnnouncements: 'admin-announcements',
  adminServer: 'admin-server'
} as const;

type PluginModule = {
  default?: ComponentType;
  createComponent?: (react: typeof ReactNS) => ComponentType;
};

function pluginTabId(pluginPageId: string): string {
  return `plugin:${pluginPageId}`;
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<string>(CORE_TABS.profile);
  const [members, setMembers] = useState<User[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [plugins, setPlugins] = useState<string[]>([]);
  const [pluginInfos, setPluginInfos] = useState<PluginInfo[]>([]);
  const [oauthStatus, setOauthStatus] = useState<{
    google: { clientId: string; hasClientSecret: boolean };
    github: { clientId: string; hasClientSecret: boolean };
  } | null>(null);
  const [oauthForm, setOauthForm] = useState({
    googleClientId: '',
    googleClientSecret: '',
    githubClientId: '',
    githubClientSecret: ''
  });
  const [pluginPages, setPluginPages] = useState<PluginWebPage[]>([]);
  const [pluginComponent, setPluginComponent] = useState<ComponentType | null>(null);
  const [pluginLoading, setPluginLoading] = useState(false);
  const [pluginLoadError, setPluginLoadError] = useState('');

  const isAdmin = useMemo(() => !!user?.roles.includes('admin'), [user]);
  const oauthProviders = new Set(user?.oauthProviders ?? []);

  function getInputValue(event: unknown): string {
    const target = (event as { target?: { value?: unknown } })?.target;
    return typeof target?.value === 'string' ? target.value : '';
  }

  async function startOAuthLogin(provider: 'google' | 'github') {
    try {
      const redirect = `${window.location.origin}/`;
      const resp = await api<{ url: string }>(
        `/api/auth/oauth/${provider}/start?redirect=${encodeURIComponent(redirect)}`
      );
      window.location.href = resp.url;
    } catch (err) {
      setError(String((err as Error).message));
    }
  }

  async function loadMe() {
    if (!getToken()) return;
    try {
      const me = await api<User>('/api/auth/me');
      setUser(me);
    } catch {
      clearToken();
      setUser(null);
    }
  }

  async function loadMembers() {
    if (!user) return;
    const data = await api<User[]>('/api/members');
    setMembers(data);
  }

  async function loadAnnouncements() {
    if (!user) return;
    const data = await api<Announcement[]>('/api/announcements');
    setAnnouncements(data);
  }

  async function loadMessages() {
    if (!user) return;
    const data = await api<ChatMessage[]>('/api/chat');
    setMessages(data);
  }

  async function loadServer() {
    if (!isAdmin) return;
    const data = await api<{ loaded: string[]; infos?: PluginInfo[] }>('/api/admin/plugins');
    setPlugins(data.loaded);
    setPluginInfos(data.infos ?? []);
  }

  async function loadOAuthConfig() {
    if (!isAdmin) return;
    const config = await api<{
      google: { clientId: string; hasClientSecret: boolean };
      github: { clientId: string; hasClientSecret: boolean };
    }>('/api/admin/oauth');
    setOauthStatus(config);
    setOauthForm({
      googleClientId: config.google.clientId,
      googleClientSecret: '',
      githubClientId: config.github.clientId,
      githubClientSecret: ''
    });
  }

  async function loadPluginPages() {
    if (!user) return;
    const pages = await api<PluginWebPage[]>('/api/plugins/pages');
    setPluginPages(pages);
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthToken = params.get('oauth_token');
    const oauthLink = params.get('oauth_link');
    const oauthProvider = params.get('oauth_provider');
    const oauthMessage = params.get('oauth_message');
    if (oauthToken) {
      setToken(oauthToken);
    }
    if (oauthLink) {
      if (oauthLink === 'success') {
        alert(`${oauthProvider ?? 'OAuth'} 绑定成功`);
      } else {
        alert(oauthMessage ?? `${oauthProvider ?? 'OAuth'} 绑定失败`);
      }
    }
    if (oauthToken || oauthLink) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    loadMe();
  }, []);

  async function startOAuthLink(provider: 'google' | 'github') {
    try {
      const redirect = `${window.location.origin}/`;
      const resp = await api<{ url: string }>(
        `/api/auth/oauth/${provider}/link/start?redirect=${encodeURIComponent(redirect)}`
      );
      window.location.href = resp.url;
    } catch (err) {
      setError(String((err as Error).message));
    }
  }

  async function unlinkOAuth(provider: 'google' | 'github') {
    try {
      await api(`/api/auth/oauth/${provider}/link`, 'DELETE');
      await loadMe();
      alert(`${provider} 已解绑`);
    } catch (err) {
      setError(String((err as Error).message));
    }
  }

  useEffect(() => {
    if (!user) return;
    setError('');
    loadAnnouncements().catch((e) => setError(String(e.message ?? e)));
    loadMessages().catch((e) => setError(String(e.message ?? e)));
    loadPluginPages().catch((e) => setError(String(e.message ?? e)));
    if (isAdmin) {
      loadMembers().catch((e) => setError(String(e.message ?? e)));
      loadServer().catch((e) => setError(String(e.message ?? e)));
      loadOAuthConfig().catch((e) => setError(String(e.message ?? e)));
    }
  }, [user, isAdmin]);

  useEffect(() => {
    if (!tab.startsWith('plugin:')) return;
    const exists = pluginPages.some((p) => pluginTabId(p.id) === tab);
    if (!exists) setTab(CORE_TABS.profile);
  }, [pluginPages, tab]);

  const currentPluginPage = tab.startsWith('plugin:')
    ? pluginPages.find((p) => pluginTabId(p.id) === tab)
    : undefined;

  useEffect(() => {
    setPluginComponent(null);
    setPluginLoadError('');

    if (!currentPluginPage || (currentPluginPage.renderMode ?? 'iframe') !== 'react') return;
    if (!currentPluginPage.componentModulePath) {
      setPluginLoadError('插件页面缺少 componentModulePath 配置');
      return;
    }

    let cancelled = false;
    setPluginLoading(true);

    import(/* @vite-ignore */ withAccessToken(currentPluginPage.componentModulePath))
      .then((module: PluginModule) => {
        if (cancelled) return;
        const comp = typeof module.createComponent === 'function' ? module.createComponent(ReactNS) : module.default;
        if (!comp) {
          setPluginLoadError('插件模块没有导出可渲染组件');
          return;
        }
        setPluginComponent(() => comp);
      })
      .catch((err) => {
        if (cancelled) return;
        setPluginLoadError(String(err?.message ?? err));
      })
      .finally(() => {
        if (!cancelled) setPluginLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentPluginPage]);

  async function onLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      const resp = await api<{ token: string; user: User }>('/api/auth/login', 'POST', {
        email: fd.get('email'),
        password: fd.get('password')
      });
      setToken(resp.token);
      setUser(resp.user);
      await loadMe();
      setError('');
      e.currentTarget.reset();
    } catch (err) {
      setError(String((err as Error).message));
    }
  }

  async function onRegister(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      const resp = await api<{ token: string; user: User }>('/api/auth/register', 'POST', {
        email: fd.get('email'),
        password: fd.get('password'),
        displayName: fd.get('displayName'),
        organizationName: fd.get('organizationName')
      });
      setToken(resp.token);
      setUser(resp.user);
      await loadMe();
      setError('');
      e.currentTarget.reset();
    } catch (err) {
      setError(String((err as Error).message));
    }
  }

  async function onCreateAnnouncement(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await api('/api/announcements', 'POST', { title: fd.get('title'), content: fd.get('content') });
    e.currentTarget.reset();
    await loadAnnouncements();
  }

  async function onSendMessage(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await api('/api/chat', 'POST', { content: fd.get('content'), channel: 'general' });
    e.currentTarget.reset();
    await loadMessages();
  }

  async function onCreateMember(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await api('/api/members', 'POST', {
      email: fd.get('email'),
      password: fd.get('password'),
      displayName: fd.get('displayName'),
      roles: [fd.get('role') || 'member']
    });
    e.currentTarget.reset();
    await loadMembers();
  }

  async function onUpdateProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await api('/api/auth/profile', 'PATCH', { displayName: fd.get('displayName') });
    await loadMe();
  }

  async function onUpdatePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await api('/api/auth/security/password', 'PATCH', {
      currentPassword: fd.get('currentPassword'),
      newPassword: fd.get('newPassword')
    });
    e.currentTarget.reset();
    alert('密码已更新');
  }

  async function onSaveOAuth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body: {
      googleClientId: string;
      githubClientId: string;
      googleClientSecret?: string;
      githubClientSecret?: string;
    } = {
      googleClientId: oauthForm.googleClientId,
      githubClientId: oauthForm.githubClientId
    };
    if (oauthForm.googleClientSecret) body.googleClientSecret = oauthForm.googleClientSecret;
    if (oauthForm.githubClientSecret) body.githubClientSecret = oauthForm.githubClientSecret;
    const config = await api<{
      google: { clientId: string; hasClientSecret: boolean };
      github: { clientId: string; hasClientSecret: boolean };
    }>('/api/admin/oauth', 'PATCH', body);
    setOauthStatus(config);
    setOauthForm((prev) => ({ ...prev, googleClientSecret: '', githubClientSecret: '' }));
    alert('OAuth 配置已保存');
  }

  function renderNavAction(targetTab: string, label: string, key?: string) {
    if (tab === targetTab) {
      return (
        <md-filled-button key={key ?? targetTab} type="button" onClick={() => setTab(targetTab)}>
          {label}
        </md-filled-button>
      );
    }
    return (
      <md-filled-tonal-button key={key ?? targetTab} type="button" onClick={() => setTab(targetTab)}>
        {label}
      </md-filled-tonal-button>
    );
  }

  if (!user) {
    return (
      <div className="auth-wrap">
        <h1 className="auth-title">QuickOrgManagement</h1>
        <p className="auth-subtitle">Material 3 风格组织管理平台</p>
        {error && <p className="error">{error}</p>}
        <div className="auth-grid">
          <md-elevated-card className="card">
            <form onSubmit={onLogin} className="stack-form">
            <h2>登录</h2>
            <md-outlined-text-field label="邮箱" name="email" type="email" required></md-outlined-text-field>
            <md-outlined-text-field label="密码" name="password" type="password" required></md-outlined-text-field>
            <md-filled-button type="submit">登录</md-filled-button>
            <md-filled-button type="button" onClick={() => startOAuthLogin('google')}>
              使用 Google 登录
            </md-filled-button>
            <md-filled-button type="button" onClick={() => startOAuthLogin('github')}>
              使用 GitHub 登录
            </md-filled-button>
            </form>
          </md-elevated-card>
          <md-elevated-card className="card">
            <form onSubmit={onRegister} className="stack-form">
              <h2>创建组织并注册</h2>
              <md-outlined-text-field label="组织名称" name="organizationName" required></md-outlined-text-field>
              <md-outlined-text-field label="昵称" name="displayName" required></md-outlined-text-field>
              <md-outlined-text-field label="邮箱" name="email" type="email" required></md-outlined-text-field>
              <md-outlined-text-field label="密码" name="password" type="password" required></md-outlined-text-field>
              <md-filled-button type="submit">注册</md-filled-button>
            </form>
          </md-elevated-card>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div>
          <h2 className="top-title">QuickOrgManagement</h2>
          <p className="top-subtitle">组织控制台</p>
        </div>
        <md-filled-tonal-button
          type="button"
          onClick={() => {
            clearToken();
            setUser(null);
            setPluginPages([]);
            setTab(CORE_TABS.profile);
          }}
        >
          退出
        </md-filled-tonal-button>
      </header>

      <div className="app-layout">
        <aside className="nav-rail">
          <md-elevated-card className="profile-card">
            <h3>{user.displayName}</h3>
            <p>{user.email}</p>
          </md-elevated-card>

          <nav className="nav-list">
            {renderNavAction(CORE_TABS.profile, '个人信息')}
            {renderNavAction(CORE_TABS.announcements, '公告查看')}
            {renderNavAction(CORE_TABS.chat, '组织沟通')}
            {renderNavAction(CORE_TABS.settings, '账户与安全')}
            {pluginPages.map((page) => renderNavAction(pluginTabId(page.id), page.title, page.id))}
            {isAdmin && renderNavAction(CORE_TABS.adminMembers, '管理员-成员管理')}
            {isAdmin && renderNavAction(CORE_TABS.adminAnnouncements, '管理员-公告发布')}
            {isAdmin && renderNavAction(CORE_TABS.adminServer, '管理员-服务端管理')}
          </nav>
        </aside>

        <main className="content-pane">
        {error && <p className="error">{error}</p>}

        {tab === CORE_TABS.profile && (
          <md-elevated-card className="card">
            <h3>个人信息查看</h3>
            <p>昵称: {user.displayName}</p>
            <p>邮箱: {user.email}</p>
            <p>角色: {user.roles.join(', ')}</p>
            <hr />
            <h4>OAuth 绑定</h4>
            <p>Google: {oauthProviders.has('google') ? '已绑定' : '未绑定'}</p>
            {!oauthProviders.has('google') && (
              <md-filled-button type="button" onClick={() => startOAuthLink('google')}>
                绑定 Google
              </md-filled-button>
            )}
            {oauthProviders.has('google') && (
              <md-filled-tonal-button type="button" onClick={() => unlinkOAuth('google')}>
                解绑 Google
              </md-filled-tonal-button>
            )}
            <p>GitHub: {oauthProviders.has('github') ? '已绑定' : '未绑定'}</p>
            {!oauthProviders.has('github') && (
              <md-filled-button type="button" onClick={() => startOAuthLink('github')}>
                绑定 GitHub
              </md-filled-button>
            )}
            {oauthProviders.has('github') && (
              <md-filled-tonal-button type="button" onClick={() => unlinkOAuth('github')}>
                解绑 GitHub
              </md-filled-tonal-button>
            )}
          </md-elevated-card>
        )}

        {tab === CORE_TABS.announcements && (
          <md-elevated-card className="card">
            <h3>公告/信息查看</h3>
            <md-filled-button type="button" onClick={() => loadAnnouncements()}>
              刷新
            </md-filled-button>
            {announcements.map((a) => (
              <article key={a._id} className="item">
                <h4>{a.title}</h4>
                <p>{a.content}</p>
                <small>{new Date(a.publishedAt).toLocaleString()}</small>
              </article>
            ))}
          </md-elevated-card>
        )}

        {tab === CORE_TABS.chat && (
          <md-elevated-card className="card">
            <h3>组织内沟通</h3>
            <form onSubmit={onSendMessage} className="stack-form">
              <md-outlined-text-field label="输入消息" name="content" required></md-outlined-text-field>
              <md-filled-button type="submit">发送</md-filled-button>
            </form>
            {messages.map((m) => (
              <p key={m._id} className="item">
                <strong>{m.senderId?.displayName || '成员'}:</strong> {m.content}
              </p>
            ))}
          </md-elevated-card>
        )}

        {tab === CORE_TABS.settings && (
          <md-elevated-card className="card two-col">
            <form onSubmit={onUpdateProfile} className="stack-form">
              <h3>账户设置</h3>
              <md-outlined-text-field
                label="昵称"
                name="displayName"
                value={user.displayName}
                required
              ></md-outlined-text-field>
              <md-filled-button type="submit">更新昵称</md-filled-button>
            </form>
            <form onSubmit={onUpdatePassword} className="stack-form">
              <h3>安全设置</h3>
              <md-outlined-text-field
                label="当前密码"
                name="currentPassword"
                type="password"
                required
              ></md-outlined-text-field>
              <md-outlined-text-field label="新密码" name="newPassword" type="password" required></md-outlined-text-field>
              <md-filled-button type="submit">更新密码</md-filled-button>
            </form>
          </md-elevated-card>
        )}

        {currentPluginPage && (
          <md-elevated-card className="card">
            <h3>{currentPluginPage.title}</h3>
            {currentPluginPage.description && <p>{currentPluginPage.description}</p>}

            {(currentPluginPage.renderMode ?? 'iframe') === 'react' ? (
              <>
                {pluginLoading && <p>插件页面加载中...</p>}
                {pluginLoadError && <p className="error">{pluginLoadError}</p>}
                {!pluginLoading && !pluginLoadError && pluginComponent && ReactNS.createElement(pluginComponent)}
              </>
            ) : (
              <iframe
                className="plugin-frame"
                src={withAccessToken(currentPluginPage.path)}
                title={currentPluginPage.title}
              />
            )}
          </md-elevated-card>
        )}

        {tab === CORE_TABS.adminMembers && isAdmin && (
          <md-elevated-card className="card">
            <h3>组织成员管理</h3>
            <form onSubmit={onCreateMember} className="inline-form">
              <md-outlined-text-field label="昵称" name="displayName" required></md-outlined-text-field>
              <md-outlined-text-field label="邮箱" name="email" type="email" required></md-outlined-text-field>
              <md-outlined-text-field label="初始密码" name="password" type="password" required></md-outlined-text-field>
              <md-outlined-select label="角色" name="role" value="member" required>
                <md-select-option value="member" headline="member"></md-select-option>
                <md-select-option value="admin" headline="admin"></md-select-option>
              </md-outlined-select>
              <md-filled-button type="submit">添加成员</md-filled-button>
            </form>
            {members.map((m) => (
              <p className="item" key={m.id}>
                {m.displayName} ({m.email}) - {m.roles.join(', ')}
              </p>
            ))}
          </md-elevated-card>
        )}

        {tab === CORE_TABS.adminAnnouncements && isAdmin && (
          <md-elevated-card className="card">
            <h3>公告及信息发布</h3>
            <form onSubmit={onCreateAnnouncement} className="stack-form">
              <md-outlined-text-field label="标题" name="title" required></md-outlined-text-field>
              <md-outlined-text-field label="正文" name="content" type="textarea" rows="6" required></md-outlined-text-field>
              <md-filled-button type="submit">发布</md-filled-button>
            </form>
          </md-elevated-card>
        )}

        {tab === CORE_TABS.adminServer && isAdmin && (
          <md-elevated-card className="card">
            <h3>服务端管理支持</h3>
            <p>已加载插件: {plugins.length ? plugins.join(', ') : '无'}</p>
            <md-filled-button type="button" onClick={() => loadServer()}>
              刷新插件状态
            </md-filled-button>
            <h4>插件信息</h4>
            {pluginInfos.length === 0 && <p>暂无插件包信息</p>}
            {pluginInfos.map((plugin) => (
              <article key={plugin.id} className="item">
                <p>
                  <strong>{plugin.name}</strong> ({plugin.id}) v{plugin.version}
                </p>
                <p>作者: {plugin.author || '未知'}</p>
                <p>入口: {plugin.entry}</p>
                <p>页面数: {plugin.webPageCount}</p>
                <p>权限声明: {plugin.permissions.length ? plugin.permissions.join(', ') : '无'}</p>
                <p>类型: {plugin.legacy ? 'legacy 单文件' : 'manifest 插件包'}</p>
                {plugin.description && <p>描述: {plugin.description}</p>}
              </article>
            ))}
            <hr />
            <h4>OAuth 设置</h4>
            <p>Google Secret: {oauthStatus?.google.hasClientSecret ? '已配置' : '未配置'}</p>
            <p>GitHub Secret: {oauthStatus?.github.hasClientSecret ? '已配置' : '未配置'}</p>
            <form onSubmit={onSaveOAuth} className="stack-form">
              <md-outlined-text-field
                label="Google Client ID"
                value={oauthForm.googleClientId}
                onInput={(e) => setOauthForm((prev) => ({ ...prev, googleClientId: getInputValue(e) }))}
              ></md-outlined-text-field>
              <md-outlined-text-field
                label="Google Client Secret（留空不变）"
                type="password"
                value={oauthForm.googleClientSecret}
                onInput={(e) => setOauthForm((prev) => ({ ...prev, googleClientSecret: getInputValue(e) }))}
              ></md-outlined-text-field>
              <md-outlined-text-field
                label="GitHub Client ID"
                value={oauthForm.githubClientId}
                onInput={(e) => setOauthForm((prev) => ({ ...prev, githubClientId: getInputValue(e) }))}
              ></md-outlined-text-field>
              <md-outlined-text-field
                label="GitHub Client Secret（留空不变）"
                type="password"
                value={oauthForm.githubClientSecret}
                onInput={(e) => setOauthForm((prev) => ({ ...prev, githubClientSecret: getInputValue(e) }))}
              ></md-outlined-text-field>
              <md-filled-button type="submit">保存 OAuth 配置</md-filled-button>
            </form>
          </md-elevated-card>
        )}
        </main>
      </div>
    </div>
  );
}
