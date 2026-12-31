# GlassSnap Jinsb Source

GlassSnap 0.1.1 为 Jinsb + MilkyWay 修复了启动时序问题：等待 `MWWindowView` 注册并验证所需方法后才挂接拖动、缩放和标题栏效果 hooks。GlassSnap 仅为 MilkyWay 自带的 `titleBar` 增加 Liquid Glass 材质，不会创建独立标题栏。

本 Source 也包含只读 Stage Manager 诊断探针，以及针对 Settings、Google 云端硬盘和 Notes+ 手写笔记的 UIKit `.soft` 滚动边缘探针。Drive 和 Notes+ 探针只处理滚动内容与工具栏相接处的 edge effect，不会改工具栏自身的底色或材质；每个 app 仍需在 Jinsb Apps 页单独注入。

Jinsb Source 地址：`https://wujiyan09.github.io/GlassSnap-jinsb-source/`

- 当前 GlassSnap 包：`packages/glasssnap-0.1.1.json`
- Stage Manager 探针源码 / 包：`source/GlassSnapSMProbe/` / `packages/glasssnap-sm-probe-0.1.0.json`
- Settings `.soft` 探针源码 / 包：`source/SoftEdgeProbeSettings/` / `packages/softedge-probe-settings-0.1.0.json`（app: `com.apple.Preferences`）
- Google Drive `.soft` 探针源码 / 包：`source/SoftEdgeProbeDrive/` / `packages/softedge-probe-drive-0.1.0.json`（app: `com.google.Drive`）
- Notes+ `.soft` 探针源码 / 包：`source/SoftEdgeProbeNotesPlus/` / `packages/softedge-probe-notes-plus-0.1.0.json`（app: `notes.singingfish`，附带默认关闭的私有模糊样式实验开关）

Google Drive bundle ID 通过 Apple App Store lookup（App Store ID `507874739`）核对；Notes+ bundle ID 通过 Apple App Store lookup（App Store ID `1609361989`）核对。三个探针均已通过脚本语法、模拟 Jinsb bridge 行为及 repo 包哈希验证；仍需在目标 iPadOS 27.0.1 实机查看效果。Jinsb README 声明范围为 iOS 27.0–27.2.1；用户的 iPhone iOS 27.3.1 不在该范围内。
