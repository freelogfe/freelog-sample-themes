# 展集 · 静态作品展厅

展集是一个 Vue 3 Freelog 主题。它从当前节点读取已上线的「网页作品」（开发环境类型 `RT033`），展示展品的封面、标题和作者。访客点击作品后，可以阅读 HTML 简历、浏览作品集或玩纯前端游戏。

## 使用真实节点联调

首次安装依赖时在主题目录运行 `npm ci`。平时启动联调服务用：

```sh
yarn serve
```

打开 [only 节点的联调入口](https://only.devfreelog.com/?dev=https%3A%2F%2F127.0.0.1%3A8111)。本机 HTTPS 服务提供主题代码，节点提供运行时、展品、文件和授权。修改源码后等待终端显示构建完成，刷新节点页面。去掉 `dev` 参数即可访问节点当前启用的主题。

静态作品详情默认通过 `freelogApp.mountExhibitWidget` 加载当前展品。本地联调和发行构建都让作品铺满页面，长内容随整页滚动。左下角的「返回展厅」可回到作品列表。预览工具栏通过 CSS 隐藏，原有的 iframe 预览与切换逻辑保留在源码中。离开展品时，主题会销毁当前挂载实例。含持续动画的作品还需在卸载时自行取消 `requestAnimationFrame`。

运行时挂载使用 Shadow DOM 隔开展厅和作品的样式。主题会把作品样式表中的根样式应用到作品容器。整页展示时，作品的视口单位和媒体查询都直接按浏览器视口计算。

终端会列出 `Local`、`Network` 和对应的节点联调链接，端口为 `8111`。在同一局域网的设备上，使用包含电脑局域网 IP 的节点联调链接。浏览器需要信任覆盖该地址的 HTTPS 证书。服务默认使用 `~/.vite-plugin-mkcert/cert.pem` 和 `~/.vite-plugin-mkcert/dev.pem`，可用 `FREELOG_DEV_CERT`、`FREELOG_DEV_KEY` 指定其他证书和私钥。要联调其他节点，请在启动前设置 `FREELOG_NODE_ORIGIN` 为该节点的 HTTPS 来源。

## 展示 Gradio 应用

1. 在「网页作品」资源版本里选择部署框架 `gradio`。Python 源码 ZIP 可以直接包含 `app.py` 和依赖声明。节点继续按原流程签约、选择展示版本并上架。
2. 部署该版本的 Python 服务后，在可由展品详情读取的版本属性中配置字符串 `gradioAppUrl`，值为允许节点嵌入的独立 HTTPS 应用地址。如果通过发行新版本设置属性，节点也要切换到该版本。这个字段是主题的接入约定。平台将来自动部署时也可在版本就绪后返回同一信息。
3. 主题在确认授权后显示应用。有签约限制的部署还需要由服务网关校验页面及 API 访问。若未配置地址，详情会给出提示。本地 `yarn serve` 联调中，可显式点击「联调本机 7860」连接本机已运行的 Gradio 服务。

## 让节点展示静态作品

1. 作者先将作品构建为浏览器可运行的网站，再将 `index.html`、样式、脚本和图片打成 ZIP。入口应直接位于 ZIP 根目录。请用 `./assets/…` 等相对路径引用文件。Vite 项目可以配置 `base: './'`。
2. 在 Console 选「网页作品」发行，将资源添加到节点，设置展示版本并上线。展厅按作品类型筛选，不需要另加展品标签。仓库的 `examples/` 保留三份独立作品源文件供作者参考。
3. 发布主题时执行 `npm run typecheck` 和 `npm run build`，将 `dist/` 里面的文件作为「主题」类型的发行产物。开发环境的已发行资源是 [dj-test/static-showcase-theme](https://console.devfreelog.com/resource/sidebar/info/6b0a6c335035b6002f21d2db)。需要让所有访客默认看到展厅时，在节点「主题管理」选择已签约的展集版本并启用。

## 展品与文件访问

`freelogApp.getExhibitListByPage` 使用 `articleResourceTypes: '网页作品'` 和 `onlineStatus: 1` 分页读取当前节点展品。详情页用 `getExhibitById` 核对类型，通过 `getExhibitAuthStatus` 判断可用性，访客需要授权时用 `addAuth` 发起。运行时挂载通过展品 ID 加载作品包。备用的 iframe 预览从 `getExhibitFileStream(exhibitId, { subFilePath: 'index.html', returnUrl: true })` 取得入口，检查文件响应后打开。

文件服务应在展品授权下按路径交付入口及子文件，并以内联 `text/html` 返回入口。备用 iframe 仅开放脚本执行，其中加载的模块、字体和 `fetch` 请求应兼容浏览器对不透明源实施的跨域限制。需要服务端计算的作品可调用作者部署的后端。
