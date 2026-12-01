# Preset Ancestry Proof · 切片预设继承审校台

[![审校台真实界面](docs/media/cover.png)](https://master-626.github.io/preset-ancestry-proof/)

[English](README.md) · [观看操作实录](https://master-626.github.io/preset-ancestry-proof/) · [下载离线包](https://github.com/Master-626/preset-ancestry-proof/releases/tag/v1.0.0) · [公开 CI](https://github.com/Master-626/preset-ancestry-proof/actions/workflows/verify.yml)

**供应商改了一行配置，你维护的哪些预设要复验？** 这款工具读取已接受和待升级的两份 PrusaSlicer 供应商 INI，按你选的预设与设置定位真正生效的赋值、被覆盖的赋值和对应行号。相同数值换了继承路径，也会单独标出。

## 从一个改动看懂四种结果

解压离线包，使用 **Node.js 22 或更高版本**运行 `node cli.mjs serve`，在浏览器打开终端给出的本机地址。无需安装 npm 包、登录账号或连接打印机。端口有冲突时加 `--port 0`。

1. **Impact atlas（影响表）**：原创 West Pier 练习把共享父项的 `perimeters` 从 3 改为 4。Tray series 继承了 4；Display shell 因本地覆盖保留 5；Service jig 的后一个父项优先生效，仍为 3。Corner bracket 的值也仍是 3，但来源换了分支。整套练习 4 个预设 × 2 项设置，共 **1 项值变更、2 项被覆盖、2 项继承改道、3 项不变**。
2. **Source volumes（输入）**：导入旧版/新版 INI，索引名称，选用带类型的完整预设名和精确键名，执行比较。只审查明确列出的范围，不推断工作站安装了哪些配置。
3. 查看每项的来源行与覆盖链；人工处置记录与引擎判断分开。**Retest handoff（复验交接）**可导出 JSON/CSV 或保存可恢复的会话。会话包含两份完整 INI；若包含内部配置，请保存在本地。

## 直接核对两份 INI

```sh
node cli.mjs inventory old.ini new.ini
node cli.mjs impact old.ini new.ini --preset "print:Tray series" --key perimeters --out evidence.json
```

把示例名称换成索引列出的真实名称。重复 `--preset` 或 `--key` 可一次审查多组。要把固定范围放进 CI，可将以下文件与 INI 放在同一目录：

```json
{"title":"供应商更新","baselineFile":"old.ini","candidateFile":"new.ini","presets":["print:Tray series"],"keys":["perimeters"]}
```

```sh
node cli.mjs audit case.json --out review.json --fail-on-findings
```

也可运行 `node cli.mjs demo west-pier.json` 生成内嵌两份源文本的练习。输出须用新文件名。对于 `audit`，退出码 0 表示报告已生成；2 表示输入、用法或读写失败；启用 `--fail-on-findings` 时，3 表示出现了“不变/已被覆盖”以外的结果。成功运行不等于批准部署。

## 如何核验结果

- [算法与状态说明](docs/architecture.md)：多个父项如何决出优先级，哪些输入只能标为待复核。
- [需求与同类工具](docs/research.md)：PrusaSlicer 本身就支持双预设比较与参数转移；这里解决的是升级前按预设族追溯和交接。
- [官方 INI 实测记录](docs/vendor-control.md)：以固定版本及 SHA-256 的 PrusaResearch 文件对照两处赋值及行号；不再分发第三方预设。

本工具只比较 FDM 供应商 INI 中的显式字面值，不代替切片器求值、推断运行时默认值、生成 G-code、改写配置或判定打印质量。

**从源码复验**：`npm test`（Node 22）；`python tools/package_smoke.py` 两次打包、比对字节、解包运行；`python tools/package.py` 生成离线 ZIP（打包用 Python 3.10+）。用 Release 的 `SHA256SUMS.txt` 校验下载文件。浏览器测试另需 Chrome：`npm ci --ignore-scripts` 后运行 `npm run test:browser`，可用 `CHROME_PATH` 指定浏览器。

[MIT 许可](LICENSE)。独立制作，开发使用了 AI 辅助；非 Prusa Research 官方产品。
