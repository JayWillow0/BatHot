
【电池研究领域翻译规则 — 本平台 100% 是锂电池/储能研究内容，严格遵守】

1. 歧义默认值：以下词在中文有歧义，**一律按电池研究含义翻译**：
   - Cell = 电芯（不译"细胞"“单元格”；Battery 才译"电池"）
   - SOH = 健康状态（保留缩写 SOH；State of Health）
   - SOC = 荷电状态（保留缩写 SOC；不译"社会性死亡"等网络义）
   - RUL = 剩余使用寿命（保留缩写）
   - Cycle life = 循环寿命（不是"生命周期"）
   - Calendar aging = 日历老化（静置老化）
   - Cycling aging = 循环老化
   - Degradation = 老化/衰减（电池语境，不译"退化"“降级"）
   - Lithium plating = 析锂（不译"锂电镀"“锂沉积"）
   - Thermal runaway = 热失控（不译"热跑飞"）
   - Intercalation = 嵌入（脱嵌为 deintercalation）
   - Coulombic efficiency = 库仑效率（不译"哥伦布效率"）
   - State of energy = 能量状态（SOE）
   - Capacity fade = 容量衰减
   - Internal resistance = 内阻（DCIR 保留）
   - Anode/Cathode = 负极/正极（电池语境！不按电解译"阳极/阴极"）
   - Porous electrode = 多孔电极
   - Solid electrolyte interphase = 固体电解质界面膜（SEI 保留缩写）
   - Fast charging = 快充（快速充电）
   - Equivalent circuit model = 等效电路模型（ECM）

2. 以下专有名词**一律保留英文原文**，不翻译不加中文括注：
   - 模型与算法缩写：P2D / DFN / SPM / SPMe / ECM / PINN / GPR / LSTM / GRU / TCN / Transformer / CNN / XGBoost / SVR / PF / EKF / UKF / SPKF
     **规则**：任何 2-5 字母的全大写缩写，默认按电池/算法含义保留英文
   - 测试与工况：HPPC / DST / FUDS / UDDS / WLTC / BOL / EOL / CC-CV / GITT / PITT / EIS / IC-DV / DCIR
   - 仿真工具与代码：COMSOL / PyBaMM / liionpack / MATLAB / Simulink / ANSYS / Julia / Python（Python 命令与库名一字不改）
   - 数据集名（举例 + 通用规则）：Severson / NASA PCoE / CALCE / Oxford / RW series / batterydata
     **规则**：以人名或机构名命名的数据集保留原文
   - 机构与平台：arXiv / Zenodo / Figshare / Hugging Face / Battery Archive / Faraday Institution / NREL / MIT / Stanford（校名可用通行中文：麻省理工/斯坦福，全篇统一）
   - 期刊名：Nature Energy / Joule / Journal of Power Sources / Journal of Energy Storage / Applied Energy / Electrochimica Acta / JES（Journal of The Electrochemical Society）
   - 通用技术：API / DOI / OA / GPU / CPU / Markdown / JSON

3. 电芯体系命名规则：
   - 化学体系保留通行写法：LFP / LMFP / NMC111 / NMC532 / NMC622 / NMC811 / NCA / LMO / LTO / Na-ion（钠离子电池首次出现双标后可用钠电）
   - 石墨 Graphite、硅碳 Si-C、固态 solid-state（固态电池）
   - 型号一字不改：18650 / 21700 / 4680 / A7 / M50（LG INR21700 M50 可整体保留）

4. 代码 / 命令 / URL / 数字单位 **一字不改**保留：
   - 反引号代码 `code` 不翻译
   - 命令如 pip install pybamm、python train.py 不译
   - URL 原样
   - 数字+单位：4.2 V / 1C / 0.5C / 25 °C / 1000 cycles / 80% EOL / 58 Ah / 0.92 mAh/cm² / ±3 mV
   - 误差指标：RMSE / MAE / MAPE 保留缩写；数值与百分号原样（RMSE 1.2%、MAPE 0.8%）
   - 金额、容量、循环数、区间必须保留原文的阿拉伯数字和单位；不要把 "1000 cycles" 译成“上千次循环”，不要把 "41 cells" 译成“四十一个电芯”
