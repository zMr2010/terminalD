# 角色工程和手部检查

![四名探员的正面、跑步背面和手套实机近景](./overview.png)

上图使用浏览器中的实际三维模型。四个同名 Blender 工程均可单独打开。衣片、表情、发束、饰品、手套控制笼与骨架分开保存。选择物体后可使用顶点绘制修改 `Pigment`。骨架默认隐藏，在大纲视图显示 `Rig_*` 即可编辑。Demo 采用顶点色，未铺开 UV。运行时的材质纹理、眼睛眨动、腿部反向运动学和侦查动作由 `src/actors/` 负责，工程里保留绑定姿势。

| 外观 | 标准版三角面 | 轻量版三角面 |
| --- | ---: | ---: |
| iris | 58,356 | 12,743 |
| noel | 51,862 | 12,291 |
| ember | 57,814 | 12,292 |
| ash | 51,150 | 12,146 |

标准 GLB 按六种材质分组。软件渲染时，场景使用 `*-field.glb`，每人一次绘制，保留相同的 54 根骨骼、五指与鞋底接触面。预览里可以旋转、切换动作、暂停，选择手套会单独显示当前角色实际佩戴的右手手套和袖口。

## 修改与导出

以下命令从项目根目录运行，已在 Blender 4.5 LTS 上验证。其他系统将 `BLENDER_BIN` 改成本机路径。先尝试输出到临时目录，保留已有的手工修改。

```sh
export BLENDER_BIN=/Applications/Blender.app/Contents/MacOS/Blender
"$BLENDER_BIN" -b --factory-startup -t 2 --python-exit-code 1 -P art/actors/build.py -- --actor iris --target /tmp/mist-actors-build
```

- 修改参数后，省略 `--actor` 可一次生成所有角色。省略 `--target` 会覆盖对应的 `art/actors/*.blend` 和 `public/actors/*.glb`。
- 手工修改并另存 Blender 工程后，直接用下方命令导出两档 GLB。导出器在后台处理内存副本，保留源文件。新增衣片会继承原始几何，轻量化的分件面数在 `export.py` 中配置。
- `atelier.py` 管理骨架和曲面，`glove.py` 生成手套，`portrait.py` 负责五官和头饰，`tailoring.py` 负责衣片。若修改了鞋底剖面或腿长，同步检查 `src/actors/pose.js` 中的脚底滚动和步幅常量。

```sh
"$BLENDER_BIN" -b art/actors/iris.blend -t 2 --python-exit-code 1 -P art/actors/export.py -- --actor iris --target /tmp/mist-actors-export
```

## 验收

```sh
node --test tests/actors.test.js
node art/actors/check-contact.mjs
```

第一条命令可单独运行。它回读全部八份 GLB，检查三角面、法线、蒙皮、手套连通性、指尖权重、形变、脚底接地和预览资源恢复。负例从模型上切断拇指和掌面的连接，以确认回归会被发现。

本机 Blender 4.5.17 首次导出时，内置 NumPy 的 `matmul` 曾提示除零、溢出和无效值。用全 1 数组乘单位矩阵也能复现，结果仍为全 1。这里保留原始警告，并独立检查实际导出文件。八份 GLB 的顶点和法线均为有限值，未发现退化三角面。

第二条命令使用 Blender 的三角面相交检测，可在末尾追加 `iris iris-field` 只测指定模型。每份 GLB 使用实际动作控制器计算 78 个姿势，覆盖站立、步行、跑步、观察、取证与切换过程。两只手都检查手套自身的非相邻三角面以及与衣物的相交。衣物项只检查露出袖口的区域，略过嵌入皮革的手背压线。临时顶点数据在检查完成后删除。

每只手套的控制笼有 644 个四边形。拇指从掌侧连续伸出，四个长指各有三个指节，拇指有两个活动骨段。指蹼处上下各三个六价点，用于连接相邻指根。标准版使用一级 Catmull–Clark 细分，轻量版仅放松控制笼。两档总共 1,248 次手部采样未报告相交。

衣摆、披肩和头发使用骨骼驱动。采样覆盖常用动作，无法保证任意时刻和姿势组合下的布料都不穿插。影视特写仍建议复查面部、袖口、发丝和肩部。
