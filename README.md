# 窑变手记

一题，三炉，十二种材料。玩家控制窑温与釉层，赚取钱币，决定下一炉留下哪些牌。两张添柴效果相同，却有不同的牌号。检验重点是同一副牌在购买、移除、洗回、出炉和复盘之间是否始终一致。

![首炉工作台](playtest/screens/table.jpg)

## 复现参考成品

在含有 `package.json` 的目录使用 Node.js 24 和 npm。实测为 Windows、Node.js 24.14.0、npm 11.9.0、桌面 Edge 159.0.4402.78，须启用 WebGL2。依赖锁定在 Three.js 0.180.0。首次安装需访问 npm 源或备好相应缓存。请在新的解压目录操作，避免影响其他工程的依赖。

```sh
npm ci --ignore-scripts
npm test
npm start
```

终端会给出三个地址。服务仅绑定回环地址，游戏运行时无需外网、账号、音频或密钥。不要以 `file:` 方式双击 HTML。用 Ctrl+C 停止服务。若端口占用，在 PowerShell 中先运行 `$env:PORT=8107`，再执行 `npm start`，以终端打印的地址为准。

| 默认地址 | 打开后怎样检查 |
| --- | --- |
| [空桌](http://127.0.0.1:8077/starter/) | 点中央空牌位，再按 1 检查选择变化 |
| [成品](http://127.0.0.1:8077/reference/) | 默认种子 7。点牌查看温釉预演，再点打出。按数字键选择当前牌位，Enter 出牌，X 换牌，左右键回退和重放 |
| [浏览器检查](http://127.0.0.1:8077/tests/) | 自动运行 1440 × 900，等到显示 30 项通过。点 390 × 844 重测。第一处失败会留下对应步骤，刷新可重跑 |

## 分开出题与验收

1. 作答者只拿到 [第一轮](brief/01.md)、[第二轮](brief/02.md) 所在的 `brief/`，以及整个 `starter/` 和 `assets/`。保持三个目录并列。先在父目录运行 `node starter/boot.mjs`，然后执行 `npm ci --ignore-scripts` 和 `npm start`。此路径不会生成参考实现。布局提示见 [可编辑草图](assets/layout.svg)。
2. 验收方保留完整包。先按 [Agent 操作与评分](playtest/guide.md) 独立试玩，记录失败步骤。随后用 [固定数据](tests/routes.json) 和 [复测记录](playtest/report.md) 交叉核验。
3. [规则](reference/rules.mjs) 只接收状态与动作。[牌桌](reference/table.mjs) 实现立体牌、纹理与射线拾取。[窑房](reference/kiln.mjs) 绘制器物与窑火。[控制器](reference/main.mjs) 记录成功动作，从种子重新演算任一步。手记仅保存在这次打开的页面中，重开或刷新即清空。
4. [来源](SOURCES.md) 与 [授权说明](LICENSE.md) 列明原创范围和第三方依赖。`SHA256SUMS.txt` 按相对路径列出除清单自身之外的文件摘要。仓库首页如附同名 ZIP，它是完整包副本，无需再把它拷进项目。

本题不连接网络对战或服务器存档。屏幕窄时手牌分两排，按从左到右、从上到下编号。建议使用桌面 Edge 评测。
