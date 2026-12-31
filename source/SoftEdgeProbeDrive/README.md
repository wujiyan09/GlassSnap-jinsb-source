# Soft Edge Probe (Google Drive) 0.1.0

此 Jinsb app tweak 绑定 Google 云端硬盘（`com.google.Drive`），用于验证 PDF 查看器内 UIKit 滚动视图的四边滚动边缘效果能否设为 `.soft`。

## 它能改什么

探针将 PDF 页面滚动视图已有及新出现的 `UIScrollView` top / bottom / left / right edge effects 设为 `.soft`，并 hook `UIScrollEdgeEffect.setStyle:`，避免 app 后续覆盖该样式。关闭探针时会尝试恢复它捕获到的原始样式；关闭 Google Drive 后，注入 hook 随 app 进程退出。

截图中的整块灰色半透明区域是 PDF 查看器的工具栏背景/材质，不是 UIKit `.soft` 滚动边缘效果。`.soft` 可能改变的是工具栏下沿与 PDF 滚动内容交界处的边缘过渡；它不会直接把工具栏的灰色改成另一种颜色或材质。本包只验证边缘，不改工具栏外观。

## 设备验证

1. 将本目录加入 Jinsb source 并刷新。
2. 在 Jinsb **Apps** 页选择 **Google Drive**，点 **Inject**；完成后打开一份 PDF。
3. 检查 PDF 页面接近工具栏下沿时的过渡，同时在 Jinsb **Log** 中查看 `[SoftEdgeProbe]` 输出：应报告 `.softStyle`、hook 安装状态及扫描到的 scroll view / edge effects 数量。
4. 如需撤销，关闭 Jinsb 中该 tweak；关闭 Google Drive 后重新打开也会移除 app 进程内的注入。

## 范围与限制

此包仅绑定 Google Drive，不会自动注入其他 app，也不尝试改工具栏自绘背景。若目标是改变灰色工具栏本身，还需在 Drive 进程内识别并单独 hook 它实际使用的背景/材质 view。

Jinsb README 声明支持 iOS 27.0–27.2.1；iPadOS 27.0.1 在该范围内，但此包仍需在目标 iPad 上验证。用户的 iPhone iOS 27.3.1 不在该声明范围内。
