# GlassSnap Jinsb Source

GlassSnap 0.1.1 为 Jinsb + MilkyWay 修复了启动时序问题：等待 `MWWindowView` 注册并验证所需方法后才挂接拖动、缩放和标题栏效果 hooks。GlassSnap 仅为 MilkyWay 自带的 `titleBar` 增加 Liquid Glass 材质，不会创建独立标题栏。

本 Source 也包含只读 Stage Manager 候选类/布局 selector 诊断探针；探针不安装 hooks、不修改窗口或系统状态。

Jinsb Source 地址：`https://wujiyan09.github.io/GlassSnap-jinsb-source/`

- 当前 GlassSnap 包：`packages/glasssnap-0.1.1.json`
- Stage Manager 探针源码：`source/GlassSnapSMProbe/`
- 探针包：`packages/glasssnap-sm-probe-0.1.0.json`

0.1.1 已通过脚本语法、Jinsb source builder 和模拟延迟类注册测试；尚未在目标 iPadOS 27.0.1 设备上验证触控与材质渲染。
