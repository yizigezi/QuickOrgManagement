export default {
  name: 'hello-plugin',
  webPages: [
    {
      id: 'hello',
      title: '插件页-欢迎(React)',
      path: '/plugin-pages/hello',
      renderMode: 'react',
      componentModulePath: '/plugin-modules/hello.mjs',
      description: '示例插件页面（原生挂载）'
    }
  ],
  setup(app, context) {
    app.get('/api/plugins/hello', (_req, res) => {
      res.json({ message: 'hello from plugin package' });
    });
    const helloPageHandler = (_req, res) => {
      res.type('html').send(`
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Hello Plugin</title>
    <style>
      body { font-family: sans-serif; margin: 0; background: #f8fafc; color: #0f172a; }
      .wrap { max-width: 780px; margin: 24px auto; padding: 20px; background: white; border: 1px solid #cbd5e1; border-radius: 12px; }
      h1 { margin: 0 0 8px; }
      p { margin: 8px 0; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <h1>Hello Plugin Package</h1>
      <p>这是由 manifest.json 描述并加载的插件包页面。</p>
      <p>支持在管理员端查看插件包元信息。</p>
    </div>
  </body>
</html>`);
    };
    app.get('/plugin-pages/hello', helloPageHandler);
    app.get('/plugin-pages/hello-react', helloPageHandler);
    app.get('/plugin-modules/hello.mjs', (_req, res) => {
      res.type('application/javascript').send(`
export function createComponent(React) {
  return function HelloPluginReactPage() {
    return React.createElement(
      'div',
      { style: { border: '1px solid #cbd5e1', borderRadius: '12px', padding: '16px', background: '#f8fafc' } },
      React.createElement('h4', null, 'Hello Plugin React Page'),
      React.createElement('p', null, '该页面来自 manifest 插件包，并在主应用中原生挂载。')
    );
  };
}
`);
    });
    context.logger.log('[hello-plugin] package loaded');
  }
};
