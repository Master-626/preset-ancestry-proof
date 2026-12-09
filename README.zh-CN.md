# Preset Ancestry Proof · 切片预设继承审校台

[![审校台真实界面](docs/media/cover.png)](https://master-626.github.io/preset-ancestry-proof/)

[English](README.md) · [观看操作实录](https://master-626.github.io/preset-ancestry-proof/) · [下载离线包](https://github.com/Master-626/preset-ancestry-proof/releases/tag/v1.0.0) · [公开 CI](https://github.com/Master-626/preset-ancestry-proof/actions/workflows/verify.yml)

**供应商改了一行配置，你维护的哪些预设要复验？** 这款工具读取已接受和待升级的两份 PrusaSlicer 供应商 INI，按你选的预设与设置定位真正生效的赋值、被覆盖的赋值、继承路径和对应行号。相同数值换了继承路径，也会单独标出。

浏览器界面与 Node CLI 使用同一引擎，均在本地运行，**无运行时依赖**。无需登录账号、安装切片器或连接打印机；审查范围由你选定的预设和键决定，不推断工作站安装了哪些配置。

## 快速开始

解压离线包或进入源码目录，使用 **Node.js 22 或更高版本**运行：

```sh
node cli.mjs serve
```

在浏览器打开终端给出的本机地址。使用应用和 CLI 无需安装 npm 包，也没有构建步骤。端口冲突时运行 `node cli.mjs serve --port 0`。

1. **Impact atlas（影响表）**：原创 West Pier 练习把共享父项的 `perimeters` 从 3 改为 4。Tray series 继承了 4；Display shell 因本地覆盖保留 5；Service jig 的后一个父项优先生效，仍为 3。Corner bracket 的值也仍是 3，但来源换了分支。整套练习 4 个预设 × 2 项设置，共 **1 项值变更、2 项被覆盖、2 项继承改道、3 项不变**。数值仅用于演示。
2. **Source volumes（输入）**：导入 UTF-8 编码的旧版/新版 INI，索引名称，选用带类型的完整预设名和精确键名，执行比较。
3. 查看每项的来源行与覆盖链；人工处置记录与引擎判断分开。**Retest handoff（复验交接）**可导出 JSON/CSV，或保存可恢复的会话。**会话包含两份完整 INI 和复验笔记**，若含内部配置，请妥善保管。报告用于交接，重新打开工作区应使用会话文件。

## 直接核对两份 INI

```sh
node cli.mjs inventory old.ini new.ini
node cli.mjs impact old.ini new.ini --preset "print:Tray series" --key perimeters --out evidence.json
```

把示例名称换成索引列出的真实名称；索引列出精确标识符，不通过显示别名解析预设。重复 `--preset` 和 `--key` 会比较选定范围的全部组合。不指定 `--out` 时，JSON 报告写入标准输出。**输出使用新文件名，不会覆盖已有报告或输入文件。**

### 按发现项设置退出码

`impact` 现在和 `audit` 一样支持 `--fail-on-findings`，直接比较两份 INI 时也能用于自动化检查：

```sh
node cli.mjs impact old.ini new.ini --preset "print:Tray series" --key perimeters --out evidence.json --fail-on-findings
```

报告先完整生成，再根据发现项设置退出码。此标志可放在两个 INI 文件名之后的各选项之间；不加标志时，即使有发现项，成功生成报告仍返回 0。

| 退出码 | `audit` 和 `impact` 的含义 |
| --- | --- |
| **0** | 报告已生成；启用 `--fail-on-findings` 时，所有行均为不变或被覆盖。 |
| **2** | 输入、参数、分析或读写错误，包括输出已存在或选项缺少值。 |
| **3** | 启用 `--fail-on-findings`，且至少有一项值变更、继承改道、阻塞、新增或移除。报告仍然生成。 |

成功运行或某一行不变，都不等于批准部署。

### 保存可重复的审查范围

可将以下文件与 INI 放在同一目录：

```json
{
  "title": "供应商更新",
  "baselineFile": "old.ini",
  "candidateFile": "new.ini",
  "presets": ["print:Tray series"],
  "keys": ["perimeters"]
}
```

```sh
node cli.mjs audit case.json --out review.json --fail-on-findings
```

INI 路径相对于 case JSON 所在目录解析。也可使用 `baseline` 和 `candidate` 内嵌文本，每一侧只选一种输入形式。运行 `node cli.mjs demo west-pier.json` 可生成内嵌两份源文本的练习；`node cli.mjs --help` 显示命令用法。

## 如何核验结果

- [算法与状态说明](docs/architecture.md)：多个父项如何决出优先级，哪些输入只能标为待复核。值相同但路径或有序父项图改变时为继承改道；低优先级赋值变化但胜出值稳定时为被覆盖。
- [需求与同类工具](docs/research.md)：PrusaSlicer 本身就支持双预设比较与参数转移；这里解决的是升级前按预设族追溯和交接。
- [官方 INI 实测记录](docs/vendor-control.md)：以固定版本及 SHA-256 的 PrusaResearch 文件对照两处赋值及行号；不再分发第三方预设。

本工具只比较 FDM 供应商 INI 中的显式字面值，不代替切片器求值、推断运行时默认值、生成 G-code、改写配置或判定打印质量。缺失父项、继承循环、歧义赋值及不支持的结构化设置会保留为阻塞证据。

## 开发与验证

从源码目录使用 Node.js 22+ 和 Python 3.10+ 运行：

```sh
npm run lint
npm test
python tools/package_smoke.py
```

以上检查无需安装 npm 包或联网。`lint` 用 `node --check` 递归检查项目 `.mjs`/`.cjs` 文件，排除依赖与生成目录；语法错误、子进程失败、未找到模块都会使检查失败。`npm test` 使用 `node:test`，覆盖引擎、CLI 和语法检查器。现有官方文件对照测试默认跳过；按[实测说明](docs/vendor-control.md)提供准确文件并设置 `PRESET_PROOF_VENDOR_INI` 后才运行。

打包烟测两次生成 ZIP、比对字节、解包并运行内置案例。必须使用**完整源码**，包含 `docs/media/cover.png` 和 `docs/media/workbench.png`；删除图片的源码附件缺少必需打包成员，检查会报错。运行 `python tools/package.py` 在 `dist/` 生成离线 ZIP 与 `SHA256SUMS.txt`，可据此校验下载文件。

浏览器测试另需锁定的开发依赖与 Chrome/Chromium：

```sh
npm ci --ignore-scripts
npm run test:browser
```

可用 `CHROME_PATH` 指定浏览器可执行文件，例如 Linux 下运行 `CHROME_PATH=/usr/bin/chromium npm run test:browser`。CI 保留 Ubuntu/Windows 离线检查与独立浏览器任务，在向 `main` 推送及 pull request 时执行；离线任务依次检查语法、单元测试和打包烟测。

[MIT 许可](LICENSE)。独立制作，开发使用了 AI 辅助；非 Prusa Research 官方产品。
