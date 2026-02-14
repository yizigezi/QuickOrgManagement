# QuickOrgManagement

基于 `Node.js + TypeScript + Express + MongoDB` 的组织管理平台，前端使用 `Vite + React`。

## 已实现能力（对应 TODO）

- 服务端
  - 插件开发支持（插件包目录 + `manifest.json`，兼容 legacy 单文件）
  - MongoDB 连接
  - 用户管理（角色组 + 权限 RBAC）
  - 多平台 OAuth 支持骨架（Google / GitHub）
- API
  - 组织成员管理 API
  - 公告发布/查询 API
  - 成员聊天 API
- WebUI（Vite + React）
  - 个人信息查看
  - 公告查看
  - 组织内沟通
  - 账户设置 / 安全设置
  - 管理员成员管理
- 管理员公告发布
- 管理员服务端管理（插件状态 + 插件信息查看）

## 目录

- `src/`: 后端代码
- `web/`: Vite + React 前端(目前是一坨)
- `plugins/`: 服务端插件目录

## 启动

1. 安装依赖

```bash
npm install
npm --prefix web install
```

2. 配置环境变量

```bash
cp .env.example .env
```

关键安全配置：

- `JWT_SECRET` 必须设置为强随机值（默认占位值将拒绝启动）
- `CORS_ORIGINS` 只填允许访问的前端域名（逗号分隔）
- `FRONTEND_ORIGIN` 用于 OAuth 回跳白名单
- `COOKIE_SECURE=true` 仅在 HTTPS 下开启（生产环境建议开启）

3. 启动后端

```bash
npm run dev
```

4. 启动前端（Vite）

```bash
npm run dev:web
```

前端地址: `http://localhost:5173`
后端地址: `http://localhost:3000`

## OAuth 说明

- 提供 `/api/auth/oauth/google/start` 与 `/api/auth/oauth/github/start`。
- 可在管理员页面「服务端管理支持 -> OAuth 设置」在线配置 Google/GitHub Key（持久化到 MongoDB）。
- 若数据库无配置，会回退读取 `.env`。
- 回调地址仍需在对应平台配置：
  - `http://localhost:3000/api/auth/oauth/google/callback`
  - `http://localhost:3000/api/auth/oauth/github/callback`
- WebUI 登录页已提供「使用 Google 登录 / 使用 GitHub 登录」按钮。
- 登录流程：前端请求 `/api/auth/oauth/:provider/start?redirect=<前端地址>`，授权成功后后端会设置 HttpOnly 会话 Cookie，并重定向回前端（`oauth_login=success`）。
- 个人信息页支持绑定账号：`/api/auth/oauth/:provider/link/start?redirect=<前端地址>`，授权成功后回跳并提示绑定结果。
- 个人信息页支持解绑账号：`DELETE /api/auth/oauth/:provider/link`。
- 会话使用 HttpOnly Cookie（不再依赖 URL token）。

## 插件开发

- 插件包目录放到 `plugins/` 目录。
- 默认示例：`plugins/hello-plugin/`
- 插件包需要提供 `manifest.json` 和入口文件。
- 插件可声明 `webPages`，WebUI 会自动把它们显示在左侧功能栏。

`manifest.json` 示例：

```json
{
  "id": "hello-plugin",
  "name": "Hello Plugin",
  "version": "1.0.0",
  "description": "示例插件",
  "author": "QuickOrgManagement",
  "entry": "index.mjs",
  "permissions": ["members:read"]
}
```

`index.mjs` 插件入口示例：

```js
export default {
  name: 'plugin-name',
  webPages: [
    {
      id: 'dashboard',
      title: '插件仪表盘',
      path: '/plugin-pages/dashboard',
      renderMode: 'react', // 可选，默认 iframe
      componentModulePath: '/plugin-modules/dashboard.mjs', // renderMode=react 时必填
      description: '可选描述',
      requiredPermission: 'server:manage' // 可选
    }
  ],
  setup(app, context) {
    app.get('/plugin-modules/dashboard.mjs', (_req, res) => {
      res.type('application/javascript').send(`
export function createComponent(React) {
  return function DashboardPage() {
    return React.createElement('div', null, 'Plugin React Page');
  };
}
`);
    });
    app.get('/api/your-route', (_req, res) => {
      res.json({ ok: true });
    });
    context.logger.log('plugin loaded');
  }
};
```

目录结构示例：

```text
plugins/
  hello-plugin/
    manifest.json
    index.mjs
```

- WebUI 通过 `/api/plugins/pages` 获取当前用户可见插件页面。
- 如果声明了 `requiredPermission`，用户必须拥有该权限（或 `server:manage`）才能看到该功能项。
- `renderMode=iframe` 时，WebUI 通过 `iframe` 加载 `path`。
- `renderMode=react` 时，WebUI 动态加载 `componentModulePath`，优先使用模块导出的 `createComponent(React)`，否则回退 `default` 导出组件。
- 插件页面路径（`path`）和插件模块路径（`componentModulePath`）会被服务端权限系统保护：必须登录，且满足 `requiredPermission`（如配置）。
- 管理员可通过 `/api/admin/plugins` 查看插件包元信息（版本、作者、入口、权限声明、页面数等）。
