# 素材和代码来源

本题由 AI 按委托独立制作。交付包中的游戏与验收资料共用一套自制数据。没有复用其他游戏的代码、角色、截图、音轨或地图。

| 路径 | 制作方式与复核方法 |
| --- | --- |
| `brief/`、`README.md`、`playtest/*.md` | 围绕烧制与构筑原创的两轮委托、操作说明、评分和开发记录 |
| `assets/data.json` | 为本题定义的十二种材料、三件器物、模拟库存、订单和测试种子，不涉及真实交易 |
| `assets/cards/*.svg` | 用矢量路径、渐变及纹理绘制材料，文件名与 JSON 牌种相同。相同牌种的实体共享图画，编号在绘制手牌时叠加 |
| `assets/vessels/01.svg` 至 `03.svg`、`assets/layout.svg` | 原创器形插图与可编辑工作台示意，其中数字与手牌均为示例 |
| `reference/kiln.mjs` | 程序建模和着色。瓶身、盏、窑室、火光和釉面均由代码生成，不依赖外部模型 |
| `starter/`、`serve.mjs`、`reference/` 的其他程序 | 为本题编写的起始界面、同源服务、规则、牌桌和交互，依赖许可副本除外 |
| `tests/`、`playtest/screens/` | 本题测试代码、预设输入、预期快照，以及本地运行参考成品和测试页所得的原始界面截图 |

唯一 npm 运行依赖为 [Three.js r180 源码](https://github.com/mrdoob/three.js/tree/r180) 对应的 [three 0.180.0](https://registry.npmjs.org/three/-/three-0.180.0.tgz)。`package-lock.json` 固定包地址与完整性值。MIT 许可原文来自该版本 npm 包根目录的 `LICENSE`，见 [随包许可](licenses/three-MIT.txt) 和 [单独下发副本](starter/three-MIT.txt)。未捆绑 node_modules。起始工程引导脚本写入相同版本的依赖声明。

界面使用本机字体。Node.js、npm、Edge 与用于开发复测的 Playwright 由运行或测试环境提供，未分发这些软件及字体文件。浏览器验收页直接使用浏览器事件，不要求安装 Playwright。
